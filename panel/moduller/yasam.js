// Ortak alanlar: alt kattaki ortak yaşam alanı ve lobi, üst kattaki galeri oturma köşesi,
// ek çalışma katlarındaki küçük salon. Sıcak loft dili: kadife kanepe ve tub koltuklar, mermer sehpa, yün halı.
import { tiklamaAlani, tabela, malzeme } from './ortak.js';
import { kumas, yunHali, ortanca, mum, mermerSehpa, kitapYigini, tubKoltuk, modernKanepe, puf, saksiliBitki } from './dekor.js';

// Ahşap oturaklı, metal ayaklı bank
function bank(K, grup, x, z, ry, boy = 1.8) {
  const g = new K.THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  K.yumusak(boy, 0.06, 0.46, K.mal.ahsapMasa, 0, 0.44, 0, g, { r: 0.02 });
  for (const d of [-boy / 2 + 0.2, boy / 2 - 0.2]) K.yumusak(0.05, 0.42, 0.4, K.mal.metal, d, 0.21, 0, g, { r: 0.012 });
  grup.add(g);
}

// Ortak alanların paylaştığı malzemeler
function malzemeler(K) {
  const { THREE } = K;
  return {
    vizon: malzeme('vizonKadife', () => kumas(K, 'velour_velvet', 3, 3, 0xa38d7c, { roughness: 0.8, envMapIntensity: 0.35 })),
    lila: malzeme('kadifeKoltuk', () => kumas(K, 'velour_velvet', 2, 2, 0xb99ad6, { roughness: 0.82, envMapIntensity: 0.3 })),
    krem: malzeme('kremKadife', () => kumas(K, 'velour_velvet', 1.5, 1.5, 0xeae1d3, { roughness: 0.85, envMapIntensity: 0.3 })),
    orgu: malzeme('orguYastik', () => kumas(K, 'wool_boucle', 1.4, 1.4, 0xf4ede2)),
    ceviz: malzeme('cevizKaplama', () => K.pbr('natural_walnut_veneer', 1.2, 0.6, { color: 0xc8a27f, roughness: 0.42, envMapIntensity: 0.6 })),
    pirinc: malzeme('pirinc', () => new THREE.MeshStandardMaterial({ color: 0xc9a05a, metalness: 1, roughness: 0.3, envMapIntensity: 0.8 })),
  };
}

// Sehpa üstü: ortanca, pirinç tepside mumlar, kitaplar
function sehpaSusle(K, grup, x, y, z, m, tohum) {
  ortanca(K, grup, x, y, z - 0.03, 1.2, tohum);
  K.yumusak(0.26, 0.012, 0.16, m.pirinc, x + 0.18, y + 0.006, z + 0.2, grup, { r: 0.004 });
  mum(K, grup, x + 0.14, y + 0.012, z + 0.2, 0.11);
  mum(K, grup, x + 0.23, y + 0.012, z + 0.22, 0.07);
  kitapYigini(K, grup, x - 0.2, y, z + 0.2, 0.3, [0x7d64a8, 0xefe6d8]);
}

// Alt kat: çift yükseklikli galeri boşluğundaki ortak yaşam alanı ve asma kat altındaki lobi
export function yasamAlaniKur(K, grup, a, lobi, yer) {
  const { model, noktaIsik } = K;
  const cx = (a.x0 + a.x1) / 2 + 0.6, cz = (a.z0 + a.z1) / 2 + 0.7;
  const m = malzemeler(K);

  // Oturma grubu: yün bukle halı üzerinde L düzende iki vizon kadife kanepe, lila tub koltuk, krem puf, mermer sehpa
  yunHali(K, grup, 5.2, 3.9, cx - 0.3, cz - 0.15, 0xc6b49b, '#8f78b0', 21);
  modernKanepe(K, grup, cx - 0.2, cz - 1.45, 0, m.vizon, m.ceviz, [[m.orgu, -0.65, 0.12], [m.lila, 0.6, -0.1]]);
  modernKanepe(K, grup, cx - 2.2, cz + 0.1, Math.PI / 2, m.vizon, m.ceviz, [[m.orgu, 0.62, -0.1]]);
  tubKoltuk(K, grup, cx + 1.9, cz + 0.2, -Math.PI / 2, m.lila, m.ceviz, m.orgu);
  puf(K, grup, cx + 0.9, cz + 1.4, 0.3, 0.42, m.krem);
  const sehpaY = mermerSehpa(K, grup, cx - 0.2, cz + 0.05, m.pirinc);
  sehpaSusle(K, grup, cx - 0.2, sehpaY, cz + 0.05, m, 31);
  model('side_table_01', cx - 2.2, 0, cz - 1.45, grup, { yukseklik: 0.5 });
  ortanca(K, grup, cx - 2.2, 0.5, cz - 1.45, 0.7, 33);
  model('potted_plant_02', a.x1 - 1.0, 0, a.z1 - 1.0, grup, { yukseklik: 1.25, ry: 4 });
  // Oturma grubunun köşelerinde saksılı büyük bitkiler
  model('potted_plant_01', cx - 2.95, 0, cz + 1.45, grup, { yukseklik: 1.7, ry: 1 });
  saksiliBitki(K, grup, 'calathea_orbifolia_01', cx + 1.95, cz - 1.45, 0.65, { r: 0.26, yuk: 0.5, ry: 2 });
  K.lambaKur(grup, cx - 2.75, cz - 1.75);
  noktaIsik(0xffd8a8, 12, 9, cx, 2.4, cz, grup);

  // Lobi: pirinç kakma zemin logosu, banklar ve bitkiler
  const lx = Math.max(lobi.x0 + 3.2, (lobi.x0 + lobi.x1) / 2), lz = (lobi.z0 + lobi.z1) / 2 + 0.3;
  const logo = tabela(K, grup, 3.4, 3.4, 512, 512, (c, G) => {
    c.strokeStyle = 'rgba(201, 160, 90, 0.95)';
    c.lineWidth = 8;
    c.beginPath();
    c.arc(G / 2, G / 2, G / 2 - 18, 0, 7);
    c.stroke();
    c.lineWidth = 3;
    c.beginPath();
    c.arc(G / 2, G / 2, G / 2 - 40, 0, 7);
    c.stroke();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#b8935a';
    c.font = '600 92px "Segoe UI", system-ui, sans-serif';
    c.letterSpacing = '14px';
    c.fillText('PINAR', G / 2, G / 2 - 40);
    c.fillStyle = '#8f74b8';
    c.font = '700 84px "Segoe UI", system-ui, sans-serif';
    c.fillText('HQ', G / 2, G / 2 + 62);
  }, 0.12);
  logo.malzeme.roughness = 0.35;
  logo.malzeme.metalness = 0.4;
  logo.nesne.rotation.x = -Math.PI / 2;
  logo.nesne.position.set(lx, 0.016, lz);
  logo.malzeme.depthWrite = false;
  bank(K, grup, lx + 2.4, lobi.z1 - 1.3, 0);
  K.bitkiKur(grup, lobi.x1 - 0.8, lobi.z0 + 0.9, 1.3, 81);
  K.bitkiKur(grup, lobi.x0 + 0.9, lobi.z1 - 1.0, 1.15, 82);
  // Kahve arabası: merdivenin yanında
  model('CoffeeCart_01', a.x1 - 0.8, 0, a.z0 + 1.7, grup, { yukseklik: 1.75, ry: -Math.PI / 2 });

  return {
    alan: tiklamaAlani(K, grup, { x0: a.x0 + 0.4, x1: a.x1, z0: a.z0 + 0.3, z1: a.z1 }, 1.6, 'yasam'),
    // Karakterler için: oturma grubundaki yerler (kanepe minderleri ve tub koltuk)
    oturma: [
      { x: cx + 0.25, z: cz - 1.4, ry: 0, yuk: 0.52 },
      { x: cx - 0.65, z: cz - 1.4, ry: 0, yuk: 0.52 },
      { x: cx - 2.15, z: cz + 0.55, ry: Math.PI / 2, yuk: 0.52 },
      { x: cx - 2.15, z: cz - 0.35, ry: Math.PI / 2, yuk: 0.52 },
      { x: cx + 1.85, z: cz + 0.2, ry: -Math.PI / 2, yuk: 0.5 },
    ],
    dugumler: {
      yasam1: { x: a.x0 + 1.2, z: a.z0 + 2.2, oda: 'yaşam alanı' },
      yasamHali: { x: cx + 0.7, z: cz + 0.3, oda: 'yaşam alanı' },
      yasamOn: { x: cx - 0.5, z: a.z1 - 0.9, oda: 'yaşam alanı' },
      gecit: { x: a.x0 + 0.9, z: a.z0 - 0.6, oda: 'lobi' },
      lobi1: { x: lx - 1.6, z: lz + 1.4, oda: 'lobi' },
      lobi2: { x: lx - 0.6, z: lobi.z0 + 1.2, oda: 'lobi' },
    },
    kenarlar: [['yasam1', 'yasamHali'], ['yasamHali', 'yasamOn'], ['yasam1', 'yasamOn'], ['yasam1', 'gecit'], ['gecit', 'lobi1'], ['lobi1', 'lobi2']],
  };
}

// Üst kat: merdiven başındaki galeri oturma köşesi
export function galeriKur(K, grup, a) {
  const { model, noktaIsik } = K;
  const cx = (a.x0 + a.x1) / 2 + 0.6, cz = (a.z0 + a.z1) / 2 - 0.3;
  const m = malzemeler(K);
  yunHali(K, grup, 3.4, 3.0, cx, cz, 0xd8cdbd, '#a995c0', 23);
  tubKoltuk(K, grup, cx - 0.85, cz - 0.35, 0.7, m.lila, m.ceviz, m.orgu);
  tubKoltuk(K, grup, cx + 0.85, cz - 0.35, -0.7, m.lila, m.ceviz, m.orgu);
  model('side_table_01', cx, 0, cz - 0.85, grup, { yukseklik: 0.5 });
  ortanca(K, grup, cx, 0.5, cz - 0.85, 0.7, 35);
  K.bitkiKur(grup, a.x1 - 0.8, a.z0 + 0.8, 1.25, 83);
  bank(K, grup, cx, a.z1 - 2.5, 0, 1.6);
  noktaIsik(0xffe0bc, 8, 8, cx, 2.3, cz, grup);
  return { alan: tiklamaAlani(K, grup, { x0: a.x0 + 0.3, x1: a.x1, z0: a.z0 + 0.2, z1: a.z1 - 1.9 }, 1.4, 'galeri') };
}

// Ek çalışma katları: sağ bölümde küçük bir salon
export function ekKatSalonuKur(K, grup, yer) {
  const { noktaIsik } = K;
  const x0 = yer.x0 + yer.BG, cx = (x0 + yer.x1) / 2, cz = yer.zKoridor;
  const m = malzemeler(K);
  yunHali(K, grup, 4.0, 3.6, cx, cz, 0xd3c6b2, '#9f8bb8', 25);
  modernKanepe(K, grup, cx, cz - 1.2, 0, m.vizon, m.ceviz, [[m.orgu, -0.6, 0.1]]);
  tubKoltuk(K, grup, cx - 1.3, cz + 0.4, Math.PI / 2, m.lila, m.ceviz, m.orgu);
  const sehpaY = mermerSehpa(K, grup, cx + 0.2, cz + 0.2, m.pirinc);
  ortanca(K, grup, cx + 0.2, sehpaY, cz + 0.17, 1.0, 37);
  K.bitkiKur(grup, yer.x1 - 0.9, yer.zArka + 0.9, 1.3, 85);
  noktaIsik(0xffe0bc, 9, 9, cx, 2.3, cz, grup);
}
