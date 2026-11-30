// Karakter yaşamı: ajanlar ofiste yürür, oturur, kalkar, çalışır, mola verir, toplanır, telefonla konuşur.
// Her şey gerçek sistem durumundan türetilir:
//   - ajanın durumu (çalışıyor, boşta, bekliyor, hata, molada) ve mesai durumu,
//   - iletişim kayıtları (sürmekte olan arama, toplantı, ziyaret; yeni gelen mesajlar).
// Karakterler ışınlanmaz: yolları engel ızgarasında (moduller/gezinme.js) bulunur, bu yüzden duvarların ve
// eşyaların içinden geçmezler. Koltuklar ve duraklar ayrılır; yürürken birbirlerinin çevresinden dolanır,
// karşılaşınca sağa çekilir, öndekini bekler; merdivende gidiş ve dönüş şeritleri ayrıdır.
import { KAT_Y } from './mimari.js';

const YURU_HIZI = 1.25, MERDIVEN_HIZI = 0.85, KALKMA_SN = 0.9, OTURMA_SN = 1.0, SERIT = 0.26;
const yumusak = (k) => k * k * (3 - 2 * k);
const sinirla = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- İskelet: model, klipler ----------
const klipOnbellegi = new Map();
function ustDonus(THREE, dugum, kok) {
  const q = new THREE.Quaternion();
  for (let n = dugum; n && n !== kok; n = n.parent) q.premultiply(n.quaternion);
  return q;
}
// Xbot'un yürüme ve bekleme klipleri diğer modele aktarılır. İki iskeletin kemik eksenleri ve kök dönüşleri
// farklı olabildiği için her kemikte dönüş, dinlenme pozuna göre dünya uzayındaki fark olarak taşınır:
//   hedef(t) = [Wh(ebeveyn)^-1 · Wk(ebeveyn)] · kaynak(t) · [Wk(kemik)^-1 · Wh(kemik)]
// (W: dinlenme pozunda model köküne göre dönüş; k: kaynak, h: hedef). Yalnızca dönüş izleri alınır.
// Yön eşlemeli aktarım: her karede kaynak (Xbot) iskeleti klipte oynatılır; hedefin her kemiği, dinlenme
// duruşundan başlayarak alt kemiğe uzanan yönü kaynaktaki yönle aynı olacak biçimde döndürülür (kalça ise
// kaynağın dinlenmeye göre dönüş farkını alır). Dinlenme duruşları farklı iskeletlerde (A/T duruş) kollar
// doğru sarkar; burkulma dinlenme duruşundaki gibi kalır. Sonuç klip kareleri olarak saklanır.
function yonleAktar(K, xbot, kaynakKlip, kok) {
  const { THREE, V3 } = K;
  const ad = (n) => n.replace(/^mixamorig:?/, '');
  const kaynak = {};
  const kaynakKemikler = [];
  xbot.traverse((o) => { if (o.isBone) { kaynak[ad(o.name)] = o; kaynakKemikler.push(o); } });
  const hedefler = [];
  kok.traverse((o) => { if (o.isBone && kaynak[ad(o.name)]) hedefler.push(o); });      // ebeveyn önce gelir
  const cocuk = new Map(hedefler.map((b) => [b, b.children.find((c) => c.isBone && kaynak[ad(c.name)]) ?? null]));
  const hDinlen = hedefler.map((b) => b.quaternion.clone());
  const kDinlen = kaynakKemikler.map((b) => b.quaternion.clone());
  xbot.updateMatrixWorld(true);
  kok.updateMatrixWorld(true);
  const kKokQ = xbot.getWorldQuaternion(new THREE.Quaternion()), hKokQ = kok.getWorldQuaternion(new THREE.Quaternion());
  const kKokTers = kKokQ.clone().invert(), hKokTers = hKokQ.clone().invert();
  const yerel = (q, kokTers) => q.premultiply(kokTers);                                  // dünya → model kökü
  const kKalcaD = yerel(kaynak.Hips.getWorldQuaternion(new THREE.Quaternion()), kKokTers);
  const hKalca = hedefler.find((b) => ad(b.name) === 'Hips');
  const hKalcaD = hKalca ? yerel(hKalca.getWorldQuaternion(new THREE.Quaternion()), hKokTers) : null;

  const mikser = new THREE.AnimationMixer(xbot);
  mikser.clipAction(kaynakKlip).play();
  const N = Math.max(2, Math.round(kaynakKlip.duration * 24)) + 1;
  const zamanlar = new Float32Array(N), degerler = hedefler.map(() => new Float32Array(N * 4));
  const a = new V3(), b = new V3(), simdiki = new V3(), istenen = new V3();
  const q = new THREE.Quaternion(), pq = new THREE.Quaternion(), bq = new THREE.Quaternion();
  for (let i = 0; i < N; i++) {
    const t = (i / (N - 1)) * kaynakKlip.duration;
    zamanlar[i] = t;
    mikser.setTime(t);
    xbot.updateMatrixWorld(true);
    hedefler.forEach((h, j) => {
      h.quaternion.copy(hDinlen[j]);
      h.updateMatrixWorld(true);
      const k = kaynak[ad(h.name)];
      if (h === hKalca) {
        // kalça: kaynağın dinlenmeye göre dönüş farkı, model kökü ekseninde
        const kSimdi = yerel(k.getWorldQuaternion(q), kKokTers);
        const fark = kSimdi.multiply(kKalcaD.clone().invert());
        const hedefD = hKokQ.clone().multiply(fark.multiply(hKalcaD));                      // tekrar dünyaya
        h.parent.getWorldQuaternion(pq);
        h.quaternion.copy(pq.invert().multiply(hedefD));
      } else if (cocuk.get(h)) {
        const c = cocuk.get(h), kc = kaynak[ad(c.name)];
        k.getWorldPosition(a); kc.getWorldPosition(b);
        istenen.subVectors(b, a).normalize().applyQuaternion(kKokTers).applyQuaternion(hKokQ);
        h.getWorldPosition(a); c.getWorldPosition(b);
        simdiki.subVectors(b, a).normalize();
        q.setFromUnitVectors(simdiki, istenen);
        h.parent.getWorldQuaternion(pq);
        h.getWorldQuaternion(bq);
        h.quaternion.copy(pq.invert().multiply(q).multiply(bq));
      }
      h.updateMatrixWorld(true);
      h.quaternion.toArray(degerler[j], i * 4);
    });
  }
  mikser.stopAllAction();
  mikser.uncacheRoot(xbot);
  kaynakKemikler.forEach((k, i) => k.quaternion.copy(kDinlen[i]));
  hedefler.forEach((h, j) => h.quaternion.copy(hDinlen[j]));
  xbot.updateMatrixWorld(true);
  kok.updateMatrixWorld(true);
  return new THREE.AnimationClip(kaynakKlip.name, kaynakKlip.duration,
    hedefler.map((h, j) => new THREE.QuaternionKeyframeTrack(`${h.name}.quaternion`, zamanlar, degerler[j])));
}

function klipleriHazirla(K, tip, kok) {
  if (klipOnbellegi.has(tip)) return klipOnbellegi.get(tip);
  if (tip === 'Erkek' && K.karakterler.Xbot) {
    const sonuc = {};
    for (const ad of ['idle', 'walk']) {
      const kaynak = (K.karakterKlipleri || []).find((c) => c.name === ad);
      if (kaynak) sonuc[ad] = yonleAktar(K, K.karakterler.Xbot, kaynak, kok);
    }
    klipOnbellegi.set(tip, sonuc);
    return sonuc;
  }
  const { THREE } = K;
  const sonuc = {};
  const xbot = K.karakterler.Xbot;
  const q = new THREE.Quaternion();
  for (const ad of ['idle', 'walk']) {
    const kaynak = (K.karakterKlipleri || []).find((c) => c.name === ad);
    if (!kaynak) continue;
    const izler = [];
    for (const iz of kaynak.tracks) {
      if (!iz.name.endsWith('.quaternion')) continue;
      const kemikAdi = iz.name.slice(0, -'.quaternion'.length);
      const hedef = kok.getObjectByName(kemikAdi) ?? kok.getObjectByName(kemikAdi.replace(/^mixamorig:?/, ''));
      if (!hedef) continue;                                 // bu modelde karşılığı olmayan kemik
      const yeni = iz.clone();
      yeni.name = `${hedef.name}.quaternion`;
      const kay = tip !== 'Xbot' && xbot ? xbot.getObjectByName(kemikAdi) : null;
      if (kay) {
        const sol = ustDonus(THREE, hedef.parent, kok).invert().multiply(ustDonus(THREE, kay.parent, xbot));
        const sag = ustDonus(THREE, kay, xbot).invert().multiply(ustDonus(THREE, hedef, kok));
        for (let i = 0; i < yeni.values.length; i += 4) q.fromArray(yeni.values, i).premultiply(sol).multiply(sag).toArray(yeni.values, i);
      }
      izler.push(yeni);
    }
    sonuc[ad] = new THREE.AnimationClip(ad, kaynak.duration, izler);
  }
  klipOnbellegi.set(tip, sonuc);
  return sonuc;
}

// ---------- Görünüm: her ajana özgü kıyafet, ten, saç, boy ve aksesuar ----------
// Ajan sırasına göre paletlerden seçilir (dokuz ajana kadar üst giysiler hep farklıdır). Michelle modelinin dokusu
// renk bölgelerine göre yeniden boyanır: sarı pantolon → alt giysi, gri/kırmızı üst → üst giysi, ten → ten tonu,
// en koyu bölgeler (saç) → saç rengi. Xbot (android) gövdesi üst giysi, eklemleri alt giysi rengini alır.
const USTLER = ['#e9e1d3', '#7d5a86', '#2f3a4f', '#b99ad6', '#c9a05a', '#5b6b5a', '#a8807a', '#f4f1ec', '#46505e'];
const ALTLAR = ['#2b2f3a', '#d9cbb8', '#4a3a34', '#1f2430', '#6b7280', '#8a6c74', '#e8dccb'];
const TENLER = [1.0, 1.35, 0.85, 1.55, 1.18];
const SACLAR = [null, '#4a2c1c', '#7a3a22', '#a07a45', '#26262c'];
// Erkek takımlar için klasik palet: lacivert, antrasit, zeytin, kamel, bordo, krem, gri
const USTLER_ERKEK = ['#2f3a4f', '#46505e', '#5b6b5a', '#8a6c58', '#4a2f36', '#d9cbb8', '#6b7280'];
const ALTLAR_ERKEK = ['#2b2f3a', '#3a3f48', '#d9cbb8', '#4a3a34', '#1f2430'];
export function gorunumSec(n, rol, model = 'Michelle') {
  const erkek = model === 'Erkek';
  return {
    ust: erkek ? USTLER_ERKEK[n % USTLER_ERKEK.length] : USTLER[n % USTLER.length],
    alt: erkek ? ALTLAR_ERKEK[(n * 2 + 1) % ALTLAR_ERKEK.length] : ALTLAR[(n * 3 + 1) % ALTLAR.length],
    ten: TENLER[(n * 2 + 1) % TENLER.length],
    sac: SACLAR[(n * 3 + 2) % SACLAR.length],
    boy: [1.0, 0.96, 1.03, 0.98, 1.05, 0.95, 1.01][n % 7],
    // Kontrol Merkezi, asistan ve yayın: kulaklık; diğerlerinde sırayla gözlük
    aksesuar: ['izleme', 'asistan', 'yayin', 'guvenlik'].includes(rol) ? 'kulaklik' : n % 3 === 1 ? null : 'gozluk',
  };
}

const hsl = (r, g, b) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const dd = mx - mn, s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
  const h = mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
  return [h * 60, s, l];
};
const rgb = (h, s, l) => {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
};
const hexHsl = (hex) => { const v = parseInt(hex.slice(1), 16); return hsl(((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255); };
const dokuOnbellegi = new Map();
function giysiDokusu(K, harita, g) {
  const anahtar = [g.ust, g.alt, g.ten, g.sac].join('|');
  if (dokuOnbellegi.has(anahtar)) return dokuOnbellegi.get(anahtar);
  const img = harita.image;
  if (!img?.width) return harita;
  const cv = document.createElement('canvas');
  cv.width = img.width;
  cv.height = img.height;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.drawImage(img, 0, 0);
  const v = c.getImageData(0, 0, cv.width, cv.height), p = v.data;
  const [uH, uS, uL] = hexHsl(g.ust), [aH, aS, aL] = hexHsl(g.alt), sac = g.sac ? hexHsl(g.sac) : null;
  const sin = (x) => Math.min(0.97, Math.max(0.02, x));
  for (let i = 0; i < p.length; i += 4) {
    const [h, s, l] = hsl(p[i] / 255, p[i + 1] / 255, p[i + 2] / 255);
    let y = null;
    if (h >= 38 && h <= 72 && s > 0.45 && l > 0.28) y = [aH, aS, sin(aL * (l / 0.62))];                       // sarı pantolon
    else if ((h < 14 || h > 338) && s > 0.45 && l > 0.18) y = [uH, uS, sin(uL * (l / 0.42))];                 // kırmızı üst parçalar
    else if (s < 0.13 && l > 0.3 && l < 0.86) y = [uH, uS * 0.85, sin(uL * (l / 0.62))];                      // gri üst
    else if (h >= 10 && h < 38 && s > 0.18 && s < 0.8 && l > 0.12 && l < 0.72) y = [h, s / Math.pow(g.ten, 0.3), sin(l * g.ten)];   // ten
    else if (sac && l < 0.2) y = [sac[0], Math.max(s, sac[1] * 0.75), sin(l * (0.7 + sac[2] * 2.4))];          // saç
    if (!y) continue;
    const [r, gg, b] = rgb(...y);
    p[i] = r * 255;
    p[i + 1] = gg * 255;
    p[i + 2] = b * 255;
  }
  c.putImageData(v, 0, 0);
  const t = new K.THREE.CanvasTexture(cv);
  t.flipY = harita.flipY;
  t.colorSpace = harita.colorSpace;
  t.wrapS = harita.wrapS;
  t.wrapT = harita.wrapT;
  t.anisotropy = 4;
  dokuOnbellegi.set(anahtar, t);
  return t;
}

// Dokuyu piksel piksel yeniden renklendirir: fn(h, s, l) yeni [h, s, l] ya da null (değişmez) döndürür
function dokuTonla(K, harita, anahtar, fn) {
  const tam = `${harita.uuid}|${anahtar}`;
  if (dokuOnbellegi.has(tam)) return dokuOnbellegi.get(tam);
  const img = harita.image;
  if (!img?.width) return harita;
  const cv = document.createElement('canvas');
  cv.width = img.width;
  cv.height = img.height;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.drawImage(img, 0, 0);
  const v = c.getImageData(0, 0, cv.width, cv.height), p = v.data;
  for (let i = 0; i < p.length; i += 4) {
    const y = fn(...hsl(p[i] / 255, p[i + 1] / 255, p[i + 2] / 255));
    if (!y) continue;
    const [r, g, b] = rgb(...y);
    p[i] = r * 255;
    p[i + 1] = g * 255;
    p[i + 2] = b * 255;
  }
  c.putImageData(v, 0, 0);
  const t = new K.THREE.CanvasTexture(cv);
  t.flipY = harita.flipY;
  t.colorSpace = harita.colorSpace;
  t.wrapS = harita.wrapS;
  t.wrapT = harita.wrapT;
  t.anisotropy = 4;
  dokuOnbellegi.set(tam, t);
  return t;
}
const sinir01 = (x) => Math.min(0.97, Math.max(0.02, x));
const tenTonu = (g) => (h, s, l) => [h, s / Math.pow(g.ten, 0.3), sinir01(l * (0.55 + 0.45 * g.ten))];
// Kafa dokusu (yüz ortada, alın üstte, kulaklar u≈0,2 ve 0,8): ten tonlanır, alın çizgisinin üstü kısa saçla boyanır.
// Alın çizgisi: ortada v≈0,17, şakaklarda iner, kulakların üstünde v≈0,27, kulak arkasından enseye doğru v≈0,55.
function kafaDokusu(K, harita, g) {
  const anahtar = `${harita.uuid}|kafa|${g.ten}|${g.sac}`;
  if (dokuOnbellegi.has(anahtar)) return dokuOnbellegi.get(anahtar);
  const tonlu = dokuTonla(K, harita, `ten${g.ten}`, tenTonu(g));
  const kaynak = tonlu.image;
  if (!kaynak?.width) return tonlu;
  const cv = document.createElement('canvas');
  cv.width = kaynak.width;
  cv.height = kaynak.height;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.drawImage(kaynak, 0, 0);
  const W = cv.width, H = cv.height, v = c.getImageData(0, 0, W, H), p = v.data;
  const [sH, sS, sL] = hexHsl(g.sac ?? '#2a2420');
  const yum = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const cizgi = (u) => {
    const dd = Math.abs(u - 0.5);
    if (dd < 0.17) return 0.165 + 0.015 * (dd / 0.17);
    if (dd < 0.27) return 0.18 + 0.09 * yum(0.17, 0.27, dd);
    if (dd < 0.35) return 0.27;
    return 0.27 + 0.28 * yum(0.35, 0.5, dd);
  };
  const r = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
  for (let y = 0; y < H; y++) {
    const vv = y / H;
    if (vv > 0.56) break;
    for (let x = 0; x < W; x++) {
      const u = x / W, sinir = cizgi(u) + (r(x * 7 + y) - 0.5) * 0.006;
      const kat = 1 - yum(sinir - 0.012, sinir + 0.004, vv);                 // alın çizgisinde yumuşak geçiş
      if (kat <= 0) continue;
      const i = (y * W + x) * 4, tel = 0.85 + r(i) * 0.3;
      const [rr, gg, bb] = rgb(sH, sS, sinir01(sL * tel));
      p[i] = p[i] * (1 - kat) + rr * 255 * kat;
      p[i + 1] = p[i + 1] * (1 - kat) + gg * 255 * kat;
      p[i + 2] = p[i + 2] * (1 - kat) + bb * 255 * kat;
    }
  }
  c.putImageData(v, 0, 0);
  const t = new K.THREE.CanvasTexture(cv);
  for (const k of ['flipY', 'colorSpace', 'wrapS', 'wrapT']) t[k] = harita[k];
  t.anisotropy = 4;
  dokuOnbellegi.set(anahtar, t);
  return t;
}

// Erkek model (readyplayer.me): kıyafet parçaları ayrı malzemelerdir; açık bej keten takım hedef renge boyanır
function erkekBoya(K, mal, g) {
  const ad = mal.name;
  const ton = (hex, oran) => { const [H, S, L] = hexHsl(hex); return (h, s, l) => [H, S, sinir01(L * (l / oran))]; };
  if (/Outfit_Top/.test(ad)) mal.map = dokuTonla(K, mal.map, g.ust, ton(g.ust, 0.6));
  else if (/Outfit_Bottom/.test(ad)) mal.map = dokuTonla(K, mal.map, g.alt, ton(g.alt, 0.6));
  else if (/Outfit_Footwear/.test(ad)) mal.map = dokuTonla(K, mal.map, 'koyu', ton('#2a2420', 0.4));
  else if (/Skin/.test(ad)) mal.map = kafaDokusu(K, mal.map, g);
  else if (/Body/.test(ad)) mal.map = dokuTonla(K, mal.map, `ten${g.ten}`, tenTonu(g));
  else if (/Beard/.test(ad)) mal.color.set(g.sac ?? '#2a2420');
}

// Başa takılan aksesuar: gözlük ya da mikrofonlu kulaklık. Model kökünün yerel ekseninde (yüz +z) baş boyuna
// oranla kurulur, sonra baş kemiğine bağlanır (kemikle birlikte döner).
function aksesuarTak(K, isk, tur) {
  const { THREE, V3 } = K;
  const bas = isk.kemik.Head, tepe = isk.kemik.HeadTop_End;
  if (!tur || !bas || !tepe) return;
  isk.kok.updateWorldMatrix(true, true);
  const b = isk.kok.worldToLocal(bas.getWorldPosition(new V3())), u = isk.kok.worldToLocal(tepe.getWorldPosition(new V3()));
  const L = u.distanceTo(b);
  const grp = new THREE.Group();
  grp.position.copy(b);
  const koyu = new THREE.MeshStandardMaterial({ color: 0x2a2420, metalness: 0.6, roughness: 0.35 });
  if (tur === 'gozluk') {
    const altin = new THREE.MeshStandardMaterial({ color: 0xc9a05a, metalness: 1, roughness: 0.3 });
    const cerceve = isk.sira % 2 ? altin : koyu;
    for (const sx of [-1, 1]) {
      const halka = new THREE.Mesh(new THREE.TorusGeometry(0.1 * L, 0.011 * L, 6, 20), cerceve);
      halka.position.set(sx * 0.14 * L, 0.5 * L, 0.5 * L);
      const sap = new THREE.Mesh(new THREE.BoxGeometry(0.01 * L, 0.01 * L, 0.42 * L), cerceve);
      sap.position.set(sx * 0.25 * L, 0.52 * L, 0.3 * L);
      grp.add(halka, sap);
    }
    const kopru = new THREE.Mesh(new THREE.BoxGeometry(0.07 * L, 0.014 * L, 0.014 * L), cerceve);
    kopru.position.set(0, 0.52 * L, 0.5 * L);
    grp.add(kopru);
  } else if (tur === 'kulaklik') {
    const yastik = new THREE.MeshStandardMaterial({ color: 0x3a2c34, roughness: 0.8 });
    const bant = new THREE.Mesh(new THREE.TorusGeometry(0.56 * L, 0.035 * L, 8, 28, Math.PI), koyu);
    bant.position.set(0, 0.42 * L, 0.02 * L);
    grp.add(bant);
    for (const sx of [-1, 1]) {
      const kap = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * L, 0.16 * L, 0.09 * L, 20), yastik);
      kap.rotation.z = Math.PI / 2;
      kap.position.set(sx * 0.55 * L, 0.38 * L, 0.02 * L);
      grp.add(kap);
    }
    const mik = new THREE.Mesh(new THREE.CylinderGeometry(0.012 * L, 0.012 * L, 0.5 * L, 6), koyu);
    mik.rotation.x = Math.PI / 2 - 0.35;
    mik.rotation.z = -0.25;
    mik.position.set(0.4 * L, 0.24 * L, 0.26 * L);
    const ucu = new THREE.Mesh(new THREE.SphereGeometry(0.035 * L, 10, 8), yastik);
    ucu.position.set(0.27 * L, 0.17 * L, 0.48 * L);
    grp.add(mik, ucu);
  }
  grp.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  isk.kok.add(grp);
  bas.attach(grp);
}

// Yüz fotoğrafı (yönetici): başın önüne oturan bombeli ince kabuk (elipsoit dilimi). Doku önden izdüşümle eşlenir;
// fotoğrafın oval kenarları saydamdır, modelin kendi başına karışır. Ölçüler baş boyuna (L: Head → HeadTop_End)
// oranlıdır; kabuk baş kemiğine bağlanır (başla birlikte döner, eğilir). Doku yüklenene dek görünmez.
const YUZ = { cy: 0.33, cz: 0.0, en: 0.47, boy: 0.6, derin: 0.7, yatay: 1.02 };
function yuzTak(K, isk, url) {
  const { THREE, V3 } = K;
  const bas = isk.kemik.Head, tepe = isk.kemik.HeadTop_End;
  if (!url || !bas || !tepe) return null;
  isk.kok.updateWorldMatrix(true, true);
  const b = isk.kok.worldToLocal(bas.getWorldPosition(new V3())), u = isk.kok.worldToLocal(tepe.getWorldPosition(new V3()));
  const L = u.distanceTo(b);
  const t0 = 0.42, t1 = 2.0;                                     // alından çeneye (kutup açısı)
  const geo = new THREE.SphereGeometry(1, 36, 28, Math.PI / 2 - YUZ.yatay, YUZ.yatay * 2, t0, t1);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  const xMax = Math.sin(YUZ.yatay), yUst = Math.cos(t0), yAlt = Math.cos(t0 + t1);
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (2 * xMax), (p.getY(i) - yAlt) / (yUst - yAlt));
  const mal = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.62, envMapIntensity: 0.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const yuz = new THREE.Mesh(geo, mal);
  yuz.scale.set(YUZ.en * L, YUZ.boy * L, YUZ.derin * L);
  yuz.position.set(b.x, b.y + YUZ.cy * L, b.z + YUZ.cz * L);
  yuz.frustumCulled = false;
  yuz.visible = false;
  yuz.renderOrder = 2;
  isk.kok.add(yuz);
  bas.attach(yuz);
  new THREE.TextureLoader().load(url, (doku) => {
    doku.colorSpace = THREE.SRGBColorSpace;
    doku.anisotropy = 4;
    mal.map = doku;
    mal.needsUpdate = true;
    K.atilacak?.push(doku, mal);
    yuz.visible = true;
  });
  return yuz;
}

function iskeletKur(K, ebeveyn, tip, renk, gorunum = null) {
  const { THREE, V3 } = K;
  const kaynak = K.karakterler[tip] || K.karakterler.Xbot || K.karakterler.Michelle;
  if (!kaynak) return null;
  const gercekTip = K.karakterler[tip] ? tip : K.karakterler.Xbot ? 'Xbot' : 'Michelle';
  const kok = K.L.iskeletKopyala(kaynak);
  const kemik = {}, kemikler = [];
  kok.traverse((o) => {
    if (o.isBone) {
      kemik[o.name.replace(/^mixamorig:?/, '')] = o;
      kemikler.push(o);
    }
    if (o.isMesh && gercekTip === 'Erkek' && /Headwear/.test(o.material?.name ?? '')) o.visible = false;   // şapka yerine kısa saç takılır
    if (o.isMesh) {
      o.castShadow = false;                              // gölge yerine ayak altında yumuşak leke kullanılır
      o.frustumCulled = false;
      o.material = o.material.clone();
      o.material.envMapIntensity = 0.25;
      if (gercekTip === 'Xbot') {                          // android: gövde üst giysi, eklemler alt giysi rengi
        const eklem = /joint/i.test(o.material.name);
        const govde = gorunum ? new THREE.Color(gorunum.ust) : new THREE.Color(renk).lerp(new THREE.Color(0x8892b0), 0.45);
        o.material.color.copy(eklem ? (gorunum ? new THREE.Color(gorunum.alt).multiplyScalar(0.6) : new THREE.Color(0x10131f)) : govde.multiplyScalar(0.62));
        o.material.metalness = eklem ? 0.6 : 0.25;
        o.material.roughness = eklem ? 0.45 : 0.5;
      } else if (gercekTip === 'Erkek') {
        if (gorunum && o.material.map) erkekBoya(K, o.material, gorunum);
        else if (gorunum && /Beard/.test(o.material.name)) erkekBoya(K, o.material, gorunum);
        o.material.color.multiplyScalar(0.9);
      } else {
        if (gorunum && o.material.map) o.material.map = giysiDokusu(K, o.material.map, gorunum);
        o.material.color.multiplyScalar(0.8);
      }
    }
  });
  const g = new THREE.Group();
  g.add(kok);
  ebeveyn.add(g);
  g.updateWorldMatrix(true, true);
  // Boy iskeletten ölçülür
  const tepe = (kemik.HeadTop_End || kemik.Head).getWorldPosition(new V3()).y;
  const taban = (kemik.LeftToeBase || kemik.LeftFoot).getWorldPosition(new V3()).y;
  g.scale.setScalar((1.7 * (gorunum?.boy ?? 1)) / Math.max(1e-6, tepe - taban));
  g.updateWorldMatrix(true, true);
  const kalcaY = kemik.Hips.getWorldPosition(new V3()).y - g.getWorldPosition(new V3()).y;

  const mikser = new THREE.AnimationMixer(kok);
  const klipler = klipleriHazirla(K, gercekTip, kok, kemik);
  const eylem = {};
  for (const [ad, k] of Object.entries(klipler)) eylem[ad] = mikser.clipAction(k);
  eylem.idle?.play();
  mikser.update(0);
  g.updateWorldMatrix(true, true);
  const ayak = Math.min(...['LeftToeBase', 'RightToeBase'].map((a) => kemik[a]?.getWorldPosition(new V3()).y ?? 0)) - g.getWorldPosition(new V3()).y;
  const isk = { g, kok, kemik, kemikler, mikser, eylem, kalcaY, ayakY: -ayak + 0.01, q: new THREE.Quaternion(), aktifEylem: 'idle', ayakta: kemikler.map(() => new THREE.Quaternion()), sira: gorunum?.sira ?? 0 };
  aksesuarTak(K, isk, gorunum?.aksesuar);
  return isk;
}

// ---------- Pozlar ----------
// Kemikler dünya yönlerine hizalanır (K.yonlendir). mod: 'yaz' | 'oyun' | 'otur' | 'dinlen' | 'bekle' | 'hata' |
// 'telefon' | 'konus' | 'ic' | 'ye'.
function pozlayici(K) {
  const { THREE, V3 } = K;
  const yon = new V3(), eksen = new V3(0, 1, 0), dq = new THREE.Quaternion(), pq = new THREE.Quaternion(), bq = new THREE.Quaternion();
  let q = null;
  const Y = (x, y, z) => yon.set(x, y, z).normalize().applyQuaternion(q);
  const hizala = (a, b, v) => K.yonlendir(a, b, v);

  // Kemiği dünya ekseni çevresinde döndürür (baş çevirme, onaylama)
  function dunyadaCevir(kemik, ax, aci) {
    if (!kemik || !aci) return;
    dq.setFromAxisAngle(ax, aci);
    kemik.parent.getWorldQuaternion(pq);
    kemik.getWorldQuaternion(bq);
    kemik.quaternion.copy(pq.invert()).multiply(dq).multiply(bq);
    kemik.updateMatrixWorld(true);
  }
  const sagEksen = new V3();

  // Kol: omuz -> dirsek -> bilek -> parmak yönleri (karakterin yerel ekseninde; s: sol +1, sağ -1)
  function kol(b, yan, s, ust, on, el) {
    const elK = b[`${yan}Hand`], parmak = b[`${yan}HandMiddle1`] || elK?.children.find((c) => c.isBone);
    hizala(b[`${yan}Arm`], b[`${yan}ForeArm`], Y(s * ust[0], ust[1], ust[2]));
    hizala(b[`${yan}ForeArm`], elK, Y(s * on[0], on[1], on[2]));
    if (el) hizala(elK, parmak, Y(s * el[0], el[1], el[2]));
  }
  const KOL = {
    yaz: (t, f, s) => { const v = Math.sin(t * 11 + f + s * 1.3) * 0.045; return [[0.28, -0.82, 0.5], [-0.3, -0.12 + v, 1], [-0.12, -0.3 - v, 1]]; },
    masa: () => [[0.28, -0.82, 0.5], [-0.3, -0.12, 1], [-0.12, -0.3, 1]],
    kucak: () => [[0.2, -1, 0.05], [-0.25, -0.5, 1], [-0.1, -0.5, 1]],
    kolcak: () => [[0.38, -0.9, 0.12], [0.02, -0.25, 1], [0, -0.35, 1]],
    kulak: () => [[0.35, -0.72, 0.6], [-0.42, 0.9, -0.05], [-0.3, 1, 0]],
    agiz: () => [[0.3, -0.7, 0.62], [-0.38, 0.86, 0.25], [-0.3, 0.8, 0.3]],
    tut: () => [[0.25, -0.9, 0.35], [-0.12, -0.05, 1], [-0.05, -0.1, 1]],
    el: (t, f, s) => { const v = 0.25 + 0.3 * Math.sin(t * 2.4 + f + s * 2); return [[0.32, -0.85, 0.42], [-0.15 + s * 0, v, 1], [-0.1, v * 0.6 + 0.1, 1]]; },
    sarkik: () => [[0.14, -1, 0.02], [0.05, -1, 0.12], [0, -1, 0.15]],
  };
  const kar = (a, b, k) => a.map((v, i) => v.map((x, j) => x + (b[i][j] - x) * k));

  // Kol seçimi: [sol, sağ]
  function kollar(mod, t, f) {
    const yudum = (hiz) => yumusak(sinirla((Math.sin(t * hiz + f) - 0.45) * 3.2, 0, 1));    // ara sıra ağza götürme
    switch (mod) {
      case 'yaz': return [KOL.yaz(t, f, 1), KOL.yaz(t, f, -1)];
      case 'oyun': return [KOL.yaz(t * 1.4, f, 1), KOL.yaz(t * 1.4, f + 2, -1)];
      case 'hata': return [KOL.masa(), KOL.masa()];
      case 'bekle': return [KOL.kolcak(), KOL.kolcak()];
      case 'telefon': return [KOL.el(t * 0.7, f, 1), KOL.kulak()];
      case 'konus': return [KOL.el(t, f, 1), KOL.el(t, f, -1)];
      case 'ic': return [KOL.kucak(), kar(KOL.tut(), KOL.agiz(), yudum(0.55))];
      case 'ye': return [KOL.tut(), kar(KOL.tut(), KOL.agiz(), yudum(1.3))];
      case 'kahve': return [KOL.masa(), KOL.masa()];
      case 'tasi': return [KOL.sarkik(), KOL.tut()];
      default: return [KOL.kucak(), KOL.kucak()];
    }
  }

  function basBak(a, b, bak, onay) {
    if (bak) {
      const hedefAci = Math.atan2(bak.x - a.konum.x, bak.z - a.konum.z);
      let fark = hedefAci - a.yon;
      fark = sinirla(Math.atan2(Math.sin(fark), Math.cos(fark)), -1.15, 1.15);
      a.basAci += (fark - a.basAci) * 0.12;
    } else a.basAci += (0 - a.basAci) * 0.12;
    if (Math.abs(a.basAci) > 0.01) {
      dunyadaCevir(b.Neck, eksen, a.basAci * 0.35);
      dunyadaCevir(b.Head, eksen, a.basAci * 0.65);
    }
    if (onay) {
      sagEksen.set(1, 0, 0).applyQuaternion(q);
      dunyadaCevir(b.Head, sagEksen, onay);
    }
  }

  // Oturma pozu
  function otur(a, mod, t, koltuk) {
    const b = a.iskelet.kemik, f = a.faz;
    a.iskelet.g.getWorldQuaternion(a.iskelet.q);
    q = a.iskelet.q;
    const egim = { yaz: 0.12, oyun: 0.16, hata: 0.3, kahve: 0.1, konus: 0.02, telefon: -0.04, ic: -0.06, ye: 0.04, bekle: -0.08, dinlen: -0.2 }[mod] ?? -0.08;
    const nefes = Math.sin(t * 1.1 + f) * 0.012;
    hizala(b.Spine, b.Spine1, Y(0, 1, egim * 0.6 + nefes));
    hizala(b.Spine1, b.Spine2, Y(0, 1, egim));
    hizala(b.Spine2, b.Neck, Y(0, 1, egim * 1.1));
    const basOne = mod === 'hata' ? 0.75 : mod === 'yaz' || mod === 'oyun' ? 0.25 : 0.03;
    hizala(b.Neck, b.Head, Y(0, 1, basOne));
    hizala(b.Head, b.HeadTop_End, Y(mod === 'yaz' ? Math.sin(t * 0.7 + f) * 0.06 : Math.sin(t * 0.4 + f) * 0.05, 1, mod === 'hata' ? 0.9 : mod === 'yaz' || mod === 'oyun' ? 0.22 : 0));
    const tabure = koltuk?.tabure;
    for (const [yan, s] of [['Left', 1], ['Right', -1]]) {
      hizala(b[`${yan}UpLeg`], b[`${yan}Leg`], Y(s * 0.1, tabure ? -0.5 : -0.1, 1));
      hizala(b[`${yan}Leg`], b[`${yan}Foot`], Y(s * 0.02, -1, tabure ? -0.15 : 0.1));
      hizala(b[`${yan}Foot`], b[`${yan}ToeBase`], Y(s * 0.1, -0.3, 1));
      hizala(b[`${yan}Shoulder`], b[`${yan}Arm`], Y(s, mod === 'yaz' ? 0.05 : -0.05, 0.08));
    }
    const [sol, sag] = kollar(mod, t, f);
    kol(b, 'Left', 1, ...sol);
    kol(b, 'Right', -1, ...sag);
    const konusuyor = mod === 'konus' || mod === 'telefon';
    basBak(a, b, a.bak, konusuyor ? Math.sin(t * 3.1 + f) * 0.07 : 0);
  }

  // Ayakta: klip pozunun üzerine kollar ve baş
  function ayakta(a, mod, t) {
    const b = a.iskelet.kemik, f = a.faz;
    a.iskelet.g.getWorldQuaternion(a.iskelet.q);
    q = a.iskelet.q;
    if (mod && mod !== 'dur') {
      const [sol, sag] = kollar(mod, t, f);
      if (mod !== 'telefon' && mod !== 'tasi' && mod !== 'ic') kol(b, 'Left', 1, ...sol);
      else if (mod === 'telefon') kol(b, 'Left', 1, ...KOL.sarkik());
      kol(b, 'Right', -1, ...sag);
    }
    const konusuyor = mod === 'konus' || mod === 'telefon';
    basBak(a, b, a.bak, konusuyor ? Math.sin(t * 3.1 + f) * 0.07 : 0);
  }
  return { otur, ayakta };
}

// ---------- Sistem ----------
// o.gez: engel ızgarası ve yol bulucu (moduller/gezinme.js)
export function aktorSistemiKur(K, o) {
  const { THREE, V3 } = K;
  const { yer, katlar, odalar, mekanlar, gez } = o;
  const grup = new THREE.Group();
  o.kok.add(grup);
  const poz = pozlayici(K);
  const r = K.rastgele(97);
  const ry = K.rastgele(311);       // yöneticinin kendi dizisi: ajanların rastgele seçimlerini kaydırmaz
  const katNo = (y) => sinirla(Math.round(y / KAT_Y), 0, katlar.length - 1);
  const yonV = (aci) => [Math.sin(aci), Math.cos(aci)];
  // İki bina: loft ve kampüs. Bina, köprünün ortasına göre x konumundan anlaşılır; katlar arası her binanın kendi
  // merdiveninden, binalar arası zemin kattaki köprüden geçilir.
  const kp = yer.kampus && o.kampusVar ? yer.kampus : null;
  const kampusta = (x) => !!kp && x > (yer.x1 + kp.x0) / 2;
  const merdivenOf = (kampus) => (kampus ? kp.merdiven : yer.merdiven);
  const katGorunur = o.katGorunur ?? ((kat) => katlar[kat].grup.visible);

  // --- Koltuklar ve duraklar ---
  const koltuklar = new Map();      // kimlik -> { x, y, z, ry, yuk, tabure, mekan, mod, sahip, yak: { x, z, cx, cz } }
  const duraklar = new Map();       // kimlik -> { x, y, z, ry, sahip }
  // Koltuğa yaklaşma noktası: önce önü, sonra yanları, en son arkası denenir; boş ve erişilebilir ilk nokta seçilir.
  // Oturma ve kalkma hareketi bu noktadan koltuğa bir eğri boyunca yapılır (yandan ya da arkadan gelen karakter
  // koltuğun içinden değil yanından dolanır).
  const ACILAR = [[0, 0], [Math.PI / 2, 0.35], [-Math.PI / 2, 0.35], [Math.PI / 4, 0.5], [-Math.PI / 4, 0.5], [Math.PI * 0.75, 0.8], [-Math.PI * 0.75, 0.8], [Math.PI, 1.0]];
  function yaklasimBul(kt) {
    const f = katNo(kt.y);
    let en = null;
    for (const [aci, ceza] of ACILAR) {
      const [dx, dz] = yonV(kt.ry + aci);
      for (let d = 0.45; d <= 1.36; d += 0.1) {
        const x = kt.x + dx * d, z = kt.z + dz * d;
        if (!gez.anaBos(f, x, z)) continue;
        if (!en || d + ceza < en.puan) en = { x, z, puan: d + ceza, aci };
        break;
      }
    }
    if (!en) {
      const p = gez.yakinBos(f, kt.x, kt.z, 3);
      en = p ? { x: p[0], z: p[1], aci: Math.PI } : { x: kt.x, z: kt.z, aci: 0 };
    }
    let cx = (en.x + kt.x) / 2, cz = (en.z + kt.z) / 2;
    if (Math.abs(en.aci) > 1.0) {                            // yandan ya da arkadan: koltuğun yanından dolan
      const [lx, lz] = yonV(kt.ry + (en.aci >= 0 ? 1 : -1) * Math.PI / 2), [fx, fz] = yonV(kt.ry);
      cx = kt.x + lx * 0.55 + fx * 0.12;
      cz = kt.z + lz * 0.55 + fz * 0.12;
    }
    kt.yak = { x: en.x, z: en.z, cx, cz, aci: en.aci };
  }
  function koltukEkle(id, s, y, mekan) {
    const kt = { id, x: s.x, y, z: s.z, ry: s.ry, yuk: s.yuk, tabure: !!s.tabure, mod: s.mod ?? null, mekan, sahip: null, yak: null };
    yaklasimBul(kt);
    koltuklar.set(id, kt);
    return kt;
  }
  function durakEkle(id, d, y) {
    const p = gez.yakinBos(katNo(y), d.x, d.z, 2) ?? [d.x, d.z];
    duraklar.set(id, { id, x: p[0], y, z: p[1], ry: d.ry, sahip: null });
  }
  for (const m of Object.values(mekanlar)) {
    const y = m.kat * KAT_Y;
    (m.oturma || []).forEach((s, i) => koltukEkle(`${m.id}:${i}`, s, y, m.id));
    for (const [ad, d] of Object.entries(m.duraklar || {})) durakEkle(ad, d, y);
  }
  const odaBilgisi = new Map();
  for (const oda of odalar) {
    if (!oda.ajanId) continue;
    // Oda grubunun yerel koordinatı dünyaya çevrilir (odalar 0 ya da π, Kontrol Merkezi konsolları -π/2 döner)
    const y = oda.kat * KAT_Y, X = oda.grup.position.x, Z = oda.grup.position.z, ry = oda.grup.rotation.y;
    const c = Math.cos(ry), sn = Math.sin(ry);
    const L = (lx, lz) => [X + lx * c + lz * sn, Z - lx * sn + lz * c];
    const koltuk = L(0, -0.78);
    koltukEkle(`masa:${oda.ajanId}`, { x: koltuk[0], z: koltuk[1], ry, yuk: 0.6 }, y, 'oda');
    // Ziyaretçi durakları: masanın önünde (konsollarda yanında), ev sahibine dönük
    (oda.misafir ?? [[-0.75, 1.2], [0.75, 1.2], [0, 1.85]]).forEach(([lx, lz], i) => {
      const p = L(lx, lz);
      durakEkle(`misafir:${oda.ajanId}:${i}`, { x: p[0], z: p[1], ry: 0 }, y);
      const d = duraklar.get(`misafir:${oda.ajanId}:${i}`);
      d.ry = Math.atan2(koltuk[0] - d.x, koltuk[1] - d.z);
    });
    const tel = L(0.5, -0.08);
    odaBilgisi.set(oda.ajanId, { oda, y, telefonYeri: new V3(tel[0], y + 0.795, tel[1]), masa: new V3(X, y + 1.0, Z), koltuk: new V3(koltuk[0], y + 1.2, koltuk[1]) });
  }
  const havuz = (mekan) => [...koltuklar.values()].filter((kt) => kt.mekan === mekan);
  const kampusAjani = (id) => !!odaBilgisi.get(id)?.oda.kampus;

  // --- Eşyalar: telefon, fincan (buharlı), tabak ---
  const telefonGovde = K.yKutu(0.07, 0.008, 0.145, 0.004);
  const ekranIsik = () => new THREE.MeshStandardMaterial({ color: 0x05070f, emissive: 0x38bdf8, emissiveIntensity: 0.15, roughness: 0.3 });
  const fincanGeo = new THREE.CylinderGeometry(0.036, 0.028, 0.085, 16, 1, true);
  const kahveMal = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.5 });
  const suMal = new THREE.MeshStandardMaterial({ color: 0x9bd8ff, roughness: 0.1, transparent: true, opacity: 0.6 });
  const bardakMal = new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, roughness: 0.05, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
  const fincanMal = new THREE.MeshStandardMaterial({ color: 0xe8ecf7, roughness: 0.35, side: THREE.DoubleSide });
  const buharDoku = K.tuvalDoku(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,0.7)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  }).doku;
  const golgeGeo = new THREE.CircleGeometry(0.34, 24);
  const golgeMal = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false, alphaMap: K.haleDokusu });

  function esyalariKur() {
    const telefon = new THREE.Group();
    telefon.add(new THREE.Mesh(telefonGovde, K.mal.siyah));
    const ekranMal = ekranIsik();
    const ekran = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.13), ekranMal);
    ekran.rotation.x = -Math.PI / 2;
    ekran.position.y = 0.0046;
    telefon.add(ekran);
    const fincan = new THREE.Group();                       // içecek: kahve fincanı ya da su bardağı
    const kap = new THREE.Mesh(fincanGeo, fincanMal);
    const sivi = new THREE.Mesh(new THREE.CircleGeometry(0.033, 16), kahveMal);
    sivi.rotation.x = -Math.PI / 2;
    sivi.position.y = 0.03;
    const kulp = new THREE.Mesh(K.onbellek('fincanKulp', () => new THREE.TorusGeometry(0.022, 0.005, 6, 12)), fincanMal);
    kulp.position.x = 0.04;
    const buhar = new THREE.Sprite(new THREE.SpriteMaterial({ map: buharDoku, transparent: true, opacity: 0.5, depthWrite: false }));
    buhar.scale.set(0.07, 0.12, 1);
    buhar.position.y = 0.11;
    fincan.add(kap, sivi, kulp, buhar);
    const tabak = new THREE.Group();                        // tabakta sandviç
    tabak.add(new THREE.Mesh(K.onbellek('tabak', () => new THREE.CylinderGeometry(0.1, 0.07, 0.014, 20)), fincanMal));
    const ekmek = new THREE.MeshStandardMaterial({ color: 0xd9a55b, roughness: 0.8 });
    for (const [yy, mal] of [[0.016, ekmek], [0.03, new THREE.MeshStandardMaterial({ color: 0x5fae4a, roughness: 0.8 })], [0.042, ekmek]]) {
      const kat = new THREE.Mesh(K.yKutu(0.1, 0.012, 0.075, 0.005), mal);
      kat.position.y = yy;
      tabak.add(kat);
    }
    const golge = new THREE.Mesh(golgeGeo, golgeMal);
    golge.rotation.x = -Math.PI / 2;
    for (const n of [telefon, fincan, tabak, golge]) grup.add(n);
    fincan.visible = tabak.visible = false;
    return { telefon, ekranMal, fincan, kap, sivi, kulp, buhar, tabak, golge };
  }

  // --- Aktörler ---
  const aktorler = new Map();
  let veri = null, simdi = 0, ilkVeri = true;
  const gorulen = new Map();          // mesaj kimliği -> ilk görüldüğü an (sn)
  // Model: ajan kaydındaki karakter alanı (kadin → Michelle, erkek → readyplayer.me avatarı, android → Xbot);
  // alan yoksa kadın ve erkek sırayla. Her ajanın kendi kıyafeti, teni, saçı ve aksesuarı vardır.
  const MODELLER = { kadin: 'Michelle', erkek: 'Erkek', android: 'Xbot' };
  let kacinci = 0;
  odalar.forEach((oda) => {
    if (!oda.ajanId) return;
    const sira = odalar.indexOf(oda), n = kacinci++;
    const model = MODELLER[oda.karakter] ?? (n % 2 ? 'Erkek' : 'Michelle');
    const gorunum = { ...gorunumSec(n, oda.rol, model), sira: n };
    const iskelet = iskeletKur(K, grup, model, oda.aksan, gorunum);
    if (!iskelet) return;
    const kt = koltuklar.get(`masa:${oda.ajanId}`);
    kt.sahip = oda.ajanId;
    aktorler.set(oda.ajanId, {
      id: oda.ajanId, sira, iskelet, ajan: null, faz: sira * 1.7 + 0.4,
      konum: new V3(kt.x, kt.y, kt.z), yon: kt.ry, w: 1, hal: 'otur', gecis: 0,
      yer: { tur: 'koltuk', id: kt.id }, hedef: { tur: 'koltuk', id: kt.id },
      rota: [], rotaHedef: null, vx: 0, vz: 1, hizK: 0, duruyor: false, durSn: 0, izin: 0, denendi: false,
      plan: null, mod: 'otur', bak: null, basAci: 0, yazBitis: 0, metin: '', yokNedeni: null, biriken: 0, gorunur: true, varMi: true,
      esya: null, tasiyor: null, zorla: null, gecisBas: new V3(), gecisYon: 0, gecisId: null,
    });
  });
  // Genel Yönetici: kendi odasındaki masada çalışır; arada kalkıp ofisi dolaşır, ekibine uğrar, kahve alır,
  // yaşam alanında oturur. Yüzü (varsa) yöneticinin fotoğrafıdır; kıyafet ve saç fotoğrafa göre seçilir.
  const yonKoltuk = mekanlar.yonetici?.masaKoltugu;
  if (yonKoltuk) {
    const gorunum = { ust: '#1d1b22', alt: '#2a2730', ten: 2.9, sac: '#e2c48c', boy: 0.97, aksesuar: null, sira: 0 };
    const iskelet = iskeletKur(K, grup, 'Michelle', 0xb79ad6, gorunum);
    if (iskelet) {
      yuzTak(K, iskelet, o.yoneticiYuz);
      const kt = koltukEkle('masa:yonetici', yonKoltuk, 0, 'yonetici-masa');
      kt.sahip = 'yonetici';
      aktorler.set('yonetici', {
        id: 'yonetici', yonetici: true, sira: odalar.length + 1, iskelet, ajan: null, faz: 2.3,
        konum: new V3(kt.x, kt.y, kt.z), yon: kt.ry, w: 1, hal: 'otur', gecis: 0,
        yer: { tur: 'koltuk', id: kt.id }, hedef: { tur: 'koltuk', id: kt.id },
        rota: [], rotaHedef: null, vx: 0, vz: 1, hizK: 0, duruyor: false, durSn: 0, izin: 0, denendi: false,
        plan: null, mod: 'otur', bak: null, basAci: 0, yazBitis: 0, metin: '', yokNedeni: null, biriken: 0, gorunur: true, varMi: true,
        esya: null, tasiyor: null, zorla: null, gecisBas: new V3(), gecisYon: 0, gecisId: null,
      });
    }
  }
  for (const a of aktorler.values()) a.esya = esyalariKur();

  const ad = (id) => (id === 'yonetici' ? veri?.ofis?.yonetici?.ad ?? 'Yönetici' : veri?.ajanlar.find((x) => x.id === id)?.ad ?? id);
  const yas = (iso) => (Date.now() - new Date(iso).getTime()) / 1000;
  const aramam = (id) => veri?.iletisim?.aramalar.find((c) => c.arayan === id || c.aranan === id) ?? null;
  const toplantim = (id) => veri?.iletisim?.toplantilar.find((x) => x.katilimcilar.includes(id)) ?? null;

  const ayni = (x, y2) => !!x && !!y2 && x.tur === y2.tur && x.id === y2.id;
  const yerNesnesi = (h) => (h.tur === 'koltuk' ? koltuklar.get(h.id) : duraklar.get(h.id));
  function bosalt(a, h) {
    const n = h && yerNesnesi(h);
    if (n && n.sahip === a.id && !(h.tur === 'koltuk' && h.id === `masa:${a.id}`)) n.sahip = null;
  }
  function ayir(a, liste, rr = r) {
    const bos = liste.filter((n) => !n.sahip || n.sahip === a.id);
    if (!bos.length) return null;
    const n = bos.find((x) => x.sahip === a.id) || bos[Math.floor(rr() * bos.length)];
    n.sahip = a.id;
    return n;
  }
  const masam = (a, mod) => ({ tur: 'koltuk', id: `masa:${a.id}`, mod });

  // Ajanın gerçek durumuna göre nerede olması gerektiğini belirler
  function hedefBelirle(a) {
    const durum = a.ajan?.durum ?? 'boşta';
    const mesaiAcik = veri?.mesai.durum === 'açık';
    const t = toplantim(a.id);
    a.bak = null;
    if (a.zorla) {                                          // tanı: karakteri belirli bir yere gönder
      a.metin = 'Tanı';
      return a.zorla;
    }

    if (t) {
      a.plan = null;
      const digerleri = t.katilimcilar.filter((k) => k !== a.id);
      if (t.tur === 'toplantı') {
        // Katılımcıların hepsi kampüsteyse toplantı kampüsün konferans salonunda yapılır
        const salon = havuz('konferans').length && t.katilimcilar.every(kampusAjani) ? 'konferans' : 'toplanti';
        const kt = koltuklar.get(`${salon}:${t.katilimcilar.indexOf(a.id)}`);
        if (kt) {
          kt.sahip = a.id;
          const konusan = t.katilimcilar[Math.floor(simdi / 5.5) % t.katilimcilar.length];
          const hedefKisi = aktorler.get(konusan === a.id ? digerleri[Math.floor(simdi / 11) % Math.max(1, digerleri.length)] : konusan);
          a.bak = hedefKisi?.hal === 'otur' ? hedefKisi.konum : mekanlar[salon]?.bak ? new V3(...mekanlar[salon].bak) : null;
          a.metin = salon === 'konferans' ? `Konferans salonunda toplantıda: ${t.konu}` : `Toplantıda: ${t.konu}`;
          a.yokNedeni = 'Toplantıda';
          return { tur: 'koltuk', id: kt.id, mod: konusan === a.id ? 'konus' : 'otur' };
        }
      } else if (t.yer === a.id) {                          // ev sahibi: masasında, ziyaretçiye dönük
        const misafir = aktorler.get(digerleri[0]);
        a.bak = misafir?.konum ?? null;
        a.metin = `Ziyaretçisiyle görüşüyor: ${t.konu}`;
        return masam(a, Math.floor(simdi / 5) % 2 ? 'konus' : 'otur');
      } else if (odaBilgisi.has(t.yer)) {
        const misafirSirasi = t.katilimcilar.filter((k) => k !== t.yer).indexOf(a.id);
        const durak = duraklar.get(`misafir:${t.yer}:${Math.min(2, Math.max(0, misafirSirasi))}`);
        a.bak = odaBilgisi.get(t.yer).koltuk;
        a.metin = `${ad(t.yer)} adlı ajanı ziyaret ediyor: ${t.konu}`;
        a.yokNedeni = 'Ziyarette';
        return { tur: 'durak', id: durak.id, mod: Math.floor(simdi / 5) % 2 ? 'dur' : 'konus' };
      }
    }

    if (a.yonetici) return yoneticiHedefi(a);

    if (durum === 'molada') {
      if (a.plan?.tur !== 'mola') a.plan = { tur: 'mola', asama: 'hazirla', secim: ['kahve', 'su', 'yemek'][Math.floor(r() * 3)], sure: 0, koltuk: null };
      const p = a.plan;
      a.yokNedeni = 'Molada';
      // Yemek: çatıdaki yemekhanenin büfesinden tabak alınır, yemekhanede yenir (yemekhane yoksa mutfak ve mola odası)
      // Kampüs ajanı molasını kampüsün kafeteryasında (doluysa sosyal alanda) verir
      if (kampusAjani(a.id) && havuz('kafeterya').length) {
        if (p.asama === 'hazirla') {
          const ad2 = p.secim === 'kahve' ? 'kampus-kahve' : p.secim === 'su' ? 'kampus-su' : 'kampus-bufe';
          const durak = ayir(a, [duraklar.get(ad2), duraklar.get('kampus-kahve')].filter(Boolean));
          a.metin = p.secim === 'kahve' ? 'Kafeteryada kahve alıyor' : p.secim === 'su' ? 'Kafeteryada su alıyor' : 'Kafeteryada tabağını alıyor';
          if (durak) return { tur: 'durak', id: durak.id, mod: 'kahve' };
          p.asama = 'otur';
        }
        if (!p.koltuk || koltuklar.get(p.koltuk)?.sahip !== a.id) p.koltuk = ayir(a, havuz('kafeterya'))?.id ?? ayir(a, havuz('sosyal'))?.id ?? null;
        const yer2 = koltuklar.get(p.koltuk)?.mekan === 'sosyal' ? 'Sosyal alanda' : 'Kafeteryada';
        a.metin = p.secim === 'kahve' ? `${yer2} kahve içiyor` : p.secim === 'su' ? `${yer2} su içiyor` : `${yer2} yemek yiyor`;
        if (p.koltuk) return { tur: 'koltuk', id: p.koltuk, mod: Math.floor(simdi / 24 + a.sira) % 3 === 2 ? 'dinlen' : p.secim === 'yemek' ? 'ye' : 'ic' };
        return masam(a, 'dinlen');
      }
      const yemekhane = p.secim === 'yemek' && havuz('yemekhane').length > 0;
      if (p.asama === 'hazirla' && yemekhane && duraklar.get('bufe')) {
        const durak = ayir(a, [duraklar.get('bufe')]);
        a.metin = 'Yemekhanede büfeden tabağını alıyor';
        if (durak) return { tur: 'durak', id: durak.id, mod: 'kahve' };
        p.asama = 'otur';
      }
      if (p.asama === 'hazirla') {
        const durak = ayir(a, [duraklar.get(p.secim === 'kahve' ? 'kahve' : 'su'), duraklar.get(p.secim === 'kahve' ? 'su' : 'kahve')].filter(Boolean));
        a.metin = p.secim === 'kahve' ? 'Mutfakta kahve hazırlıyor' : p.secim === 'su' ? 'Mutfakta su alıyor' : 'Mutfakta yemeğini hazırlıyor';
        if (durak) return { tur: 'durak', id: durak.id, mod: 'kahve' };
        p.asama = 'otur';
      }
      if (!p.koltuk || koltuklar.get(p.koltuk)?.sahip !== a.id) {
        p.koltuk = (yemekhane ? ayir(a, havuz('yemekhane'))?.id : null) ?? ayir(a, havuz('mola'))?.id ?? ayir(a, havuz('yasam'))?.id ?? null;
      }
      const yer = koltuklar.get(p.koltuk)?.mekan === 'yemekhane' ? 'Yemekhanede' : 'Mola odasında';
      a.metin = p.secim === 'kahve' ? `${yer} kahve içiyor` : p.secim === 'su' ? `${yer} su içiyor` : `${yer} yemek yiyor`;
      if (p.koltuk) return { tur: 'koltuk', id: p.koltuk, mod: Math.floor(simdi / 24 + a.sira) % 3 === 2 ? 'dinlen' : p.secim === 'yemek' ? 'ye' : 'ic' };
      return masam(a, 'dinlen');
    }

    if (!mesaiAcik && durum === 'boşta') {                  // mesai dışı: serbest zaman
      const p = a.plan?.tur === 'serbest' ? a.plan : (a.plan = { tur: 'serbest', koltuk: null, bitis: 0 });
      if (simdi > p.bitis || !p.koltuk || koltuklar.get(p.koltuk)?.sahip !== a.id) {
        if (p.koltuk) bosalt(a, { tur: 'koltuk', id: p.koltuk });
        const zar = r();
        // Kampüs ajanları çoğunlukla kampüsün sosyal alanında; arada loftun gaming odasına ya da kış bahçesine gider
        const sira2 = kampusAjani(a.id)
          ? (zar < 0.4 ? ['sosyal', 'kafeterya', 'resepsiyon'] : zar < 0.75 ? ['kafeterya', 'sosyal', 'resepsiyon'] : zar < 0.88 ? ['gaming', 'sosyal'] : ['kisbahcesi', 'kafeterya'])
          : zar < 0.35 ? ['gaming', 'kisbahcesi', 'yasam', 'mola'] : zar < 0.55 ? ['kisbahcesi', 'yemekhane', 'yasam', 'gaming']
            : zar < 0.72 ? ['yasam', 'mola', 'gaming'] : zar < 0.86 ? ['yemekhane', 'mola', 'gaming'] : ['mola', 'gaming', 'yasam'];
        p.koltuk = null;
        for (const m of sira2) { const kt = ayir(a, havuz(m)); if (kt) { p.koltuk = kt.id; break; } }
        p.bitis = simdi + 55 + r() * 80;
        p.icecek = r() < 0.5;
      }
      const kt = p.koltuk && koltuklar.get(p.koltuk);
      a.yokNedeni = 'Mesai dışı';
      if (kt) {
        a.metin = kt.mekan === 'gaming' ? (kt.mod === 'oyun' ? 'Gaming odasında oyun oynuyor' : 'Gaming odasında dinleniyor')
          : { mola: 'Mola odasında dinleniyor', kisbahcesi: 'Kış bahçesinde dinleniyor', yemekhane: 'Çatı terasında oturuyor', sosyal: 'Kampüsün sosyal alanında dinleniyor', kafeterya: 'Kampüs kafeteryasında oturuyor', resepsiyon: 'Kampüs bekleme salonunda oturuyor' }[kt.mekan] ?? 'Yaşam alanında dinleniyor';
        return { tur: 'koltuk', id: kt.id, mod: kt.mod ?? (p.icecek ? 'ic' : 'dinlen') };
      }
      a.metin = 'Masasında dinleniyor';
      return masam(a, 'dinlen');
    }

    a.plan = null;
    a.yokNedeni = null;
    a.metin = { 'çalışıyor': 'Masasında çalışıyor', 'bekliyor': 'Masasında yanıt bekliyor', 'hata': 'Masasında hatayı inceliyor' }[durum] ?? 'Masasında, görev bekliyor';
    return masam(a, { 'çalışıyor': 'yaz', 'bekliyor': 'bekle', 'hata': 'hata' }[durum] ?? 'otur');
  }

  // Yöneticinin günü: çoğunlukla masasında; plan süresi dolunca bir sonraki uğrak seçilir, her uğraktan sonra
  // masaya döner. Mesaide çalışan bir ajanın masasına uğrar, mutfaktan kahve alır ya da yaşam alanında oturur;
  // mesai dışında masasında ya da yaşam alanında dinlenir. Toplantı ve ziyaretler (iletişim kaydı) önceliklidir.
  const yoneticiMasasi = (mod) => ({ tur: 'koltuk', id: 'masa:yonetici', mod });
  function yoneticiPlani(a, mesaiAcik, onceki) {
    const kal = (n, a0, b0) => {                            // yürüyüş süresi + orada kalma süresi
      const yol = n ? (Math.hypot(n.x - a.konum.x, n.z - a.konum.z) * 1.5) / YURU_HIZI : 0;
      return simdi + yol + a0 + ry() * (b0 - a0);
    };
    const masa = (sure0, sure1) => ({
      tur: 'yonetici', ugrak: 'masa', hedef: yoneticiMasasi(mesaiAcik ? (ry() < 0.65 ? 'yaz' : 'otur') : 'otur'),
      bitis: kal(null, sure0, sure1), metin: mesaiAcik ? 'Masasında çalışıyor' : 'Masasında dinleniyor',
    });
    if (onceki && onceki !== 'masa') return masa(45, 100);
    if (!onceki) return masa(25, 60);                       // açılışta önce masasında
    const zar = ry();
    if (mesaiAcik && zar < 0.35) {
      const calisan = [...aktorler.values()].filter((b) => !b.yonetici && b.ajan?.durum === 'çalışıyor' && !kampusAjani(b.id) && b.hal === 'otur');
      const b = calisan[Math.floor(ry() * calisan.length)];
      const durak = b && ayir(a, [0, 1, 2].map((i) => duraklar.get(`misafir:${b.id}:${i}`)).filter(Boolean), ry);
      if (durak) return { tur: 'yonetici', ugrak: 'ekip', hedef: { tur: 'durak', id: durak.id, mod: 'konus' }, bak: odaBilgisi.get(b.id)?.koltuk ?? null, bitis: kal(durak, 12, 22), metin: `${ad(b.id)} ile konuşuyor`, yok: 'Ekibinin yanında' };
    }
    if (zar < 0.6) {
      const durak = ayir(a, [duraklar.get('kahve'), duraklar.get('su')].filter(Boolean), ry);
      if (durak) return { tur: 'yonetici', ugrak: 'kahve', hedef: { tur: 'durak', id: durak.id, mod: 'kahve' }, bitis: kal(durak, 7, 11), metin: 'Mutfakta kahve alıyor', yok: 'Mutfakta' };
    }
    const kt = ayir(a, havuz('yasam'), ry);
    if (kt) return { tur: 'yonetici', ugrak: 'yasam', hedef: { tur: 'koltuk', id: kt.id, mod: mesaiAcik ? 'ic' : 'dinlen' }, bitis: kal(kt, 20, 40), metin: mesaiAcik ? 'Yaşam alanında kahvesini içiyor' : 'Yaşam alanında dinleniyor', yok: 'Yaşam alanında' };
    return masa(45, 100);
  }
  function yoneticiHedefi(a) {
    const mesaiAcik = veri?.mesai.durum === 'açık';
    let p = a.plan?.tur === 'yonetici' ? a.plan : null;
    if (p?.erken && simdi > 0) { p.bitis += simdi; p.erken = false; }   // ilk veri sahne saati başlamadan geldiyse
    if (!p || simdi > p.bitis) {
      p = a.plan = yoneticiPlani(a, mesaiAcik, p?.ugrak ?? null);
      p.erken = simdi === 0;
    }
    a.bak = p.bak ?? null;
    a.metin = p.metin;
    a.yokNedeni = p.yok ?? null;
    return p.hedef;
  }

  function hedefGuncelle(a) {
    const yeni = hedefBelirle(a);
    if (!ayni(a.hedef, yeni)) {
      bosalt(a, a.hedef);
      const n = yerNesnesi(yeni);
      if (n) n.sahip = a.id;
    }
    a.hedef = yeni;
  }

  // Aktörü hedefine anında yerleştirir (ilk açılış ve ofisin yeniden kurulması)
  function yerlestir(a) {
    hedefGuncelle(a);
    if (a.plan?.tur === 'mola') { a.plan.asama = 'otur'; hedefGuncelle(a); }
    const n = yerNesnesi(a.hedef);
    a.konum.set(n.x, n.y, n.z);
    a.yon = n.ry ?? 0;
    a.yer = { tur: a.hedef.tur, id: a.hedef.id };
    a.hal = a.hedef.tur === 'koltuk' ? 'otur' : 'ayakta';
    a.w = a.hedef.tur === 'koltuk' ? 1 : 0;
    a.rota = [];
  }

  // --- Yol: kat içinde ızgarada, katlar arasında merdivenden (çıkış ve iniş şeritleri ayrı) ---
  function duranlar(a, hepsi = false) {
    const liste = [];
    for (const b of aktorler.values()) {
      if (b === a || !b.varMi || b.hal === 'otur' || Math.abs(b.konum.y - a.konum.y) > 0.9) continue;
      if (!hepsi && !(b.hal === 'ayakta' && b.yer)) continue;
      if (Math.hypot(b.konum.x - a.konum.x, b.konum.z - a.konum.z) < 0.62) continue;
      liste.push({ x: b.konum.x, z: b.konum.z, r: 0.58 });
    }
    return liste;
  }
  function rotaKur(a, hx, hy, hz, engeller) {
    const hedefKat = katNo(hy), noktalar = [];
    let k = katNo(a.konum.y), cx = a.konum.x, cz = a.konum.z;
    const parca = (bx, bz) => gez.yol(k, cx, cz, bx, bz, engeller) ?? (engeller.length ? gez.yol(k, cx, cz, bx, bz) : null);
    // Bir binanın merdiveniyle verilen kata çıkış ya da iniş
    const kataGit = (kampus, hedef) => {
      const mer = merdivenOf(kampus), zm = (mer.z0 + mer.z1) / 2;
      while (k !== hedef) {
        const yukari = hedef > k, alt = yukari ? k : k - 1, z = zm + (yukari ? -SERIT : SERIT);
        const altUc = [mer.xAlt + 0.55, z], ustUc = [mer.xUst - 0.62, z];
        const giris = yukari ? altUc : ustUc, cikis = yukari ? ustUc : altUc;
        const p = parca(giris[0], giris[1]);
        if (!p) return false;
        for (const [x, zz] of p) noktalar.push({ x, y: k * KAT_Y, z: zz });
        const basamak = [{ x: mer.xAlt, y: alt * KAT_Y, z, m: true }, { x: mer.xUst, y: (alt + 1) * KAT_Y, z, m: true }];
        noktalar.push(...(yukari ? basamak : basamak.reverse()));
        k += yukari ? 1 : -1;
        noktalar.push({ x: cikis[0], y: k * KAT_Y, z, m: true });
        cx = cikis[0];
        cz = cikis[1];
      }
      return true;
    };
    const basBina = kampusta(cx), sonBina = kampusta(hx);
    if (basBina === sonBina) { if (!kataGit(basBina, hedefKat)) return false; }
    else if (!kataGit(basBina, 0) || !kataGit(sonBina, hedefKat)) return false;   // binalar zemin kattaki köprüyle bağlı
    const p = parca(hx, hz);
    if (!p) return false;
    for (const [x, zz] of p) noktalar.push({ x, y: k * KAT_Y, z: zz });
    a.rota = noktalar;
    return true;
  }

  function yurut(a, dt) {
    const h = a.rota[0];
    const dx = h.x - a.konum.x, dy = h.y - a.konum.y, dz = h.z - a.konum.z, yatay = Math.hypot(dx, dz);
    if (yatay < 0.04) {
      a.konum.set(h.x, h.y, h.z);
      a.rota.shift();
      return;
    }
    const vx = dx / yatay, vz = dz / yatay, sx = -vz, sz = vx;       // (sx, sz): yürüyüş yönüne göre sağ
    const merdivende = !!h.m;
    let hiz = merdivende ? MERDIVEN_HIZI : YURU_HIZI, yana = 0, dur = false, engel = null;
    for (const b of aktorler.values()) {
      if (b === a || !b.varMi || b.hal === 'otur' || Math.abs(b.konum.y - a.konum.y) > 0.9) continue;
      const rx = b.konum.x - a.konum.x, rz = b.konum.z - a.konum.z, m = Math.hypot(rx, rz);
      if (m > 1.9) continue;
      const one = rx * vx + rz * vz, yan = rx * sx + rz * sz;
      if (one < 0.05) continue;                               // arkada ya da yanda
      const bYuruyor = b.hal === 'yuru' && !b.duruyor;
      const uyum = bYuruyor ? b.vx * vx + b.vz * vz : 0;
      if (Math.abs(yan) < 0.64) {
        if (uyum < -0.3) yana = 0.9;                          // karşıdan geliyor: ikisi de sağa çekilir
        else if (uyum > 0.3) hiz = Math.min(hiz, YURU_HIZI * sinirla((one - 0.75) / 0.6, 0, 1));   // aynı yöne: arkasında kal
        else yana = yan > 0 ? -0.9 : 0.9;                     // duruyor: öbür yanından dolan
      }
      if (m < 0.52 && Math.abs(yan) < 0.4 && simdi > a.izin && !(b.duruyor && b.sira > a.sira && b.durSn > 0.3)) { dur = true; engel = b; }
    }
    a.vx = vx;
    a.vz = vz;
    let aci = Math.atan2(vx, vz) - a.yon;
    aci = Math.atan2(Math.sin(aci), Math.cos(aci));
    a.yon += aci * Math.min(1, dt * 9);
    if (dur) {
      a.duruyor = true;
      a.durSn += dt;
      a.hizK = 0;
      // Önü kapalı kaldıysa: önce engelin çevresinden yeni yol dene, o da olmuyorsa kısa süreliğine geçiş izni al
      if (a.durSn > 1.0 && !a.denendi && !merdivende) {
        a.denendi = true;
        const son = a.rota[a.rota.length - 1];
        if (rotaKur(a, son.x, son.y, son.z, duranlar(a, true))) a.durSn = 0;
      }
      if (a.durSn > 3) a.izin = simdi + 1.6;
      return;
    }
    a.duruyor = false;
    a.durSn = 0;
    a.denendi = false;
    const adim = Math.min(yatay, hiz * dt);
    let nx = a.konum.x + vx * adim, nz = a.konum.z + vz * adim;
    if (yana && !merdivende) {
      const f = katNo(a.konum.y), lx = nx + sx * yana * dt, lz = nz + sz * yana * dt;
      if (gez.bos(f, lx, lz) && gez.gorus(f, lx, lz, h.x, h.z)) { nx = lx; nz = lz; }
    }
    a.konum.set(nx, a.konum.y + dy * (adim / yatay), nz);
    a.hizK = hiz / YURU_HIZI;
  }

  // Koltuk ile yaklaşma noktası arasındaki eğri (k: 0 yaklaşma noktası, 1 koltuk)
  function egri(kt, bas, k, hedef) {
    const u = 1 - k, y = kt.yak;
    hedef.set(u * u * bas.x + 2 * u * k * y.cx + k * k * kt.x, kt.y, u * u * bas.z + 2 * u * k * y.cz + k * k * kt.z);
  }
  const anahtar = (h) => `${h.tur}:${h.id}`;

  function ilerlet(a, dt) {
    const h = a.hedef, n = yerNesnesi(h);
    if (!n) return;
    switch (a.hal) {
      case 'otur':
        if (!ayni(a.yer, h)) { a.hal = 'kalk'; a.gecis = 0; a.gecisId = a.yer.id; }
        break;
      case 'kalk': {
        const kt = koltuklar.get(a.gecisId);
        a.gecis += dt / KALKMA_SN;
        const k = yumusak(Math.min(1, a.gecis));
        a.w = 1 - k;
        a.gecisBas.set(kt.yak.x, kt.y, kt.yak.z);
        egri(kt, a.gecisBas, 1 - k, a.konum);
        if (a.gecis >= 1) { a.hal = 'ayakta'; a.yer = null; a.w = 0; }
        break;
      }
      case 'ayakta': {
        if (ayni(a.yer, h)) {                               // durakta bekliyor: durağın yönüne dön
          let aci = (n.ry ?? a.yon) - a.yon;
          aci = Math.atan2(Math.sin(aci), Math.cos(aci));
          a.yon += aci * Math.min(1, dt * 5);
          break;
        }
        a.yer = null;
        const tx = h.tur === 'koltuk' ? n.yak.x : n.x, tz = h.tur === 'koltuk' ? n.yak.z : n.z;
        if (Math.abs(a.konum.y - n.y) < 0.05 && Math.hypot(a.konum.x - tx, a.konum.z - tz) < 0.1) {
          if (h.tur === 'koltuk') { a.hal = 'otururken'; a.gecis = 0; a.gecisBas.copy(a.konum); a.gecisYon = a.yon; a.gecisId = h.id; }
          else a.yer = { tur: h.tur, id: h.id };
          break;
        }
        const son = rotaKur(a, tx, n.y, tz, duranlar(a)) ? a.rota[a.rota.length - 1] : null;
        if (!son || (Math.abs(son.y - a.konum.y) < 0.05 && Math.hypot(son.x - a.konum.x, son.z - a.konum.z) < 0.05)) {
          a.konum.set(tx, n.y, tz);                           // yol yoksa ya da daha yaklaşılamıyorsa (beklenmez) doğrudan yerleş
          a.rota = [];
          break;
        }
        a.rotaHedef = anahtar(h);
        a.hal = 'yuru';
        a.durSn = 0;
        break;
      }
      case 'yuru':
        if (a.rotaHedef !== anahtar(h) && !a.rota[0]?.m) { a.hal = 'ayakta'; a.rota = []; a.hizK = 0; break; }   // hedef değişti: yeniden planla (merdivendeyse inince)
        if (!a.rota.length) { a.hal = 'ayakta'; a.hizK = 0; a.duruyor = false; break; }
        yurut(a, dt);
        break;
      case 'otururken': {
        const kt = koltuklar.get(a.gecisId);
        if (h.tur !== 'koltuk' || h.id !== a.gecisId) {       // otururken hedef değişti: geri kalk
          a.hal = 'kalk';
          a.gecis = 1 - Math.min(1, a.gecis);
          break;
        }
        a.gecis += dt / OTURMA_SN;
        const k = yumusak(Math.min(1, a.gecis));
        a.w = k;
        egri(kt, a.gecisBas, k, a.konum);
        let aci = kt.ry - a.gecisYon;
        aci = Math.atan2(Math.sin(aci), Math.cos(aci));
        a.yon = a.gecisYon + aci * yumusak(sinirla(k * 1.4, 0, 1));
        if (a.gecis >= 1) { a.hal = 'otur'; a.yer = { tur: 'koltuk', id: kt.id }; a.w = 1; a.konum.set(kt.x, kt.y, kt.z); a.yon = kt.ry; }
        break;
      }
    }
    // Mola: mutfakta hazırlık süresi dolunca oturmaya geçilir
    const p = a.plan;
    if (p?.tur === 'mola' && p.asama === 'hazirla' && a.hal === 'ayakta' && ayni(a.yer, h)) {
      p.sure += dt;
      if (p.sure > 5) { p.asama = 'otur'; hedefGuncelle(a); }
    }
  }

  const elKonum = new V3(), ileriV = new V3();
  function esyalariYerlestir(a, t, telefonda, caliyor) {
    const e = a.esya, b = a.iskelet.kemik, bilgi = odaBilgisi.get(a.id);
    e.golge.visible = a.gorunur;
    e.golge.position.set(a.konum.x, a.konum.y + 0.016, a.konum.z);
    // Telefon: aramada elde (kulakta), yoksa masada; çalarken ekranı yanıp söner
    const masada = a.hal === 'otur' && a.yer?.id === `masa:${a.id}`;
    const elde = (telefonda && !caliyor) || (caliyor && !masada);
    e.telefon.visible = elde ? a.gorunur : !!bilgi && katGorunur(bilgi.oda.kat, bilgi.masa.x);
    if (elde) {
      b.RightHand.getWorldPosition(elKonum);
      e.telefon.position.copy(elKonum).add(ileriV.set(0, 0.05, 0));
      e.telefon.rotation.set(Math.PI / 2 - 0.25, a.yon + Math.PI / 2, 0, 'YXZ');
    } else if (bilgi) {
      e.telefon.position.copy(bilgi.telefonYeri);
      e.telefon.rotation.set(0, bilgi.oda.grup.rotation.y + 0.3 + (caliyor ? Math.sin(t * 45) * 0.05 : 0), 0);
    }
    e.ekranMal.emissive.set(caliyor || telefonda ? 0x34d399 : 0x38bdf8);
    e.ekranMal.emissiveIntensity = caliyor ? 1.2 + Math.sin(t * 14) * 1.0 : telefonda ? 1.4 : a.bildirimVar ? 1.6 : 0.12;
    // İçecek ve yemek: elde taşınır
    const icecek = a.mod === 'ic' || a.tasiyor === 'icecek', yemek = a.mod === 'ye' || a.tasiyor === 'yemek';
    e.fincan.visible = a.gorunur && icecek;
    e.tabak.visible = a.gorunur && yemek;
    if (e.fincan.visible) {
      b.RightHand.getWorldPosition(elKonum);
      e.fincan.position.copy(elKonum).add(ileriV.set(Math.sin(a.yon) * 0.05, 0.035, Math.cos(a.yon) * 0.05));
      e.fincan.rotation.y = a.yon;
      const su = a.plan?.secim === 'su';
      e.kap.material = su ? bardakMal : fincanMal;
      e.sivi.material = su ? suMal : kahveMal;
      e.kulp.visible = !su;
      e.buhar.visible = !su;
      e.buhar.material.opacity = 0.3 + Math.sin(t * 2 + a.faz) * 0.15;
      e.buhar.position.y = 0.1 + ((t * 0.06 + a.faz) % 0.05);
    }
    if (e.tabak.visible) {
      b.LeftHand.getWorldPosition(elKonum);
      e.tabak.position.copy(elKonum).add(ileriV.set(Math.sin(a.yon) * 0.06, 0.02, Math.cos(a.yon) * 0.06));
      e.tabak.rotation.y = a.yon;
    }
  }

  let kare = 0;
  function aktorCiz(a, dt, t, hareket) {
    const is = a.iskelet, durum = a.ajan?.durum;
    const kat = sinirla(Math.floor((a.konum.y + 0.9) / KAT_Y), 0, katlar.length - 1);
    a.varMi = durum !== 'devre dışı';
    a.gorunur = a.varMi && katGorunur(kat, a.konum.x);
    is.g.visible = a.gorunur;
    const arama = aramam(a.id);
    const caliyor = !!arama && arama.aranan === a.id && yas(arama.baslangic) < 3.2;
    const telefonda = !!arama;
    if (!a.gorunur) { esyalariYerlestir(a, t, false, false); return; }

    const yuruyor = a.hal === 'yuru' && !a.duruyor && a.hizK > 0.12;
    // Poz modu: oturuyorsa hedefin modu; arama ve yazma patlaması önceliklidir
    let mod = a.hedef.mod ?? 'otur';
    if (a.hal !== 'otur' && a.hal !== 'ayakta') mod = a.hal === 'yuru' ? 'dur' : mod;
    if (a.hal === 'ayakta' && !ayni(a.yer, a.hedef)) mod = 'dur';
    if (t < a.yazBitis && a.hal === 'otur' && a.yer?.id === `masa:${a.id}` && mod !== 'yaz') mod = 'yaz';
    if (telefonda && !caliyor) mod = 'telefon';
    a.tasiyor = a.plan?.tur === 'mola' && a.plan.asama === 'otur' && a.hal !== 'otur' ? (a.plan.secim === 'yemek' ? 'yemek' : 'icecek') : null;
    if (a.tasiyor && mod === 'dur') mod = 'tasi';
    a.mod = mod;

    const canli = a.hal === 'yuru' || a.hal === 'kalk' || a.hal === 'otururken' || ['yaz', 'oyun', 'konus', 'telefon', 'ic', 'ye', 'tasi', 'kahve'].includes(mod) || Math.abs(a.basAci) > 0.02 || !!a.bak;
    a.biriken += dt;
    if (canli || kare % 5 === a.sira % 5 || !hareket) {
      const istenen = yuruyor ? 'walk' : 'idle';
      if (istenen !== is.aktifEylem && is.eylem[istenen]) {
        is.eylem[istenen].reset().play();
        if (is.eylem[is.aktifEylem]) is.eylem[is.aktifEylem].crossFadeTo(is.eylem[istenen], 0.25, false);
        is.aktifEylem = istenen;
      }
      if (is.eylem.walk) is.eylem.walk.timeScale = 1.1 * sinirla(a.hizK, 0.5, 1.2);   // adımlar yürüme hızına uyar
      // Konum, yön ve oturma yüksekliği
      const kt = a.yer?.tur === 'koltuk' ? koltuklar.get(a.yer.id) : a.hal === 'otururken' || a.hal === 'kalk' ? koltuklar.get(a.gecisId) : null;
      const yuk = kt ? kt.yuk : 0.6;
      is.g.position.set(a.konum.x, a.konum.y + is.ayakY + (yuk - is.kalcaY - is.ayakY) * a.w, a.konum.z);
      is.g.rotation.y = a.yon;
      is.mikser.update(hareket ? a.biriken : 0);
      a.biriken = 0;
      is.g.updateWorldMatrix(true, true);
      if (a.w > 0) {
        const gecisli = a.w < 1;
        if (gecisli) is.kemikler.forEach((k, i) => is.ayakta[i].copy(k.quaternion));
        poz.otur(a, a.hal === 'otur' ? mod : 'otur', t, kt);
        if (gecisli) is.kemikler.forEach((k, i) => k.quaternion.copy(is.ayakta[i].slerp(k.quaternion, a.w)));
      } else poz.ayakta(a, mod, t);
    }
    esyalariYerlestir(a, t, telefonda, caliyor);
  }

  // Ekranlar için bildirim: gelen arama, süren görüşme, toplantı daveti ya da yeni mesaj
  function bildirim(id) {
    if (!veri) return null;
    const kes = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
    const c = aramam(id);
    if (c) {
      const sn = yas(c.baslangic), diger = c.arayan === id ? c.aranan : c.arayan;
      if (c.aranan === id && sn < 3.2) return { ikon: '☎', baslik: `${ad(c.arayan)} arıyor`, metin: kes(c.konu || 'Gelen arama', 34), renk: '#34d399', calar: true, yas: sn };
      const sure = Math.max(0, Math.floor(sn));
      return { ikon: '☎', baslik: `${ad(diger)} ile görüşme`, metin: `${String(Math.floor(sure / 60)).padStart(2, '0')}:${String(sure % 60).padStart(2, '0')}${c.konu ? ` · ${kes(c.konu, 22)}` : ''}`, renk: '#34d399', yas: 1 };
    }
    const tp = toplantim(id);
    if (tp && yas(tp.baslangic) < 12) return { ikon: '▣', baslik: tp.tur === 'ziyaret' ? 'Görüşme daveti' : 'Toplantı daveti', metin: kes(tp.konu, 34), renk: '#a78bfa', yas: yas(tp.baslangic) };
    const m = [...(veri.iletisim?.mesajlar ?? [])].reverse().find((x) => x.alici === id && simdi - (gorulen.get(x.id) ?? -1e9) < 9);
    if (m) return { ikon: '✉', baslik: ad(m.gonderen), metin: kes(m.metin, 34), renk: '#38bdf8', yas: simdi - gorulen.get(m.id) };
    return null;
  }

  for (const a of aktorler.values()) a.iskelet.g.visible = false;

  return {
    grup,
    // Sunucudan gelen anlık durumu uygular
    veriUygula(yeni) {
      veri = yeni;
      for (const m of yeni.iletisim?.mesajlar ?? []) {
        if (gorulen.has(m.id)) continue;
        gorulen.set(m.id, ilkVeri ? -1e9 : simdi);
        const gonderen = aktorler.get(m.gonderen);
        if (!ilkVeri && gonderen) gonderen.yazBitis = simdi + 2.6;     // gönderen kısa süre klavyede yazar
      }
      for (const a of aktorler.values()) {
        a.ajan = yeni.ajanlar.find((x) => x.id === a.id) ?? a.ajan;
        a.varMi = a.ajan?.durum !== 'devre dışı';
        if (ilkVeri) yerlestir(a);
        else hedefGuncelle(a);
      }
      ilkVeri = false;
    },
    guncelle(dt, t, hareket) {
      simdi = t;
      kare++;
      if (!veri) return;
      if (kare % 30 === 0) for (const a of aktorler.values()) hedefGuncelle(a);   // zamanlı planlar (serbest zaman, konuşmacı sırası)
      for (const a of aktorler.values()) {
        if (hareket) ilerlet(a, Math.min(dt, 0.25));
        else if (!ayni(a.yer, a.hedef)) yerlestir(a);       // animasyonlar kapalıysa doğrudan yerleşir
        a.bildirimVar = !!bildirim(a.id);
        aktorCiz(a, dt, t, hareket);
      }
    },
    bildirim,
    // Arayüz ve ekranlar için: ajan masasında mı, ne yapıyor
    bilgi(id) {
      const a = aktorler.get(id);
      if (!a) return null;
      const masada = a.hal === 'otur' && a.yer?.id === `masa:${id}`;
      const c = aramam(id);
      const metin = a.hal === 'yuru' || a.hal === 'kalk' ? `Yürüyor (${a.metin.toLocaleLowerCase('tr-TR')})` : c ? `Telefonda: ${ad(c.arayan === id ? c.aranan : c.arayan)}` : a.metin;
      return { masada, hal: a.hal, metin, yokNedeni: masada ? null : a.yokNedeni ?? 'Yolda', mod: a.mod };
    },
    konum: (id) => aktorler.get(id)?.konum.clone() ?? null,
    hepsi: () => [...aktorler.values()].map((a) => ({ id: a.id, hal: a.hal, yer: a.yer?.id ?? null, hedef: a.hedef.id, x: a.konum.x, y: a.konum.y, z: a.konum.z, duruyor: a.duruyor })),
    // --- Tanı (geliştirme ve otomatik testler) ---
    // erisilir: yaklaşma noktası ana bölgede; yakin: o nokta koltuğun dibinde (≤ 1,45 m). Yaklaşma noktası bulunamayıp
    // 3 m'ye kadar uzaktaki bir boş hücreye (ör. cam bölmenin ötesindeki komşu oda) düştüyse yakin false olur.
    koltuklar: () => [...koltuklar.values()].map((k) => ({ id: k.id, x: k.x, y: k.y, z: k.z, yak: k.yak, erisilir: gez.anaBos(katNo(k.y), k.yak.x, k.yak.z), yakin: Math.hypot(k.yak.x - k.x, k.yak.z - k.z) <= 1.45 })),
    duraklar: () => [...duraklar.values()].map((d) => ({ id: d.id, x: d.x, y: d.y, z: d.z, erisilir: gez.anaBos(katNo(d.y), d.x, d.z) })),
    // Karakteri belirli bir koltuğa ya da durağa gönderir (null: gerçek duruma döner)
    zorla(id, hedef) {
      const a = aktorler.get(id);
      if (!a) return false;
      a.zorla = hedef;
      hedefGuncelle(a);
      return true;
    },
    // Karakter yürürken bir engelin içine girdi mi: bulunduğu nokta ve 12 cm çevresi engel payının içindeyse
    // (pay karakterin yarıçapıdır; payın kenarına değmek eşyaya girmek değildir)
    engelde(id) {
      const a = aktorler.get(id);
      if (!a || a.hal !== 'yuru' || a.rota[0]?.m) return false;
      const f = katNo(a.konum.y), { x, z } = a.konum;
      return [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]].every(([dx, dz]) => !gez.bos(f, x + dx, z + dz));
    },
    tani(id) {
      const a = aktorler.get(id), is = a.iskelet, p = new V3();
      const n = (k) => (is.kemik[k] ? is.kemik[k].getWorldPosition(p).toArray().map((v) => +v.toFixed(2)) : null);
      return { g: is.g.position.toArray().map((v) => +v.toFixed(2)), ayakY: +is.ayakY.toFixed(3), Hips: n('Hips'), Head: n('Head'), LFoot: n('LeftFoot'), RFoot: n('RightFoot'), eylem: is.aktifEylem, hal: a.hal, w: a.w, hizK: a.hizK };
    },
  };
}
