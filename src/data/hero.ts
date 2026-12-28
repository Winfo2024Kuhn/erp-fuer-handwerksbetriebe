// Bild auf dem Laptop hinter dem Tor. Wird im Kopf der Seite vorgeladen, deshalb steht es hier an einer Stelle.
import { aufnahme } from './aufnahmen';

const pc = aufnahme('projekt');

export const heroBild = {
  ...pc,
  sizes: '(min-aspect-ratio: 1/1) min(76vw, 118svh), (min-width: 701px) 88vw, 190vw',
};
