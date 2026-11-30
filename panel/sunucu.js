#!/usr/bin/env node
// 3B ofis paneli: MCP sunucusuyla aynı veri dosyalarını okur/yazar, değişiklikleri SSE ile yayınlar.
// Yalnızca yerel makineden (127.0.0.1) erişilir.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { DATA_DIR } from '../src/yollar.js';
import { hazirla, oku } from '../src/depo.js';
import { CALISMA_ALANLARI, KARAKTER_TURLERI, DEPARTMAN_IDLERI, EKIP_ROLLERI, departmanAdi, ajanGetir, ajanEkle, ajanSil, isiBitir, durumAyarla, ofiseYansit } from '../src/ajan-durum.js';
import { onaylariGetir, onayGorunumu } from '../src/onaylar.js';
import { YONETICI, TOPLANTI_ODASI, mesajGonder, aramaBitir, toplantiBaslat, toplantiBitir, gecmis, canliOzet } from '../src/iletisim.js';
import { takvimAyari, takvimiCalistir } from '../src/mesai-takvimi.js';
import { havaDurumu, havaIzle } from '../src/hava.js';
import { gorevAta, ONCELIKLER } from '../src/gorevler.js';
import { mesaiBaslat, mesaiBitir } from '../src/mesai.js';
import { OfisHatasi, simdi } from '../src/yardimci.js';
import { etkinlikOzeti, etkinlikGetir } from '../src/etkinlik.js';
import { beceriHaritasi } from '../src/beceriler.js';

const PORT = Number(process.env.PANEL_PORT) || 3333;
const PANEL_DIR = path.dirname(fileURLToPath(import.meta.url));
const SAYFA = path.join(PANEL_DIR, 'index.html');
const VARLIK_DIR = path.join(PANEL_DIR, 'varliklar');
const MODUL_DIR = path.join(PANEL_DIR, 'moduller');
// Arayüzde gösterilen kimlik bilgileri .env ile değiştirilebilir.
const OFIS = {
  yonetici: {
    ad: process.env.YONETICI_ADI || 'Pınar Topuz', unvan: process.env.YONETICI_UNVANI || 'Genel Yönetici', github: process.env.YONETICI_GITHUB || 'CodeByPinar',
    // Yönetici karakterinin yüz fotoğrafı (isteğe bağlı, depoya girmez): panel/varliklar/yonetici/yuz.png
    get yuz() { return fs.existsSync(path.join(VARLIK_DIR, 'yonetici', 'yuz.png')); },
  },
  kedi: { ad: process.env.KEDI_ADI || 'Ofis Kedisi' },
};
const TURLER = {
  '.js': 'text/javascript; charset=utf-8',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.hdr': 'application/octet-stream',
};
const IZINLI_HOSTLAR = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);
const GOVDE_SINIRI = 16 * 1024;

const semalar = {
  mesai: z.object({ islem: z.enum(['baslat', 'bitir']) }),
  gorev: z.object({
    baslik: z.string().trim().min(3, 'Başlık en az 3 karakter olmalı.').max(120),
    aciklama: z.string().trim().max(2000).optional(),
    oncelik: z.enum(ONCELIKLER).default('normal'),
  }),
  durdur: z.object({
    tamamlandi: z.boolean().default(false),
    sonuc: z.string().trim().max(2000).optional(),
  }),
  durum: z.object({ durum: z.enum(['boşta', 'bekliyor', 'molada', 'hata', 'devre dışı']) }),
  ajan: z.object({
    id: z.string().trim().regex(/^[a-z0-9][a-z0-9-]{1,30}$/, 'Kimlik: küçük harf, rakam ve tire (2-31 karakter).'),
    ad: z.string().trim().min(2, 'Ad en az 2 karakter olmalı.').max(60),
    unvan: z.string().trim().max(60).optional().transform((v) => v || null),
    gorev: z.string().trim().min(5, 'Görev tanımı en az 5 karakter olmalı.').max(300),
    yetenekler: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    calisma_alani: z.enum(CALISMA_ALANLARI).default('oda'),
    karakter: z.enum(KARAKTER_TURLERI).optional(),
    departman: z.enum(DEPARTMAN_IDLERI).optional(),
    ekip_rolu: z.enum(EKIP_ROLLERI).optional(),
  }),
  mesaj: z.object({
    alici: z.string().trim().min(1).max(40),
    metin: z.string().trim().min(1, 'Mesaj boş olamaz.').max(500),
  }),
  toplanti: z.object({
    konu: z.string().trim().min(3, 'Konu en az 3 karakter olmalı.').max(200),
    katilimcilar: z.array(z.string().trim().min(1).max(40)).min(1, 'En az bir katılımcı seçin.').max(8),
    yer: z.string().trim().min(1).max(40).default(TOPLANTI_ODASI),
  }),
  bos: z.object({}).passthrough(),
};

// --- Anlık görüntü ---
function goruntu() {
  const ofis = oku('ofis');
  const { ajanlar } = oku('ajanlar');
  const { gorevler } = oku('gorevler');
  const gorevOzeti = (g) => ({
    id: g.id, baslik: g.baslik, aciklama: g.aciklama, oncelik: g.oncelik,
    durum: g.durum, olusturma: g.olusturma, bitis: g.bitis, sonuc: g.sonuc,
  });
  return {
    ofis: OFIS,
    onaylar: { bekleyen: oku('onaylar').onaylar.filter((o) => o.durum === 'bekliyor').length },
    mesai: { durum: ofis.mesai, baslangic: ofis.baslangic, takvim: takvimAyari() },
    iletisim: canliOzet(),
    // Claude Code etkinliği (scripts/etkinlik-kaydi.mjs hook'unun kayıtları); kayıt yoksa boş
    etkinlik: etkinlikOzeti(),
    hava: havaDurumu(),
    sayaclar: {
      toplam: ajanlar.length,
      calisan: ajanlar.filter((a) => a.durum === 'çalışıyor').length,
      bosta: ajanlar.filter((a) => a.durum === 'boşta').length,
      aktif_gorev: gorevler.filter((g) => g.durum === 'aktif').length,
    },
    ajanlar: ajanlar.map((a) => {
      const aktif = gorevler.find((g) => g.id === a.aktif_gorev && g.durum === 'aktif');
      return {
        id: a.id, ad: a.ad, unvan: a.unvan ?? null, gorev: a.gorev, yetenekler: a.yetenekler ?? [], calisma_alani: a.calisma_alani ?? 'oda', karakter: a.karakter ?? null, departman: a.departman ?? null, ekip_rolu: a.ekip_rolu ?? null,
        durum: a.durum, guncelleme: a.guncelleme,
        aktif_gorev: aktif ? gorevOzeti(aktif) : null,
        son_isler: gorevler.filter((g) => g.ajan === a.id && g.durum !== 'aktif').slice(-10).reverse().map(gorevOzeti),
      };
    }),
  };
}

// --- SSE ---
const istemciler = new Set();
let sonYayin = '';

function yayinla(zorla = false) {
  let veri;
  try {
    veri = JSON.stringify(goruntu());
  } catch (e) {
    // Dosya o an yazılıyor olabilir; bir sonraki denemede düzelir.
    console.error(`[panel] durum okunamadı: ${e.message}`);
    return;
  }
  if (!zorla && veri === sonYayin) return;
  sonYayin = veri;
  for (const res of istemciler) res.write(`event: durum\ndata: ${veri}\n\n`);
}

let bekleyen = null;
const degisiklikOldu = () => {
  clearTimeout(bekleyen);
  bekleyen = setTimeout(yayinla, 80);
};

function izlemeyiBaslat() {
  // MCP sunucusu ayrı süreçte yazar; dosya izleme anında, yoklama ise yedek olarak yakalar.
  try {
    fs.watch(DATA_DIR, degisiklikOldu).on('error', () => {});
  } catch (e) {
    console.error(`[panel] dosya izleme kurulamadı, yoklamayla devam: ${e.message}`);
  }
  setInterval(yayinla, 2000).unref();
  setInterval(() => {
    for (const res of istemciler) res.write(': nabız\n\n');
  }, 20000).unref();
}

// --- HTTP yardımcıları ---
function json(res, kod, govde) {
  res.writeHead(kod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(govde));
}

class IstekHatasi extends Error {
  constructor(kod, mesaj) {
    super(mesaj);
    this.kod = kod;
  }
}

async function govdeOku(req, sema) {
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) {
    throw new IstekHatasi(415, 'İçerik türü application/json olmalı.');
  }
  let ham = '';
  for await (const parca of req) {
    ham += parca;
    if (ham.length > GOVDE_SINIRI) throw new IstekHatasi(413, 'İstek gövdesi çok büyük.');
  }
  let veri;
  try {
    veri = ham ? JSON.parse(ham) : {};
  } catch {
    throw new IstekHatasi(400, 'Geçersiz JSON.');
  }
  const sonuc = sema.safeParse(veri);
  if (!sonuc.success) throw new IstekHatasi(400, sonuc.error.issues.map((i) => i.message).join(' '));
  return sonuc.data;
}

// Başka sitelerin bu API'yi tarayıcı üzerinden tetiklemesini önler.
function kaynakDenetle(req) {
  if (!IZINLI_HOSTLAR.has(req.headers.host)) throw new IstekHatasi(403, 'Geçersiz host.');
  const origin = req.headers.origin;
  if (origin && !IZINLI_HOSTLAR.has(origin.replace(/^https?:\/\//, ''))) {
    throw new IstekHatasi(403, 'Bu kaynaktan istek kabul edilmiyor.');
  }
}

// --- İşlemler ---
const islemler = {
  async mesai(req) {
    const { islem } = await govdeOku(req, semalar.mesai);
    if (islem === 'baslat') {
      mesaiBaslat();
      return 'Mesai başladı.';
    }
    const aktif = mesaiBitir();
    return aktif ? `Mesai bitti. ${aktif} görev hâlâ aktif.` : 'Mesai bitti.';
  },

  async gorev(req, ajan) {
    const girdi = await govdeOku(req, semalar.gorev);
    const gorev = gorevAta({ ajan, baslik: girdi.baslik, aciklama: girdi.aciklama ?? null, oncelik: girdi.oncelik });
    return `${gorev.id} görevi ${ajan} ajanına atandı.`;
  },

  async durdur(req, ajan) {
    const { tamamlandi, sonuc } = await govdeOku(req, semalar.durdur);
    if (!ajanGetir(ajan).aktif_gorev) throw new OfisHatasi(`${ajan} üzerinde aktif görev yok.`);
    const { kapananGorev } = isiBitir(ajan, sonuc ?? (tamamlandi ? null : 'Panelden durduruldu'), tamamlandi ? 'tamamlandı' : 'iptal');
    return `${kapananGorev?.id ?? 'Görev'} ${tamamlandi ? 'tamamlandı' : 'durduruldu'}. ${ajan} boşta.`;
  },

  async durum(req, ajan) {
    const { durum } = await govdeOku(req, semalar.durum);
    const onceki = ajanGetir(ajan);
    if (durum === 'boşta') {
      // Hata ya da mola sonrası boşa alınırken yarım kalan görev iptal sayılır.
      isiBitir(ajan, onceki.aktif_gorev ? `"${onceki.durum}" durumundan çıkarken kapatıldı` : null, 'iptal');
    } else {
      if (durum === 'devre dışı' && onceki.aktif_gorev) {
        throw new OfisHatasi(`${ajan} üzerinde aktif görev var. Önce görevi durdur.`);
      }
      durumAyarla(ajan, durum);
    }
    return `${ajan} durumu: ${durum}.`;
  },

  // Yöneticiden bir ajana mesaj
  async mesaj(req) {
    const { alici, metin } = await govdeOku(req, semalar.mesaj);
    const m = mesajGonder({ gonderen: YONETICI, alici, metin });
    return `${m.id} gönderildi: ${alici}.`;
  },

  // Yöneticinin çağırdığı toplantı ya da ziyaret
  async toplanti(req) {
    const girdi = await govdeOku(req, semalar.toplanti);
    const t = toplantiBaslat({ ...girdi, duzenleyen: YONETICI });
    return `${t.id} başladı: "${t.konu}". Katılımcılar yola çıktı.`;
  },

  async toplantiBitir(req, id) {
    await govdeOku(req, semalar.bos);
    const t = toplantiBitir(id);
    return `${t.id} bitti.`;
  },

  async aramaBitir(req, id) {
    await govdeOku(req, semalar.bos);
    const a = aramaBitir(id);
    return `${a.id} bitti (${a.sure_sn} sn).`;
  },

  async ajanEkle(req) {
    const ajan = ajanEkle(await govdeOku(req, semalar.ajan));
    return ajan.calisma_alani === 'kampus' ? `${ajan.ad} ajanı eklendi; kampüste ${departmanAdi(ajan.departman)} odasında masası hazırlandı.` : ajan.calisma_alani === 'kontrol-merkezi' ? `${ajan.ad} ajanı eklendi; Kontrol Merkezi'nde konsolu hazırlandı.` : `${ajan.ad} ajanı eklendi; odası hazırlandı.`;
  },
};

// Durağan dosyalar: yalnızca verilen klasör altındaki bilinen türler sunulur.
function dosyaGonder(yol, onEk, klasor, onbellek, res) {
  let goreli;
  try {
    goreli = decodeURIComponent(yol.slice(onEk.length));
  } catch {
    throw new IstekHatasi(400, 'Geçersiz yol.');
  }
  const dosya = path.resolve(klasor, goreli);
  const tur = TURLER[path.extname(dosya).toLowerCase()];
  if (!tur || !dosya.startsWith(klasor + path.sep) || !fs.existsSync(dosya) || !fs.statSync(dosya).isFile()) {
    throw new IstekHatasi(404, 'Bulunamadı.');
  }
  res.writeHead(200, { 'Content-Type': tur, 'Content-Length': fs.statSync(dosya).size, 'Cache-Control': onbellek });
  fs.createReadStream(dosya).pipe(res);
}

async function istekIsle(req, res) {
  // Her istekte Host denetimi: DNS rebinding ile başka bir sitenin bu sunucuyu kendi adıyla okumasını önler
  if (!IZINLI_HOSTLAR.has(req.headers.host)) throw new IstekHatasi(403, 'Geçersiz host.');
  const url = new URL(req.url, `http://${req.headers.host}`);
  const yol = url.pathname;

  if (req.method === 'GET' && (yol === '/' || yol === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(fs.readFileSync(SAYFA));
  }
  if (req.method === 'GET' && yol === '/favicon.ico') {
    res.writeHead(204);
    return res.end();
  }
  if (req.method === 'GET' && yol.startsWith('/varliklar/')) return dosyaGonder(yol, '/varliklar/', VARLIK_DIR, 'public, max-age=86400', res);
  if (req.method === 'GET' && yol.startsWith('/moduller/')) return dosyaGonder(yol, '/moduller/', MODUL_DIR, 'no-store', res);
  if (req.method === 'GET' && yol === '/api/durum') return json(res, 200, goruntu());
  // Onaylar yalnızca okunur; karar terminalden "node onay.js" ile verilir.
  if (req.method === 'GET' && yol === '/api/onaylar') {
    // İmza denetlenir: imzası geçerli olmayan "onaylandı" kaydı panelde geçersiz görünür
    return json(res, 200, { onaylar: onaylariGetir().slice(-30).reverse().map(onayGorunumu) });
  }

  // İletişim geçmişi (salt okunur): ?ajan=<kimlik> ile süzülebilir
  if (req.method === 'GET' && yol === '/api/iletisim') {
    return json(res, 200, gecmis({ ajan: url.searchParams.get('ajan') || null, limit: 60 }));
  }

  // Claude Code etkinliği (salt okunur): ?ajan=<alt ajan türü> ile süzülür; dosyalar okunan/yazılan yollardır
  if (req.method === 'GET' && yol === '/api/etkinlik') {
    const ajan = url.searchParams.get('ajan') || null;
    if (ajan && !/^[A-Za-z0-9_.:-]{1,64}$/.test(ajan)) throw new IstekHatasi(400, 'Geçersiz ajan.');
    const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit')) || 200));
    return json(res, 200, etkinlikGetir({ ajan, limit }));
  }
  // Beceri haritası: ajan kayıtları + .claude/agents tanımları (salt okunur)
  if (req.method === 'GET' && yol === '/api/beceriler') return json(res, 200, beceriHaritasi());

  if (req.method === 'GET' && yol === '/api/olaylar') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write(`retry: 2000\nevent: durum\ndata: ${JSON.stringify(goruntu())}\n\n`);
    istemciler.add(res);
    req.on('close', () => istemciler.delete(res));
    return;
  }

  if (req.method === 'POST') {
    kaynakDenetle(req);
    const ajanYolu = yol.match(/^\/api\/ajanlar\/([a-z0-9-]{1,40})\/(gorev|durdur|durum)$/);
    const bitirYolu = yol.match(/^[/]api[/](toplantilar|aramalar)[/]([A-Za-z]-[0-9]{1,6})[/]bitir$/);
    const sabitYol = { '/api/mesai': 'mesai', '/api/ajanlar': 'ajanEkle', '/api/mesajlar': 'mesaj', '/api/toplantilar': 'toplanti' }[yol];
    const islem = sabitYol ? [sabitYol] : bitirYolu ? [bitirYolu[1] === 'toplantilar' ? 'toplantiBitir' : 'aramaBitir', bitirYolu[2]] : ajanYolu ? [ajanYolu[2], ajanYolu[1]] : null;
    if (islem) {
      const mesaj = await islemler[islem[0]](req, islem[1]);
      yayinla();
      return json(res, 200, { tamam: true, mesaj, zaman: simdi() });
    }
  }

  const silYolu = req.method === 'DELETE' && yol.match(/^\/api\/ajanlar\/([a-z0-9-]{1,40})$/);
  if (silYolu) {
    kaynakDenetle(req);
    const silinen = ajanSil(silYolu[1]);
    yayinla();
    return json(res, 200, { tamam: true, mesaj: `${silinen.ad} ajanı kaldırıldı; oda düzeni yenilendi.`, zaman: simdi() });
  }

  throw new IstekHatasi(404, 'Bulunamadı.');
}

const sunucu = http.createServer((req, res) => {
  istekIsle(req, res).catch((e) => {
    if (res.headersSent) return res.end();
    if (e instanceof IstekHatasi) return json(res, e.kod, { tamam: false, mesaj: e.message });
    if (e instanceof OfisHatasi) return json(res, 409, { tamam: false, mesaj: e.message });
    console.error('[panel] beklenmeyen hata:', e);
    json(res, 500, { tamam: false, mesaj: 'Sunucu hatası.' });
  });
});

sunucu.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `[panel] ${PORT} portu kullanımda.` : `[panel] başlatılamadı: ${e.message}`);
  process.exit(1);
});

hazirla();
ofiseYansit();
izlemeyiBaslat();
takvimiCalistir((sonuc) => {
  console.log(`[panel] takvim: mesai ${sonuc}.`);
  yayinla();
});
havaIzle((d) => {
  console.log(d.durum === 'var' ? `[panel] hava: ${d.konum.yer} ${d.sicaklik}°C, ${d.metin}.` : `[panel] hava: ${d.neden ?? d.durum}`);
  yayinla();
});
sunucu.listen(PORT, '127.0.0.1', () => console.log(`[panel] PINAR HQ paneli: http://localhost:${PORT}`));
