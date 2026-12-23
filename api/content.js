import { put, list, del } from '@vercel/blob';
import { isConfigured, guard } from './_lib.js';

// Chaque publication crée un nouveau fichier (pas de cache périmé) ; on garde les 10 dernières versions.
async function versions() {
  const { blobs } = await list({ prefix: 'content/', limit: 100 });
  return blobs.sort((a, b) => b.pathname.localeCompare(a.pathname));
}

function isValid(content) {
  return content && typeof content === 'object'
    && ['gallery', 'products', 'testimonials'].every(key => Array.isArray(content[key]) && content[key].length <= 200)
    && ['hero', 'commitment', 'about', 'contact'].every(key => content[key] && typeof content[key] === 'object')
    && Array.isArray(content.commitment.items)
    && content.products.every(p => p && Number.isFinite(p.id) && typeof p.name === 'string' && typeof p.category === 'string' && Number.isFinite(p.price) && p.price >= 0)
    && JSON.stringify(content).length <= 500_000;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      if (!isConfigured()) return res.status(200).json({ configured: false });
      const [latest] = await versions();
      let content = null;
      if (latest) {
        const response = await fetch(latest.url);
        if (!response.ok) throw new Error(`Lecture impossible (${response.status})`);
        content = await response.json();
      }
      return res.status(200).json({ configured: true, content });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée.' });
    if (!(await guard(req, res))) return;
    if (req.body?.verify) return res.status(200).json({ ok: true });
    const content = req.body?.content;
    if (!isValid(content)) return res.status(400).json({ error: 'Contenu invalide ou trop volumineux.' });
    await put(`content/${Date.now()}.json`, JSON.stringify(content), { access: 'public', contentType: 'application/json', addRandomSuffix: true });
    const old = (await versions()).slice(10);
    if (old.length) await del(old.map(blob => blob.url));
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erreur du stockage.' });
  }
}
