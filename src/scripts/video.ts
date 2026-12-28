// Stumme Filmschleife mit Knopf zum Anhalten. Geladen wird erst, wenn sie gebraucht wird.
// Bei reduzierter Bewegung bleibt das Standbild, bis jemand auf den Knopf drückt.

export interface Film {
  /** Läuft nur, solange er zu sehen ist und niemand ihn angehalten hat */
  zeige(sichtbar: boolean): void;
}

/**
 * Browser verkleinern Filme ohne Glättung: Ist der Film viel größer als seine Fläche, fransen Buchstaben aus.
 * Deshalb die kleinste Breite, die jeden Bildpunkt füllt, und AV1, wo der Browser es kann.
 */
export function waehleFilm(quelle: string, breiten: number[], punkte: number, av1: boolean): string {
  const breite = breiten.find((b) => b >= punkte * 0.98) ?? breiten.at(-1);
  return `${quelle}-${breite}.${av1 ? 'av1' : 'h264'}.mp4`;
}

export function richteFilmEin(video: HTMLVideoElement, knopf: HTMLButtonElement): Film {
  let angehalten = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let sichtbar = false;
  const starte = () => {
    // offsetWidth: die Endgröße, auch solange die Geräte noch klein hinter dem Tor stehen
    if (!video.src) {
      const { quelle, breiten } = video.dataset;
      const av1 = video.canPlayType('video/mp4; codecs="av01.0.08M.08"') === 'probably';
      video.src = waehleFilm(quelle!, breiten!.split(',').map(Number), video.offsetWidth * devicePixelRatio, av1);
    }
    void video.play().catch(() => {});
  };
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
