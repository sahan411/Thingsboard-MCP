// src/tools/assets.ts
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { fetchTB, findByName, ensureRelation } from '../tb.js';
import type { TBAuth } from '../tb.js';

type TBAsset = {
  id: { id: string; entityType: 'ASSET' };
  name: string;
  type: string;
  customerId?: { id: string; entityType: 'CUSTOMER' };
  additionalInfo?: any;
};

async function ensureAsset(
  auth: TBAuth,
  name: string,
  type: string,
  customerId?: string,
  additionalInfo?: any
): Promise<TBAsset> {
  const found = await findByName<TBAsset>(auth, '/api/tenant/assets', name);
  if (found && found.type === type) {
    if (customerId && (!found.customerId || found.customerId.id !== customerId)) {
      await fetchTB<void>(auth, `/api/customer/${customerId}/asset/${found.id.id}`, { method: 'POST' });
      found.customerId = { id: customerId, entityType: 'CUSTOMER' };
    }
    return found;
  }

  const created = await fetchTB<TBAsset>(auth, '/api/asset', {
    method: 'POST',
    body: JSON.stringify({ name, type, additionalInfo: additionalInfo ?? {} })
  });

  if (customerId) {
    await fetchTB<void>(auth, `/api/customer/${customerId}/asset/${created.id.id}`, { method: 'POST' });
    created.customerId = { id: customerId, entityType: 'CUSTOMER' };
  }

  return created;
}

const AssetNodeSchema = z.object({
  name: z.string().min(1),
  type: z.string().min(1),
  additionalInfo: z.record(z.any()).optional(),
  children: z.array(z.any()).optional()
});

export function registerAssetTools(server: McpServer) {
  server.registerTool(
    'create_asset_tree',
    {
      title: 'Create Asset Tree (idempotent)',
      description: 'Create hierarchical assets under customer and/or parent asset',
      // ✅ shape
      inputSchema: {
        auth: z.object({ baseUrl: z.string().url(), token: z.string().min(10) }),
        customerId: z.string().optional(),
        parentAssetId: z.string().optional(),
        tree: AssetNodeSchema
      },
      // ✅ shape
      outputSchema: {
        rootId: z.string(),
        createdOrFound: z.array(
          z.object({
            id: z.string(),
            name: z.string(),
            type: z.string()
          })
        )
      }
    },
    async ({ auth, customerId, parentAssetId, tree }) => {
      const a: TBAuth = auth;
      const created: { id: string; name: string; type: string }[] = [];

      async function walk(node: any, parent?: TBAsset): Promise<TBAsset> {
        const asset = await ensureAsset(a, node.name, node.type, customerId, node.additionalInfo);
        created.push({ id: asset.id.id, name: asset.name, type: asset.type });

        if (parent) {
          await ensureRelation(
            a,
            { id: parent.id.id, entityType: 'ASSET' },
            { id: asset.id.id, entityType: 'ASSET' },
            'Contains'
          );
        } else if (parentAssetId) {
          await ensureRelation(
            a,
            { id: parentAssetId, entityType: 'ASSET' },
            { id: asset.id.id, entityType: 'ASSET' },
            'Contains'
          );
        }

        if (Array.isArray(node.children)) {
          for (const child of node.children) {
            await walk(child, asset);
          }
        }
        return asset;
      }

      const root = await walk(tree);
      const out = {
        rootId: root.id.id,
        createdOrFound: created
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(out, null, 2) }],
        structuredContent: out
      };
    }
  );
}
