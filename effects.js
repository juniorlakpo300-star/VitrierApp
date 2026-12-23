// Effets purement visuels (apparitions, reflets). Aucune logique métier ici : voir app.js.
(() => {
  const styleOf = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'style').get;

  // Reflet qui suit la souris, y compris sur les cartes générées après coup.
  document.addEventListener('pointermove', event => {
    const panel = event.target.closest?.('.glass, .btn-glass');
    if (!panel) return;
    const box = panel.getBoundingClientRect();
    // #aiForm a un champ name="style" qui masque form.style : on lit la propriété native.
    const style = styleOf.call(panel);
    style.setProperty('--mx', `${event.clientX - box.left}px`);
    style.setProperty('--my', `${event.clientY - box.top}px`);
  }, { passive: true });

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // Inclinaison 3D des cartes sous la souris.
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      document.addEventListener('pointermove', event => {
        const card = event.target.closest?.('.gallery-item, .product-card, .contact-card, .cards article');
        if (!card) return;
        const box = card.getBoundingClientRect();
        const style = styleOf.call(card);
        style.setProperty('--ry', `${((event.clientX - box.left) / box.width - .5) * 9}deg`);
        style.setProperty('--rx', `${(.5 - (event.clientY - box.top) / box.height) * 7}deg`);
      }, { passive: true });
    }

    // Barre de progression et parallaxe des bulles au défilement.
    const bar = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'progress' }));
    bar.setAttribute('aria-hidden', 'true');
    const bubbles = [...document.querySelectorAll('.bubbles i')];
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
      bubbles.forEach((bubble, index) => bubble.style.setProperty('--shift', `${scrollY * (index % 2 ? -.08 : .12)}px`));
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Apparition en fondu montant ; les classes sont retirées ensuite pour ne pas gêner le flou ni les survols.
  const observer = new IntersectionObserver(entries => entries.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    observer.unobserve(target);
    target.classList.add('in');
    target.addEventListener('animationend', function done(event) {
      if (event.target !== target) return;
      target.classList.remove('reveal', 'in');
      target.removeEventListener('animationend', done);
    });
  }));

  document.querySelectorAll('.hero-copy, .section-head, .gallery-grid, .filters, .ai-form, .quote-form, .contact-grid, .cards, .about-card')
    .forEach(element => { element.classList.add('reveal'); observer.observe(element); });
})();
