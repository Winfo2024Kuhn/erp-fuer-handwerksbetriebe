// Stumme Filmschleife mit Knopf zum Anhalten. Geladen wird erst, wenn sie gebraucht wird.
// Bei reduzierter Bewegung bleibt das Standbild, bis jemand auf den Knopf drückt.

export interface Film {
  /** Läuft nur, solange er zu sehen ist und niemand ihn angehalten hat */
  zeige(sichtbar: boolean): void;
}

export function richteFilmEin(video: HTMLVideoElement, knopf: HTMLButtonElement): Film {
  let angehalten = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let sichtbar = false;
  const starte = () => void video.play().catch(() => {});
  const beschrifte = () => (knopf.textContent = video.paused ? 'Film abspielen' : 'Film anhalten');

  knopf.hidden = false;
  beschrifte();
  video.addEventListener('play', beschrifte);
  video.addEventListener('pause', beschrifte);
  knopf.addEventListener('click', () => {
    angehalten = !video.paused;
    if (angehalten) video.pause();
    else starte();
  });

  return {
    zeige(neu) {
      if (neu === sichtbar) return;
      sichtbar = neu;
      if (!sichtbar) video.pause();
      else if (!angehalten) starte();
    },
  };
}
