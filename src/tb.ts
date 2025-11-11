// src/tb.ts
import 'dotenv/config';

const TB_BASE_URL = process.env.TB_BASE_URL!;
const TB_USERNAME = process.env.TB_USERNAME!;
const TB_PASSWORD = process.env.TB_PASSWORD!;

function clean(base: string) {
  return base.replace(/\/+$/, '');
}

export async function tbLogin(baseUrl?: string) {
  const url = clean(baseUrl || TB_BASE_URL);
  const resp = await fetch(`${url}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: TB_USERNAME, password: TB_PASSWORD })
  });
  if (!resp.ok) {
    throw new Error(`TB login failed: ${resp.status} ${await resp.text()}`);
  }
  const data = await resp.json();
  return { baseUrl: url, token: data.token as string };
}

export async function tbGet<T>(auth: { baseUrl: string; token: string }, path: string): Promise<T> {
  const resp = await fetch(`${clean(auth.baseUrl)}${path}`, {
    headers: { 'X-Authorization': `Bearer ${auth.token}` }
  });
  if (!resp.ok) throw new Error(`${resp.status} ${await resp.text()}`);
  return resp.json() as Promise<T>;
}

export async function tbPost<T>(
  auth: { baseUrl: string; token: string },
  path: string,
  body: any
): Promise<T> {
  const resp = await fetch(`${clean(auth.baseUrl)}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'X-Authorization': `Bearer ${auth.token}`
    },
    body: JSON.stringify(body)
  });
  if (!resp.ok) throw new Error(`${resp.status} ${await resp.text()}`);
  return resp.json() as Promise<T>;
}
