// Yöneticinin kedisi: eklemli (iskelet hiyerarşili) 3B model ve AnimationMixer ile oynatılan klipler.
// Model ve klipler kodla üretilir: yürüme, koşma, bekleme, oturma, uyuma, esneme, yeme, zıplama, mırlama;
// her klipte kuyruk hareketi vardır. Kedi, odalardan gelen düğüm grafiğinde rastgele dolaşır; masaya,
// koltuğa ve kanepeye zıplar, mama kabına gider, yatağında ya da masada uyur.

const HIZ = { yuru: 0.5, kos: 1.8 };
const KREM = 0xf7e6cb, KOYU = 0xa85f22;

// ---------- Model ----------
// Eklemler +z yönüne bakan kediye göre yerleşir. Dönüşler ağırlıklı olarak x ekseni çevresindedir:
// omurga zincirinde eksi açı ön tarafı kaldırır; bacaklarda eksi açı ileri savurur; kuyrukta artı açı kaldırır.
function modelKur(K) {
  const { THREE } = K;
  const tuyDoku = K.tuvalDoku(128, 128, (c, g, y) => {            // tekir çizgileri
    c.fillStyle = '#e2913f';
    c.fillRect(0, 0, g, y);
    const r = K.rastgele(21);
    c.fillStyle = '#b8682a';
    for (let i = 0; i < 9; i++) c.fillRect(0, 8 + i * 14 + r() * 4, g, 3 + r() * 4);
  }).doku;
  const tuy = new THREE.MeshStandardMaterial({ map: tuyDoku, roughness: 0.95, envMapIntensity: 0.25 });
  const krem = new THREE.MeshStandardMaterial({ color: KREM, roughness: 0.95, envMapIntensity: 0.25 });
  const koyu = new THREE.MeshStandardMaterial({ color: KOYU, roughness: 0.95, envMapIntensity: 0.25 });
  const pembe = new THREE.MeshStandardMaterial({ color: 0xf0a3a8, roughness: 0.8 });
  const goz = new THREE.MeshStandardMaterial({ color: 0x9fd86b, roughness: 0.3, emissive: 0x3a5a1a, emissiveIntensity: 0.5 });
  const siyah = new THREE.MeshStandardMaterial({ color: 0x15110d, roughness: 0.4 });

  // Kutupları z ekseninde olan küre: çizgiler gövdeyi halka halka sarar
  const kure = new THREE.SphereGeometry(1, 24, 16).rotateX(Math.PI / 2);
  const eklem = {};
  const dugum = (ad, ebeveyn, x, y, z) => {
    const g = new THREE.Group();
    g.name = `k_${ad}`;
    g.position.set(x, y, z);
    ebeveyn.add(g);
    eklem[ad] = g;
    return g;
  };
  const top = (ebeveyn, mat, sx, sy, sz, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(kure, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    ebeveyn.add(m);
    return m;
  };

  const kok = new THREE.Group();
  kok.name = 'k_kok';
  // Omurga: kalça -> bel -> göğüs -> boyun -> kafa
  const kalca = dugum('kalca', kok, 0, 0.2, -0.11);
  top(kalca, tuy, 0.082, 0.085, 0.1);
  const bel = dugum('bel', kalca, 0, 0, 0.1);
  top(bel, tuy, 0.079, 0.082, 0.12, 0, 0, 0.02);
  top(bel, krem, 0.06, 0.05, 0.1, 0, -0.04, 0.02);                      // karın
  const gogus = dugum('gogus', bel, 0, 0, 0.11);
  top(gogus, tuy, 0.08, 0.088, 0.095);
  top(gogus, krem, 0.055, 0.06, 0.06, 0, -0.03, 0.05);                  // göğüs beyazı
  const boyun = dugum('boyun', gogus, 0, 0.035, 0.07);
  top(boyun, tuy, 0.05, 0.05, 0.06, 0, 0, 0.02);
  const kafa = dugum('kafa', boyun, 0, 0.01, 0.07);
  top(kafa, tuy, 0.078, 0.07, 0.072, 0, 0.01, 0.02);
  top(kafa, krem, 0.042, 0.03, 0.035, 0, -0.018, 0.075);               // ağız çevresi
  top(kafa, pembe, 0.011, 0.008, 0.008, 0, -0.004, 0.108);             // burun
  for (const s of [-1, 1]) {
    const g = dugum(`goz${s > 0 ? 'L' : 'R'}`, kafa, s * 0.033, 0.022, 0.078);
    top(g, goz, 0.016, 0.017, 0.01);
    top(g, siyah, 0.006, 0.014, 0.006, 0, 0, 0.007);                    // dikey göz bebeği
    const kulak = new THREE.Mesh(K.onbellek('kediKulak', () => new THREE.ConeGeometry(0.03, 0.055, 4)), tuy);
    kulak.position.set(s * 0.045, 0.075, 0.0);
    kulak.rotation.set(-0.1, Math.PI / 4, -s * 0.25);
    kafa.add(kulak);
    const ic = new THREE.Mesh(K.onbellek('kediKulakIc', () => new THREE.ConeGeometry(0.017, 0.036, 4)), pembe);
    ic.position.set(s * 0.045, 0.07, 0.008);
    ic.rotation.copy(kulak.rotation);
    kafa.add(ic);
    for (const [aci, yy] of [[0.25, -0.012], [0, -0.02], [-0.25, -0.028]]) {   // bıyıklar
      const b = new THREE.Mesh(K.onbellek('biyik', () => new THREE.CylinderGeometry(0.0012, 0.0012, 0.075, 4)), krem);
      b.position.set(s * 0.065, yy, 0.085);
      b.rotation.set(0, 0, Math.PI / 2 + s * aci);
      kafa.add(b);
    }
  }
  // Bacaklar: üst, alt, pati
  const bacak = (ad, ebeveyn, x, y, z, ustBoy, altBoy) => {
    const ust = dugum(`${ad}Ust`, ebeveyn, x, y, z);
    top(ust, tuy, 0.03, ustBoy / 2 + 0.012, 0.034, 0, -ustBoy / 2, 0);
    const alt = dugum(`${ad}Alt`, ust, 0, -ustBoy, 0);
    top(alt, tuy, 0.022, altBoy / 2 + 0.008, 0.024, 0, -altBoy / 2, 0);
    const pati = dugum(`${ad}Pati`, alt, 0, -altBoy, 0);
    top(pati, krem, 0.026, 0.017, 0.034, 0, 0.004, 0.012);
  };
  for (const [yan, s] of [['L', 1], ['R', -1]]) {
    bacak(`on${yan}`, gogus, s * 0.048, -0.03, 0.03, 0.085, 0.08);
    bacak(`arka${yan}`, kalca, s * 0.055, -0.02, -0.01, 0.09, 0.085);
  }
  // Kuyruk: uca doğru incelen beş boğum
  let onceki = kalca;
  for (let i = 1; i <= 5; i++) {
    const b = dugum(`kuyruk${i}`, onceki, 0, i === 1 ? 0.035 : 0, i === 1 ? -0.085 : -0.062);
    top(b, i === 5 ? koyu : tuy, 0.02 - i * 0.0018, 0.02 - i * 0.0018, 0.04, 0, 0, -0.03);
    onceki = b;
  }
  kok.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return { kok, eklem };
}

// ---------- Klipler ----------
// Poz: { eklem: [rx, ry, rz] }. Verilmeyen eklemler ayakta duruş pozundadır.
const AYAKTA = {
  kalca: [0, 0, 0], bel: [0, 0, 0], gogus: [0, 0, 0], boyun: [-0.55, 0, 0], kafa: [0.45, 0, 0],
  onLUst: [0.08, 0, 0], onLAlt: [-0.1, 0, 0], onLPati: [0.02, 0, 0], onRUst: [0.08, 0, 0], onRAlt: [-0.1, 0, 0], onRPati: [0.02, 0, 0],
  arkaLUst: [-0.25, 0, 0], arkaLAlt: [0.5, 0, 0], arkaLPati: [-0.25, 0, 0], arkaRUst: [-0.25, 0, 0], arkaRAlt: [0.5, 0, 0], arkaRPati: [-0.25, 0, 0],
  kuyruk1: [0.95, 0, 0], kuyruk2: [0.2, 0, 0], kuyruk3: [0.15, 0, 0], kuyruk4: [0.1, 0, 0], kuyruk5: [-0.25, 0, 0],
  gozL: [0, 0, 0], gozR: [0, 0, 0],
};
const poz = (degisen) => ({ ...AYAKTA, ...degisen });
const ikiYan = (ad, deger) => ({ [ad.replace('*', 'L')]: deger, [ad.replace('*', 'R')]: deger });

function klipleriKur(K) {
  const { THREE } = K;
  const e = new THREE.Euler(), q = new THREE.Quaternion();
  // kareler: [{ t, poz, kokY?, gozY?, karin? }]
  function klip(ad, kareler) {
    const zamanlar = kareler.map((k) => k.t), izler = [];
    for (const ek of Object.keys(AYAKTA)) {
      const degerler = [];
      for (const k of kareler) {
        const [x, y, z] = k.poz[ek];
        q.setFromEuler(e.set(x, y, z));
        degerler.push(q.x, q.y, q.z, q.w);
      }
      izler.push(new THREE.QuaternionKeyframeTrack(`k_${ek}.quaternion`, zamanlar, degerler));
    }
    izler.push(new THREE.VectorKeyframeTrack('k_kalca.position', zamanlar, kareler.flatMap((k) => [0, k.kokY ?? 0.2, -0.11])));
    for (const g of ['gozL', 'gozR']) izler.push(new THREE.VectorKeyframeTrack(`k_${g}.scale`, zamanlar, kareler.flatMap((k) => [1, k.gozY ?? 1, 1])));
    izler.push(new THREE.VectorKeyframeTrack('k_bel.scale', zamanlar, kareler.flatMap((k) => [k.karin ?? 1, k.karin ?? 1, 1])));
    return new THREE.AnimationClip(ad, -1, izler);
  }
  const dongu = (sure, adim, uret) => Array.from({ length: adim + 1 }, (_, i) => ({ t: (sure * i) / adim, ...uret((i / adim) * Math.PI * 2) }));
  const kuyruk = (f, sal, kaldir = 0) => ({
    kuyruk1: [0.95 + kaldir, Math.sin(f) * sal * 0.4, 0], kuyruk2: [0.2, Math.sin(f - 0.5) * sal, 0], kuyruk3: [0.15, Math.sin(f - 1) * sal, 0],
    kuyruk4: [0.1, Math.sin(f - 1.5) * sal, 0], kuyruk5: [-0.25, Math.sin(f - 2) * sal, 0],
  });

  // Yürüme / koşma: çapraz bacak çiftleri birlikte hareket eder
  const adimla = (genlik, zipla) => (f) => {
    const bacak = (faz) => [-Math.sin(f + faz) * genlik, Math.max(0, Math.cos(f + faz)) * genlik * 1.5];
    const [olU, olA] = bacak(0), [orU, orA] = bacak(Math.PI), [alU, alA] = bacak(Math.PI), [arU, arA] = bacak(0);
    return {
      kokY: 0.2 + Math.sin(f * 2) * zipla,
      poz: poz({
        bel: [Math.sin(f * 2) * 0.03, Math.sin(f) * 0.07, 0], gogus: [0, -Math.sin(f) * 0.05, 0],
        kafa: [0.45 + Math.sin(f * 2) * 0.04, 0, 0],
        onLUst: [0.08 + olU, 0, 0], onLAlt: [-0.1 - olA, 0, 0], onRUst: [0.08 + orU, 0, 0], onRAlt: [-0.1 - orA, 0, 0],
        arkaLUst: [-0.25 + alU, 0, 0], arkaLAlt: [0.5 + alA, 0, 0], arkaRUst: [-0.25 + arU, 0, 0], arkaRAlt: [0.5 + arA, 0, 0],
        ...kuyruk(f, 0.22, genlik > 0.5 ? -0.5 : 0),
      }),
    };
  };

  const oturPoz = (f) => poz({
    kalca: [-0.78, 0, 0], boyun: [-0.2, Math.sin(f) * 0.25, 0], kafa: [0.95, Math.sin(f) * 0.2, 0],
    ...ikiYan('on*Ust', [0.78, 0, 0]), ...ikiYan('on*Alt', [0, 0, 0]), ...ikiYan('on*Pati', [0.02, 0, 0]),
    ...ikiYan('arka*Ust', [-0.75, 0, 0]), ...ikiYan('arka*Alt', [2.2, 0, 0]), ...ikiYan('arka*Pati', [-0.65, 0, 0]),
    kuyruk1: [-0.55, 0.5, 0], kuyruk2: [0.1, 0.55, 0], kuyruk3: [0.1, 0.55 + Math.sin(f * 2) * 0.12, 0], kuyruk4: [0.1, 0.5 + Math.sin(f * 2) * 0.2, 0], kuyruk5: [0, 0.4 + Math.sin(f * 2) * 0.3, 0],
  });
  const uyuPoz = poz({
    kalca: [0.04, 0, 0.2], bel: [0, 0.3, 0], gogus: [0, 0.32, 0], boyun: [0.15, 0.35, 0], kafa: [0.25, 0.3, 0.15],
    ...ikiYan('on*Ust', [-1.35, 0, 0]), ...ikiYan('on*Alt', [2.4, 0, 0]), ...ikiYan('on*Pati', [-0.9, 0, 0]),
    ...ikiYan('arka*Ust', [-1.45, 0, 0]), ...ikiYan('arka*Alt', [2.5, 0, 0]), ...ikiYan('arka*Pati', [-0.9, 0, 0]),
    kuyruk1: [0.05, 0.75, 0], kuyruk2: [0, 0.75, 0], kuyruk3: [0, 0.7, 0], kuyruk4: [0, 0.6, 0], kuyruk5: [0, 0.5, 0],
  });
  const esnePoz = poz({
    kalca: [0.42, 0, 0], boyun: [-0.75, 0, 0], kafa: [0.1, 0, 0],
    ...ikiYan('on*Ust', [-1.5, 0, 0]), ...ikiYan('on*Alt', [0.05, 0, 0]), ...ikiYan('on*Pati', [0.9, 0, 0]),
    ...ikiYan('arka*Ust', [-0.55, 0, 0]), ...ikiYan('arka*Alt', [0.25, 0, 0]), ...ikiYan('arka*Pati', [-0.1, 0, 0]),
    kuyruk1: [0.9, 0, 0], kuyruk2: [0.35, 0, 0], kuyruk3: [0.3, 0, 0], kuyruk4: [0.25, 0, 0], kuyruk5: [0.2, 0, 0],
  });
  const comel = poz({
    ...ikiYan('on*Ust', [-0.35, 0, 0]), ...ikiYan('on*Alt', [0.9, 0, 0]), ...ikiYan('on*Pati', [-0.5, 0, 0]),
    ...ikiYan('arka*Ust', [-0.75, 0, 0]), ...ikiYan('arka*Alt', [1.5, 0, 0]), ...ikiYan('arka*Pati', [-0.7, 0, 0]),
  });
  const uzan = poz({
    kalca: [-0.2, 0, 0], ...ikiYan('on*Ust', [-1.0, 0, 0]), ...ikiYan('on*Alt', [0.2, 0, 0]), ...ikiYan('arka*Ust', [0.75, 0, 0]), ...ikiYan('arka*Alt', [0.3, 0, 0]),
    kuyruk1: [0.2, 0, 0], kuyruk2: [0.1, 0, 0],
  });

  return {
    Bekle: klip('Bekle', dongu(4, 16, (f) => ({ karin: 1 + Math.sin(f * 2) * 0.02, poz: poz({ boyun: [-0.55, Math.sin(f) * 0.35, 0], kafa: [0.45, Math.sin(f) * 0.3, 0], ...kuyruk(f * 2, 0.3) }) }))),
    Yuru: klip('Yuru', dongu(0.8, 16, adimla(0.42, 0.006))),
    Kos: klip('Kos', dongu(0.42, 12, adimla(0.75, 0.02))),
    Otur: klip('Otur', dongu(5, 20, (f) => ({ kokY: 0.085, karin: 1 + Math.sin(f * 2) * 0.02, poz: oturPoz(f) }))),
    Uyu: klip('Uyu', dongu(3.4, 8, (f) => ({ kokY: 0.078, gozY: 0.12, karin: 1.02 + Math.sin(f) * 0.05, poz: uyuPoz }))),
    Esne: klip('Esne', [
      { t: 0, poz: AYAKTA }, { t: 0.6, kokY: 0.19, poz: esnePoz }, { t: 1.5, kokY: 0.19, gozY: 0.3, poz: esnePoz }, { t: 2.2, poz: AYAKTA },
    ]),
    Ye: klip('Ye', dongu(1.2, 12, (f) => ({ poz: poz({ boyun: [0.55 + Math.sin(f * 2) * 0.08, 0, 0], kafa: [0.5 + Math.sin(f * 2) * 0.1, 0, 0], gogus: [0.12, 0, 0], ...kuyruk(f, 0.12) }) }))),
    Zipla: klip('Zipla', [{ t: 0, kokY: 0.15, poz: comel }, { t: 0.22, kokY: 0.2, poz: uzan }, { t: 0.55, kokY: 0.2, poz: uzan }, { t: 0.75, kokY: 0.16, poz: comel }]),
    Sev: klip('Sev', dongu(1.1, 12, (f) => ({ gozY: 0.35, poz: poz({ boyun: [-0.45, 0, Math.sin(f) * 0.3], kafa: [0.35, Math.sin(f) * 0.2, Math.sin(f) * 0.25], kuyruk1: [1.35, 0, 0], kuyruk2: [0.15, 0, 0], kuyruk3: [0.05, Math.sin(f * 4) * 0.1, 0], kuyruk4: [0, Math.sin(f * 4) * 0.2, 0], kuyruk5: [0.3, Math.sin(f * 4) * 0.25, 0] }) }))),
  };
}

// ---------- Davranış ----------
export function kediKur(K, grup, graf, baslangic = 'yatak') {
  const { THREE, V3 } = K;
  const { kok } = modelKur(K);
  const govde = new THREE.Group();      // konum ve yön
  govde.add(kok);
  govde.userData.gecilir = true;      // kedi, karakterlerin yol ızgarasında engel sayılmaz
  grup.add(govde);

  const mikser = new THREE.AnimationMixer(kok);
  const eylem = Object.fromEntries(Object.entries(klipleriKur(K)).map(([ad, k]) => [ad, mikser.clipAction(k)]));
  let aktif = null;
  function oynat(ad, hiz = 1, tekSefer = false) {
    const k = eylem[ad];
    if (k !== aktif) {
      k.reset();
      k.setLoop(tekSefer ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
      k.clampWhenFinished = tekSefer;
      k.setEffectiveWeight(1);
      k.play();
      if (aktif) aktif.crossFadeTo(k, 0.35, false);
      aktif = k;
    }
    k.timeScale = hiz;
  }

  // Yumuşak leke gölge ve tıklama küresi
  const golge = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false, alphaMap: K.haleDokusu }));
  golge.rotation.x = -Math.PI / 2;
  golge.position.y = 0.014;
  govde.add(golge);
  const alan = new THREE.Mesh(K.kureGeo(0.34, 12), K.mal.sec);
  alan.position.y = 0.2;
  alan.userData.mekan = 'kedi';
  govde.add(alan);

  // "z" ve kalp balonları
  const balonDoku = (yazi, renk) => K.tuvalDoku(128, 128, (c) => {
    c.font = '700 84px system-ui, "Segoe UI Emoji", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = renk;
    c.fillText(yazi, 64, 70);
  }).doku;
  const zDoku = balonDoku('z', '#c4b5fd'), kalpDoku = balonDoku('♥', '#fb7185');
  const balon = new THREE.Sprite(new THREE.SpriteMaterial({ map: zDoku, transparent: true, opacity: 0, depthWrite: false }));
  balon.scale.setScalar(0.24);
  govde.add(balon);

  // --- Gezinme grafiği ---
  const komsu = {};
  for (const [a, b] of graf.kenarlar) {
    if (!graf.dugumler[a] || !graf.dugumler[b]) continue;
    (komsu[a] ??= []).push(b);
    (komsu[b] ??= []).push(a);
  }
  const dugumY = (ad) => graf.dugumler[ad].y ?? 0;
  function yol(bas, hedef) {
    const once = { [bas]: null }, sira = [bas];
    while (sira.length) {
      const d = sira.shift();
      if (d === hedef) break;
      for (const k of komsu[d] || []) if (!(k in once)) { once[k] = d; sira.push(k); }
    }
    if (!(hedef in once)) return [];
    const liste = [];
    for (let d = hedef; d !== bas; d = once[d]) liste.unshift(d);
    return liste;
  }

  const r = K.rastgele(Date.now() & 0xffff);
  const sec = (liste) => liste[Math.floor(r() * liste.length)];
  const adlar = Object.keys(graf.dugumler).filter((a) => komsu[a]);
  const olan = (etkinlik) => adlar.filter((a) => graf.dugumler[a].etkinlik?.includes(etkinlik));
  const zemin = adlar.filter((a) => !graf.dugumler[a].etkinlik && !graf.dugumler[a].y);

  let dugum = graf.dugumler[baslangic] ? baslangic : adlar[0];
  govde.position.set(graf.dugumler[dugum].x, dugumY(dugum), graf.dugumler[dugum].z);

  // durum: { tur: 'etkinlik', ad, sure } | { tur: 'git' | 'zipla', hedef }
  let durum = { tur: 'etkinlik', ad: 'uyu', sure: 6 + r() * 8 };
  let rota = [], niyet = null, kosuyor = false, sevgi = 0, uyanis = false, hedefAci = 0;
  const adim = { bas: new V3(), son: new V3(), t: 0, sure: 1 };
  const sureSec = (ad) => ({ bekle: 2 + r() * 4, otur: 6 + r() * 9, uyu: 16 + r() * 26, ye: 5 + r() * 4, esne: 2.2 }[ad] ?? 3);

  function planla() {
    if (uyanis) {                                          // uyanınca önce esner
      uyanis = false;
      durum = { tur: 'etkinlik', ad: 'esne', sure: 2.2 };
      return;
    }
    const zar = r();
    let hedef, ad;
    if (zar < 0.4) { hedef = sec(zemin); ad = 'bekle'; }
    else if (zar < 0.56) { hedef = sec(zemin.concat(olan('otur'))); ad = 'otur'; }
    else if (zar < 0.76) { hedef = sec(olan('uyu')); ad = 'uyu'; }
    else if (zar < 0.88) { hedef = sec(olan('ye')); ad = 'ye'; }
    else if (zar < 0.94) { hedef = sec(zemin); ad = 'bekle'; kosuyor = true; }
    else { durum = { tur: 'etkinlik', ad: 'esne', sure: 2.2 }; return; }
    if (!hedef || hedef === dugum) {
      kosuyor = false;
      const uygun = ad === 'ye' || ad === 'uyu' ? graf.dugumler[dugum].etkinlik?.includes(ad) : true;
      durum = { tur: 'etkinlik', ad: uygun ? ad : 'bekle', sure: sureSec(uygun ? ad : 'bekle') };
      return;
    }
    rota = yol(dugum, hedef);
    niyet = ad;
    sonrakiAdim();
  }

  function sonrakiAdim() {
    if (!rota.length) {
      kosuyor = false;
      durum = { tur: 'etkinlik', ad: niyet || 'bekle', sure: sureSec(niyet || 'bekle') };
      niyet = null;
      return;
    }
    const hedef = rota.shift(), h = graf.dugumler[hedef];
    adim.bas.copy(govde.position);
    adim.son.set(h.x, dugumY(hedef), h.z);
    adim.t = 0;
    const zipla = Math.abs(adim.son.y - adim.bas.y) > 0.2;
    const mesafe = Math.hypot(adim.son.x - adim.bas.x, adim.son.z - adim.bas.z);
    adim.sure = zipla ? 0.75 : Math.max(0.2, mesafe / (kosuyor ? HIZ.kos : HIZ.yuru));
    durum = { tur: zipla ? 'zipla' : 'git', hedef };
    if (zipla && aktif === eylem.Zipla) aktif = null;      // art arda zıplamada klip baştan oynasın
  }

  function guncelle(dt, t, hareket = true) {
    if (!govde.parent?.visible) return;
    dt = Math.min(dt, 0.1);
    if (!hareket) {                                        // animasyonlar kapalıysa kedi olduğu yerde uyur
      oynat('Uyu');
      mikser.update(0);
      return;
    }

    if (durum.tur === 'git' || durum.tur === 'zipla') {
      adim.t += dt / adim.sure;
      const k = Math.min(1, adim.t);
      if (durum.tur === 'zipla') {
        govde.position.lerpVectors(adim.bas, adim.son, k * k * (3 - 2 * k));
        govde.position.y += Math.sin(k * Math.PI) * 0.32;
        oynat('Zipla', 1, true);
      } else {
        govde.position.lerpVectors(adim.bas, adim.son, k);
        oynat(kosuyor ? 'Kos' : 'Yuru');
      }
      const dx = adim.son.x - adim.bas.x, dz = adim.son.z - adim.bas.z;
      if (Math.hypot(dx, dz) > 0.01) hedefAci = Math.atan2(dx, dz);
      if (k >= 1) {
        dugum = durum.hedef;
        sonrakiAdim();
      }
    } else {
      durum.sure -= dt;
      const d = graf.dugumler[dugum];
      if (d.bak) hedefAci = Math.atan2(d.bak.x - govde.position.x, d.bak.z - govde.position.z);
      const klipAdi = { bekle: 'Bekle', otur: 'Otur', uyu: 'Uyu', ye: 'Ye', esne: 'Esne', sev: 'Sev' }[durum.ad] || 'Bekle';
      oynat(klipAdi, 1, durum.ad === 'esne');
      if (durum.sure <= 0) {
        if (durum.ad === 'uyu') uyanis = true;
        planla();
      }
    }
    mikser.update(dt);

    let fark = hedefAci - govde.rotation.y;
    fark = Math.atan2(Math.sin(fark), Math.cos(fark));
    govde.rotation.y += fark * Math.min(1, dt * 7);

    // Balon: uyurken "z", sevilince kalp
    const uyuyor = durum.tur === 'etkinlik' && durum.ad === 'uyu';
    sevgi = Math.max(0, sevgi - dt);
    if (sevgi > 0) {
      balon.material.map = kalpDoku;
      balon.material.opacity = Math.min(1, sevgi);
      balon.position.set(0, 0.5 + (1.6 - sevgi) * 0.22, 0);
    } else if (uyuyor) {
      const f = (t * 0.4) % 1;
      balon.material.map = zDoku;
      balon.material.opacity = Math.sin(f * Math.PI) * 0.9;
      balon.position.set(0.1 + f * 0.1, 0.26 + f * 0.36, 0);
    } else balon.material.opacity = 0;
    golge.material.opacity = Math.max(0.08, 0.34 - (govde.position.y - dugumY(dugum)) * 0.6);
  }

  // İlk kare: uyku pozu hemen otursun
  oynat('Uyu');
  mikser.update(0);

  const ETKINLIK = { bekle: 'Etrafı izliyor', otur: 'Oturuyor', uyu: 'Uyuyor', ye: 'Mama yiyor', esne: 'Esniyor', sev: 'Mırlıyor' };
  return {
    nesne: govde,
    alan,
    guncelle,
    // Arayüz için anlık durum
    durum() {
      const d = graf.dugumler[dugum];
      if (durum.tur === 'zipla') return { etkinlik: 'Zıplıyor', yer: graf.dugumler[durum.hedef].yer || d.oda || '' };
      if (durum.tur === 'git') return { etkinlik: kosuyor ? 'Koşuyor' : 'Yürüyor', yer: graf.dugumler[durum.hedef].oda || d.oda || '' };
      return { etkinlik: ETKINLIK[durum.ad] || 'Dinleniyor', yer: d.yer || d.oda || '' };
    },
    konum: () => govde.getWorldPosition(new V3()),
    // Kediyi sev: mırlar, kalp çıkar
    sev() {
      sevgi = 1.6;
      if (durum.tur === 'etkinlik') durum = { tur: 'etkinlik', ad: 'sev', sure: 2.4 };
    },
    // Kediyi adı verilen düğüme çağır (ör. 'masa', 'yatak')
    cagir(hedef) {
      if (!graf.dugumler[hedef] || hedef === dugum || durum.tur !== 'etkinlik') return false;
      const yeni = yol(dugum, hedef);
      if (!yeni.length) return false;
      rota = yeni;
      niyet = graf.dugumler[hedef].etkinlik?.includes('otur') ? 'otur' : graf.dugumler[hedef].etkinlik?.[0] ?? 'bekle';
      uyanis = false;
      kosuyor = false;
      sonrakiAdim();
      return true;
    },
    // Otomatik testler ve ekran görüntüleri için: belirli bir etkinliği (isteğe bağlı olarak bir düğümde) hemen başlatır
    zorla(ad, sure = 30, yer = null) {
      if (yer && graf.dugumler[yer]) {
        dugum = yer;
        govde.position.set(graf.dugumler[yer].x, dugumY(yer), graf.dugumler[yer].z);
      }
      rota = [];
      durum = { tur: 'etkinlik', ad, sure };
    },
  };
}
