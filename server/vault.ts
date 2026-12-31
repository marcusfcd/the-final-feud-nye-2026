// Private party content (questions, answers, photos). In the repo it exists only as an AES-256-GCM encrypted file.
import fs from 'node:fs'; import path from 'node:path'; import { createDecipheriv, createHash } from 'node:crypto'; import { gunzipSync } from 'node:zlib';
export function openVault(): Map<string, Buffer> {
  const m = new Map<string, Buffer>(); const plain = path.resolve('server/private');
  if (fs.existsSync(path.join(plain, 'questions.json'))) { const walk = (d: string, p = '') => { for (const e of fs.readdirSync(d, { withFileTypes: true })) e.isDirectory() ? walk(path.join(d, e.name), p + e.name + '/') : m.set(p + e.name, fs.readFileSync(path.join(d, e.name))); }; walk(plain); return m; }
  const k = process.env.PRIVATE_KEY; if (!k) throw new Error('PRIVATE_KEY is not set, so the party content cannot be opened'); const b = fs.readFileSync(path.resolve('party.vault')); const d = createDecipheriv('aes-256-gcm', createHash('sha256').update(k).digest(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28));
  for (const [n, v] of Object.entries(JSON.parse(gunzipSync(Buffer.concat([d.update(b.subarray(28)), d.final()])).toString()) as Record<string, string>)) m.set(n, Buffer.from(v, 'base64')); return m;
}
