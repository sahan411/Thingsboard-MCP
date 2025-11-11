// src/server.ts
import 'dotenv/config';
import express from 'express';
import { tbLogin, tbPost, tbGet } from './tb.js';

const app = express();
app.use(express.json());

const PORT = Number(process.env.PORT || 3333);

// 1) test login
app.post('/test/login', async (req, res) => {
  try {
    const { baseUrl } = req.body;
    const data = await tbLogin(baseUrl);
    res.json(data);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// 2) test create/get customer
app.post('/test/customer', async (req, res) => {
  try {
    const { name, baseUrl } = req.body;
    if (!name) return res.status(400).json({ error: 'name required' });

    const auth = await tbLogin(baseUrl);

    // find existing
    const list = await tbGet<{ data: any[] }>(
      auth,
      `/api/customers?pageSize=50&page=0&textSearch=${encodeURIComponent(name)}`
    );
    const existing = list.data.find(c => (c.name || '').trim() === name.trim());
    if (existing) return res.json({ existed: true, id: existing.id.id, name: existing.name });

    // create new
    const created = await tbPost<any>(auth, '/api/customer', {
      name,
      title: name
    });
    res.json({ existed: false, id: created.id.id, name: created.name });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// 3) test asset create (flat, just to prove)
app.post('/test/asset', async (req, res) => {
  try {
    const { baseUrl, name, type, customerId } = req.body;
    const auth = await tbLogin(baseUrl);

    const asset = await tbPost<any>(auth, '/api/asset', { name, type });
    if (customerId) {
      await tbPost<any>(auth, `/api/customer/${customerId}/asset/${asset.id.id}`, {});
    }
    res.json(asset);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`TB test server on http://localhost:${PORT}`);
});
