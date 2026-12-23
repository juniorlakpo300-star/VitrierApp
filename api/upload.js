import { guard } from './_lib.js';
import { save, isPrivate } from './_storage.js';

// Le type réel est vérifié sur les premiers octets, pas sur ce qu'annonce le navigateur.
function detect(buffer) {
  if (buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') return ['webp', 'image/webp'];
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return ['jpg', 'image/jpeg'];
  if (buffer.subarray(0, 4).toString('hex') === '89504e47') return ['png', 'image/png'];
  return null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée.' });
  if (!(await guard(req, res))) return;
  try {
    const buffer = Buffer.from(String(req.body?.data || ''), 'base64');
    const type = detect(buffer);
    if (!type || buffer.length > 3_000_000) return res.status(400).json({ error: 'Image refusée (format ou taille).' });
    const blob = await save(`images/${Date.now()}.${type[0]}`, buffer, type[1]);
    return res.status(200).json({ url: isPrivate(blob.url) ? `api/media?p=${blob.pathname}` : blob.url });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Envoi impossible.' });
  }
}
