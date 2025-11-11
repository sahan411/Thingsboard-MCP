// src/tools/customers.ts
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { fetchTB, findByName } from '../tb.js';
import type { TBAuth } from '../tb.js';

type TBCustomer = {
  id: { id: string; entityType: 'CUSTOMER' };
  name: string;
  title?: string;
  additionalInfo?: any;
};

export function registerCustomerTools(server: McpServer) {
  server.registerTool(
    'provision_customer',
    {
      title: 'Provision Customer (idempotent)',
      description: 'Get or create a ThingsBoard Customer by name',
      // ✅ shape, not z.object(...)
      inputSchema: {
        auth: z.object({
          baseUrl: z.string().url(),
          token: z.string().min(10)
        }),
        name: z.string().min(2),
        title: z.string().optional(),
        additionalInfo: z.record(z.any()).optional()
      },
      outputSchema: {
        id: z.string(),
        name: z.string()
      }
    },
    async ({ auth, name, title, additionalInfo }) => {
      const a: TBAuth = auth;

      const existing = await findByName<TBCustomer>(a, '/api/customers', name);
      if (existing?.id?.id) {
        const out = { id: existing.id.id, name: existing.name };
        return {
          content: [{ type: 'text', text: JSON.stringify(out, null, 2) }],
          structuredContent: out
        };
      }

      const body = { title: title ?? name, name, additionalInfo: additionalInfo ?? {} };
      const created = await fetchTB<TBCustomer>(a, '/api/customer', {
        method: 'POST',
        body: JSON.stringify(body)
      });

      const out = { id: created.id.id, name: created.name };
      return {
        content: [{ type: 'text', text: JSON.stringify(out, null, 2) }],
        structuredContent: out
      };
    }
  );
}
