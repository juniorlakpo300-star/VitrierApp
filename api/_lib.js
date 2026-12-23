import { createHash, timingSafeEqual } from 'node:crypto';

export const hasStorage = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
export const isConfigured = () => hasStorage() && (process.env.ADMIN_PASSWORD || '').length >= 10;

const hash = value => createHash('sha256').update(value).digest();

export function isAdmin(req) {
  const given = (req.headers.authorization || '').replace(/^Bearer /, '');
  let decoded = '';
  try { decoded = decodeURIComponent(given); } catch { return false; }
  return isConfigured() && timingSafeEqual(hash(decoded), hash(process.env.ADMIN_PASSWORD));
}

export async function guard(req, res) {
  if (!isConfigured()) { res.status(503).json({ error: 'Stockage ou mot de passe non configuré.' }); return false; }
  if (!isAdmin(req)) {
    await new Promise(resolve => setTimeout(resolve, 800)); // ralentit les essais répétés
    res.status(401).json({ error: 'Mot de passe incorrect.' });
    return false;
  }
  return true;
}
