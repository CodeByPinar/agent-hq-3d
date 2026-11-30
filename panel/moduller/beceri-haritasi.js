// Beceri ve bilgi haritası: Lider → ekip → ajan → beceri → erişilen bilgi.
// Veri gerçek kayıtlardan gelir: ajanlar (agents.json + .claude/agents tanımları) ve Claude Code etkinliği
// (okunan/yazılan dosyalar). Kütüphane kullanılmaz; düğümler SVG olarak çizilir.

export const SUTUNLAR = [
  { tur: 'lider', ad: 'Lider', x: 80, g: 136 },
  { tur: 'ekip', ad: 'Ekip', x: 285, g: 160 },
  { tur: 'ajan', ad: 'Ajan', x: 500, g: 160 },
  { tur: 'beceri', ad: 'Beceri', x: 715, g: 150 },
  { tur: 'bilgi', ad: 'Erişilen bilgi', x: 915, g: 150 },
];
export const GENISLIK = 1000;
const SATIR = 34, DUGUM_Y = 26, UST = 44, AZAMI_BECERI = 24, AZAMI_BILGI = 16;

// Dosya yolundan bilgi düğümü: ilk iki klasör (kökteki dosya kendi adıyla)
export function bilgiAnahtari(yol) {
  const p = String(yol).split('/').filter(Boolean);
  if (p.length <= 1) return p[0] ?? '?';
  if (p[0] === '…') return `${p.slice(0, -1).join('/')}/`;
  return `${p.slice(0, Math.min(2, p.length - 1)).join('/')}/`;
}

// ekipAdi(a) → { anahtar, ad }
export function haritaVerisi({ ajanlar, kayitlar, ekipAdi, liderAdi = 'Genel Yönetici' }, filtre = {}) {
  const ekipOf = new Map(ajanlar.map((a) => [a.id, ekipAdi(a)]));
  const secili = ajanlar.filter((a) => (!filtre.ekip || ekipOf.get(a.id).anahtar === filtre.ekip) && (!filtre.ajan || a.id === filtre.ajan));
  const seciliIdler = new Set(secili.map((a) => a.id));
  const liderDahil = !filtre.ekip && !filtre.ajan;

  const dugumler = [{ id: 'lider', tur: 'lider', etiket: liderAdi, alt: 'Claude Code ana oturumu' }];
  const kenarlar = [];
  const ekipler = new Map();
  for (const a of secili) {
    const e = ekipOf.get(a.id);
    if (!ekipler.has(e.anahtar)) ekipler.set(e.anahtar, { ...e, sayi: 0 });
    ekipler.get(e.anahtar).sayi++;
  }
  for (const e of ekipler.values()) {
    dugumler.push({ id: `ekip:${e.anahtar}`, tur: 'ekip', etiket: e.ad, alt: `${e.sayi} ajan`, ekip: e.anahtar });
    kenarlar.push({ a: 'lider', b: `ekip:${e.anahtar}` });
  }
  for (const a of secili) {
    dugumler.push({ id: `ajan:${a.id}`, tur: 'ajan', etiket: a.ad, alt: a.ekip_rolu === 'lider' ? 'ekip lideri' : a.id, ajan: a.id });
    kenarlar.push({ a: `ekip:${ekipOf.get(a.id).anahtar}`, b: `ajan:${a.id}` });
  }

  // Beceriler: en çok ajanda görülenler önce
  const beceriSay = new Map();
  for (const a of secili) for (const y of new Set(a.yetenekler)) beceriSay.set(y, (beceriSay.get(y) ?? 0) + 1);
  const beceriler = [...beceriSay].sort((p, q) => q[1] - p[1]).slice(0, AZAMI_BECERI).map(([y]) => y);
  const beceriSet = new Set(beceriler);
  for (const y of beceriler) dugumler.push({ id: `beceri:${y}`, tur: 'beceri', etiket: y, alt: `${beceriSay.get(y)} ajan` });
  for (const a of secili) for (const y of new Set(a.yetenekler)) if (beceriSet.has(y)) kenarlar.push({ a: `ajan:${a.id}`, b: `beceri:${y}` });

  // Erişilen bilgi: etkinlikteki okunan/yazılan dosyaların klasörleri
  const ilgili = kayitlar.filter((k) => k.olay === 'arac' && k.dosya && (k.islem === 'okuma' || k.islem === 'yazma')
    && ((k.ajan_turu && seciliIdler.has(k.ajan_turu)) || (liderDahil && !k.ajan_id)));
  const bilgiSay = new Map(), bag = new Map();
  for (const k of ilgili) {
    const b = bilgiAnahtari(k.dosya);
    bilgiSay.set(b, (bilgiSay.get(b) ?? 0) + 1);
    const kim = k.ajan_id ? `ajan:${k.ajan_turu}` : 'lider';
    const anahtar = `${kim}|${b}`;
    bag.set(anahtar, (bag.get(anahtar) ?? 0) + 1);
  }
  const bilgiler = [...bilgiSay].sort((p, q) => q[1] - p[1]).slice(0, AZAMI_BILGI).map(([b]) => b);
  const bilgiSet = new Set(bilgiler);
  for (const b of bilgiler) dugumler.push({ id: `bilgi:${b}`, tur: 'bilgi', etiket: b, alt: `${bilgiSay.get(b)} erişim` });
  for (const [anahtar, sayi] of bag) {
    const [kim, b] = [anahtar.slice(0, anahtar.indexOf('|')), anahtar.slice(anahtar.indexOf('|') + 1)];
    if (bilgiSet.has(b)) kenarlar.push({ a: kim, b: `bilgi:${b}`, sayi, kanit: true });
  }

  const kanitlar = ilgili.slice(-12).reverse();
  return { dugumler, kenarlar, kanitlar, sayilar: { ekip: ekipler.size, ajan: secili.length, beceri: beceriler.length, bilgi: bilgiler.length } };
}

// Düğüm konumları: her sütun kendi içinde dikey ortalanır
export function yerlesim(veri) {
  const sutun = new Map(SUTUNLAR.map((s) => [s.tur, []]));
  for (const d of veri.dugumler) sutun.get(d.tur).push(d);
  const enCok = Math.max(1, ...[...sutun.values()].map((l) => l.length));
  const yukseklik = Math.max(320, UST + enCok * SATIR + 20);
  const konum = new Map();
  for (const s of SUTUNLAR) {
    const l = sutun.get(s.tur);
    const bas = UST + (yukseklik - UST - 20 - l.length * SATIR) / 2;
    l.forEach((d, i) => konum.set(d.id, { x: s.x, y: bas + i * SATIR + SATIR / 2, g: s.g }));
  }
  return { konum, yukseklik };
}

const kirp = (s, n) => (String(s).length > n ? `${String(s).slice(0, n - 1)}…` : String(s));

export function haritaSvg(veri, esc, secili = null) {
  const { konum, yukseklik } = yerlesim(veri);
  const kenar = veri.kenarlar.map((k) => {
    const p = konum.get(k.a), q = konum.get(k.b);
    if (!p || !q) return '';
    const x1 = p.x + p.g / 2, x2 = q.x - q.g / 2, orta = (x1 + x2) / 2;
    const kalin = k.sayi ? Math.min(4, 1 + Math.log2(k.sayi)) : 1.2;
    return `<path class="hk${k.kanit ? ' kanit' : ''}" data-a="${esc(k.a)}" data-b="${esc(k.b)}" d="M${x1},${p.y} C${orta},${p.y} ${orta},${q.y} ${x2},${q.y}" stroke-width="${kalin.toFixed(1)}"/>`;
  }).join('');
  const dugum = veri.dugumler.map((d) => {
    const p = konum.get(d.id);
    const harf = { beceri: 14, bilgi: 16 }[d.tur] ?? 17;
    return `<g class="hd ${d.tur}${secili === d.id ? ' secili' : ''}" data-id="${esc(d.id)}" tabindex="0" role="button" transform="translate(${p.x - p.g / 2},${p.y - DUGUM_Y / 2})">
      <title>${esc(d.etiket)} · ${esc(d.alt ?? '')}</title>
      <rect width="${p.g}" height="${DUGUM_Y}" rx="8"/>
      <circle cx="12" cy="${DUGUM_Y / 2}" r="3.5"/>
      <text x="22" y="${DUGUM_Y / 2 + 4}">${esc(kirp(d.etiket, harf))}</text>
    </g>`;
  }).join('');
  const basliklar = SUTUNLAR.map((s) => `<text class="hs" x="${s.x}" y="22" text-anchor="middle">${esc(s.ad.toLocaleUpperCase('tr-TR'))}</text>`).join('');
  return `<svg class="harita-svg" viewBox="0 0 ${GENISLIK} ${yukseklik}" width="${GENISLIK}" height="${yukseklik}" role="img" aria-label="Beceri ve bilgi haritası">${basliklar}<g class="kenarlar">${kenar}</g><g class="dugumler">${dugum}</g></svg>`;
}
