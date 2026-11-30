// PINAR HQ 3B panelinin salt okunur, sunucusuz demosunu site-3b/ klasörüne derler (Artifact olarak yayımlanmak için).
// - Örnek ofis durumu gerçek MCP araçlarıyla, geçici bir veri kopyası üzerinde üretilir (gerçek data/ değişmez).
// - Panel sunucu yerine bu gömülü durumla çalışır; SSE ve fetch('/api/...') sayfa içinde karşılanır, değişiklik istekleri reddedilir.
// - Mutlak yollar (/moduller, /varliklar) göreli yapılır; dokular küçültülür (ffmpeg gerekir).
// Kullanım: node scripts/demo-olustur.mjs
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CIKTI = path.join(KOK, 'site-3b');
const PORT = Number(process.env.DEMO_PORT) || 3481, TABAN = `http://127.0.0.1:${PORT}`;
const GECICI = fs.mkdtempSync(path.join(os.tmpdir(), 'pinar-demo-'));
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

// --- 1. Örnek durum (geçici veri + gerçek MCP araçları) ---
const DATA = path.join(GECICI, 'data');
fs.mkdirSync(DATA, { recursive: true });
const ajanlar = JSON.parse(fs.readFileSync(path.join(KOK, 'data', 'agents.json'), 'utf8'));
for (const a of ajanlar.ajanlar) { a.durum = 'boşta'; a.aktif_gorev = null; }
fs.writeFileSync(path.join(DATA, 'agents.json'), JSON.stringify(ajanlar, null, 2));
fs.writeFileSync(path.join(DATA, 'tasks.json'), JSON.stringify({ gorevler: [] }));
fs.writeFileSync(path.join(DATA, 'approvals.json'), JSON.stringify({ onaylar: [] }));
fs.writeFileSync(path.join(DATA, 'communications.json'), JSON.stringify({ mesajlar: [], aramalar: [], toplantilar: [] }));
const ENV = { ...process.env, SANAL_OFIS_DATA_DIR: DATA, SANAL_OFIS_YEDEK_DIR: path.join(GECICI, 'yedek'), PANEL_PORT: String(PORT), MESAI_OTOMATIK: '0', HAVA_CANLI: '0' };

if (await fetch(`${TABAN}/`).then(() => true, () => false)) throw new Error(`${PORT} portu kullanımda; DEMO_PORT ile başka bir port verin.`);
const mcp = new Client({ name: 'demo-olustur', version: '1.0.0' });
await mcp.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(KOK, 'index.js')], env: ENV, stderr: 'ignore' }));
const arac = async (name, args) => {
  const y = await mcp.callTool({ name, arguments: args });
  if (y.isError) throw new Error(`${name}: ${y.content?.[0]?.text}`);
  log(`  ${name}: ${(y.content?.[0]?.text ?? '').split('\n')[0]}`);
};
log('Örnek durum hazırlanıyor…');
await arac('mesai_yonet', { islem: 'baslat' });
await arac('ajan_gorevlendir', { ajan: 'kodcu', baslik: 'Giriş sayfası hatasını düzelt', oncelik: 'yüksek' });
await arac('ajan_gorevlendir', { ajan: 'arastirmaci', baslik: 'Rakip fiyat analizi' });
await arac('ajan_durum_guncelle', { ajan: 'raporcu', durum: 'molada' });
await arac('mesaj_gonder', { gonderen: 'kodcu', alici: 'yonetici', metin: 'Giriş hatasının kaynağını buldum; düzeltme testte.' });
await arac('onay_iste', { tur: 'push', ozet: 'Giriş hatası düzeltmesini main dalına gönder', komut: 'git push origin main', detay: 'Giriş sayfası düzeltmesi (örnek durum)', isteyen: 'kodcu' });
// Kampüs: departmanlarda çalışan ve molada olan ajanlar (ajan kayıtlı değilse atlanır)
const kayitli = new Set(ajanlar.ajanlar.map((a) => a.id));
for (const [ajan, baslik] of [['php-api', 'Ödeme API uç noktası'], ['soc', 'Gece alarmlarını triyaj et'], ['uiux', 'Kayıt akışı taslağı'], ['yapay-zeka', 'Destek sınıflandırma modelini değerlendir']]) {
  if (kayitli.has(ajan)) await arac('ajan_gorevlendir', { ajan, baslik });
}
if (kayitli.has('cloud')) await arac('ajan_durum_guncelle', { ajan: 'cloud', durum: 'molada' });
await mcp.close();

const panel = spawn(process.execPath, [path.join(KOK, 'panel', 'sunucu.js')], { env: ENV, stdio: 'ignore' });
let veri;
try {
  for (let i = 0; i < 50 && !(await fetch(`${TABAN}/api/durum`).then((r) => r.ok, () => false)); i++) await bekle(200);
  const al = (yol) => fetch(TABAN + yol).then((r) => r.json());
  veri = {
    an: new Date().toISOString(), durum: await al('/api/durum'), onaylar: await al('/api/onaylar'), iletisim: await al('/api/iletisim'),
    etkinlik: await al('/api/etkinlik?limit=500'), beceriler: await al('/api/beceriler'),
  };
  if (veri.durum.ofis?.yonetici) veri.durum.ofis.yonetici.yuz = false;   // kişisel yüz fotoğrafı herkese açık demoya girmez
} finally {
  panel.kill();
}

// --- 2. Sayfa ---
fs.rmSync(CIKTI, { recursive: true, force: true });
fs.mkdirSync(CIKTI, { recursive: true });
let html = fs.readFileSync(path.join(KOK, 'panel', 'index.html'), 'utf8');
const degistir = (a, b, enAz = 1) => {
  const n = html.split(a).length - 1;
  if (n < enAz) throw new Error(`Panelde beklenen metin yok: ${a}`);
  html = html.split(a).join(b);
};
// Artifact iskeleti <html>, <head>, <body> ve viewport'u kendisi ekler
html = html.replace(/^<!doctype html>\s*<html[^>]*>\s*<head>\s*/i, '')
  .replace(/<meta charset="utf-8">\s*/i, '').replace(/<meta name="viewport"[^>]*>\s*/i, '').replace(/<meta name="theme-color"[^>]*>\s*/i, '');
degistir('<title>PINAR HQ</title>', '<title>PINAR HQ 3B Ofis</title>\n<link rel="artifact-thumbnail" href="kapak.jpg">');
if (!/<\/head>\s*<body>/.test(html)) throw new Error('Panelde </head><body> bulunamadı');
html = html.replace(/<\/head>\s*<body>/, '');
html = html.replace(/<\/body>\s*<\/html>\s*$/i, '');
degistir('import(`/moduller/${ad}.js`)', 'import(`./moduller/${ad}.js`)');
degistir("from '/moduller/", "from './moduller/", 3);              // kampus-plan, ekip-merkezi, ogrenme
if (/['"`]\/moduller\//.test(html)) throw new Error('Panelde göreli yapılmamış /moduller yolu kaldı');
degistir('`/varliklar/', '`./varliklar/', 3);
degistir("'/varliklar/ortam.hdr'", "'./varliklar/ortam.hdr.wasm'");
degistir("'/varliklar/ortam_sicak.hdr'", "'./varliklar/ortam_sicak.hdr.wasm'");
// Artifact yalnızca belirli dosya türlerini sunar: .gltf -> .json, ikili dosyalar (.bin .glb .hdr) -> .wasm uzantısıyla.
// Yükleyiciler biçimi içerikten anlar (GLB sihirli baytı, RGBE başlığı), uzantı önemli değildir.
degistir('${ad}.gltf`', '${ad}.json`');
degistir('karakterler/${ad}.glb`', 'karakterler/${ad}.glb.wasm`');

const SHIM = `
<style>
  .demo-cip { position: fixed; z-index: 60; left: 50%; transform: translateX(-50%); top: calc(var(--top-h, 96px) + 10px); max-width: calc(100% - 32px); text-align: center;
    padding: 8px 14px; border-radius: 999px; background: rgba(12, 14, 32, .88); border: 1px solid rgba(167, 139, 250, .45);
    color: #e7e9f7; font: 500 13px/1.3 system-ui, 'Segoe UI', sans-serif; pointer-events: none; backdrop-filter: blur(8px); }
  .demo-cip b { color: #a78bfa; font-weight: 700; }
</style>
<div class="demo-cip"><b>Demo</b> · salt okunur örnek ofis · sürükle: döndür, tekerlek: yakınlaş, odaya tıkla</div>
<script>
// Salt okunur demo: panel sunucusu yerine gömülü örnek durum. Zaman damgaları açılış anına kaydırılır.
(() => {
  const VERI = ${JSON.stringify(veri)};
  const fark = Date.now() - Date.parse(VERI.an);
  const ISO = /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d+)?Z$/;
  const kaydir = (o) => {
    if (typeof o === 'string') return ISO.test(o) ? new Date(Date.parse(o) + fark).toISOString() : o;
    if (Array.isArray(o)) return o.map(kaydir);
    if (o && typeof o === 'object') return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, kaydir(v)]));
    return o;
  };
  const D = kaydir(VERI);
  const yanit = (v, kod = 200) => Promise.resolve(new Response(JSON.stringify(v), { status: kod, headers: { 'Content-Type': 'application/json' } }));
  const gercekFetch = window.fetch.bind(window);
  window.fetch = (yol, ayar = {}) => {
    const u = typeof yol === 'string' ? yol : yol.url;
    if (!u.startsWith('/api/')) return gercekFetch(yol, ayar);
    if ((ayar.method || 'GET').toUpperCase() !== 'GET') return yanit({ mesaj: 'Bu bir salt okunur demo: değişiklikler kaydedilmez. Kendi ofisinizi npm run panel ile açın.' }, 403);
    if (u.startsWith('/api/durum')) return yanit(D.durum);
    if (u.startsWith('/api/onaylar')) return yanit(D.onaylar);
    if (u.startsWith('/api/iletisim')) return yanit(D.iletisim);
    if (u.startsWith('/api/etkinlik')) return yanit(D.etkinlik ?? { toplam: 0, kayitlar: [], dosyalar: [] });
    if (u.startsWith('/api/beceriler')) return yanit(D.beceriler ?? { ajanlar: [] });
    return yanit({ mesaj: 'Demo' }, 404);
  };
  window.EventSource = class {
    constructor() {
      this.dinleyiciler = {};
      setTimeout(() => {
        this.onopen?.();
        for (const f of this.dinleyiciler.durum || []) f({ data: JSON.stringify(D.durum) });
      }, 30);
    }
    addEventListener(tur, f) { (this.dinleyiciler[tur] ||= []).push(f); }
    close() {}
  };
})();
</script>
`;
// Panelin kendi betiklerinden önce çalışmalı
degistir('<script type="importmap">', SHIM + '<script type="importmap">');
fs.writeFileSync(path.join(CIKTI, 'index.html'), html);
// Galeri kartı ve bağlantı önizlemesi için kapak (site/medya/cozum.jpg'den kırpılmış 1200x630)
fs.copyFileSync(path.join(KOK, 'scripts', 'demo-kapak.jpg'), path.join(CIKTI, 'kapak.jpg'));

// --- 3. Modüller ve varlıklar ---
fs.cpSync(path.join(KOK, 'panel', 'moduller'), path.join(CIKTI, 'moduller'), { recursive: true });
const VK = path.join(KOK, 'panel', 'varliklar'), VC = path.join(CIKTI, 'varliklar');
let jpg = 0;
for (const dosya of fs.readdirSync(VK, { recursive: true })) {
  const kaynak = path.join(VK, dosya), hedef = path.join(VC, dosya);
  if (fs.statSync(kaynak).isDirectory() || /^yonetici[\\/]/.test(dosya)) continue;   // yöneticinin yüz fotoğrafı kopyalanmaz
  fs.mkdirSync(path.dirname(hedef), { recursive: true });
  if (/\.gltf$/i.test(dosya)) {
    const g = JSON.parse(fs.readFileSync(kaynak, 'utf8'));
    for (const b of g.buffers || []) if (b.uri && !b.uri.startsWith('data:')) b.uri += '.wasm';
    fs.writeFileSync(hedef.replace(/\.gltf$/i, '.json'), JSON.stringify(g));
    continue;
  }
  if (/\.(bin|glb|hdr)$/i.test(dosya)) { fs.copyFileSync(kaynak, hedef + '.wasm'); continue; }
  if (!/\.jpe?g$/i.test(dosya)) { fs.copyFileSync(kaynak, hedef); continue; }
  // Renk dokuları en çok 1024 px, normal/pürüzlülük/AO haritaları 512 px
  const renk = /_diff/i.test(dosya);
  const boyut = renk ? 1024 : 512;
  const r = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', kaynak,
    '-vf', `scale='min(${boyut},iw)':-2:flags=lanczos`, '-q:v', renk ? '4' : '5', hedef]);
  if (r.status !== 0) throw new Error(`Doku küçültülemedi: ${dosya}`);
  jpg++;
}
fs.rmSync(GECICI, { recursive: true, force: true });

const boyutu = (d) => fs.readdirSync(d, { recursive: true }).map((f) => path.join(d, f)).filter((f) => fs.statSync(f).isFile()).reduce((s, f) => s + fs.statSync(f).size, 0);
const dosyalar = fs.readdirSync(CIKTI, { recursive: true }).filter((f) => fs.statSync(path.join(CIKTI, f)).isFile());
const enBuyuk = dosyalar.map((f) => [f, fs.statSync(path.join(CIKTI, f)).size]).sort((a, b) => b[1] - a[1])[0];
log(`site-3b hazır: ${dosyalar.length} dosya, ${(boyutu(CIKTI) / 1048576).toFixed(1)} MB (${jpg} doku küçültüldü; en büyük: ${enBuyuk[0]} ${(enBuyuk[1] / 1048576).toFixed(1)} MB)`);
