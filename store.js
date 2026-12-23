// Lecture et écriture du contenu, partagées par le site et l'espace admin.
window.Store = (() => {
  const DRAFT_KEY = 'vitrier_content';
  const copy = value => JSON.parse(JSON.stringify(value));

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // Seules des adresses d'images inoffensives sont acceptées.
  const safeImg = url => /^(https:\/\/|images\/|api\/media\?p=images\/|data:image\/(webp|jpeg|png);base64,)/.test(url || '') ? url : 'images/hero.webp';

  // Complète un contenu partiel ou ancien avec les valeurs de départ.
  function merge(content) {
    const base = copy(window.DEFAULT_CONTENT);
    if (!content || typeof content !== 'object') return base;
    for (const key of Object.keys(base)) {
      const value = content[key];
      if (Array.isArray(base[key])) { if (Array.isArray(value)) base[key] = value; }
      else if (value && typeof value === 'object') Object.assign(base[key], value);
    }
    return base;
  }

  function readDraft() {
    try { return JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch { return null; }
  }

  // mode « online » : contenu partagé par tous (Vercel). mode « local » : ce navigateur seulement.
  async function load() {
    try {
      const response = await fetch('api/content', { cache: 'no-store' });
      if (response.status !== 404) {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (data.configured) return { mode: 'online', content: merge(data.content) };
      }
    } catch (error) {
      console.warn('Contenu en ligne indisponible', error);
      // Un serveur statique renvoie 404 (traité plus haut) ; ici le service existe mais répond mal.
      if (location.protocol.startsWith('http')) return { mode: 'error', content: merge(null) };
    }
    return { mode: 'local', content: merge(readDraft()) };
  }

  return {
    load, esc, safeImg, merge, copy,
    saveLocal: content => localStorage.setItem(DRAFT_KEY, JSON.stringify(content)),
    resetLocal: () => localStorage.removeItem(DRAFT_KEY)
  };
})();
