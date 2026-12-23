// Lässt Teile eines Abschnitts nacheinander eintreten, einmal, sobald sie ins Bild kommen.
// Versteckt wird erst hier und nur, was noch unterhalb des Bildschirms liegt.

const STAFFEL_MS = 70;

if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
  // Beschnittene Teile (clip-path) sieht der Beobachter nicht, für sie zählt der umgebende Kasten
  const wartende = new Map<Element, HTMLElement[]>();

  const klein = matchMedia('(max-width: 1199px)').matches;

  const beobachter = new IntersectionObserver(
    (eintraege) => {
      let i = 0;
      for (const { isIntersecting, target } of eintraege) {
        if (!isIntersecting) continue;
        for (const el of wartende.get(target) ?? []) {
          el.style.transitionDelay = `${Math.min(i++, 5) * STAFFEL_MS}ms`;
          el.classList.remove('wartet');
          el.addEventListener('transitionend', () => el.style.removeProperty('transition-delay'), { once: true });
        }
        beobachter.unobserve(target);
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0 },
  );

  for (const el of document.querySelectorAll<HTMLElement>('[data-ein]')) {
    if (el.getBoundingClientRect().top < innerHeight) continue;
    // In der Wischreihe bewegt der Finger die Felder, da soll nicht noch Text hereinfliegen
    if (klein && el.closest('[data-bahn]') && !['stab', 'tor'].includes(el.dataset.ein ?? '')) continue;
    el.classList.add('wartet');
    const ziel = ['stab', 'tor'].includes(el.dataset.ein ?? '') ? el.parentElement! : el;
    wartende.set(ziel, [...(wartende.get(ziel) ?? []), el]);
    beobachter.observe(ziel);
  }
}
