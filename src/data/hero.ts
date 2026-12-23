// Bild auf dem Laptop hinter dem Tor. Wird im Kopf der Seite vorgeladen, deshalb steht es hier an einer Stelle.
import { url } from '../site';

const pc = url('img/projekt-nachkalkulation.webp');

export const heroBild = {
  pc,
  pcSrcset: `${url('img/projekt-nachkalkulation-1280.webp')} 1280w, ${pc} 2880w`,
  sizes: '(min-aspect-ratio: 1/1) min(76vw, 118svh), (min-width: 701px) 88vw, 190vw',
};
