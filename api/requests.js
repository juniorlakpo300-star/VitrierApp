// Devis, rendez-vous et dépannages. Envoi public ; lecture réservée à l'administrateur.
// Les coordonnées des clients sont chiffrées (AES-256-GCM) avant d'être stockées.
// Attention : changer ADMIN_PASSWORD rend les anciennes demandes illisibles.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { put, list, del } from '@vercel/blob';
import { isConfigured, guard } from './_lib.js';
import { read } from './_storage.js';

const TYPES = ['devis', 'rendez-vous', 'depannage'];
const FIELDS = { name: 80, phone: 30, email: 120, place: 160, date: 10, slot: 20, message: 2000 };
const recent = new Map(); // limite simple des envois répétés, par instance

const key = () => scryptSync(process.env.ADMIN_PASSWORD, 'vitrerie-demandes', 32);

export function seal(data) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

export function open(buffer) {
  const decipher = createDecipheriv('aes-256-gcm', key(), buffer.subarray(0, 12));
  decipher.setAuthTag(buffer.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(buffer.subarray(28)), decipher.final()]).toString('utf8'));
}

async function store(pathname, body) {
  const options = { contentType: 'application/octet-stream', addRandomSuffix: true };
  try {
    return await put(pathname, body, { ...options, access: 'private' });
  } catch (error) {
    if (!/private|public|access/i.test(error.message)) throw error;
    return await put(pathname, body, { ...options, access: 'public' }); // store public : contenu chiffré
  }
}

function tooMany(req) {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0];
  const now = Date.now();
  const times = (recent.get(ip) || []).filter(time => now - time < 600_000);
  times.push(now);
  recent.set(ip, times);
  if (recent.size > 1000) recent.clear();
  return times.length > 8;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'POST') {
      if (!isConfigured()) return res.status(503).json({ error: 'Réception non configurée.' });
      const input = req.body || {};
      if (input.website) return res.status(200).json({ ok: true }); // piège à robots
      const data = { type: input.type, createdAt: new Date().toISOString() };
      for (const [field, max] of Object.entries(FIELDS)) data[field] = String(input[field] ?? '').trim().slice(0, max);
      if (!TYPES.includes(data.type) || !data.name || data.phone.replace(/\D/g, '').length < 8 || !data.message) {
        return res.status(400).json({ error: 'Nom, téléphone et message sont nécessaires.' });
      }
      if (tooMany(req)) return res.status(429).json({ error: 'Trop d\u2019envois. Réessayez plus tard.' });
      await store(`requests/${Date.now()}`, seal(data));
      return res.status(200).json({ ok: true });
    }

    if (req.method !== 'GET' && req.method !== 'DELETE') return res.status(405).json({ error: 'Méthode non autorisée.' });
    if (!(await guard(req, res))) return;
    const blobs = [];
    let cursor;
    do {
      const page = await list({ prefix: 'requests/', limit: 1000, cursor });
      blobs.push(...page.blobs);
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    blobs.sort((a, b) => b.pathname.localeCompare(a.pathname));

    if (req.method === 'DELETE') {
      const target = blobs.find(blob => blob.pathname === req.body?.id);
      if (!target) return res.status(404).json({ error: 'Demande introuvable.' });
      await del(target.url);
      return res.status(200).json({ ok: true });
    }
    const results = await Promise.all(blobs.slice(0, 100).map(async blob => {
      try { return { id: blob.pathname, ...open((await read(blob.url)).body) }; }
      catch { return null; }
    }));
    const requests = results.filter(Boolean);
    return res.status(200).json({ requests, unreadable: results.length - requests.length, total: blobs.length });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erreur du stockage.' });
  }
}
