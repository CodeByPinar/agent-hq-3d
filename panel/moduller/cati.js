// Çatı katı: en üst çalışma katının sağ bölümünün (oyun odası ve galerinin) üstünde teras.
//   Arka yarı: kış bahçesi — siyah çelik çerçeveli beşik çatılı sera; ortada taş çeşme, yükseltilmiş bitki tarhları,
//              terakota saksılarda zeytin ağaçları, asma sarmaşıklar, ışık zinciri, adaçayı kadife okuma köşesi.
//   Ön yarı  : yemekhane — tik ahşap döşemeli teras, ceviz pergola, büfe tezgâhı (yiyecekler, tabaklar, kahve),
//              uzun ortak masa, mermer bistro masaları, korkuluk boyunca teras barı ve bitki kasaları.
// Merdiven alt katın balkonundan çıkar; sahanlık terasın sol ön köşesine bağlanır.
import { tiklamaAlani, kapiTabelasi, malzeme } from './ortak.js';
import { kumas, tubKoltuk, ortanca, mum, sarmasik, saksiliBitki, yunHali } from './dekor.js';
import { korkulukX, korkulukZ, DOSEME } from './mimari.js';

const SICAK = 0xffd2a0;

function malzemeler(K) {
  const { THREE } = K;
  const tik = malzeme('tikDeck', () => {
    const t = K.tuvalDoku(512, 512, (c, G) => {
      const r = K.rastgele(17);
      for (let i = 0; i < 8; i++) {
        const y = i * 64;
        c.fillStyle = `hsl(${26 + r() * 6}, ${38 + r() * 10}%, ${44 + r() * 8}%)`;
        c.fillRect(0, y, G, 64);
        for (let k = 0; k < 40; k++) {
          c.strokeStyle = `rgba(70, 40, 20, ${0.08 + r() * 0.12})`;
          c.lineWidth = 1 + r() * 2;
          c.beginPath();
          const yy = y + 6 + r() * 52;
          c.moveTo(0, yy);
          c.bezierCurveTo(G * 0.3, yy + (r() - 0.5) * 8, G * 0.7, yy + (r() - 0.5) * 8, G, yy + (r() - 0.5) * 6);
          c.stroke();
        }
        c.fillStyle = 'rgba(40, 24, 12, 0.6)';
        c.fillRect(0, y, G, 3);                                  // derz
        const ek = r() * G;
        c.fillRect(ek, y, 3, 64);                                // tahta ek yeri
      }
    }).doku;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 5);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.72, envMapIntensity: 0.35 });
  });
  const terakota = malzeme('teraKarosu', () => {
    const t = K.tuvalDoku(512, 512, (c, G) => {
      const r = K.rastgele(23), n = 6, h = G / n;
      c.fillStyle = '#e8dccb';
      c.fillRect(0, 0, G, G);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        c.fillStyle = `hsl(${18 + r() * 8}, ${42 + r() * 12}%, ${56 + r() * 8}%)`;
        c.fillRect(i * h + 3, j * h + 3, h - 6, h - 6);
        c.fillStyle = 'rgba(255, 240, 220, 0.12)';
        c.fillRect(i * h + 3, j * h + 3, h - 6, (h - 6) * 0.4);
      }
    }).doku;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 4);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, envMapIntensity: 0.3 });
  });
  return {
    tik, terakota,
    celik: malzeme('seraCelik', () => new THREE.MeshStandardMaterial({ color: 0x24201d, metalness: 0.6, roughness: 0.4, envMapIntensity: 0.6 })),
    seraCam: malzeme('seraCati', () => new THREE.MeshStandardMaterial({ color: 0xe6f0ea, transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide })),
    tas: malzeme('trverten', () => new THREE.MeshStandardMaterial({ color: 0xdccdb3, roughness: 0.7, envMapIntensity: 0.3 })),
    su: malzeme('cesmeSu', () => new THREE.MeshStandardMaterial({ color: 0x6fa8a6, roughness: 0.05, metalness: 0.2, envMapIntensity: 1.2 })),
    toprak: malzeme('tarhToprak', () => new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 1 })),
    corten: malzeme('cortenKasa', () => new THREE.MeshStandardMaterial({ color: 0x8a4b2c, roughness: 0.85, metalness: 0.15 })),
    saksiT: malzeme('terakotaSaksi', () => new THREE.MeshStandardMaterial({ color: 0xb8643f, roughness: 0.85 })),
    ceviz: malzeme('cevizKaplama', () => K.pbr('natural_walnut_veneer', 1.2, 0.6, { color: 0xc8a27f, roughness: 0.42, envMapIntensity: 0.6 })),
    pirinc: malzeme('pirinc', () => new THREE.MeshStandardMaterial({ color: 0xc9a05a, metalness: 1, roughness: 0.3, envMapIntensity: 0.8 })),
    lake: malzeme('kremLake', () => new THREE.MeshStandardMaterial({ color: 0xe9dfd0, roughness: 0.38, envMapIntensity: 0.45 })),
    mermer: malzeme('mermerTezgah', () => K.pbr('marble_01', 1.4, 0.6, { color: 0xfaf6f0, roughness: 0.22, envMapIntensity: 0.7 })),
    adacayi: malzeme('adacayiKadife', () => kumas(K, 'velour_velvet', 2, 2, 0x9aa88e, { roughness: 0.82, envMapIntensity: 0.3 })),
    lila: malzeme('kadifeKoltuk', () => kumas(K, 'velour_velvet', 2, 2, 0xb99ad6, { roughness: 0.82, envMapIntensity: 0.3 })),
    orgu: malzeme('orguYastik', () => kumas(K, 'wool_boucle', 1.4, 1.4, 0xf4ede2)),
    yastiklar: [0xb99ad6, 0x9aa88e, 0xe8dccb, 0xc98f7a].map((r, i) => malzeme(`sandalyeMinder${i}`, () => kumas(K, 'velour_velvet', 1, 1, r, { roughness: 0.85, envMapIntensity: 0.3 }))),
    porselen: malzeme('porselen', () => new THREE.MeshStandardMaterial({ color: 0xfbf8f2, roughness: 0.25, envMapIntensity: 0.6 })),
  };
}

// --- Yordamsal parçalar ---

// Zeytin ağacı: terakota saksı, kıvrık gövde, gümüşi yeşil yaprak kümeleri (tek InstancedMesh)
function zeytinAgaci(K, grup, x, z, boy, tohum, m) {
  const { THREE } = K;
  const r = K.rastgele(tohum);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  K.ekle(K.onbellek('terakotaKup', () => new THREE.CylinderGeometry(0.34, 0.26, 0.55, 24)), m.saksiT, 0, 0.275, 0, g);
  K.ekle(K.onbellek('terakotaAgiz', () => new THREE.TorusGeometry(0.33, 0.035, 8, 24)), m.saksiT, 0, 0.55, 0, g, { rx: Math.PI / 2 });
  K.silindir(0.31, 0.31, 0.02, m.toprak, 0, 0.53, 0, g);
  const govde = malzeme('zeytinGovde', () => new THREE.MeshStandardMaterial({ color: 0x6b5a48, roughness: 0.95 }));
  // Gövde: üç parçalı kıvrık silindirler
  let px = 0, py = 0.54, pz = 0;
  const uclar = [];
  for (let i = 0; i < 3; i++) {
    const uz = (boy - 0.9) / 3, ax = (r() - 0.5) * 0.5, az = (r() - 0.5) * 0.5;
    const p = K.silindir(0.06 - i * 0.012, 0.075 - i * 0.012, uz, govde, px + Math.sin(ax) * uz / 2, py + uz / 2, pz + Math.sin(az) * uz / 2, g, { seg: 8 });
    p.rotation.set(az, 0, -ax);
    px += Math.sin(ax) * uz; py += uz * Math.cos(ax) * 0.98; pz += Math.sin(az) * uz;
    if (i > 0) uclar.push([px, py, pz]);
  }
  uclar.push([px, py, pz]);
  // Yaprak kümeleri
  const yaprak = K.onbellek('zeytinYaprak', () => new THREE.SphereGeometry(0.045, 5, 3));
  const adet = 260, im = new THREE.InstancedMesh(yaprak, malzeme('zeytinYaprakMal', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 })), adet);
  const o = new THREE.Object3D(), renk = new THREE.Color();
  for (let i = 0; i < adet; i++) {
    const [ux, uy, uz] = uclar[i % uclar.length];
    const rr = 0.28 + r() * 0.3, a = r() * Math.PI * 2, b = (r() - 0.35) * Math.PI * 0.8;
    o.position.set(ux + Math.cos(a) * Math.cos(b) * rr, uy + 0.12 + Math.sin(b) * rr * 0.7, uz + Math.sin(a) * Math.cos(b) * rr);
    o.rotation.set(r() * 3, r() * 3, r() * 3);
    o.scale.set(1.6, 0.35, 0.7);
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, renk.setHSL(0.24 + r() * 0.06, 0.18 + r() * 0.12, 0.32 + r() * 0.14));
  }
  im.castShadow = true;
  g.add(im);
  grup.add(g);
}

// Taş çeşme: iki kademeli travertin havuz, su yüzeyi, ortada fıskiye
function cesme(K, grup, x, z, m) {
  const { THREE } = K;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const havuz = K.onbellek('cesmeHavuz', () => new THREE.LatheGeometry([[0, 0], [0.78, 0], [0.82, 0.05], [0.82, 0.42], [0.74, 0.46], [0.7, 0.36], [0, 0.36]].map(([a, b]) => new THREE.Vector2(a, b)), 40));
  K.ekle(havuz, m.tas, 0, 0, 0, g);
  K.ekle(K.onbellek('cesmeSuDisk', () => new THREE.CircleGeometry(0.7, 40)), m.su, 0, 0.385, 0, g, { rx: -Math.PI / 2, golge: false });
  K.silindir(0.12, 0.16, 0.5, m.tas, 0, 0.62, 0, g, { seg: 20 });
  const ust = K.onbellek('cesmeUst', () => new THREE.LatheGeometry([[0, 0], [0.32, 0.02], [0.36, 0.12], [0.33, 0.14], [0, 0.08]].map(([a, b]) => new THREE.Vector2(a, b)), 32));
  K.ekle(ust, m.tas, 0, 0.86, 0, g);
  K.ekle(K.onbellek('cesmeUstSu', () => new THREE.CircleGeometry(0.31, 32)), m.su, 0, 0.99, 0, g, { rx: -Math.PI / 2, golge: false });
  K.silindir(0.025, 0.035, 0.22, m.pirinc, 0, 1.06, 0, g, { seg: 10 });
  // Damlayan su perdesi (yarı saydam halka)
  const perde = new THREE.Mesh(K.onbellek('suPerde', () => new THREE.CylinderGeometry(0.34, 0.42, 0.5, 32, 1, true)),
    malzeme('suPerdeMal', () => new THREE.MeshStandardMaterial({ color: 0xbfe3e0, transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide })));
  perde.position.y = 0.62;
  g.add(perde);
  grup.add(g);
}

// Yükseltilmiş bitki tarhı (corten kasa) ve içinde bitkiler
function tarh(K, grup, x, z, gen, der, m, tohum, eksenZ = false) {
  const r = K.rastgele(tohum);
  const [gx, gz] = eksenZ ? [der, gen] : [gen, der];
  K.yumusak(gx, 0.46, gz, m.corten, x, 0.23, z, grup, { r: 0.01 });
  K.blok(gx - 0.08, 0.02, gz - 0.08, m.toprak, x, 0.455, z, grup, { golge: false });
  const adet = Math.max(2, Math.round(gen / 0.55));
  for (let i = 0; i < adet; i++) {
    const t = (i + 0.5) / adet - 0.5, px = x + (eksenZ ? 0 : t * gen), pz = z + (eksenZ ? t * gen : 0);
    const tur = (i + tohum) % 4;
    if (tur === 0) K.bitkiKur(grup, px, pz, 0.7 + r() * 0.3, tohum + i, 0.36);
    else if (tur === 1) ortanca(K, grup, px, 0.46, pz, 1.0 + r() * 0.3, tohum + i);
    else if (tur === 2) K.model('calathea_orbifolia_01', px, 0.46, pz, grup, { yukseklik: 0.55 + r() * 0.2, ry: r() * 6 });
    else K.bitkiKur(grup, px, pz, 0.85 + r() * 0.3, tohum + i * 3, 0.36);
  }
}

// Ceviz bistro sandalye: dört ince ayak, renkli kadife minder, kavisli sırt (yerel +z yönüne bakar)
function sandalye(K, grup, x, z, ry, m, renk) {
  const { THREE } = K;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  for (const [ax, az] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) K.silindir(0.016, 0.02, 0.44, m.ceviz, ax, 0.22, az, g, { seg: 8 });
  K.yumusak(0.46, 0.04, 0.44, m.ceviz, 0, 0.43, 0, g, { r: 0.015 });
  K.yumusak(0.42, 0.05, 0.4, m.yastiklar[renk % m.yastiklar.length], 0, 0.475, 0.01, g, { r: 0.02 });
  for (const ax of [-0.19, 0.19]) K.silindir(0.014, 0.014, 0.36, m.ceviz, ax, 0.63, -0.2, g, { seg: 6 });
  const sirt = K.onbellek('bistroSirt', () => new THREE.CylinderGeometry(0.3, 0.3, 0.12, 20, 1, true, Math.PI - 0.7, 1.4));
  K.ekle(sirt, m.ceviz, 0, 0.78, 0.07, g);
  grup.add(g);
}

// Tabak, bardak ve çatal bıçak takımı (masa yüzeyinde)
function servis(K, grup, x, y, z, m) {
  K.silindir(0.12, 0.1, 0.015, m.porselen, x, y + 0.008, z, grup, { seg: 24, golge: false });
  K.silindir(0.08, 0.07, 0.012, m.porselen, x, y + 0.02, z, grup, { seg: 20, golge: false });
  K.silindir(0.03, 0.026, 0.11, K.mal.cam, x + 0.15, y + 0.055, z - 0.08, grup, { seg: 12, golge: false });
}

// Büfe tezgâhı: krem lake gövde, mermer tezgâh, yiyecek kapları, tabak yığınları, meyve kâsesi, kahve semaveri
function bufe(K, grup, x, z0, z1, m) {
  const { THREE } = K;
  const boy = z1 - z0, zm = (z0 + z1) / 2;
  K.yumusak(0.62, 0.9, boy, m.lake, x, 0.45, zm, grup, { r: 0.012 });
  K.yumusak(0.68, 0.04, boy + 0.04, m.mermer, x, 0.92, zm, grup, { r: 0.01 });
  K.yumusak(0.56, 0.06, boy - 0.04, m.ceviz, x, 0.03, zm, grup, { r: 0.01 });
  K.blok(0.015, 0.02, boy - 0.1, malzeme('bufeIsik', () => K.isikli(SICAK, 1.3)), x + 0.31, 0.09, zm, grup, { golge: false, al: false });
  const yemekler = [0x7fae5a, 0xf0e2c0, 0xb8452f, 0xe8b04a, 0x9a6a3e];
  const celik = malzeme('bufeCelik', () => new THREE.MeshStandardMaterial({ color: 0xd8d4cc, metalness: 0.9, roughness: 0.25 }));
  yemekler.forEach((renk, i) => {
    const zz = z0 + 0.55 + i * 0.5;
    if (zz > z1 - 0.9) return;
    K.yumusak(0.34, 0.06, 0.4, celik, x, 0.97, zz, grup, { r: 0.008 });
    K.yumusak(0.3, 0.02, 0.36, malzeme(`yemek${renk}`, () => new THREE.MeshStandardMaterial({ color: renk, roughness: 0.8 })), x, 1.0, zz, grup, { r: 0.008, golge: false });
  });
  // Hapşırık camı
  K.camPanel(2.6, 0.34, x - 0.04, 1.18, z0 + 1.6, grup, Math.PI / 2);
  K.blok(0.03, 0.02, 2.62, K.mal.alu, x - 0.04, 1.36, z0 + 1.6, grup, { golge: false });
  // Tabak yığınları, meyve kâsesi, ekmek sepeti, semaver
  for (let i = 0; i < 2; i++) for (let k = 0; k < 6; k++) K.silindir(0.12, 0.11, 0.012, m.porselen, x + 0.08, 0.95 + k * 0.013, z1 - 0.8 + i * 0.28, grup, { seg: 24, golge: false });
  const kase = K.onbellek('meyveKase', () => new THREE.SphereGeometry(0.17, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2));
  K.ekle(kase, m.porselen, x - 0.05, 1.11, z1 - 0.28, grup, { golge: false });
  const r = K.rastgele(5);
  for (let i = 0; i < 9; i++) {
    const renk = [0xf08a24, 0xd9302c, 0xf2c94c, 0x8bbf4a][i % 4];
    K.ekle(K.kureGeo(0.045, 10), malzeme(`meyve${renk}`, () => new THREE.MeshStandardMaterial({ color: renk, roughness: 0.45 })), x - 0.05 + (r() - 0.5) * 0.18, 1.0 + r() * 0.06, z1 - 0.28 + (r() - 0.5) * 0.18, grup, { golge: false });
  }
  K.model('wicker_basket_01', x + 0.05, 0.94, z0 + 3.05, grup, { yukseklik: 0.16 });
  K.silindir(0.11, 0.12, 0.42, m.pirinc, x - 0.1, 1.15, z0 + 0.15, grup, { seg: 20 });
  K.silindir(0.05, 0.11, 0.08, m.pirinc, x - 0.1, 1.4, z0 + 0.15, grup, { seg: 20 });
  for (let k = 0; k < 4; k++) K.silindir(0.035, 0.03, 0.07, m.porselen, x + 0.15, 0.975, z0 + 0.12 + k * 0.09, grup, { seg: 12, golge: false });
}

// Pirinç kubbe sarkıt (pergola kirişinden sarkar)
function sarkit(K, grup, x, y, z, boy, m) {
  const kubbe = K.onbellek('kubbeSarkit', () => new K.THREE.SphereGeometry(0.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2));
  K.silindir(0.005, 0.005, boy, K.mal.alu, x, y - boy / 2, z, grup, { seg: 6, golge: false });
  K.ekle(kubbe, malzeme('pirincKubbe', () => new K.THREE.MeshStandardMaterial({ color: 0xc9a05a, metalness: 1, roughness: 0.3, side: K.THREE.DoubleSide, envMapIntensity: 0.8 })), x, y - boy - 0.13, z, grup, { golge: false });
  K.ekle(K.kureGeo(0.05, 12), K.mal.sicak, x, y - boy - 0.15, z, grup, { golge: false, al: false });
}

// Işık zinciri: iki nokta arasında sarkan kablo boyunca küçük sıcak ampuller (tek InstancedMesh)
function isikZinciri(K, grup, a, b, sarkma, adet) {
  const { THREE } = K;
  const im = new THREE.InstancedMesh(K.kureGeo(0.028, 8), K.mal.sicak, adet);
  const o = new THREE.Object3D();
  for (let i = 0; i < adet; i++) {
    const t = (i + 0.5) / adet;
    o.position.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sarkma * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t);
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
  }
  grup.add(im);
}

// --- Kış bahçesi ---
function kisBahcesiKur(K, grup, s, m) {
  const { THREE, blok } = K;
  const x0 = s.x0 + 0.25, x1 = s.x1 - 0.25, z0 = s.z0 + 0.25, z1 = s.zAyrim - 0.2;
  const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, gen = x1 - x0, der = z1 - z0;
  const duvar = 2.45, mahya = 3.45, kapiG = 1.4;

  blok(gen, 0.012, der, m.terakota, xm, 0.006, zm, grup, { golge: false });

  // Cam duvarlar: siyah çelik kayıtlı; ön yüzde çift kanatlı açıklık
  const camDuvar = (xa, xb, z, ry = 0) => {
    const p = new THREE.Group();
    if (ry) { p.position.set(z, 0, 0); p.rotation.y = ry; } else p.position.set(0, 0, z);
    const L = xb - xa, orta = (xa + xb) / 2;
    K.camPanel(L, duvar - 0.1, orta, duvar / 2, 0, p);
    blok(L, 0.06, 0.06, m.celik, orta, 0.03, 0, p, { golge: false });
    blok(L, 0.06, 0.06, m.celik, orta, duvar, 0, p);
    blok(L, 0.03, 0.04, m.celik, orta, 0.95, 0, p, { golge: false });            // ara kayıt
    const n = Math.max(1, Math.round(L / 0.85));
    for (let i = 0; i <= n; i++) blok(0.04, duvar, 0.05, m.celik, xa + (L * i) / n, duvar / 2, 0, p, { golge: false });
    grup.add(p);
  };
  camDuvar(x0, x1, z0);
  camDuvar(-z1, -z0, x0, Math.PI / 2);                         // sol (yerel x = −z)
  camDuvar(-z1, -z0, x1, Math.PI / 2);                         // sağ
  camDuvar(x0, xm - kapiG / 2, z1);
  camDuvar(xm + kapiG / 2, x1, z1);
  blok(kapiG, 0.08, 0.06, m.celik, xm, 2.16, z1, grup, { golge: false });
  K.camPanel(kapiG, duvar - 2.2, xm, 2.2 + (duvar - 2.2) / 2, z1, grup);

  // Beşik cam çatı: mahya z boyunca; çelik mertekler, mahya ve saçak kirişleri, saydam cam
  const yari = gen / 2, egim = Math.atan2(mahya - duvar, yari), boy = Math.hypot(yari, mahya - duvar);
  blok(0.08, 0.1, der + 0.1, m.celik, xm, mahya, zm, grup);
  for (const sx of [-1, 1]) {
    blok(0.08, 0.08, der + 0.1, m.celik, xm + sx * yari, duvar + 0.04, zm, grup);
    const cam = new THREE.Mesh(new THREE.PlaneGeometry(boy, der), m.seraCam);
    cam.rotation.set(-Math.PI / 2, 0, 0);
    const tut = new THREE.Group();
    tut.position.set(xm + sx * yari / 2, (duvar + mahya) / 2 + 0.03, zm);
    tut.rotation.z = sx * -egim;
    tut.add(cam);
    cam.renderOrder = 2;
    grup.add(tut);
    for (let z = z0; z <= z1 + 0.01; z += der / 7) blok(boy, 0.05, 0.04, m.celik, xm + sx * yari / 2, (duvar + mahya) / 2 + 0.02, z, grup, { rz: sx * -egim, golge: false });
  }
  // Üçgen alınlıklar (ön ve arka)
  for (const z of [z0, z1]) {
    const sk = new THREE.Shape();
    sk.moveTo(-yari, 0); sk.lineTo(yari, 0); sk.lineTo(0, mahya - duvar); sk.closePath();
    const al = K.ekle(new THREE.ShapeGeometry(sk), K.mal.cam, xm, duvar, z, grup, { golge: false, al: false });
    al.renderOrder = 2;
  }

  // Ortada çeşme; çevresinde taş yol halkası
  const cx = xm, cz = zm + 0.1;
  K.ekle(K.onbellek('cesmeYol', () => new THREE.RingGeometry(0.86, 1.35, 48)), m.tas, cx, 0.014, cz, grup, { rx: -Math.PI / 2, golge: false });
  cesme(K, grup, cx, cz, m);

  // Yükseltilmiş tarhlar: arka duvar boyunca ve sol duvar boyunca
  tarh(K, grup, xm, z0 + 0.45, gen - 2.4, 0.6, m, 41);
  tarh(K, grup, x0 + 0.42, zm + 0.2, der - 2.6, 0.6, m, 47, true);
  // Zeytin ağaçları: köşelerde
  zeytinAgaci(K, grup, x0 + 0.6, z0 + 0.6, 2.25, 51, m);
  zeytinAgaci(K, grup, x1 - 0.6, z0 + 0.6, 2.3, 53, m);
  zeytinAgaci(K, grup, x1 - 0.6, z1 - 0.65, 2.1, 55, m);
  saksiliBitki(K, grup, 'pachira_aquatica_01', x0 + 0.55, z1 - 0.55, 1.35, { r: 0.24, yuk: 0.46, renk: 0xb8643f });

  // Okuma köşesi: adaçayı kadife tub koltuklar, mermer sehpa, yün halı
  const ox = x1 - 1.35, oz = zm + 0.1;
  yunHali(K, grup, 1.7, 2.3, ox, oz, 0xe3d7c3, '#9aa88e', 33);
  tubKoltuk(K, grup, ox + 0.1, oz - 0.62, -Math.PI / 2 - 0.35, m.adacayi, m.ceviz, m.orgu);
  tubKoltuk(K, grup, ox + 0.1, oz + 0.62, -Math.PI / 2 + 0.35, m.adacayi, m.ceviz, m.orgu);
  K.silindir(0.24, 0.24, 0.03, m.mermer, ox - 0.35, 0.47, oz, grup, { seg: 28 });
  K.silindir(0.03, 0.03, 0.45, m.pirinc, ox - 0.35, 0.235, oz, grup, { seg: 10 });
  K.silindir(0.16, 0.18, 0.015, m.pirinc, ox - 0.35, 0.008, oz, grup, { seg: 24 });
  mum(K, grup, ox - 0.3, 0.485, oz + 0.05, 0.09);
  // Bank: sol tarhın önünde, çeşmeye dönük
  K.yumusak(0.42, 0.05, 1.5, m.ceviz, x0 + 1.2, 0.44, zm + 0.2, grup, { r: 0.015 });
  for (const dz of [-0.6, 0.6]) K.yumusak(0.38, 0.42, 0.05, m.celik, x0 + 1.2, 0.21, zm + 0.2 + dz, grup, { r: 0.01 });
  K.yumusak(0.36, 0.05, 1.4, m.yastiklar[2], x0 + 1.2, 0.49, zm + 0.2, grup, { r: 0.02 });

  // Asma sarmaşıklar ve ışık zinciri
  for (const [px, pz] of [[xm - 1.3, z0 + 1.5], [xm + 1.3, z0 + 1.5], [xm - 1.3, z1 - 1.4], [xm + 1.3, z1 - 1.4]]) {
    K.silindir(0.004, 0.004, 0.5, K.mal.alu, px, 2.85, pz, grup, { seg: 4, golge: false });
    sarmasik(K, grup, px, 2.5, pz, 0.7, Math.round(px * 7 + pz * 3));
  }
  isikZinciri(K, grup, [x0 + 0.2, duvar - 0.05, z0 + 1.2], [xm, mahya - 0.25, z0 + 1.2], 0.12, 14);
  isikZinciri(K, grup, [xm, mahya - 0.25, z0 + 1.2], [x1 - 0.2, duvar - 0.05, z0 + 1.2], 0.12, 14);
  isikZinciri(K, grup, [x0 + 0.2, duvar - 0.05, z1 - 1.2], [xm, mahya - 0.25, z1 - 1.2], 0.12, 14);
  isikZinciri(K, grup, [xm, mahya - 0.25, z1 - 1.2], [x1 - 0.2, duvar - 0.05, z1 - 1.2], 0.12, 14);
  isikZinciri(K, grup, [xm, mahya - 0.22, z0 + 0.3], [xm, mahya - 0.22, z1 - 0.3], 0.18, 26);

  K.noktaIsik(0xfff0d8, 7, 9, xm, 2.6, zm, grup);
  kapiTabelasi(K, grup, { x: xm, y: 2.33, z: z1 + 0.04, baslik: 'Kış Bahçesi', alt: 'Ç-01 · sera', renk: '#7d9a6e', gen: 1.4 });

  return {
    sinir: { x0, x1, z0, z1 },
    oturma: [
      { x: ox + 0.08, z: oz - 0.6, ry: -Math.PI / 2 - 0.35, yuk: 0.5 },
      { x: ox + 0.08, z: oz + 0.6, ry: -Math.PI / 2 + 0.35, yuk: 0.5 },
      { x: x0 + 1.22, z: zm - 0.25, ry: Math.PI / 2, yuk: 0.5 },
      { x: x0 + 1.22, z: zm + 0.65, ry: Math.PI / 2, yuk: 0.5 },
    ],
  };
}

// --- Yemekhane (teras) ---
function yemekhaneKur(K, grup, s, m) {
  const { THREE, blok } = K;
  const x0 = s.x0 + 0.15, x1 = s.x1 - 0.15, z0 = s.zAyrim + 0.05, z1 = s.z1 - 0.12;
  const xm = (x0 + x1) / 2;

  // Büfe duvarı: sol kenarda ceviz çıtalı panel; önünde büfe tezgâhı
  const bz0 = z0 + 0.45, bz1 = z0 + 4.6;
  blok(0.1, 2.4, bz1 - bz0 + 0.5, m.lake, x0 + 0.05, 1.2, (bz0 + bz1) / 2, grup);
  for (let z = bz0 - 0.2; z <= bz1 + 0.2; z += 0.11) blok(0.03, 2.3, 0.06, m.ceviz, x0 + 0.115, 1.2, z, grup, { golge: false });
  blok(0.02, 0.025, bz1 - bz0 + 0.4, malzeme('bufeLed', () => K.isikli(SICAK, 1.6)), x0 + 0.14, 2.38, (bz0 + bz1) / 2, grup, { golge: false, al: false });
  bufe(K, grup, x0 + 0.5, bz0, bz1, m);
  const yazi = K.tuvalDoku(768, 160, (c, G, Y) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#c9a05a';
    c.font = '600 84px "Segoe UI", system-ui, sans-serif';
    c.letterSpacing = '22px';
    c.fillText('YEMEKHANE', G / 2, Y / 2);
  });
  K.atilacak.push(yazi.doku);
  const levha = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.4), new THREE.MeshStandardMaterial({ map: yazi.doku, transparent: true, emissive: 0xffffff, emissiveMap: yazi.doku, emissiveIntensity: 0.5, roughness: 0.6 }));
  levha.position.set(x0 + 0.135, 1.95, (bz0 + bz1) / 2);
  levha.rotation.y = Math.PI / 2;
  grup.add(levha);

  // Pergola: dört çelik dikme, ceviz kirişler, sık lameller
  const px0 = x0 + 1.25, px1 = x1 - 0.1, pz0 = z0 + 0.3, pz1 = z1 - 0.9, ph = 2.75;
  for (const [x, z] of [[px0, pz0], [px1, pz0], [px0, pz1], [px1, pz1]]) blok(0.1, ph, 0.1, m.celik, x, ph / 2, z, grup);
  for (const z of [pz0, pz1]) blok(px1 - px0 + 0.3, 0.16, 0.1, m.ceviz, (px0 + px1) / 2, ph + 0.04, z, grup);
  for (const x of [px0, px1]) blok(0.1, 0.16, pz1 - pz0 + 0.3, m.ceviz, x, ph + 0.04, (pz0 + pz1) / 2, grup);
  for (let x = px0 + 0.35; x < px1 - 0.1; x += 0.42) blok(0.05, 0.1, pz1 - pz0 + 0.25, m.ceviz, x, ph + 0.17, (pz0 + pz1) / 2, grup, { golge: false });

  // Uzun ortak masa (8 kişilik): ceviz tabla, siyah çelik ayaklar; masa üstü servis, çiçekler ve mumlar
  const tx = xm + 0.55, tz = z0 + 2.3, tg = 2.9;
  K.yumusak(tg, 0.05, 0.95, m.ceviz, tx, 0.75, tz, grup, { r: 0.015 });
  for (const sx of [-1, 1]) {
    K.yumusak(0.06, 0.72, 0.8, m.celik, tx + sx * (tg / 2 - 0.25), 0.36, tz, grup, { r: 0.01 });
  }
  const masaSandalye = [];
  [-1.05, -0.35, 0.35, 1.05].forEach((dx, i) => {
    for (const sz of [-1, 1]) {
      const x = tx + dx, z = tz + sz * 0.72;
      sandalye(K, grup, x, z, sz > 0 ? Math.PI : 0, m, i + (sz > 0 ? 2 : 0));
      servis(K, grup, x, 0.775, tz + sz * 0.28, m);
      masaSandalye.push({ x, z: z - sz * 0.04, ry: sz > 0 ? Math.PI : 0, yuk: 0.48 });
    }
  });
  ortanca(K, grup, tx - 0.3, 0.775, tz, 0.8, 61);
  ortanca(K, grup, tx + 0.45, 0.775, tz, 0.7, 62);
  mum(K, grup, tx + 0.05, 0.775, tz + 0.04, 0.1);
  mum(K, grup, tx + 0.15, 0.775, tz - 0.05, 0.07);
  for (const dx of [-0.8, 0, 0.8]) sarkit(K, grup, tx + dx, ph, tz, 0.55, m);

  // Mermer bistro masaları: ikişer sandalye
  const bistro = [];
  for (const [bx, bz] of [[xm - 0.55, z0 + 4.55], [xm + 1.75, z0 + 4.55]]) {
    K.silindir(0.4, 0.4, 0.03, m.mermer, bx, 0.74, bz, grup, { seg: 32 });
    K.silindir(0.03, 0.04, 0.72, m.celik, bx, 0.36, bz, grup, { seg: 12 });
    K.silindir(0.2, 0.22, 0.02, m.celik, bx, 0.01, bz, grup, { seg: 24 });
    for (const sx of [-1, 1]) {
      const x = bx + sx * 0.62;
      sandalye(K, grup, x, bz, sx > 0 ? -Math.PI / 2 : Math.PI / 2, m, sx > 0 ? 1 : 3);
      servis(K, grup, bx + sx * 0.2, 0.755, bz, m);
      bistro.push({ x: x - sx * 0.04, z: bz, ry: sx > 0 ? -Math.PI / 2 : Math.PI / 2, yuk: 0.48 });
    }
    ortanca(K, grup, bx, 0.755, bz, 0.5, Math.round(bx * 10));
    sarkit(K, grup, bx, ph, bz, 0.7, m);
  }

  // Teras barı: ön korkuluk boyunca ceviz tezgâh ve üç tabure (manzaraya dönük)
  const barZ = z1 - 0.42, barX0 = x0 + 2.3, barX1 = x1 - 0.35;
  K.yumusak(barX1 - barX0, 0.05, 0.36, m.ceviz, (barX0 + barX1) / 2, 1.04, barZ, grup, { r: 0.012 });
  for (const x of [barX0 + 0.15, barX1 - 0.15]) K.yumusak(0.05, 1.02, 0.3, m.celik, x, 0.51, barZ, grup, { r: 0.01 });
  const tabureler = [];
  [0.25, 0.5, 0.75].forEach((t) => {
    const x = barX0 + (barX1 - barX0) * t;
    K.model('bar_chair_round_01', x, 0, barZ - 0.5, grup, { yukseklik: 0.74, ry: 0 });
    tabureler.push({ x, z: barZ - 0.48, ry: 0, yuk: 0.86, tabure: true });
  });
  // Bitki kasaları: sağ kenar boyunca ve sol ön köşede (sahanlığın yanında)
  for (const z of [z0 + 1.2, z0 + 3.4]) {
    K.yumusak(0.5, 0.55, 0.9, m.corten, x1 - 0.3, 0.275, z, grup, { r: 0.01 });
    K.blok(0.42, 0.02, 0.82, m.toprak, x1 - 0.3, 0.54, z, grup, { golge: false });
    K.bitkiKur(grup, x1 - 0.3, z - 0.2, 0.75, Math.round(z * 5), 0.55);
    ortanca(K, grup, x1 - 0.3, 0.55, z + 0.22, 1.0, Math.round(z * 7));
  }
  zeytinAgaci(K, grup, x1 - 0.45, z1 - 1.15, 2.0, 57, m);
  saksiliBitki(K, grup, 'calathea_orbifolia_01', x0 + 1.75, z1 - 0.5, 0.65, { r: 0.22, yuk: 0.4, renk: 0xb8643f });

  K.noktaIsik(0xffd8a8, 9, 10, tx - 0.4, 2.4, z0 + 3.1, grup);

  return {
    sinir: { x0, x1, z0, z1 },
    oturma: [...masaSandalye, ...bistro, ...tabureler],
    duraklar: { bufe: { x: x0 + 1.35, z: z0 + 2.4, ry: -Math.PI / 2 } },
  };
}

// Çatıyı kurar. g: çatı katının grubu; s: { x0, x1, z0, z1 } çatı bölümü (asma kat sağ bölümü)
export function catiKur(K, g, s) {
  const { blok, mal } = K;
  const m = malzemeler(K);
  const zAyrim = s.z0 + 6.85;                                    // kış bahçesi | yemekhane sınırı
  const S = { ...s, zAyrim };
  const xm = (s.x0 + s.x1) / 2, zm = (s.z0 + s.z1) / 2, gen = s.x1 - s.x0, der = s.z1 - s.z0;

  // Döşeme: altı oyun odasının tavanı, üstü tik ahşap teras; kenarda mor ışık alnı
  blok(gen + 0.3, DOSEME, der + 0.3, mal.tavan, xm, -DOSEME / 2 - 0.012, zm, g);
  blok(gen, 0.02, der, m.tik, xm, -0.01, zm, g, { golge: false });
  blok(gen + 0.32, 0.035, 0.035, mal.markaMor, xm, -0.07, s.z1 + 0.16, g, { golge: false, al: false });
  blok(0.035, 0.035, der + 0.3, mal.markaMor, s.x0 - 0.16, -0.07, zm, g, { golge: false, al: false });

  // Korkuluklar: ön kenar (merdiven sahanlığı açık), sol kenar (yemekhane bölümü), sağ kenar
  korkulukX(K, g, s.x0 + 1.3, s.x1 - 0.1, s.z1 - 0.06);
  korkulukZ(K, g, zAyrim, s.z1 - 0.1, s.x0 + 0.06);
  korkulukZ(K, g, zAyrim, s.z1 - 0.1, s.x1 - 0.06);

  const kb = kisBahcesiKur(K, g, S, m);
  const yh = yemekhaneKur(K, g, S, m);
  return {
    kisBahcesi: { alan: tiklamaAlani(K, g, kb.sinir, 3.2, 'kisbahcesi'), oturma: kb.oturma, sinir: kb.sinir },
    yemekhane: { alan: tiklamaAlani(K, g, yh.sinir, 2.9, 'yemekhane'), oturma: yh.oturma, duraklar: yh.duraklar, sinir: yh.sinir },
  };
}
