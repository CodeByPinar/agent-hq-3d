// Ortak dekor parçaları: sıcak loft iç mimarisinde birden çok odanın kullandığı mobilya ve aksesuarlar
// (kadife koltuk ve kanepe, mermer sehpa, yün halı, ortanca, saksılı bitki, sarmaşık, mum, panjur …).
import { malzeme } from './ortak.js';

// Kumaş/peluş malzemesi: Poly Haven dokusunun yalnızca yüzey yapısı kullanılır (kendi renk deseni atılır)
export function kumas(K, ad, tx, ty, renk, ek = {}) {
  const m = K.pbr(ad, tx, ty, { color: renk, roughness: 1, envMapIntensity: 0.15, ...ek });
  m.map = null;
  m.needsUpdate = true;
  return m;
}

// Model örneğinin malzemelerini kopyalayıp değiştirir (aynı model başka odalarda özgün rengini korur)
export function boya(m, ayarla) {
  if (!m) return m;
  m.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    ayarla(o.material, o);
  });
  return m;
}

// Yün bukle halı: kalın, yumuşak kenarlı; krem zemin üzerinde ince bordür ve seyrek desen
export function yunHali(K, grup, gen, der, x, z, renk = 0xe9dfcf, desen = '#b8a7c9', tohum = 3) {
  const { THREE } = K;
  const yun = malzeme(`yunHali${renk}|${gen}`, () => kumas(K, 'wool_boucle', gen / 0.6, der / 0.6, renk));
  const KAL = 0.022;
  const geom = new THREE.ExtrudeGeometry(K.yuvarlakSekil(gen, der, 0.08), { depth: KAL - 0.008, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3, curveSegments: 8 });
  const p = geom.attributes.position, uv = geom.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / gen + 0.5, p.getY(i) / der + 0.5);
  const h = new THREE.Mesh(geom, yun);
  h.rotation.x = -Math.PI / 2;
  h.position.set(x, 0.012, z);
  h.receiveShadow = true;
  grup.add(h);
  // İnce desen: bordür çizgisi ve yumuşak lekeli motifler (yüzeye basılmış, saydam)
  const r = K.rastgele(tohum);
  const t = K.tuvalDoku(1024, Math.round(1024 * der / gen), (c, G, Y) => {
    c.strokeStyle = desen;
    c.globalAlpha = 0.55;
    c.lineWidth = 6;
    c.strokeRect(G * 0.05, Y * 0.06, G * 0.9, Y * 0.88);
    c.lineWidth = 2;
    c.strokeRect(G * 0.07, Y * 0.085, G * 0.86, Y * 0.83);
    c.globalAlpha = 0.18;
    for (let i = 0; i < 70; i++) {
      c.fillStyle = r() < 0.5 ? desen : '#cbbfae';
      c.beginPath();
      c.ellipse(G * (0.1 + r() * 0.8), Y * (0.12 + r() * 0.76), 8 + r() * 40, 4 + r() * 16, r() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }
  });
  K.atilacak.push(t.doku);
  const ust = new THREE.MeshStandardMaterial({ map: t.doku, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  K.atilacak.push(ust);
  const d = new THREE.Mesh(new THREE.PlaneGeometry(gen - 0.04, der - 0.04), ust);
  d.rotation.x = -Math.PI / 2;
  d.position.set(x, 0.012 + KAL + 0.0015, z);
  d.receiveShadow = true;
  grup.add(d);
  return h;
}

// Sarkan sarmaşık (pothos): küçük seramik saksıdan aşağı dökülen dallar, kalp yapraklar (InstancedMesh)
export function sarmasik(K, grup, x, y, z, uzunluk, tohum) {
  const { THREE } = K;
  const r = K.rastgele(tohum * 7 + 3);
  K.silindir(0.075, 0.06, 0.13, K.mal.seramik, x, y + 0.065, z, grup, { seg: 20 });
  const yaprakGeo = K.onbellek('kalpYaprak', () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.5, 0.3, 0.55, 0.9, 0, 1.15);
    s.bezierCurveTo(-0.55, 0.9, -0.5, 0.3, 0, 0);
    return new THREE.ShapeGeometry(s, 6).scale(0.055, 0.055, 0.055);
  });
  const yeşil = malzeme('sarmasikYaprak', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, side: THREE.DoubleSide, envMapIntensity: 0.4 }));
  const dallar = 5, yaprakDal = Math.round(10 + uzunluk * 14);
  const im = new THREE.InstancedMesh(yaprakGeo, yeşil, dallar * yaprakDal + 14);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  const renk = new THREE.Color();
  let i = 0;
  const yaprak = (px, py, pz, boy) => {
    e.set(-0.6 + r() * 1.2, r() * Math.PI * 2, -0.6 + r() * 1.2);
    q.setFromEuler(e);
    sc.setScalar(boy);
    m.compose(pos.set(px, py, pz), q, sc);
    im.setMatrixAt(i, m);
    im.setColorAt(i, renk.setHSL(0.27 + r() * 0.05, 0.45 + r() * 0.2, 0.26 + r() * 0.14));
    i++;
  };
  for (let k = 0; k < 14; k++) yaprak(x + (r() - 0.5) * 0.16, y + 0.13 + r() * 0.08, z + (r() - 0.5) * 0.16, 0.9 + r() * 0.4);   // saksı tepesi
  for (let d = 0; d < dallar; d++) {
    const aci = (d / dallar) * Math.PI * 1.4 - 0.2 + r() * 0.3;
    const boy = uzunluk * (0.55 + r() * 0.45);
    for (let k = 0; k < yaprakDal; k++) {
      const t = k / yaprakDal;
      const dis = 0.08 + 0.1 * Math.min(1, t * 4);
      // Dallar rafın ön kenarından dökülür (rafın içinden geçmez)
      yaprak(x + Math.cos(aci) * dis + Math.sin(t * 6 + d) * 0.02, y + 0.1 - t * boy, z + 0.13 + Math.abs(Math.sin(aci)) * dis * 0.5, 0.75 + r() * 0.45);
    }
  }
  im.count = i;
  im.instanceMatrix.needsUpdate = true;
  im.castShadow = true;
  grup.add(im);
}

// Ortanca: seramik vazoda iri lila çiçek topları (küçük çiçekçikler, InstancedMesh)
export function ortanca(K, grup, x, y, z, olcek, tohum) {
  const { THREE } = K;
  const r = K.rastgele(tohum * 31 + 9);
  const vazo = K.model('ceramic_vase_02', x, y, z, grup, { yukseklik: 0.2 * olcek });
  boya(vazo, (m) => { m.color.set(0xf3ede6); });
  const ust = y + 0.2 * olcek;
  const cicekGeo = K.onbellek('cicekcik', () => new THREE.IcosahedronGeometry(0.014, 0));
  const mat = malzeme('ortanca', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, envMapIntensity: 0.3 }));
  const toplar = 5, her = 70;
  const im = new THREE.InstancedMesh(cicekGeo, mat, toplar * her + 20);
  const m = new THREE.Matrix4(), renk = new THREE.Color(), v = new THREE.Vector3();
  let i = 0;
  for (let b = 0; b < toplar; b++) {
    const a = (b / toplar) * Math.PI * 2 + r();
    const cx = x + Math.cos(a) * 0.07 * olcek, cz = z + Math.sin(a) * 0.07 * olcek, cy = ust + (0.06 + r() * 0.05) * olcek;
    const R = (0.065 + r() * 0.02) * olcek;
    for (let k = 0; k < her; k++) {
      v.set(r() - 0.5, r() * 0.8 - 0.1, r() - 0.5).normalize().multiplyScalar(R * (0.85 + r() * 0.2));
      m.makeTranslation(cx + v.x, cy + v.y, cz + v.z);
      im.setMatrixAt(i, m);
      im.setColorAt(i, renk.setHSL(0.73 + r() * 0.06, 0.45 + r() * 0.25, 0.58 + r() * 0.12));
      i++;
    }
  }
  const yaprak = malzeme('ortancaYaprak', () => new THREE.MeshStandardMaterial({ color: 0x5d8a4a, roughness: 0.6 }));
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const l = K.ekle(K.kureGeo(1, 10), yaprak, x + Math.cos(a) * 0.1 * olcek, ust + 0.02 * olcek, z + Math.sin(a) * 0.1 * olcek, grup);
    l.scale.set(0.05 * olcek, 0.012 * olcek, 0.03 * olcek);
    l.rotation.y = -a;
  }
  im.count = i;
  im.instanceMatrix.needsUpdate = true;
  im.castShadow = true;
  grup.add(im);
}

// Mum: krem balmumu ve küçük ışıklı alev
export function mum(K, grup, x, y, z, boy = 0.08) {
  const balmumu = malzeme('balmumu', () => new K.THREE.MeshStandardMaterial({ color: 0xf6efe2, roughness: 0.6, emissive: 0xffc27a, emissiveIntensity: 0.08 }));
  K.silindir(0.028, 0.028, boy, balmumu, x, y + boy / 2, z, grup, { seg: 16 });
  const alev = K.ekle(K.kureGeo(1, 10), malzeme('alev', () => K.isikli(0xffb347, 4)), x, y + boy + 0.016, z, grup, { golge: false });
  alev.scale.set(0.007, 0.016, 0.007);
}

// Mermer üstlü, pirinç halka ayaklı yuvarlak sehpa
export function mermerSehpa(K, grup, x, z, pirinc) {
  const { THREE } = K;
  const mermer = malzeme('mermer', () => K.pbr('marble_01', 0.6, 0.6, { color: 0xf4f0ea, roughness: 0.25, envMapIntensity: 0.9 }));
  const R = 0.44, Y = 0.46;
  K.silindir(R, R, 0.035, mermer, x, Y - 0.0175, z, grup, { seg: 48 });
  const halka = K.onbellek(`halka${R}`, () => new THREE.TorusGeometry(R - 0.03, 0.011, 8, 48));
  K.ekle(halka, pirinc, x, Y - 0.045, z, grup, { rx: Math.PI / 2 });
  K.ekle(halka, pirinc, x, 0.02, z, grup, { rx: Math.PI / 2 });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    K.silindir(0.009, 0.009, Y - 0.06, pirinc, x + Math.cos(a) * (R - 0.03), (Y - 0.06) / 2 + 0.02, z + Math.sin(a) * (R - 0.03), grup, { seg: 8 });
  }
  return Y;
}

// Kitap yığını (yatay, sehpa ve raf üstü için)
export function kitapYigini(K, grup, x, y, z, ry, renkler) {
  let yy = y;
  renkler.forEach((renk, i) => {
    const kal = 0.025 + (i % 2) * 0.008;
    const k = K.yumusak(0.24 - i * 0.02, kal, 0.17 - i * 0.01, malzeme(`kitapKapak${renk}`, () => new K.THREE.MeshStandardMaterial({ color: renk, roughness: 0.7 })), x, yy + kal / 2, z, grup, { r: 0.003 });
    k.rotation.y = ry + i * 0.12;
    yy += kal;
  });
  return yy;
}

// Kadife "tub" koltuk: yarım daire kavisli gövde (döndürülmüş kesit), yuvarlatılmış üst kenar, kabarık minder,
// konik ceviz ayaklar. Yerel +z yönüne bakar.
export function tubKoltuk(K, grup, x, z, ry, kadife, ceviz, yastikMal) {
  const { THREE } = K;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  const ACI = 4.5;                                           // gövdenin sardığı açı (radyan); önü açık
  const bas = Math.PI - ACI / 2;
  const kesit = [[0.33, 0.29], [0.385, 0.295], [0.41, 0.34], [0.42, 0.46], [0.418, 0.6], [0.408, 0.69], [0.385, 0.725], [0.358, 0.728],
    [0.338, 0.705], [0.33, 0.62], [0.322, 0.48], [0.322, 0.36], [0.33, 0.29]].map(([r, y]) => new THREE.Vector2(r, y));
  const govdeGeo = K.onbellek('tubGovde', () => new THREE.LatheGeometry(kesit, 48, bas, ACI));
  const govde = K.ekle(govdeGeo, kadife, 0, 0, 0, g);
  govde.material = kadife;
  // Gövdenin iki ucundaki kesit yüzleri (kapak)
  const sekil = new THREE.Shape(kesit.map((v) => new THREE.Vector2(v.x, v.y)));
  const kapakGeo = K.onbellek('tubKapak', () => new THREE.ShapeGeometry(sekil, 4));
  const kapakMal = malzeme(`tubKapak${kadife.uuid}`, () => { const m = kadife.clone(); m.side = THREE.DoubleSide; return m; });
  for (const phi of [bas, bas + ACI]) K.ekle(kapakGeo, kapakMal, 0, 0, 0, g, { ry: phi - Math.PI / 2 });
  // Taban ve kabarık minder
  K.silindir(0.39, 0.39, 0.03, kadife, 0, 0.3, 0, g, { seg: 40 });
  const minderGeo = K.onbellek('tubMinder', () => new THREE.LatheGeometry(
    [[0, 0.31], [0.27, 0.31], [0.305, 0.325], [0.318, 0.36], [0.31, 0.405], [0.28, 0.425], [0, 0.43]].map(([r, y]) => new THREE.Vector2(r, y)), 40));
  K.ekle(minderGeo, kadife, 0, 0, 0.02, g);
  // Konik ceviz ayaklar, hafif dışa açık
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const ayak = K.silindir(0.016, 0.01, 0.3, ceviz, Math.sin(a) * 0.27, 0.15, Math.cos(a) * 0.27, g, { seg: 10 });
    ayak.rotation.set(Math.cos(a) * 0.12, 0, -Math.sin(a) * 0.12);
  }
  // Örgü kırlent
  if (yastikMal) {
    const y = K.yumusak(0.34, 0.27, 0.1, yastikMal, 0, 0.56, -0.2, g, { r: 0.045 });
    y.rotation.x = -0.28;
  }
  grup.add(g);
  return g;
}

// Jaluzi panjur: pencere cephesi boyunca açık meşe lameller (yarı eğik), üst kasa ve alt çıta, ip; bölmeler halinde
export function panjur(K, grup, x, z0, z1, yUst, yAlt, bolmeGen = 1.45) {
  const { THREE } = K;
  const lamelMal = malzeme('panjurLamel', () => new THREE.MeshStandardMaterial({ color: 0xece2d2, roughness: 0.55, envMapIntensity: 0.3 }));
  const kasa = malzeme('panjurKasa', () => new THREE.MeshStandardMaterial({ color: 0xe2d6c4, roughness: 0.5 }));
  const ipMal = malzeme('panjurIp', () => new THREE.MeshStandardMaterial({ color: 0xd6c8b2, roughness: 0.9 }));
  const bolme = Math.max(1, Math.round((z1 - z0) / bolmeGen)), bg = (z1 - z0) / bolme;
  const aralik = 0.055, lamelSay = Math.floor((yUst - yAlt) / aralik);
  const im = new THREE.InstancedMesh(K.birimKutu, lamelMal, bolme * lamelSay);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.55)), s = new THREE.Vector3(0.05, 0.004, bg - 0.05), p = new THREE.Vector3();
  let i = 0;
  for (let b = 0; b < bolme; b++) {
    const zc = z0 + bg * (b + 0.5);
    for (let k = 0; k < lamelSay; k++) {
      m.compose(p.set(x, yUst - 0.08 - k * aralik, zc), q, s);
      im.setMatrixAt(i++, m);
    }
    K.blok(0.07, 0.06, bg - 0.03, kasa, x, yUst - 0.01, zc, grup);                     // üst kasa
    K.blok(0.06, 0.02, bg - 0.04, kasa, x, yUst - 0.08 - lamelSay * aralik, zc, grup);  // alt çıta
    for (const d of [-bg / 3, bg / 3]) K.silindir(0.003, 0.003, lamelSay * aralik + 0.05, ipMal, x - 0.012, yUst - 0.05 - (lamelSay * aralik) / 2, zc + d, grup, { seg: 5, golge: false });
  }
  im.count = i;
  im.instanceMatrix.needsUpdate = true;
  im.castShadow = true;
  im.receiveShadow = true;
  grup.add(im);
}

// Kuru pampas otlu uzun seramik vazo
export function pampasVazo(K, grup, x, y, z, yuk, tohum) {
  const { THREE } = K;
  const r = K.rastgele(tohum * 17 + 1);
  boya(K.model('ceramic_vase_03', x, y, z, grup, { yukseklik: yuk }), (m) => m.color.set(0xefe7dc));
  const sap = malzeme('pampasSap', () => new THREE.MeshStandardMaterial({ color: 0xc9b38f, roughness: 0.9 }));
  const tuy = malzeme('pampasTuy', () => new THREE.MeshStandardMaterial({ color: 0xeadcc2, roughness: 1, transparent: true, opacity: 0.92 }));
  for (let k = 0; k < 7; k++) {
    const a = r() * Math.PI * 2, egim = 0.12 + r() * 0.28, boy = yuk * (1.1 + r() * 0.6);
    const sg = new THREE.Group();
    sg.position.set(x, y + yuk * 0.85, z);
    sg.rotation.set(Math.cos(a) * egim, 0, -Math.sin(a) * egim);
    K.silindir(0.003, 0.004, boy, sap, 0, boy / 2, 0, sg, { seg: 5, golge: false });
    const t = K.ekle(K.kureGeo(1, 12), tuy, 0, boy + 0.06, 0, sg);
    t.scale.set(0.035, 0.11, 0.035);
    grup.add(sg);
  }
}

// Modern kanepe: yuvarlatılmış hatlı kadife gövde, kalın oturma ve sırt minderleri, ince kollar, ceviz ayaklar.
// Yerel +z yönüne bakar; oturma yüksekliği ~0,45 m.
export function modernKanepe(K, grup, x, z, ry, kadife, ceviz, kirlentler) {
  const { THREE } = K;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  const L = 2.15, D = 0.92;
  K.yumusak(L, 0.2, D, kadife, 0, 0.24, 0, g, { r: 0.06 });                                   // oturma tabanı
  K.yumusak(L - 0.2, 0.5, 0.22, kadife, 0, 0.55, -D / 2 + 0.11, g, { r: 0.09 });               // sırt
  for (const s of [-1, 1]) K.yumusak(0.17, 0.48, D, kadife, s * (L / 2 - 0.085), 0.38, 0, g, { r: 0.075 });   // kollar
  for (const s of [-1, 1]) {
    K.yumusak((L - 0.36) / 2 - 0.01, 0.13, D - 0.3, kadife, s * ((L - 0.36) / 4 + 0.005), 0.405, 0.08, g, { r: 0.06 });   // oturma minderi
    const sm = K.yumusak((L - 0.36) / 2 - 0.02, 0.42, 0.17, kadife, s * ((L - 0.36) / 4 + 0.01), 0.68, -D / 2 + 0.3, g, { r: 0.08 });   // sırt minderi
    sm.rotation.x = -0.18;
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const ayak = K.silindir(0.022, 0.014, 0.14, ceviz, sx * (L / 2 - 0.12), 0.07, sz * (D / 2 - 0.1), g, { seg: 10 });
    ayak.rotation.set(sz * 0.12, 0, -sx * 0.12);
  }
  kirlentler.forEach(([mal, xx, rz], i) => {
    const k = K.yumusak(0.42, 0.38, 0.12, mal, xx, 0.66, -D / 2 + 0.43, g, { r: 0.05 });
    k.rotation.set(-0.3, i * 0.2 - 0.2, rz);
  });
  grup.add(g);
  return g;
}

// Saksılı bitki: yuvarlak kenarlı modern seramik saksı, toprak ve üstünde bitki modeli (saksısız modeller için)
export function saksiliBitki(K, grup, ad, x, z, bitkiYuk, { r = 0.22, yuk = 0.42, renk = 0xebe4d8, ry = 0 } = {}) {
  const { THREE } = K;
  const kesit = [[0, 0.004], [r * 0.78, 0.004], [r * 0.86, 0.03], [r * 0.97, yuk * 0.55], [r, yuk * 0.92], [r * 0.99, yuk], [r * 0.93, yuk],
    [r * 0.91, yuk * 0.94]].map(([a, b]) => new THREE.Vector2(a, b));
  const geo = K.onbellek(`saksi${r}|${yuk}`, () => new THREE.LatheGeometry(kesit, 40));
  const mal = malzeme(`saksi${renk}`, () => new THREE.MeshStandardMaterial({ color: renk, roughness: 0.55, envMapIntensity: 0.5, side: THREE.DoubleSide }));
  K.ekle(geo, mal, x, 0, z, grup);
  const toprak = malzeme('saksiToprak', () => new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 1 }));
  K.silindir(r * 0.9, r * 0.9, 0.01, toprak, x, yuk * 0.92, z, grup, { seg: 32, golge: false });
  return K.model(ad, x, yuk * 0.92, z, grup, { yukseklik: bitkiYuk, ry });
}

// Yuvarlak kadife puf: kabarık, yuvarlatılmış kenarlı; üstte ince düğme
export function puf(K, grup, x, z, r, yuk, kadife) {
  const { THREE } = K;
  const geo = K.onbellek(`puf${r}|${yuk}`, () => new THREE.LatheGeometry(
    [[0, 0.01], [r * 0.86, 0.01], [r * 0.97, yuk * 0.12], [r, yuk * 0.5], [r * 0.97, yuk * 0.86], [r * 0.86, yuk * 0.98], [0, yuk]]
      .map(([a, b]) => new THREE.Vector2(a, b)), 40));
  K.ekle(geo, kadife, x, 0, z, grup);
  K.ekle(K.kureGeo(1, 10), kadife, x, yuk - 0.005, z, grup, { golge: false }).scale.set(0.025, 0.01, 0.025);
}
