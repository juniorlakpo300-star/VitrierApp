(() => {
  const $ = selector => document.querySelector(selector);
  const CATEGORIES = [['fenetre', 'Fenêtres'], ['balcon', 'Balcons'], ['vitrine', 'Vitrines'], ['garde-corps', 'Garde-corps']];
  const BUILT_IN = ['hero', 'fenetre', 'balcon', 'vitrine', 'garde-corps'].map(name => `images/${name}.webp`);
  let mode = 'local';
  let draft;
  let password = '';
  let dirty = false;
  let current = 'products';

  // Création d'éléments sans innerHTML : le contenu saisi n'est jamais interprété comme du code.
  function h(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter(Boolean));
    return node;
  }

  function status(message) { $('#saveStatus').textContent = message; }
  function changed() { dirty = true; status('Modifications non enregistrées'); }

  async function api(path, body) {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${encodeURIComponent(password)}` },
      body: JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Erreur ${response.status}`);
    return data;
  }

  // Réduit la photo à 1200 px (WebP) avant de la stocker.
  async function compress(file) {
    const bitmap = await createImageBitmap(file);
    const width = Math.min(1200, bitmap.width);
    const canvas = h('canvas', { width, height: Math.round(bitmap.height * width / bitmap.width) });
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', 0.8);
  }

  async function store(file) {
    const url = await compress(file);
    return mode === 'online' ? (await api('api/upload', { data: url.split(',')[1] })).url : url;
  }

  function photoBatch() {
    const input = h('input', { type: 'file', accept: 'image/*', multiple: true });
    input.addEventListener('change', async () => {
      const files = [...input.files];
      let added = 0;
      for (const [index, file] of files.entries()) {
        status(`Ajout de la photo ${index + 1} sur ${files.length}…`);
        try {
          draft.gallery.push({ title: 'Nouvelle réalisation', category: 'fenetre', img: await store(file) });
          added += 1;
        } catch (error) { console.warn(error); }
      }
      if (added) changed();
      render();
      status(`${added} photo(s) ajoutée(s) sur ${files.length}. ${added ? 'Donnez-leur un titre puis enregistrez.' : ''}`);
    });
    return h('label', { className: 'glass item' }, 'Ajouter plusieurs photos à la fois', input);
  }

  function field(label, object, key, { type = 'text', options } = {}) {
    let input;
    if (type === 'textarea') input = h('textarea', { rows: 3 });
    else if (options) input = h('select', {}, ...options.map(([value, text]) => h('option', { value, textContent: text })));
    else input = h('input', { type });
    if (type === 'number') Object.assign(input, { min: 0, step: 1000 });
    input.value = object[key] ?? '';
    input.addEventListener('input', () => {
      object[key] = type === 'number' ? Math.max(0, Number(input.value) || 0) : input.value;
      changed();
    });
    return h('label', { className: type === 'textarea' ? 'full' : '' }, label, input);
  }

  function imageField(object) {
    const preview = h('img', { src: Store.safeImg(object.img), alt: 'Aperçu' });
    const set = url => { object.img = url; preview.src = Store.safeImg(url); changed(); };
    const file = h('input', { type: 'file', accept: 'image/*' });
    file.addEventListener('change', async () => {
      if (!file.files[0]) return;
      try {
        status('Préparation de l’image…');
        set(await store(file.files[0]));
        status('Photo ajoutée : n’oubliez pas d’enregistrer.');
      } catch (error) {
        status(`Image non ajoutée : ${error.message || 'format non pris en charge'}`);
      }
    });
    const builtIn = h('select', {}, h('option', { value: '', textContent: 'Choisir une image fournie…' }),
      ...BUILT_IN.map(path => h('option', { value: path, textContent: path.slice(7, -5) })));
    builtIn.addEventListener('change', () => builtIn.value && set(builtIn.value));
    return h('div', { className: 'image-field full' }, preview,
      h('div', {}, h('label', {}, 'Ajouter ma photo', file), h('label', {}, 'Ou image fournie', builtIn)));
  }

  const lists = {
    products: {
      title: 'Produits', add: 'Ajouter un produit',
      create: () => ({ id: Math.max(0, ...draft.products.map(p => p.id)) + 1, name: 'Nouveau produit', category: 'fenetre', price: 0, options: '', description: '', img: BUILT_IN[0] }),
      fields: item => [imageField(item), field('Nom', item, 'name'), field('Prix (FCFA)', item, 'price', { type: 'number' }),
        field('Catégorie', item, 'category', { options: CATEGORIES }), field('Options', item, 'options'), field('Description', item, 'description', { type: 'textarea' })]
    },
    gallery: {
      title: 'Réalisations', add: 'Ajouter une réalisation',
      create: () => ({ title: 'Nouvelle réalisation', category: 'fenetre', img: BUILT_IN[0] }),
      fields: item => [imageField(item), field('Titre', item, 'title'), field('Catégorie', item, 'category', { options: CATEGORIES })]
    },
    testimonials: {
      title: 'Avis clients', add: 'Ajouter un avis',
      create: () => ({ text: '', author: '' }),
      fields: item => [field('Nom du client', item, 'author'), field('Avis (uniquement un vrai avis reçu)', item, 'text', { type: 'textarea' })]
    }
  };

  function renderList(key) {
    const config = lists[key];
    const items = draft[key];
    const move = (index, step) => { items.splice(index + step, 0, items.splice(index, 1)[0]); changed(); render(); };
    const cards = items.map((item, index) => {
      const tool = (text, action, disabled) => h('button', { type: 'button', className: 'text-btn', textContent: text, disabled, onclick: action });
      return h('article', { className: 'glass item' },
        h('div', { className: 'item-tools' },
          tool('Monter', () => move(index, -1), index === 0),
          tool('Descendre', () => move(index, 1), index === items.length - 1),
          tool('Supprimer', () => { if (confirm('Supprimer cet élément ?')) { items.splice(index, 1); changed(); render(); } })),
        h('div', { className: 'item-fields' }, ...config.fields(item)));
    });
    const add = h('button', { type: 'button', className: 'btn btn-glass add', textContent: config.add,
      onclick: () => { items.push(config.create()); changed(); render(); $('#panel article:last-of-type').scrollIntoView({ block: 'center' }); } });
    return [add, key === 'gallery' && photoBatch(), ...cards].filter(Boolean);
  }

  function group(title, ...fields) {
    return h('section', { className: 'glass item' }, h('h2', { textContent: title }), h('div', { className: 'item-fields' }, ...fields));
  }

  function renderTexts() {
    const lines = { value: draft.commitment.items.join('\n') };
    const linesField = field('Points de l’engagement (un par ligne)', lines, 'value', { type: 'textarea' });
    linesField.addEventListener('input', () => { draft.commitment.items = lines.value.split('\n').map(l => l.trim()).filter(Boolean); });
    return [
      group('Accueil', imageField(draft.hero), field('Bandeau', draft.hero, 'chip'), field('Titre', draft.hero, 'titleStart'),
        field('Fin du titre (en couleur)', draft.hero, 'titleAccent'), field('Texte de présentation', draft.hero, 'lead', { type: 'textarea' })),
      group('Notre engagement', field('Titre', draft.commitment, 'title'), linesField),
      group('À propos', field('Texte', draft.about, 'text', { type: 'textarea' }))
    ];
  }

  function renderContact() {
    return [group('Coordonnées', field('Téléphone 1', draft.contact, 'phone', { type: 'tel' }),
      field('Téléphone 2 (facultatif)', draft.contact, 'phone2', { type: 'tel' }),
      field('Numéro WhatsApp (avec indicatif, ex. 225…)', draft.contact, 'whatsapp', { type: 'tel' }),
      field('Lien Google Maps (https://…)', draft.contact, 'maps', { type: 'url' }))];
  }

  function renderBackup() {
    const download = h('button', { type: 'button', className: 'btn btn-glass', textContent: 'Télécharger une sauvegarde', onclick: () => {
      const link = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' })), download: 'vitrier-contenu.json' });
      link.click();
      URL.revokeObjectURL(link.href);
    } });
    const file = h('input', { type: 'file', accept: 'application/json,.json' });
    file.addEventListener('change', async () => {
      try {
        const data = JSON.parse(await file.files[0].text());
        if (!Array.isArray(data.products)) throw new Error();
        draft = Store.merge(data);
        changed();
        status('Sauvegarde importée : cliquez sur Enregistrer pour l’appliquer');
      } catch { status('Ce fichier n’est pas une sauvegarde valide'); }
    });
    const reset = h('button', { type: 'button', className: 'btn btn-glass', textContent: 'Revenir au contenu de départ', onclick: () => {
      if (!confirm('Remplacer tout le contenu par celui de départ ?')) return;
      draft = Store.merge(null);
      changed();
    } });
    return [group('Sauvegarde', h('div', { className: 'full backup' }, download, reset), h('label', { className: 'full' }, 'Importer une sauvegarde', file))];
  }

  const tabs = { products: 'Produits', gallery: 'Réalisations', texts: 'Textes & accueil', contact: 'Contact', testimonials: 'Avis clients', backup: 'Sauvegarde' };

  function render() {
    $('#tabs').replaceChildren(...Object.entries(tabs).map(([key, text]) => h('button', {
      type: 'button', textContent: text, className: key === current ? 'active' : '', onclick: () => { current = key; render(); }
    })));
    const view = current === 'texts' ? renderTexts() : current === 'contact' ? renderContact() : current === 'backup' ? renderBackup() : renderList(current);
    $('#panel').replaceChildren(...view);
  }

  function openEditor() {
    $('#login').hidden = true;
    $('#editor').hidden = false;
    $('#save').textContent = mode === 'online' ? 'Publier en ligne' : 'Enregistrer';
    render();
  }

  $('#save').addEventListener('click', async () => {
    const button = $('#save');
    button.disabled = true;
    try {
      if (mode === 'online') { status('Publication…'); await api('api/content', { content: draft }); }
      else Store.saveLocal(draft);
      dirty = false;
      status(mode === 'online' ? 'Publié : visible par tous les visiteurs' : 'Enregistré dans ce navigateur');
    } catch (error) {
      status(error.name === 'QuotaExceededError' ? 'Espace du navigateur plein : retirez des photos.' : `Échec : ${error.message}`);
    } finally { button.disabled = false; }
  });

  $('#login').addEventListener('submit', async event => {
    event.preventDefault();
    password = $('#password').value;
    $('#loginStatus').textContent = 'Vérification…';
    try { await api('api/content', { verify: true }); openEditor(); }
    catch (error) { $('#loginStatus').textContent = error.message; }
  });

  addEventListener('beforeunload', event => { if (dirty) event.preventDefault(); });

  Store.load().then(result => {
    ({ mode } = result);
    draft = result.content;
    const notice = $('#modeNotice');
    if (mode === 'online') { notice.textContent = 'Mode en ligne : connectez-vous pour publier.'; $('#login').hidden = false; }
    else if (mode === 'error') notice.textContent = 'Le service de contenu ne répond pas. Rechargez la page plus tard : rien n’est modifiable pour le moment.';
    else { notice.textContent = 'Mode local : vos changements sont visibles uniquement sur cet appareil et dans ce navigateur.'; openEditor(); }
  });
})();
