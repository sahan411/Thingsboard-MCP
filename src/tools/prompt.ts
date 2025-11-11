// src/tools/prompt.ts
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { fetchTB } from '../tb.js';
import type { TBAuth } from '../tb.js';

// we'll reuse the other tools by calling TB directly or,
// if you want, by importing their helper functions.
// for now keep it simple.

export function registerPromptTools(server: McpServer) {
  server.registerTool(
    'tb_run_prompt',
    {
      title: 'ThingsBoard Prompt Runner',
      description: 'Accepts a simple "vibe code" prompt and provisions TB entities.',
      inputSchema: {
        auth: z.object({
          baseUrl: z.string().url(),
          token: z.string().min(10)
        }),
        prompt: z.string().min(3)
      },
      outputSchema: {
        steps: z.array(z.string())
      }
    },
    async ({ auth, prompt }) => {
      const steps: string[] = [];

      // super simple demo parser:
      // "create customer XYZ"
      // "create plant PLANT for customer XYZ"
      const lower = prompt.toLowerCase();

      // 1) create customer if asked
      const customerMatch = prompt.match(/create customer\s+"?([^"]+)"?/i);
      let customerId: string | undefined;

      if (customerMatch) {
        const customerName = customerMatch[1].trim();
        // call TB directly (same as our provision_customer)
        const created = await fetchTB<any>(auth, '/api/customer', {
          method: 'POST',
          body: JSON.stringify({ name: customerName, title: customerName })
        });
        customerId = created.id.id;
        steps.push(`Customer created: ${customerName} (${customerId})`);
      }

      // 2) create plant for customer
      const plantMatch = prompt.match(/create plant\s+"?([^"]+)"?\s+for customer\s+"?([^"]+)"?/i);
      if (plantMatch) {
        const plantName = plantMatch[1].trim();
        const customerName = plantMatch[2].trim();

        // lookup customer by name
        const list = await fetchTB<{ data: any[] }>(
          auth,
          `/api/customers?pageSize=50&page=0&textSearch=${encodeURIComponent(customerName)}`
        );
        const found = list.data.find(c => (c.name || '').toLowerCase() === customerName.toLowerCase());
        const finalCustomerId = found ? found.id.id : customerId;

        if (!finalCustomerId) {
          throw new Error(`Customer ${customerName} not found and not created in this prompt.`);
        }

        // create asset (plant)
        const plant = await fetchTB<any>(auth, '/api/asset', {
          method: 'POST',
          body: JSON.stringify({ name: plantName, type: 'plant' })
        });
        // assign to customer
        await fetchTB<void>(auth, `/api/customer/${finalCustomerId}/asset/${plant.id.id}`, {
          method: 'POST'
        });

        steps.push(`Plant created: ${plantName} (${plant.id.id}) for customer ${customerName}`);
      }

      return {
        content: [{ type: 'text', text: steps.join('\n') }],
        structuredContent: { steps }
      };
    }
  );
}
