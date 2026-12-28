// Das Hoftor in three.js, Profil für Profil aus teile.ts gebaut.
// Die Torebene (z = 0) liegt pixelgenau auf dem Rechteck, das hero.ts vorgibt.
import {
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  CylinderGeometry,
  DirectionalLight,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Object3D,
  PCFShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  SpotLight,
  WebGLRenderer,
  type Material,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PFOSTEN, bandAchse, fluegelTeile, gesamtBreite, type Tormass } from './teile';

export interface Ansicht {
  breite: number;
  hoehe: number;
  /** Rechteck des Tors in der Bühne, in px */
  tor: { x: number; y: number; b: number; h: number };
}

export interface Stand {
  /** 0 zu, 1 offen */
  offen: number;
  /** 1 = Ausgangsabstand, größer = näher dran */
  naehe: number;
  /** So weit steht die Tormitte rechts von der Bühnenmitte, in px */
  versatz: number;
  mausX: number;
  mausY: number;
}

export interface Szene {
  anpassen(a: Ansicht): void;
  zeichnen(s: Stand): void;
  weg(): void;
}

const BLICKWINKEL = 35;
const OEFFNUNG = (106 * Math.PI) / 180;

/** Blech mit Kreuzkantung: vier flache Dreiecke zur Mitte hin, wie in der Abkantpresse gekreuzt */
function gekreuztesBlech(b: number, h: number, tiefe: number) {
  const [x, y] = [b / 2, h / 2];
  const ecken = [[-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0]];
  const punkte: number[] = [];
  for (const z of [tiefe, -tiefe]) {
    ecken.forEach((e, i) => {
      const n = ecken[(i + 1) % 4];
      punkte.push(...(z > 0 ? [...e, ...n] : [...n, ...e]), 0, 0, z);
    });
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(punkte, 3));
  g.computeVertexNormals();
  return g;
}

export function baueSzene(leinwand: HTMLCanvasElement, mass: Tormass, pixelMax: number): Szene {
  // Rechnet der Rechner 3D nur in Software, wirft das hier, und die gezeichneten Flügel bleiben
  const renderer = new WebGLRenderer({
    canvas: leinwand,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, pixelMax));
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const welt = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const raum = new RoomEnvironment();
  const umgebung = pmrem.fromScene(raum, 0.03).texture;
  welt.environment = umgebung;
  welt.environmentIntensity = 1.15;
  raum.dispose();
  pmrem.dispose();

  // Anthrazit beschichteter Stahl, der Drücker blank
  const stahl = new MeshPhysicalMaterial({ color: '#2f3a49', metalness: 0.55, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.4 });
  const stabStahl = new MeshStandardMaterial({ color: '#3b4859', metalness: 0.6, roughness: 0.38 });
  const blech = new MeshPhysicalMaterial({ color: '#2c3746', metalness: 0.5, roughness: 0.46, clearcoat: 0.3, clearcoatRoughness: 0.45 });
  const dunkel = new MeshStandardMaterial({ color: '#141a23', metalness: 0.6, roughness: 0.45 });
  const blank = new MeshStandardMaterial({ color: '#cbd4de', metalness: 0.95, roughness: 0.28 });
  // Der Boden selbst ist eine helle Fläche im HTML, hier liegt nur der Schatten darauf
  const boden = new ShadowMaterial({ color: '#1b2330', opacity: 0.3 });

  const geometrien: BufferGeometry[] = [];
  const merke = <T extends BufferGeometry>(g: T) => (geometrien.push(g), g);
  const kasten = (b: number, h: number, t: number, fase = 0.004) => merke(new RoundedBoxGeometry(b, h, t, 2, fase));
  const setze = (ziel: Object3D, g: BufferGeometry, m: Material, x: number, y: number, z = 0) => {
    const teil = new Mesh(g, m);
    teil.position.set(x, y, z);
    teil.castShadow = true;
    teil.receiveShadow = true;
    ziel.add(teil);
    return teil;
  };

  const fluegel = (seite: 1 | -1) => {
    const g = new Group();
    const teile = fluegelTeile(mass, seite === 1);
    const staebe = teile.filter((t) => t.art === 'stab');
    const s = staebe[0];
    const stabForm = merke(new BoxGeometry(s.b, s.h, s.t));
    const feld = new InstancedMesh(stabForm, stabStahl, staebe.length);
    const m = new Matrix4();
    // Vierkantstäbe stehen übereck, so fängt jede Kante Licht
    staebe.forEach((t, i) => feld.setMatrixAt(i, m.makeRotationY(Math.PI / 4).setPosition(seite * (t.x + t.b / 2), t.y + t.h / 2, 0)));
    feld.castShadow = true;
    g.add(feld);
    for (const t of teile) {
      const x = seite * (t.x + t.b / 2);
      const y = t.y + t.h / 2;
      if (t.art === 'rahmen') setze(g, kasten(t.b, t.h, t.t), stahl, x, y);
      else if (t.art === 'blech') setze(g, merke(gekreuztesBlech(t.b, t.h, 0.045)), blech, x, y);
      else if (t.art === 'schloss') setze(g, kasten(t.b, t.h, t.t), dunkel, x, y);
      else if (t.art === 'band') setze(g, merke(new CylinderGeometry(0.019, 0.019, t.h, 20)), dunkel, 0, y, 0.012);
      else if (t.art === 'griff') {
        const dorn = setze(g, merke(new CylinderGeometry(0.011, 0.011, 0.06, 16)), blank, seite * (t.x + t.b - 0.02), y, 0.055);
        dorn.rotation.x = Math.PI / 2;
        const druecker = setze(g, merke(new CylinderGeometry(0.011, 0.011, t.b, 16)), blank, x, y, 0.085);
        druecker.rotation.z = Math.PI / 2;
      }
    }
    g.position.x = -seite * bandAchse(mass);
    welt.add(g);
    return g;
  };
  const links = fluegel(1);
  const rechts = fluegel(-1);

  const aussen = gesamtBreite(mass) / 2 - PFOSTEN / 2;
  for (const x of [-aussen, aussen]) {
    setze(welt, kasten(PFOSTEN, mass.hoehe, PFOSTEN, 0.008), stahl, x, mass.hoehe / 2);
  }

  const flaeche = new Mesh(merke(new PlaneGeometry(24, 9)), boden);
  flaeche.rotation.x = -Math.PI / 2;
  flaeche.position.z = 4.5 - 0.08;
  flaeche.receiveShadow = true;
  welt.add(flaeche);

  // Tageslicht aus dem Hof hinter dem Tor wirft die Stäbe lang auf den Boden
  const hinten = new DirectionalLight('#ffffff', 3.2);
  hinten.position.set(1.1, 3.4, -4.2);
  hinten.target.position.set(0, 0, 1.2);
  hinten.castShadow = true;
  hinten.shadow.mapSize.set(2048, 2048);
  hinten.shadow.radius = 7;
  hinten.shadow.bias = -0.0006;
  hinten.shadow.normalBias = 0.03; // sonst Treppen an streifend beleuchteten Flügeln
  Object.assign(hinten.shadow.camera, { left: -4, right: 4, top: 3.5, bottom: -3.5, near: 0.5, far: 12 });
  // Ein Strahler von links oben, fällt nach rechts ab
  const vorn = new SpotLight('#ffffff', 120, 0, 0.62, 0.9, 2);
  vorn.position.set(-3.1, 3.9, 3.6);
  vorn.target.position.set(-0.5, 0.8, 0);
  welt.add(hinten, hinten.target, vorn, vorn.target);

  const kamera = new PerspectiveCamera(BLICKWINKEL, 1, 0.05, 40);
  let ansicht: Ansicht | null = null;
  let pxJeMeter = 1;
  let abstand = 1;
  let augen = 1;

  return {
    anpassen(a) {
      ansicht = a;
      renderer.setSize(a.breite, a.hoehe, false);
      kamera.aspect = a.breite / a.hoehe;
      pxJeMeter = a.tor.b / gesamtBreite(mass);
      abstand = a.hoehe / pxJeMeter / (2 * Math.tan((BLICKWINKEL * Math.PI) / 360));
      augen = (a.tor.y + a.tor.h - a.hoehe / 2) / pxJeMeter;
    },
    zeichnen({ offen, naehe, versatz, mausX, mausY }) {
      if (!ansicht) return;
      links.rotation.y = -OEFFNUNG * offen;
      rechts.rotation.y = OEFFNUNG * offen;
      const dx = mausX * 0.42;
      const dy = mausY * 0.16;
      kamera.position.set(dx, Math.max(0.35, augen + dy), abstand / naehe);
      // Verschobenes Objektiv: Die Torebene bleibt stehen, nur die Tiefe wandert
      const k = pxJeMeter * naehe;
      kamera.setViewOffset(ansicht.breite, ansicht.hoehe, -dx * k - versatz, (kamera.position.y - augen) * k, ansicht.breite, ansicht.hoehe);
      renderer.render(welt, kamera);
    },
    weg() {
      for (const g of geometrien) g.dispose();
      for (const m of [stahl, stabStahl, blech, dunkel, blank, boden]) m.dispose();
      umgebung.dispose();
      renderer.dispose();
    },
  };
}
