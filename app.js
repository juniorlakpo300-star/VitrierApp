const { esc, safeImg } = Store;
let content = Store.merge(null);
let galleryItems = content.gallery;
let products = content.products;

const $ = (selector) => document.querySelector(selector);
const gallery = $('#gallery');
const productList = $('#productList');
const emptyProducts = $('#emptyProducts');
const productCount = $('#productCount');
const search = $('#search');
const categoryFilter = $('#categoryFilter');
const priceFilter = $('#priceFilter');
const aiForm = $('#aiForm');
const aiResult = $('#aiResult');
const quoteForm = $('#quoteForm');
const quoteStatus = $('#quoteStatus');
const savedQuote = $('#savedQuote');
const dialog = $('#productDialog');
const dialogContent = $('#dialogContent');

function formatFcfa(value) {
  return `${Number(value).toLocaleString('fr-FR')} FCFA`;
}

function renderGallery() {
  gallery.innerHTML = galleryItems.map(item => `
    <article class="gallery-item glass">
      <img src="${esc(safeImg(item.img))}" alt="${esc(item.title)}" loading="lazy" />
      <h3>${esc(item.title)}</h3>
    </article>`).join('');
}

function withinPrice(price, filter) {
  if (filter === 'low') return price <= 1000000;
  if (filter === 'mid') return price > 1000000 && price <= 3000000;
  if (filter === 'high') return price > 3000000;
  return true;
}

function getFilteredProducts() {
  const text = search.value.toLowerCase().trim();
  const category = categoryFilter.value;
  const priceRange = priceFilter.value;
  return products.filter(product =>
    product.name.toLowerCase().includes(text) &&
    (category === 'all' || product.category === category) &&
    withinPrice(product.price, priceRange)
  );
}

function renderProducts() {
  const filtered = getFilteredProducts();
  productCount.textContent = `${filtered.length} produit${filtered.length > 1 ? 's' : ''}`;
  emptyProducts.hidden = filtered.length !== 0;
  productList.innerHTML = filtered.map(product => `
    <article class="product-card glass">
      <img src="${esc(safeImg(product.img))}" alt="${esc(product.name)}" loading="lazy" />
      <h3>${esc(product.name)}</h3>
      <p>${esc(product.description)}</p>
      <strong>${formatFcfa(product.price)}</strong>
      <p><small>${esc(product.options)}</small></p>
      <div class="product-actions">
        <button class="btn btn-glass" type="button" data-details="${Number(product.id)}">Détails</button>
        <a href="#devis" class="btn btn-primary">Demander un devis</a>
      </div>
    </article>`).join('');
}

function openDetails(id) {
  const product = products.find(item => item.id === id);
  if (!product) return;
  dialogContent.innerHTML = `
    <img src="${esc(safeImg(product.img))}" alt="${esc(product.name)}" />
    <span class="eyebrow">${esc(product.category.replace('-', ' '))}</span>
    <h2>${esc(product.name)}</h2>
    <p>${esc(product.description)}</p>
    <p><strong>Prix indicatif :</strong> ${formatFcfa(product.price)}</p>
    <p><strong>Options :</strong> ${esc(product.options)}</p>
    <a href="#devis" class="btn btn-primary" id="dialogQuote">Demander un devis</a>
  `;
  dialog.showModal();
  $('#dialogQuote')?.addEventListener('click', () => dialog.close());
}

productList.addEventListener('click', event => {
  const button = event.target.closest('[data-details]');
  if (button) openDetails(Number(button.dataset.details));
});

[search, categoryFilter, priceFilter].forEach(el => el.addEventListener('input', renderProducts));
$('#resetFilters').addEventListener('click', () => {
  search.value = '';
  categoryFilter.value = 'all';
  priceFilter.value = 'all';
  renderProducts();
});

async function getImageInsights(file) {
  if (!file) return 'Aucune photo fournie : la recommandation repose sur vos réponses.';
  if (!file.type.startsWith('image/')) return 'Le fichier sélectionné n’est pas une image.';
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve(e.target.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = dataUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = 50; canvas.height = 50;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, 50, 50);
  const pixels = ctx.getImageData(0, 0, 50, 50).data;
  let total = 0;
  for (let i = 0; i < pixels.length; i += 4) total += (pixels[i] + pixels[i+1] + pixels[i+2]) / 3;
  const brightness = total / (pixels.length / 4);
  const orientation = img.width > img.height ? 'horizontale' : img.width < img.height ? 'verticale' : 'carrée';
  return `Photo ${orientation} détectée, luminosité ${brightness > 120 ? 'élevée' : 'modérée/faible'}.`;
}

aiForm.addEventListener('submit', async event => {
  event.preventDefault();
  const form = new FormData(aiForm);
  const budget = Number(form.get('budget'));
  const style = form.get('style');
  const space = form.get('space');
  const homeType = form.get('homeType');
  const imageFile = $('#projectImage').files[0];
  aiResult.innerHTML = '<div class="glass"><p>Analyse en cours...</p></div>';
  const insight = await getImageInsights(imageFile);

  const recommended = products.map(product => {
    let score = 0;
    if (budget >= product.price) score += 2;
    if (style === 'Minimaliste' && product.category !== 'vitrine') score += 2;
    if (style === 'Luxe' && product.price >= 2000000) score += 2;
    if (space === 'Petit' && product.category === 'fenetre') score += 2;
    if (space === 'Grand' && product.category === 'balcon') score += 2;
    if (homeType === 'Appartement' && product.category === 'garde-corps') score += 1;
    return {...product, score};
  }).sort((a,b) => b.score - a.score).slice(0,2);

  aiResult.innerHTML = `
    <article class="glass"><span class="eyebrow">ANALYSE</span><h3>Votre profil</h3><p>${homeType}, espace ${space.toLowerCase()}, style ${style.toLowerCase()}, budget ${formatFcfa(budget)}.</p><p>${insight}</p></article>
    ${recommended.map(item => `<article class="glass"><span class="eyebrow">SUGGESTION</span><h3>${esc(item.name)}</h3><p>${esc(item.description)}</p><strong>${formatFcfa(item.price)}</strong></article>`).join('')}
  `;
});

function saveQuote() {
  const quote = {
    name: $('#quoteName').value.trim(),
    phone: $('#quotePhone').value.trim(),
    email: $('#quoteEmail').value.trim(),
    message: $('#quoteMessage').value.trim(),
    createdAt: new Date().toISOString()
  };
  localStorage.setItem('vitrier_last_quote', JSON.stringify(quote));
  return quote;
}

function renderSavedQuote() {
  const raw = localStorage.getItem('vitrier_last_quote');
  if (!raw) return;
  try {
    const quote = JSON.parse(raw);
    savedQuote.hidden = false;
    savedQuote.innerHTML = `<strong>Dernière demande enregistrée</strong><p>${esc(quote.name)} • ${esc(quote.phone)}</p><small>${new Date(quote.createdAt).toLocaleString('fr-FR')}</small>`;
  } catch {
    localStorage.removeItem('vitrier_last_quote');
  }
}

const LABELS = { devis: 'Demande de devis', 'rendez-vous': 'Demande de rendez-vous', depannage: 'Demande de dépannage' };

// Envoie la demande à la boîte de réception et propose toujours WhatsApp pour prévenir tout de suite.
async function sendRequest(form, status, data) {
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  status.textContent = 'Envoi en cours…';
  let sent = false;
  try {
    const response = await fetch('api/requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    sent = response.ok;
  } catch { sent = false; }
  button.disabled = false;

  const lines = [LABELS[data.type], `Nom : ${data.name}`, `Téléphone : ${data.phone}`,
    data.place && `Quartier : ${data.place}`, data.date && `Date : ${data.date} ${data.slot || ''}`, data.message].filter(Boolean);
  const link = document.createElement('a');
  link.href = `https://wa.me/${String(content.contact.whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent(lines.join('\n'))}`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.className = 'btn btn-glass whatsapp-send';
  link.textContent = sent ? 'Prévenir aussi sur WhatsApp' : 'Envoyer par WhatsApp';
  status.replaceChildren(sent ? 'Demande envoyée. Merci ! ' : 'L’envoi n’a pas abouti. Utilisez WhatsApp : ', link);
  if (sent) form.reset();
}

quoteForm.addEventListener('submit', event => {
  event.preventDefault();
  const quote = saveQuote();
  renderSavedQuote();
  sendRequest(quoteForm, quoteStatus, { ...quote, type: 'devis' });
});

const serviceForm = $('#serviceForm');
$('#serviceDate').min = new Date().toISOString().slice(0, 10);
serviceForm.addEventListener('submit', event => {
  event.preventDefault();
  sendRequest(serviceForm, $('#serviceStatus'), Object.fromEntries(new FormData(serviceForm)));
});

$('#closeDialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});
$('.menu-btn').addEventListener('click', () => {
  const isOpen = nav.classList.toggle('open');
  $('.menu-btn').setAttribute('aria-expanded', String(isOpen));
});
document.querySelectorAll('.nav a').forEach(link => link.addEventListener('click', () => {
  nav.classList.remove('open');
  $('.menu-btn').setAttribute('aria-expanded','false');
}));
$('#year').textContent = new Date().getFullYear();

function renderContent() {
  const { hero, commitment, about, testimonials, contact } = content;
  $('[data-c="chip"]').textContent = hero.chip;
  $('.hero h1').firstChild.textContent = `${hero.titleStart} `;
  $('.hero h1 span').textContent = hero.titleAccent;
  $('.hero-lead').textContent = hero.lead;
  $('.hero-visual img').src = safeImg(hero.img);
  $('.hero-card h2').textContent = commitment.title;
  $('.hero-card ul').innerHTML = commitment.items.map(item => `<li>${esc(item)}</li>`).join('');
  $('.about-card p').textContent = about.text;
  $('.testimonials').hidden = testimonials.length === 0;
  $('.testimonials .cards').innerHTML = testimonials.map(item => `<article class="glass"><p>“${esc(item.text)}”</p><strong>${esc(item.author)}</strong></article>`).join('');
  const digits = value => String(value).replace(/\D/g, '');
  $('[data-c="whatsapp"]').href = `https://wa.me/${digits(contact.whatsapp)}`;
  $('[data-c="phone"]').href = `tel:+${digits(contact.phone)}`;
  $('[data-c="phone"] strong').textContent = contact.phone;
  $('[data-c="phone2"]').hidden = !digits(contact.phone2);
  $('[data-c="phone2"]').href = `tel:+${digits(contact.phone2)}`;
  $('[data-c="phone2"] strong').textContent = contact.phone2;
  $('[data-c="address"]').textContent = contact.address;
  $('.address').hidden = !contact.address;
  $('[data-c="email"]').hidden = !contact.email;
  $('[data-c="email"]').textContent = contact.email;
  $('[data-c="email"]').href = `mailto:${contact.email}`;
  $('[data-c="maps"]').href = /^https:\/\//.test(contact.maps) ? contact.maps : 'https://maps.google.com';
  renderGallery();
  renderProducts();
}

renderContent();
renderSavedQuote();
Store.load().then(result => {
  content = result.content;
  galleryItems = content.gallery;
  products = content.products;
  renderContent();
});
