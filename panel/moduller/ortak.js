// Oda modüllerinin paylaştığı yardımcılar.

// Zemin kaplaması: alt katta zemin yansımasına katılır (yansıma geçişinde gizlenir).
export function zeminKapla(K, grup, malzeme, a, yansir = true) {
  const m = K.blok(a.x1 - a.x0, 0.012, a.z1 - a.z0, malzeme, (a.x0 + a.x1) / 2, 0, (a.z0 + a.z1) / 2, grup, { golge: false });
  if (yansir) K.yansima?.gizlenen.push(m);
  return m;
}

// Odanın tıklama alanı: görünmez kutu. userData.mekan ile tanınır.
export function tiklamaAlani(K, grup, a, yuk, mekan) {
  const m = new K.THREE.Mesh(K.birimKutu, K.mal.sec);
  m.scale.set(a.x1 - a.x0 - 0.3, yuk, a.z1 - a.z0 - 0.3);
  m.position.set((a.x0 + a.x1) / 2, yuk / 2, (a.z0 + a.z1) / 2);
  m.userData.mekan = mekan;
  grup.add(m);
  return m;
}

// Alüminyum çerçeveli cam duvar. eksen 'x': [a,b] aralığı x boyunca, sabit = z; eksen 'z': tersi.
// kapi verilirse { merkez, gen, kanat } o aralık boş bırakılır; kanat doğruysa aralık duran cam kanat eklenir.
export function camDuvar(K, grup, eksen, a, b, sabit, yuk, kapi = null) {
  const hedef = eksen === 'x' ? grup : (() => {
    const p = new K.THREE.Group();
    p.position.set(sabit, 0, 0);
    p.rotation.y = -Math.PI / 2;        // yerel x ekseni dünya +z yönü
    grup.add(p);
    return p;
  })();
  const z = eksen === 'x' ? sabit : 0;
  if (!kapi) {
    K.camBolme(a, b, z, hedef, yuk);
    return hedef;
  }
  const k0 = kapi.merkez - kapi.gen / 2, k1 = kapi.merkez + kapi.gen / 2;
  K.camBolme(a, k0, z, hedef, yuk);
  K.camBolme(k1, b, z, hedef, yuk);
  if (yuk > 2.2) K.camPanel(kapi.gen, yuk - 2.14, kapi.merkez, 2.1 + (yuk - 2.1) / 2, z, hedef);
  K.blok(kapi.gen + 0.08, 0.06, 0.07, kapi.isik ?? K.mal.markaMavi, kapi.merkez, 2.12, z, hedef, { golge: false, al: false });
  if (kapi.kanat) {
    const adet = kapi.gen > 1.3 ? 2 : 1, kg = kapi.gen / adet;
    for (let i = 0; i < adet; i++) {
      const yon = i === 0 ? 1 : -1;
      const kanat = new K.THREE.Group();
      kanat.position.set(i === 0 ? k0 : k1, 0, z);
      kanat.rotation.y = -yon * (kapi.aci ?? 1.48) * (kapi.yon ?? 1);
      K.camPanel(kg - 0.06, 2.0, (yon * kg) / 2, 1.04, 0, kanat, 0, K.mal.kapiCam);
      K.blok(kg, 0.04, 0.035, K.mal.alu, (yon * kg) / 2, 2.06, 0, kanat, { golge: false });
      K.blok(kg, 0.04, 0.035, K.mal.alu, (yon * kg) / 2, 0.04, 0, kanat, { golge: false });
      K.silindir(0.012, 0.012, 0.34, K.mal.alu, yon * (kg - 0.1), 1.05, 0.045, kanat, { seg: 8 });
      hedef.add(kanat);
    }
  }
  return hedef;
}

// Işıklı tabela: tuval dokulu düzlem. ciz(ctx, g, y) içeriği çizer; dönen nesnenin yenile() işlevi yeniden çizer.
export function tabela(K, grup, g, yuk, cozG, cozY, ciz, guc = 1.0) {
  const t = K.tuvalDoku(cozG, cozY);
  K.atilacak.push(t.doku);
  const mat = new K.THREE.MeshStandardMaterial({ map: t.doku, emissive: 0xffffff, emissiveMap: t.doku, emissiveIntensity: guc, roughness: 0.6, envMapIntensity: 0.05, transparent: true });
  const m = new K.THREE.Mesh(new K.THREE.PlaneGeometry(g, yuk), mat);
  grup.add(m);
  const yenile = (...arg) => {
    t.ctx.clearRect(0, 0, cozG, cozY);
    ciz(t.ctx, cozG, cozY, ...arg);
    t.doku.needsUpdate = true;
  };
  yenile();
  return { nesne: m, yenile, malzeme: mat };
}

// Neon tüp: verilen noktalardan geçen ışıklı boru.
export function neon(K, grup, noktalar, renk, kapali = false, r = 0.018, guc = 3) {
  const egri = new K.THREE.CatmullRomCurve3(noktalar.map((p) => new K.V3(...p)), kapali, 'catmullrom', 0.1);
  const m = new K.THREE.Mesh(new K.THREE.TubeGeometry(egri, Math.max(24, noktalar.length * 10), r, 8, kapali), K.isikli(renk, guc));
  grup.add(m);
  return m;
}

// Duvara asılı ekran: ince gövde ve canlı içerik düzlemi (+z yönüne bakar).
export function duvarEkrani(K, grup, x, y, z, ry, g, yuk, ekranMal) {
  const e = new K.THREE.Group();
  e.position.set(x, y, z);
  e.rotation.y = ry;
  K.yumusak(g + 0.06, yuk + 0.06, 0.05, K.mal.siyah, 0, 0, 0, e, { r: 0.012 });
  const p = new K.THREE.Mesh(new K.THREE.PlaneGeometry(g, yuk), ekranMal);
  p.position.z = 0.027;
  e.add(p);
  grup.add(e);
  return e;
}

// Tuvalden canlı ekran malzemesi
export function ekranMalzemesi(K, cozG, cozY) {
  const t = K.tuvalDoku(cozG, cozY);
  K.atilacak.push(t.doku);
  return { ...t, mal: new K.THREE.MeshBasicMaterial({ map: t.doku, toneMapped: false }) };
}

// Oda girişi tabelası: kapının üstünde, çift yüzlü tek levha (iki yönden de düz okunur). (x, y, z) merkez,
// ry yüzlerden birinin baktığı yöndür. aski verilirse tabela tavandan iki ince çubukla sarkar (duvarsız girişler).
export function kapiTabelasi(K, grup, { x, y, z, ry = 0, baslik, alt = '', renk = '#8b5cf6', gen = 1.0, aski = 0 }) {
  const { THREE } = K;
  const yuk = alt ? 0.3 : 0.22, cozG = 640, cozY = Math.round((640 * yuk) / gen);
  const t = K.tuvalDoku(cozG, cozY, (c, G, Y) => {
    c.fillStyle = '#0b0f24';
    c.fillRect(0, 0, G, Y);
    c.fillStyle = renk;
    c.fillRect(0, Y - 10, G, 10);
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillStyle = '#ffffff';
    c.font = `700 ${Math.round(Y * (alt ? 0.4 : 0.52))}px system-ui, "Segoe UI", sans-serif`;
    c.fillText(K.kisalt(c, baslik, G - 40), G / 2, alt ? Y * 0.33 : Y * 0.47);
    if (alt) {
      c.fillStyle = '#aab3e0';
      c.font = `500 ${Math.round(Y * 0.22)}px system-ui, "Segoe UI", sans-serif`;
      c.fillText(K.kisalt(c, alt, G - 40), G / 2, Y * 0.7);
    }
  });
  K.atilacak.push(t.doku);
  const yuz = new THREE.MeshStandardMaterial({ map: t.doku, emissive: 0xffffff, emissiveMap: t.doku, emissiveIntensity: 0.6, roughness: 0.5, envMapIntensity: 0.05 });
  K.atilacak.push(yuz);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  K.yumusak(gen + 0.04, yuk + 0.04, 0.05, K.mal.siyah, 0, 0, 0, g, { r: 0.012, golge: false });
  const geo = new THREE.PlaneGeometry(gen, yuk);
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(geo, yuz);
    m.position.z = s * 0.0262;
    if (s < 0) m.rotation.y = Math.PI;
    g.add(m);
  }
  if (aski > 0) for (const d of [-gen / 2 + 0.12, gen / 2 - 0.12]) K.silindir(0.006, 0.006, aski, K.mal.alu, d, yuk / 2 + 0.02 + aski / 2, 0, g, { seg: 6, golge: false });
  grup.add(g);
  return g;
}

// Paylaşılan malzeme önbelleği (ofis yeniden kurulduğunda malzemeler yeniden üretilmesin)
const malzemeler = new Map();
export function malzeme(anahtar, uret) {
  if (!malzemeler.has(anahtar)) malzemeler.set(anahtar, uret());
  return malzemeler.get(anahtar);
}
