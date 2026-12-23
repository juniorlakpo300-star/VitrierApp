// Stockage Vercel Blob : fonctionne avec un store « public » comme avec un store « privé ».
import { put, get } from '@vercel/blob';

export async function save(pathname, body, contentType) {
  const options = { contentType, addRandomSuffix: true };
  try {
    return await put(pathname, body, { ...options, access: 'public' });
  } catch (error) {
    if (!/private|access/i.test(error.message)) throw error;
    return await put(pathname, body, { ...options, access: 'private' });
  }
}

export const isPrivate = url => url.includes('.private.blob.');

export async function read(url) {
  const result = await get(url, { access: isPrivate(url) ? 'private' : 'public', useCache: false });
  if (!result?.stream) throw new Error('Fichier introuvable');
  return { body: Buffer.from(await new Response(result.stream).arrayBuffer()), type: result.blob.contentType };
}
