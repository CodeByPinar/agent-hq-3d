// Mola ve dinlenme odası ile mutfak / kahve köşesi: alt katta, sıcak loft dili.
// Gül kurusu kadife kanepe, lila tub koltuklar, mermer sehpa, yün halı, ceviz ayırıcıda sarmaşıklar, kedi minderi;
// yanında krem lake dolaplı, mermer tezgâhlı mutfak, ceviz bar adası ve pirinç sarkıtlar.
import { TAVAN } from './mimari.js';
import { zeminKapla, tiklamaAlani, camDuvar, kapiTabelasi, malzeme } from './ortak.js';
import { kumas, yunHali, sarmasik, ortanca, mum, mermerSehpa, kitapYigini, tubKoltuk, pampasVazo, modernKanepe, saksiliBitki, puf } from './dekor.js';

const SICAK = 0xffcf99;

// Odaların paylaştığı sıcak loft malzemeleri
function malzemeler(K) {
  const { THREE } = K;
  return {
    gul: malzeme('gulKadife', () => kumas(K, 'velour_velvet', 3, 3, 0x8a6c74, { roughness: 0.8, envMapIntensity: 0.35 })),
    lila: malzeme('kadifeKoltuk', () => kumas(K, 'velour_velvet', 2, 2, 0xb99ad6, { roughness: 0.82, envMapIntensity: 0.3 })),
    krem: malzeme('kremKadife', () => kumas(K, 'velour_velvet', 1.5, 1.5, 0xeae1d3, { roughness: 0.85, envMapIntensity: 0.3 })),
    orgu: malzeme('orguYastik', () => kumas(K, 'wool_boucle', 1.4, 1.4, 0xf4ede2)),
    ceviz: malzeme('cevizKaplama', () => K.pbr('natural_walnut_veneer', 1.2, 0.6, { color: 0xc8a27f, roughness: 0.42, envMapIntensity: 0.6 })),
    pirinc: malzeme('pirinc', () => new THREE.MeshStandardMaterial({ color: 0xc9a05a, metalness: 1, roughness: 0.3, envMapIntensity: 0.8 })),
    lake: malzeme('kremLake', () => new THREE.MeshStandardMaterial({ color: 0xe9dfd0, roughness: 0.38, envMapIntensity: 0.45 })),
    mermer: malzeme('mermerTezgah', () => K.pbr('marble_01', 1.4, 0.6, { color: 0xfaf6f0, roughness: 0.22, envMapIntensity: 0.7 })),
    sampanya: malzeme('sampanyaCelik', () => new THREE.MeshStandardMaterial({ color: 0xcbb89a, metalness: 0.85, roughness: 0.32, envMapIntensity: 0.6 })),
    keten: malzeme('ketenAbajur', () => new THREE.MeshStandardMaterial({ color: 0xefe3cf, roughness: 0.8, side: THREE.DoubleSide, emissive: SICAK, emissiveIntensity: 0.55 })),
  };
}

// Espresso makinesi (yordamsal): şampanya çelik gövde, grup başlıkları, damlama tepsisi, üstte fincanlar
function espresso(K, grup, x, y, z, m) {
  const { yumusak, silindir, mal } = K;
  const g = new K.THREE.Group();
  g.position.set(x, y, z);
  yumusak(0.5, 0.36, 0.4, m.sampanya, 0, 0.26, -0.02, g, { r: 0.03 });
  yumusak(0.5, 0.05, 0.44, mal.siyah, 0, 0.03, 0, g, { r: 0.015 });
  yumusak(0.44, 0.02, 0.2, mal.metal, 0, 0.065, 0.11, g, { r: 0.006 });
  for (const d of [-0.12, 0.12]) {
    silindir(0.035, 0.04, 0.05, mal.siyah, d, 0.13, 0.1, g, { seg: 16 });
    silindir(0.028, 0.022, 0.05, mal.seramik, d, 0.1, 0.11, g, { seg: 16 });
  }
  silindir(0.012, 0.012, 0.16, m.sampanya, 0.23, 0.2, 0.14, g, { seg: 8, rz: 0.5 });      // buhar çubuğu
  yumusak(0.2, 0.012, 0.01, malzeme('espressoIsik', () => K.isikli(SICAK, 1.8)), 0, 0.37, 0.185, g, { r: 0.004, golge: false });
  for (let i = 0; i < 4; i++) silindir(0.03, 0.024, 0.045, mal.seramik, -0.16 + i * 0.1, 0.465, -0.08, g, { seg: 14 });
  grup.add(g);
}

// Duvar rafı: ceviz tabla, pirinç konsollar; üstünde kavanozlar, fincanlar ve küçük sarmaşık
function mutfakRafi(K, grup, x, z, gen, m, tohum) {
  const { yumusak, silindir, mal } = K;
  yumusak(gen, 0.04, 0.26, m.ceviz, x, 1.62, z, grup, { r: 0.01 });
  for (const d of [-gen / 2 + 0.15, gen / 2 - 0.15]) yumusak(0.02, 0.16, 0.2, m.pirinc, x + d, 1.53, z - 0.02, grup, { r: 0.004 });
  const r = K.rastgele(tohum);
  for (let i = 0; i < 4; i++) {
    const yuk = 0.16 + r() * 0.1, px = x - gen / 2 + 0.3 + i * 0.22;
    silindir(0.055, 0.055, yuk, mal.cam ?? mal.seramik, px, 1.64 + yuk / 2, z, grup, { seg: 18 });
    silindir(0.058, 0.058, 0.025, m.ceviz, px, 1.65 + yuk, z, grup, { seg: 18 });
  }
  for (let i = 0; i < 3; i++) silindir(0.04, 0.032, 0.075, mal.seramik, x + 0.35 + i * 0.12, 1.678, z + 0.02, grup, { seg: 14 });
  sarmasik(K, grup, x + gen / 2 - 0.2, 1.64, z, 0.55, tohum + 3);
}

function mutfakKur(K, grup, b, m) {
  const { mal, blok, yumusak, silindir, ekle, model } = K;
  const gen = b.x1 - b.x0, cx = (b.x0 + b.x1) / 2;

  // Arka tezgâh: krem lake alt dolaplar, mermer tezgâh, eviye, espresso; sağ uçta krem buzdolabı
  const tz = b.z0 + 0.5, tezgahG = gen - 1.25, tx = b.x0 + 0.25 + tezgahG / 2;
  yumusak(tezgahG, 0.86, 0.6, m.lake, tx, 0.45, tz, grup, { r: 0.012 });
  yumusak(tezgahG + 0.04, 0.04, 0.64, m.mermer, tx, 0.9, tz, grup, { r: 0.012 });
  yumusak(tezgahG, 0.08, 0.56, m.ceviz, tx, 0.04, tz - 0.02, grup, { r: 0.01 });                   // ceviz baza
  blok(tezgahG, 0.015, 0.02, malzeme('mutfakIsik', () => K.isikli(SICAK, 1.4)), tx, 0.1, tz + 0.29, grup, { golge: false, al: false });
  for (let x = b.x0 + 0.55; x < b.x0 + tezgahG; x += 0.6) yumusak(0.16, 0.012, 0.012, m.pirinc, x, 0.8, tz + 0.31, grup, { r: 0.004, golge: false });
  yumusak(0.46, 0.02, 0.36, mal.siyah, tx + tezgahG / 2 - 0.5, 0.915, tz, grup, { r: 0.008, golge: false });   // eviye
  ekle(K.onbellek('musluk', () => new K.THREE.TorusGeometry(0.09, 0.011, 8, 16, Math.PI)), m.pirinc, tx + tezgahG / 2 - 0.5, 1.06, tz - 0.2, grup, { ry: Math.PI / 2 });
  silindir(0.011, 0.011, 0.15, m.pirinc, tx + tezgahG / 2 - 0.5, 0.99, tz - 0.29, grup, { seg: 8 });
  espresso(K, grup, b.x0 + 0.75, 0.92, tz, m);
  mutfakRafi(K, grup, tx - 0.1, b.z0 + 0.14, Math.min(1.8, tezgahG - 0.6), m, 61);
  // Retro buzdolabı: yuvarlatılmış krem gövde, pirinç kulp
  yumusak(0.78, 1.95, 0.7, malzeme('buzdolabiKrem', () => new K.THREE.MeshStandardMaterial({ color: 0xe8dccb, roughness: 0.3, envMapIntensity: 0.6 })), b.x1 - 0.55, 0.975, tz, grup, { r: 0.08 });
  yumusak(0.7, 0.012, 0.012, mal.siyah, b.x1 - 0.55, 1.3, tz + 0.352, grup, { r: 0.004, golge: false });
  yumusak(0.025, 0.5, 0.03, m.pirinc, b.x1 - 0.86, 1.62, tz + 0.37, grup, { r: 0.01, golge: false });
  yumusak(0.025, 0.36, 0.03, m.pirinc, b.x1 - 0.86, 1.05, tz + 0.37, grup, { r: 0.01, golge: false });

  // Bar adası (ceviz gövde, mermer tabla), tabureler ve pirinç kubbe sarkıtlar
  // Ada sola geçit bırakacak biçimde sağa kaydırılır
  const az = b.z0 + 2.75, adaG = Math.min(1.6, gen - 1.8), ax = cx + 0.35;
  yumusak(adaG, 0.98, 0.7, m.ceviz, ax, 0.5, az, grup, { r: 0.015 });
  yumusak(adaG + 0.2, 0.05, 0.9, m.mermer, ax, 1.02, az + 0.06, grup, { r: 0.015 });
  const tabure = adaG > 1.5 ? [-0.42, 0.42] : [0];
  for (const d of tabure) model('bar_chair_round_01', ax + d, 0, az + 0.8, grup, { yukseklik: 0.74, ry: Math.PI });
  ortanca(K, grup, ax - adaG / 2 + 0.22, 1.045, az, 0.75, 63);
  const kubbe = K.onbellek('kubbeSarkit', () => new K.THREE.SphereGeometry(0.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2));
  for (const d of tabure) {
    silindir(0.005, 0.005, TAVAN - 2.36, mal.alu, ax + d, (TAVAN + 2.36) / 2, az, grup, { seg: 6, golge: false });
    ekle(kubbe, malzeme('pirincKubbe', () => new K.THREE.MeshStandardMaterial({ color: 0xc9a05a, metalness: 1, roughness: 0.3, side: K.THREE.DoubleSide, envMapIntensity: 0.8 })), ax + d, 2.22, az, grup, { golge: false });
    ekle(K.kureGeo(0.05, 12), mal.sicak, ax + d, 2.2, az, grup, { golge: false, al: false });
  }
  K.noktaIsik(SICAK, 8, 7, ax, 2.1, az, grup);
  kapiTabelasi(K, grup, { x: cx, y: 2.68, z: b.z1 - 0.05, baslik: 'Mutfak', alt: 'Z-03 · çay ve kahve', renk: '#c9a05a', gen: 1.2, aski: TAVAN - 2.85 });

  // Karakterler için: espresso ve buzdolabı önü durakları, tabureler
  return {
    duraklar: { kahve: { x: b.x0 + 0.75, z: tz + 0.92, ry: Math.PI }, su: { x: b.x1 - 0.7, z: tz + 1.0, ry: Math.PI } },
    oturma: tabure.map((d) => ({ x: ax + d, z: az + 0.78, ry: Math.PI, yuk: 0.86, tabure: true })),
  };
}

export function molaOdasiKur(K, grup, a, b) {
  const { mal, silindir, ekle, model, noktaIsik } = K;
  const cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2, yuk = TAVAN - 0.2;
  const m = malzemeler(K);

  zeminKapla(K, grup, mal.ahsapZemin, { x0: a.x0, x1: b.x1, z0: a.z0, z1: a.z1 });
  camDuvar(K, grup, 'x', a.x0, a.x1, a.z1, yuk, { merkez: cx, gen: 2.2, isik: malzeme('molaIsik', () => K.isikli(SICAK, 1.6)) });   // geniş açıklıklı ön cam

  // Mutfakla arasında alçak ceviz ayırıcı: üstünde sarkan sarmaşıklar ve pampas vazo
  const ax = a.x1 - 0.05;
  K.yumusak(0.34, 0.86, 3.2, m.ceviz, ax, 0.43, a.z0 + 2.2, grup, { r: 0.02 });
  sarmasik(K, grup, ax, 0.86, a.z0 + 1.0, 0.5, 91);
  sarmasik(K, grup, ax, 0.86, a.z0 + 3.4, 0.45, 93);
  pampasVazo(K, grup, ax, 0.86, a.z0 + 2.2, 0.85, 92);

  // Oturma grubu: yün halı, gül kurusu kadife kanepe, iki lila tub koltuk, mermer sehpa
  yunHali(K, grup, 4.4, 3.7, cx - 0.3, cz + 0.4, 0xd6c6b0, '#a58fc0', 27);
  modernKanepe(K, grup, cx - 0.3, a.z0 + 1.35, 0, m.gul, m.ceviz, [[m.orgu, -0.7, 0.12], [m.lila, 0.65, -0.1]]);
  tubKoltuk(K, grup, cx - 2.2, cz + 0.75, Math.PI / 2, m.lila, m.ceviz, m.orgu);
  tubKoltuk(K, grup, cx + 1.6, cz + 0.75, -Math.PI / 2, m.lila, m.ceviz, m.orgu);
  const sehpaY = mermerSehpa(K, grup, cx - 0.3, cz + 0.6, m.pirinc);
  ortanca(K, grup, cx - 0.3, sehpaY, cz + 0.56, 1.1, 95);
  K.yumusak(0.26, 0.012, 0.16, m.pirinc, cx - 0.12, sehpaY + 0.006, cz + 0.8, grup, { r: 0.004 });
  mum(K, grup, cx - 0.16, sehpaY + 0.012, cz + 0.8, 0.1);
  mum(K, grup, cx - 0.07, sehpaY + 0.012, cz + 0.82, 0.07);
  kitapYigini(K, grup, cx - 0.52, sehpaY, cz + 0.78, 0.4, [0xa8807a, 0xefe6d8]);
  puf(K, grup, cx - 1.25, cz + 1.95, 0.27, 0.4, m.krem);

  // Yan sehpada keten abajurlu küçük lamba; köşede ayaklı lamba
  model('side_table_01', cx + 1.45, 0, a.z0 + 1.3, grup, { yukseklik: 0.5 });
  silindir(0.06, 0.07, 0.02, m.pirinc, cx + 1.45, 0.51, a.z0 + 1.3, grup);
  silindir(0.008, 0.008, 0.26, m.pirinc, cx + 1.45, 0.64, a.z0 + 1.3, grup, { seg: 8 });
  ekle(K.onbellek('kucukAbajur', () => new K.THREE.CylinderGeometry(0.08, 0.13, 0.18, 24, 1, true)), m.keten, cx + 1.45, 0.84, a.z0 + 1.3, grup);
  K.lambaKur(grup, a.x0 + 0.6, a.z0 + 0.7);

  // Kitaplık ve saksılı bitkiler
  const raf = model('steel_frame_shelves_03', a.x0 + 1.45, 0, a.z1 - 0.62, grup, { yukseklik: 1.9, ry: Math.PI });
  if (raf) K.rafDoldur(grup, raf, Math.PI, 50, 1);
  saksiliBitki(K, grup, 'pachira_aquatica_01', a.x1 - 0.85, a.z1 - 0.8, 1.25, { r: 0.24, yuk: 0.44, ry: 2 });
  saksiliBitki(K, grup, 'calathea_orbifolia_01', a.x0 + 0.55, a.z0 + 1.55, 0.6, { r: 0.2, yuk: 0.34, renk: 0xd9cbb8 });

  // Kedinin dinlenme köşesi: krem bukle yuvarlak minder
  const yx = a.x0 + 0.85, yz = cz + 2.0;
  const bukle = malzeme('kediBukle', () => kumas(K, 'wool_boucle', 1.2, 1.2, 0xe8dccb));
  ekle(K.onbellek('yatakHalka', () => new K.THREE.TorusGeometry(0.3, 0.085, 12, 32)), bukle, yx, 0.085, yz, grup, { rx: Math.PI / 2 });
  silindir(0.29, 0.29, 0.06, malzeme('kediYatakIc', () => new K.THREE.MeshStandardMaterial({ color: 0xc9b6dd, roughness: 1 })), yx, 0.045, yz, grup, { seg: 32 });

  // Sıcak aydınlatma
  noktaIsik(SICAK, 10, 8, cx - 0.3, 2.1, cz + 0.4, grup);

  const mutfak = mutfakKur(K, grup, b, m);
  kapiTabelasi(K, grup, { x: cx, y: 2.34, z: a.z1, baslik: 'Dinlenme Odası', alt: 'Z-02', renk: '#c9a05a', gen: 1.5 });

  return {
    alan: tiklamaAlani(K, grup, { x0: a.x0, x1: b.x1, z0: a.z0, z1: a.z1 }, 2.6, 'mola'),
    // Karakterler için: kanepe minderleri ve tub koltuklar; mutfaktaki duraklar ve tabureler
    oturma: [
      { x: cx + 0.15, z: a.z0 + 1.4, ry: 0, yuk: 0.52 },
      { x: cx - 0.75, z: a.z0 + 1.4, ry: 0, yuk: 0.52 },
      { x: cx + 1.55, z: cz + 0.75, ry: -Math.PI / 2, yuk: 0.5 },
      { x: cx - 2.15, z: cz + 0.75, ry: Math.PI / 2, yuk: 0.5 },
      ...mutfak.oturma,
    ],
    duraklar: mutfak.duraklar,
    dugumler: {
      molaKapi: { x: cx, z: a.z1 + 0.7, oda: 'lobi' },
      molaIc: { x: cx + 0.9, z: a.z1 - 1.0, oda: 'mola odası' },
      molaYatak: { x: yx, y: 0.1, z: yz, oda: 'mola odası', yer: 'mola odasındaki minderi', etkinlik: ['uyu'] },
    },
    kenarlar: [['molaKapi', 'molaIc'], ['molaIc', 'molaYatak']],
  };
}
