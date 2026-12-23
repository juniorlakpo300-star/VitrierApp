// Sert les photos d'un store privé. Seul le dossier images/ est exposé.
import { list } from '@vercel/blob';
import { read } from './_storage.js';

export default async function handler(req, res) {
  const path = String(req.query?.p || '');
  if (!/^images\/[\w-]+\.(webp|jpg|png)$/.test(path)) return res.status(404).end();
  try {
    const { blobs } = await list({ prefix: path, limit: 1 });
    if (blobs[0]?.pathname !== path) return res.status(404).end();
    const file = await read(blobs[0].url);
    res.setHeader('Content-Type', file.type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.status(200).send(file.body);
  } catch (error) {
    console.error(error);
    return res.status(500).end();
  }
}
