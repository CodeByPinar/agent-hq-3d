// Gezinme: karakterlerin eşyaların ve duvarların içinden geçmemesi için her katın engel ızgarası ve yol bulma.
// Izgara, sahnedeki gerçek nesnelerin (duvar, cam, mobilya, bitki, merdiven) taban izlerinden üretilir; yani
// bir mobilya taşındığında yollar kendiliğinden ona göre değişir. Yol A* ile bulunur, görüş hattıyla sadeleştirilir.
import { KAT_Y } from './mimari.js';

const H = 0.15;             // hücre kenarı (m)
const PAY = 0.27;           // karakterin yarıçapı: engeller bu kadar şişirilir
const ALT = 0.14, UST = 1.75;   // döşemeden bu yükseklikler arasındaki nesneler engeldir

// 2B dışbükey zarf (Andrew). Girdi: [[x, z], ...]
function zarf(n) {
  n.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cap = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const alt = [], ust = [];
  for (const p of n) {
    while (alt.length >= 2 && cap(alt[alt.length - 2], alt[alt.length - 1], p) <= 1e-9) alt.pop();
    alt.push(p);
  }
  for (let i = n.length - 1; i >= 0; i--) {
    const p = n[i];
    while (ust.length >= 2 && cap(ust[ust.length - 2], ust[ust.length - 1], p) <= 1e-9) ust.pop();
    ust.push(p);
  }
  alt.pop();
  ust.pop();
  return alt.concat(ust);
}

// ekKatlar: aynı kat seviyelerindeki ikinci binanın (kampüs) kat grupları. Izgara iki binayı ve köprüyü kapsar.
export function gezinmeKur(K, { yer, katlar, kok, ekKatlar = [] }) {
  const { THREE, V3 } = K;
  const kp = yer.kampus && ekKatlar.length ? yer.kampus : null;
  const bx1 = kp ? Math.max(yer.x1, kp.x1) : yer.x1, bz0 = kp ? Math.min(yer.zArka, kp.z0) : yer.zArka, bz1 = kp ? Math.max(yer.zOn, kp.z1) : yer.zOn;
  const x0 = yer.x0 - 0.3, z0 = bz0 - 0.3;
  const G = Math.ceil((bx1 - yer.x0 + 0.6) / H), D = Math.ceil((bz1 - bz0 + 0.6) / H);
  const N = G * D;
  const ix = (x) => Math.floor((x - x0) / H), iz = (z) => Math.floor((z - z0) / H);
  const mx = (i) => x0 + (i + 0.5) * H, mz = (j) => z0 + (j + 0.5) * H;
  const katSayisi = Math.max(katlar.length, kp ? Math.min(kp.katSayisi, ekKatlar.length) : 0);
  const izgara = Array.from({ length: katSayisi }, () => ({ dolu: new Uint8Array(N).fill(1), ceza: new Uint8Array(N), ana: new Uint8Array(N) }));

  // --- Yürünebilir alanlar: döşemesi olan yerler ---
  function ac(f, xa, xb, za, zb) {
    const d = izgara[f].dolu;
    for (let j = Math.max(0, iz(za) + 1); j <= Math.min(D - 1, iz(zb) - 1); j++) {
      for (let i = Math.max(0, ix(xa) + 1); i <= Math.min(G - 1, ix(xb) - 1); i++) d[j * G + i] = 0;
    }
  }
  function kapat(f, xa, xb, za, zb) {
    const d = izgara[f].dolu;
    for (let j = Math.max(0, iz(za)); j <= Math.min(D - 1, iz(zb)); j++) {
      for (let i = Math.max(0, ix(xa)); i <= Math.min(G - 1, ix(xb)); i++) d[j * G + i] = 1;
    }
  }
  const mer = yer.merdiven;
  ac(0, yer.x0 + 0.05, yer.x1 - 0.25, yer.zArka + 0.05, yer.zOn - 0.25);          // alt kat: ön ve sağ kenar kesittir
  if (kp) {
    // Kampüs katları; merdiven kolunun izi her katta kapalıdır (kollar 'm' noktalarıyla yürünür, sahanlıklar açık)
    const km = kp.merdiven;
    for (let f = 0; f < Math.min(kp.katSayisi, katSayisi); f++) {
      ac(f, kp.x0 + 0.05, kp.x1 - 0.1, kp.z0 + 0.05, kp.z1 - 0.25);
      kapat(f, km.xUst, km.xAlt, km.z0 - 0.08, km.z1 + 0.08);
    }
    ac(0, yer.x1 - 0.6, kp.x0 + 0.6, kp.kopru.z0, kp.kopru.z1);                   // gökyüzü köprüsü
  }
  for (let f = 1; f < katlar.length; f++) {
    if (yer.cati && f === yer.cati.kat) ac(f, yer.cati.x0 + 0.05, yer.cati.x1 - 0.25, yer.cati.z0 + 0.05, yer.cati.z1 + 0.2);   // çatı terası
    else ac(f, yer.x0 + 0.05, yer.x1 - 0.25, yer.zArka + 0.05, yer.zKenar + 0.2);  // asma kat döşemesi (kenarı korkuluk kapatır)
    ac(f, mer.xUst - 1.35, mer.xUst + 0.2, yer.zKenar - 0.2, mer.z1 + 0.1);         // merdivenin üst sahanlığı
    if (f < katlar.length - 1) ac(f, mer.xAlt - 0.2, mer.xAlt + 1.2, yer.zKenar - 0.2, mer.z1 + 0.1);   // üst kata çıkan kolun alt sahanlığı
  }

  // --- Engeller: nesnelerin taban izleri ---
  function izIsaretle(f, noktalar) {
    const p = zarf(noktalar), d = izgara[f].dolu;
    let xa = Infinity, xb = -Infinity, za = Infinity, zb = -Infinity;
    for (const [x, z] of p) { xa = Math.min(xa, x); xb = Math.max(xb, x); za = Math.min(za, z); zb = Math.max(zb, z); }
    const i0 = Math.max(0, ix(xa - PAY)), i1 = Math.min(G - 1, ix(xb + PAY)), j0 = Math.max(0, iz(za - PAY)), j1 = Math.min(D - 1, iz(zb + PAY));
    const n = p.length;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (d[j * G + i]) continue;
      const x = mx(i), z = mz(j);
      let icte = n >= 3, enYakin = Infinity;
      for (let k = 0; k < n; k++) {
        const a = p[k], b = p[(k + 1) % n];
        const ex = b[0] - a[0], ez = b[1] - a[1];
        if (icte && ex * (z - a[1]) - ez * (x - a[0]) < 0) icte = false;
        const boy2 = ex * ex + ez * ez;
        const t = boy2 > 1e-12 ? Math.min(1, Math.max(0, ((x - a[0]) * ex + (z - a[1]) * ez) / boy2)) : 0;
        enYakin = Math.min(enYakin, Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t));
      }
      if (icte || enYakin <= PAY) d[j * G + i] = 1;
    }
  }

  const kose = Array.from({ length: 8 }, () => new V3()), eksen = [new V3(), new V3(), new V3()], m4 = new THREE.Matrix4();
  // Yerel kutuyu dünya matrisiyle işler; eğik ve yüksek kutular (merdiven kirişi gibi) dilimlenir
  function kutuIsle(a, b, matris, dilim = true) {
    let i = 0;
    for (const x of [a.x, b.x]) for (const y of [a.y, b.y]) for (const z of [a.z, b.z]) kose[i++].set(x, y, z).applyMatrix4(matris);
    let ya = Infinity, yb = -Infinity;
    for (const k of kose) { ya = Math.min(ya, k.y); yb = Math.max(yb, k.y); }
    if (dilim && yb - ya > 1.0) {
      eksen[0].setFromMatrixColumn(matris, 0);
      eksen[1].setFromMatrixColumn(matris, 1);
      eksen[2].setFromMatrixColumn(matris, 2);
      const boy = [b.x - a.x, b.y - a.y, b.z - a.z].map((v, e) => v * eksen[e].length());
      const dik = eksen.some((e, n) => boy[n] > 1e-6 && Math.abs(e.y) / e.length() > 0.985);
      if (!dik) {
        const e = boy.indexOf(Math.max(...boy)), ad = ['x', 'y', 'z'][e], adet = Math.ceil(boy[e] / 0.3);
        const pa = a.clone(), pb = b.clone();
        for (let s = 0; s < adet; s++) {
          pa[ad] = a[ad] + ((b[ad] - a[ad]) * s) / adet;
          pb[ad] = a[ad] + ((b[ad] - a[ad]) * (s + 1)) / adet;
          kutuIsle(pa, pb, matris, false);
        }
        return;
      }
    }
    for (let f = 0; f < katSayisi; f++) {
      const taban = f * KAT_Y;
      if (yb < taban + ALT || ya > taban + UST) continue;
      izIsaretle(f, kose.map((k) => [k.x, k.z]));
    }
  }

  const gecilir = (o) => { for (let n = o; n; n = n.parent) if (n.userData.gecilir) return true; return false; };
  kok.updateMatrixWorld(true);
  for (const kat of [...katlar, ...ekKatlar]) kat.grup.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.geometry || gecilir(o)) return;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!mat || mat === K.mal.sec || mat.blending === THREE.AdditiveBlending) return;
    if (mat.depthWrite === false && mat !== K.mal.cam && mat !== K.mal.disCam && mat !== K.mal.kapiCam) return;     // hologram, hale, zemin logosu
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox;
    if (!o.isInstancedMesh) return kutuIsle(bb.min, bb.max, o.matrixWorld);
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m4);
      m4.premultiply(o.matrixWorld);
      kutuIsle(bb.min, bb.max, m4, o.count <= 40);
    }
  });

  // --- Bağlı bölgeler ve kenar cezası ---
  // Her katın bölgeleri etiketlenir; merdiven sahanlıkları katları birbirine bağlar. Ana bölge: alt katın en büyük
  // bölgesine (lobi) merdivenlerle bağlı olan bütün bölgeler (iki binanın katları ayrı ayrı bölgedir).
  const kuyruk = new Int32Array(N);
  const etiketler = [], buyukler = [];
  for (const g of izgara) {
    const etiket = new Int32Array(N);
    etiketler.push(etiket);
    let enBuyuk = 0, enBuyukAdet = 0, sira = 0;
    for (let s = 0; s < N; s++) {
      if (g.dolu[s] || etiket[s]) continue;
      sira++;
      let bas = 0, son = 0, adet = 0;
      kuyruk[son++] = s;
      etiket[s] = sira;
      while (bas < son) {
        const c = kuyruk[bas++], i = c % G, j = (c - i) / G;
        adet++;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ni = i + di, nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= G || nj >= D) continue;
          const n = nj * G + ni;
          if (!g.dolu[n] && !etiket[n]) { etiket[n] = sira; kuyruk[son++] = n; }
        }
      }
      if (adet > enBuyukAdet) { enBuyukAdet = adet; enBuyuk = sira; }
    }
    buyukler.push(enBuyuk);
  }
  const ebeveyn = new Map();
  const bul = (a) => { while (ebeveyn.has(a) && ebeveyn.get(a) !== a) a = ebeveyn.get(a); return a; };
  const birlestir = (a, b) => { const p = bul(a), q = bul(b); if (p !== q) ebeveyn.set(p, q); };
  // Sahanlık noktasının çevresindeki (1,6 m) bölgeler: yol bulucu da hedefi en yakın ana hücreye taşıdığı için
  // sahanlıkta kalan küçük cepler (korkuluk ve kolon arasında) yanındaki balkonla birlikte sayılır
  const yakinEtiketler = (f, x, z, R = 1.6) => {
    const ci = ix(x), cj = iz(z), r = Math.ceil(R / H), sonuc = new Set();
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const i = ci + di, j = cj + dj;
      if (i < 0 || j < 0 || i >= G || j >= D || di * di + dj * dj > r * r) continue;
      const e = etiketler[f][j * G + i];
      if (e) sonuc.add(`${f}:${e}`);
    }
    return [...sonuc];
  };
  const merdivenler = [{ m: mer, ust: katlar.length - 1 }, ...(kp ? [{ m: kp.merdiven, ust: Math.min(kp.katSayisi, katSayisi) - 1 }] : [])];
  for (const { m, ust } of merdivenler) {
    const zz = (m.z0 + m.z1) / 2;
    for (let f = 0; f < ust; f++) {
      const hepsi = [...yakinEtiketler(f, m.xAlt + 0.55, zz), ...yakinEtiketler(f + 1, m.xUst - 0.62, zz)];
      for (let n = 1; n < hepsi.length; n++) birlestir(hepsi[0], hepsi[n]);
    }
  }
  const anaKok = bul(`0:${buyukler[0]}`);
  izgara.forEach((g, f) => {
    const etiket = etiketler[f];
    const anaMi = new Map();
    for (let s = 0; s < N; s++) {
      const e = etiket[s];
      if (!e) { g.ana[s] = 0; } else {
        if (!anaMi.has(e)) anaMi.set(e, bul(`${f}:${e}`) === anaKok || (f > 0 && e === buyukler[f] && !kp));
        g.ana[s] = anaMi.get(e) ? 1 : 0;
      }
      if (g.dolu[s]) continue;
      // Engele bitişik hücreler pahalıdır: yollar duvar ve eşya diplerine yapışmaz
      const i = s % G, j = (s - i) / G;
      let yakin = 3;
      for (let dj = -2; dj <= 2 && yakin > 1; dj++) for (let di = -2; di <= 2; di++) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= G || nj >= D || g.dolu[nj * G + ni]) yakin = Math.min(yakin, Math.max(Math.abs(di), Math.abs(dj)));
      }
      g.ceza[s] = yakin === 1 ? 4 : yakin === 2 ? 1 : 0;
    }
  });

  const icinde = (i, j) => i >= 0 && j >= 0 && i < G && j < D;
  const bos = (f, x, z) => { const i = ix(x), j = iz(z); return icinde(i, j) && !izgara[f].dolu[j * G + i]; };
  const anaBos = (f, x, z) => { const i = ix(x), j = iz(z); return icinde(i, j) && !!izgara[f].ana[j * G + i]; };
  // Verilen noktaya en yakın, ana bölgeye bağlı boş nokta
  function yakinBos(f, x, z, enCok = 2.5) {
    if (anaBos(f, x, z)) return [x, z];
    const ci = ix(x), cj = iz(z), r = Math.ceil(enCok / H);
    let en = null, enM = Infinity;
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const i = ci + di, j = cj + dj;
      if (!icinde(i, j) || !izgara[f].ana[j * G + i]) continue;
      const m = Math.hypot(mx(i) - x, mz(j) - z);
      if (m < enM) { enM = m; en = [mx(i), mz(j)]; }
    }
    return enM <= enCok ? en : null;
  }

  // Hareketli engeller: [{ x, z, r }] (ayakta duran karakterler)
  const daireli = (engeller, x, z) => { for (const e of engeller) if ((x - e.x) ** 2 + (z - e.z) ** 2 < e.r * e.r) return true; return false; };
  function gorus(f, ax, az, bx, bz, engeller = []) {
    const d = izgara[f].dolu, m = Math.hypot(bx - ax, bz - az), adim = Math.max(1, Math.ceil(m / (H * 0.45)));
    for (let s = 0; s <= adim; s++) {
      const x = ax + ((bx - ax) * s) / adim, z = az + ((bz - az) * s) / adim, i = ix(x), j = iz(z);
      if (!icinde(i, j) || d[j * G + i] || (engeller.length && daireli(engeller, x, z))) return false;
    }
    return true;
  }

  // A*: ikili yığın, sekiz yön (köşe kesmeden)
  const gM = new Float32Array(N), once = new Int32Array(N), damga = new Uint32Array(N), kapali = new Uint32Array(N);
  let tur = 0;
  const yigin = [], oncelik = [];
  function it(c, p) {
    let i = yigin.length;
    yigin.push(c);
    oncelik.push(p);
    while (i > 0) {
      const u = (i - 1) >> 1;
      if (oncelik[u] <= p) break;
      yigin[i] = yigin[u]; oncelik[i] = oncelik[u];
      i = u;
    }
    yigin[i] = c; oncelik[i] = p;
  }
  function cek() {
    const tepe = yigin[0], c = yigin.pop(), p = oncelik.pop(), n = yigin.length;
    if (n) {
      let i = 0;
      for (;;) {
        let k = i * 2 + 1;
        if (k >= n) break;
        if (k + 1 < n && oncelik[k + 1] < oncelik[k]) k++;
        if (oncelik[k] >= p) break;
        yigin[i] = yigin[k]; oncelik[i] = oncelik[k];
        i = k;
      }
      yigin[i] = c; oncelik[i] = p;
    }
    return tepe;
  }
  const YON = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

  // (ax, az) noktasından (bx, bz) noktasına yol: [[x, z], ...] (başlangıç hariç). Yol yoksa null.
  function yol(f, ax, az, bx, bz, engeller = []) {
    const g = izgara[f];
    const basla = yakinBos(f, ax, az, 3), bitis = yakinBos(f, bx, bz, 3);
    if (!basla || !bitis) return null;
    const si = ix(basla[0]), sj = iz(basla[1]), ei = ix(bitis[0]), ej = iz(bitis[1]);
    const s = sj * G + si, e = ej * G + ei;
    const sonuc = [];
    if (basla[0] !== ax || basla[1] !== az) sonuc.push(basla);          // şişirilmiş bölgeden en yakın boş noktaya çık
    if (s !== e) {
      tur++;
      yigin.length = oncelik.length = 0;
      gM[s] = 0; damga[s] = tur; once[s] = -1;
      it(s, 0);
      let bulundu = false;
      while (yigin.length) {
        const c = cek();
        if (kapali[c] === tur) continue;
        kapali[c] = tur;
        if (c === e) { bulundu = true; break; }
        const i = c % G, j = (c - i) / G;
        for (const [di, dj, m] of YON) {
          const ni = i + di, nj = j + dj;
          if (!icinde(ni, nj)) continue;
          const n = nj * G + ni;
          if (g.dolu[n] || kapali[n] === tur) continue;
          if (di && dj && (g.dolu[j * G + ni] || g.dolu[nj * G + i])) continue;
          if (engeller.length && n !== e && daireli(engeller, mx(ni), mz(nj))) continue;
          const yeni = gM[c] + m * (1 + g.ceza[n] * 0.6);
          if (damga[n] === tur && yeni >= gM[n]) continue;
          gM[n] = yeni; damga[n] = tur; once[n] = c;
          const dx = Math.abs(ni - ei), dz = Math.abs(nj - ej);
          it(n, yeni + (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz));
        }
      }
      if (!bulundu) return null;
      const ham = [];
      for (let c = e; c !== -1; c = once[c]) ham.push([mx(c % G), mz((c - (c % G)) / G)]);
      ham.reverse();
      ham[0] = basla;
      ham[ham.length - 1] = bitis;
      // Sadeleştirme: görüş hattı olan en uzak noktaya atla
      let i = 0;
      while (i < ham.length - 1) {
        let j = ham.length - 1;
        while (j > i + 1 && !gorus(f, ham[i][0], ham[i][1], ham[j][0], ham[j][1], engeller)) j--;
        sonuc.push(ham[j]);
        i = j;
      }
    }
    if (sonuc[sonuc.length - 1] !== bitis) sonuc.push(bitis);            // aynı hücredeyse doğrudan hedefe (hedef engelin içindeyse en yakın boş noktaya)
    return sonuc;
  }

  // Tanı katmanı: engel ızgarasını tuvale çizer (geliştirme sırasında yolları ve engelleri görmek için)
  function ciz(f, ctx) {
    const g = izgara[f];
    ctx.clearRect(0, 0, G, D);
    const im = ctx.createImageData(G, D);
    for (let s = 0; s < N; s++) {
      const renk = g.dolu[s] ? [255, 40, 60, 150] : g.ana[s] ? [40, 255, 140, g.ceza[s] ? 70 : 28] : [255, 200, 0, 170];
      im.data.set(renk, s * 4);
    }
    ctx.putImageData(im, 0, 0);
  }

  // Tanı: ızgaranın metin dökümü ('#': engel, '.': yürünebilir, 'o': erişilemeyen boşluk)
  const harita = (f) => Array.from({ length: D }, (_, j) => Array.from({ length: G }, (_, i) => (izgara[f].dolu[j * G + i] ? '#' : izgara[f].ana[j * G + i] ? '.' : 'o')).join(''));

  return { harita, H, G, D, x0, z0, bos, anaBos, yakinBos, gorus, yol, ciz, bosOran: (f) => izgara[f].ana.reduce((t, v) => t + v, 0) / N };
}
