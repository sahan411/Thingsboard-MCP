// src/tools/auth.ts
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

const TB_BASE_URL = process.env.TB_BASE_URL!;
const TB_USERNAME = process.env.TB_USERNAME!;
const TB_PASSWORD = process.env.TB_PASSWORD!;

export function registerAuthTools(server: McpServer) {
  server.registerTool(
    'tb_auth_login',
    {
      title: 'TB Auth Login',
      description: 'Login to ThingsBoard and return a JWT token',
      inputSchema: {
        baseUrl: z.string().url().optional()
      },
      outputSchema: {
        baseUrl: z.string(),
        token: z.string()
      }
    },
    async ({ baseUrl }) => {
      const url = (baseUrl ?? TB_BASE_URL).replace(/\/+$/, '');
      const resp = await fetch(`${url}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username: TB_USERNAME, password: TB_PASSWORD })
      });
      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`TB login failed: ${resp.status} ${text}`);
      }
      const data = await resp.json();
      const token = data?.token;
      const output = { baseUrl: url, token };
      return {
        content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        structuredContent: output
      };
    }
  );

  server.registerTool(
    'tb_tenant_info',
    {
      title: 'TB Tenant Info',
      description: 'Fetch tenant info using JWT',
      inputSchema: {
        jwt: z.string().min(10)
      },
      outputSchema: {
        // could be more specific, but this is fine
      }
    },
    async ({ jwt }) => {
      const resp = await fetch(`${TB_BASE_URL.replace(/\/+$/, '')}/api/tenant/info`, {
        headers: { 'X-Authorization': `Bearer ${jwt}` }
      });
      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`tenant/info failed: ${resp.status} ${text}`);
      }
      const data = await resp.json();
      return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        structuredContent: data
      };
    }
  );
}
