// Panel testi: gerçek panel sunucusu + gerçek MCP sunucusu + (varsa) başsız tarayıcı.
// Geçici veri dizini kullanır; gerçek data/ klasörüne dokunmaz.
// EKRAN_DIR verilirse masaüstü ve mobil ekran görüntüleri oraya kaydedilir.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GECICI = fs.mkdtempSync(path.join(os.tmpdir(), 'sanal-ofis-panel-'));
const PORT = Number(process.env.TEST_PANEL_PORT) || 3399;
const CDP_PORT = 9339;
const TABAN = `http://localhost:${PORT}`;
const ENV = {
  ...process.env,
  SANAL_OFIS_DATA_DIR: path.join(GECICI, 'data'),
  SANAL_OFIS_YEDEK_DIR: path.join(GECICI, 'yedek'),
  PINAR_HQ_ANAHTAR_DIZINI: path.join(GECICI, 'anahtar'),   // gerçek imza anahtarına dokunulmaz
  PANEL_PORT: String(PORT),
  MESAI_OTOMATIK: '0',
  HAVA_CANLI: '0',                 // testler dış hava servisine istek atmaz
};
const EKRAN_DIR = process.env.EKRAN_DIR || null;

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
async function kosulBekle(fn, sure = 8000, ad = 'koşul') {
  const bitis = Date.now() + sure;
  for (;;) {
    const sonuc = await fn();
    if (sonuc) return sonuc;
    if (Date.now() > bitis) throw new Error(`Zaman aşımı: ${ad}`);
    await bekle(100);
  }
}

// --- Panel sunucusu ---
let panel = null;
async function paneliBaslat() {
  panel = spawn(process.execPath, [path.join(KOK, 'panel', 'sunucu.js')], { env: ENV, stdio: ['ignore', 'pipe', 'pipe'] });
  panel.stderr.on('data', (d) => process.stderr.write(`[panel-stderr] ${d}`));
  await kosulBekle(() => fetch(`${TABAN}/api/durum`).then((r) => r.ok, () => false), 8000, 'panel sunucusu açılışı');
}
async function paneliDurdur() {
  if (!panel) return;
  const p = panel;
  panel = null;
  const kapandi = new Promise((r) => p.once('exit', r));
  p.kill();
  await kapandi;
}

const durumAl = () => fetch(`${TABAN}/api/durum`).then((r) => r.json());
const ajan = (d, id) => d.ajanlar.find((a) => a.id === id);
async function post(yol, govde, basliklar = { 'Content-Type': 'application/json' }) {
  const r = await fetch(`${TABAN}${yol}`, { method: 'POST', headers: basliklar, body: typeof govde === 'string' ? govde : JSON.stringify(govde) });
  return { kod: r.status, veri: await r.json().catch(() => ({})) };
}

// SSE akışını okur; gelen "durum" olaylarını biriktirir.
async function sseAc() {
  const iptal = new AbortController();
  const yanit = await fetch(`${TABAN}/api/olaylar`, { signal: iptal.signal });
  assert.match(yanit.headers.get('content-type'), /text\/event-stream/);
  const olaylar = [];
  (async () => {
    const coz = new TextDecoder();
    let tampon = '';
    try {
      for await (const parca of yanit.body) {
        tampon += coz.decode(parca, { stream: true });
        let i;
        while ((i = tampon.indexOf('\n\n')) >= 0) {
          const blok = tampon.slice(0, i);
          tampon = tampon.slice(i + 2);
          const veri = blok.split('\n').find((s) => s.startsWith('data: '));
          if (blok.includes('event: durum') && veri) olaylar.push(JSON.parse(veri.slice(6)));
        }
      }
    } catch {
      // akış kapatıldı
    }
  })();
  return { olaylar, kapat: () => iptal.abort() };
}

// --- Başsız tarayıcı (CDP) ---
function tarayiciBul() {
  const adaylar = [
    process.env.TARAYICI,
    `${process.env.ProgramFiles}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env['ProgramFiles(x86)']}\\Microsoft\\Edge\\Application\\msedge.exe`,
    `${process.env.ProgramFiles}\\Microsoft\\Edge\\Application\\msedge.exe`,
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];
  return adaylar.find((a) => a && fs.existsSync(a)) || null;
}

class Sekme {
  constructor(ws) {
    this.ws = ws;
    this.sira = 0;
    this.bekleyen = new Map();
    this.konsolHatalari = [];
    this.dinle = true;
    ws.addEventListener('message', (m) => {
      const veri = JSON.parse(m.data);
      if (veri.id && this.bekleyen.has(veri.id)) {
        const { coz, reddet } = this.bekleyen.get(veri.id);
        this.bekleyen.delete(veri.id);
        veri.error ? reddet(new Error(veri.error.message)) : coz(veri.result);
        return;
      }
      if (!this.dinle) return;
      if (veri.method === 'Runtime.exceptionThrown') {
        this.konsolHatalari.push(`istisna: ${veri.params.exceptionDetails.exception?.description || veri.params.exceptionDetails.text}`);
      } else if (veri.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(veri.params.type)) {
        this.konsolHatalari.push(`console.${veri.params.type}: ${veri.params.args.map((a) => a.value ?? a.description).join(' ')}`);
      } else if (veri.method === 'Log.entryAdded' && veri.params.entry.level === 'error') {
        this.konsolHatalari.push(`log: ${veri.params.entry.text} ${veri.params.entry.url || ''}`);
      }
    });
  }
  komut(method, params = {}) {
    const id = ++this.sira;
    return new Promise((coz, reddet) => {
      this.bekleyen.set(id, { coz, reddet });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async calistir(ifade) {
    const s = await this.komut('Runtime.evaluate', { expression: ifade, returnByValue: true, awaitPromise: true });
    if (s.exceptionDetails) throw new Error(`Sayfa ifadesi hata verdi: ${s.exceptionDetails.exception?.description || s.exceptionDetails.text}`);
    return s.result.value;
  }
  async boyut(genislik, yukseklik, mobil) {
    await this.komut('Emulation.setDeviceMetricsOverride', { width: genislik, height: yukseklik, deviceScaleFactor: mobil ? 2 : 1, mobile: mobil });
    await this.komut('Emulation.setTouchEmulationEnabled', { enabled: mobil });
  }
  async tikla(x, y) {
    for (const type of ['mousePressed', 'mouseReleased']) {
      await this.komut('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    }
  }
  async dokun(x, y) {
    await this.komut('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await this.komut('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  async ekranGoruntusu(ad) {
    if (!EKRAN_DIR) return;
    fs.mkdirSync(EKRAN_DIR, { recursive: true });
    const { data } = await this.komut('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(EKRAN_DIR, ad), Buffer.from(data, 'base64'));
  }
}

let tarayici = null;
async function sekmeAc() {
  const yol = tarayiciBul();
  if (!yol) return null;
  tarayici = spawn(yol, [
    '--headless=new', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${path.join(GECICI, 'tarayici')}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio',
    '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1440,900', 'about:blank',
  ], { stdio: 'ignore' });
  const hedefler = await kosulBekle(
    () => fetch(`http://127.0.0.1:${CDP_PORT}/json`).then((r) => r.json(), () => null), 15000, 'tarayıcı açılışı');
  const hedef = hedefler.find((h) => h.type === 'page');
  const ws = new WebSocket(hedef.webSocketDebuggerUrl);
  await new Promise((coz, reddet) => {
    ws.addEventListener('open', coz, { once: true });
    ws.addEventListener('error', reddet, { once: true });
  });
  const sekme = new Sekme(ws);
  await sekme.komut('Runtime.enable');
  await sekme.komut('Log.enable');
  await sekme.komut('Page.enable');
  // İş sonrası öğrenme kartı testlerde varsayılan kapalı (geri sayım başka testlerin görevlerine karışmasın);
  // kendi testinde Sistem Ayarları'ndan açılır.
  await sekme.komut('Page.addScriptToEvaluateOnNewDocument', {
    source: 'try { if (!localStorage.getItem("pinarhq-ayarlar")) localStorage.setItem("pinarhq-ayarlar", JSON.stringify({ ogrenme: false })); } catch {}',
  });
  return sekme;
}

// --- Testler ---
const testler = [];
const test = (ad, fn) => testler.push([ad, fn]);
let mcp = null;
let sekme = null;

test('ana sayfa ve durum API\'si açılıyor', async () => {
  const sayfa = await fetch(TABAN);
  assert.equal(sayfa.status, 200);
  assert.match(sayfa.headers.get('content-type'), /text\/html/);
  assert.match(await sayfa.text(), /<canvas id="sahne"/);
  const d = await durumAl();
  assert.deepEqual(d.ajanlar.map((a) => a.id), ['kodcu', 'arastirmaci', 'raporcu']);
  assert.deepEqual(d.sayaclar, { toplam: 3, calisan: 0, bosta: 3, aktif_gorev: 0 });
  assert.equal(d.mesai.durum, 'kapalı');
});
test('mesai kapalıyken görev başlatılamaz (409)', async () => {
  const y = await post('/api/ajanlar/kodcu/gorev', { baslik: 'Deneme görevi' });
  assert.equal(y.kod, 409);
  assert.match(y.veri.mesaj, /Mesai kapalı/);
});
test('geçersiz istekler reddedilir', async () => {
  assert.equal((await post('/api/mesai', { islem: 'uyu' })).kod, 400);
  assert.equal((await post('/api/mesai', '{bozuk')).kod, 400);
  assert.equal((await post('/api/mesai', 'islem=baslat', { 'Content-Type': 'application/x-www-form-urlencoded' })).kod, 415);
  assert.equal((await post('/api/mesai', { islem: 'baslat' }, { 'Content-Type': 'application/json', Origin: 'https://kotu.example' })).kod, 403);
  assert.equal((await post('/api/ajanlar/hayalet/gorev', { baslik: 'Deneme görevi' })).kod, 409);
  assert.equal((await post('/api/ajanlar/kodcu/gorev', { baslik: 'x' })).kod, 400);
  assert.equal((await post('/api/yok', {})).kod, 404);
  assert.equal((await durumAl()).mesai.durum, 'kapalı');
});
test('mesai panelden başlar', async () => {
  const y = await post('/api/mesai', { islem: 'baslat' });
  assert.equal(y.kod, 200, y.veri.mesaj);
  assert.equal((await durumAl()).mesai.durum, 'açık');
  assert.equal((await post('/api/mesai', { islem: 'baslat' })).kod, 409);
});
test('görev başlatma: ajan "çalışıyor", SSE anında bildirir', async () => {
  const sse = await sseAc();
  await kosulBekle(() => sse.olaylar.length >= 1, 3000, 'ilk SSE olayı');
  const y = await post('/api/ajanlar/kodcu/gorev', { baslik: 'Giriş hatasını düzelt', oncelik: 'yüksek' });
  assert.equal(y.kod, 200, y.veri.mesaj);
  const olay = await kosulBekle(() => sse.olaylar.find((o) => ajan(o, 'kodcu').durum === 'çalışıyor'), 3000, 'SSE çalışıyor olayı');
  assert.equal(ajan(olay, 'kodcu').aktif_gorev.baslik, 'Giriş hatasını düzelt');
  assert.deepEqual(olay.sayaclar, { toplam: 3, calisan: 1, bosta: 2, aktif_gorev: 1 });
  sse.kapat();
  assert.equal((await post('/api/ajanlar/kodcu/gorev', { baslik: 'İkinci görev' })).kod, 409);
});
test('MCP aracıyla yapılan değişiklik SSE ile panele ulaşır', async () => {
  const sse = await sseAc();
  const yanit = await mcp.callTool({ name: 'ajan_gorevlendir', arguments: { ajan: 'arastirmaci', baslik: 'Rakip fiyat analizi' } });
  assert.notEqual(yanit.isError, true, yanit.content?.[0]?.text);
  const olay = await kosulBekle(() => sse.olaylar.find((o) => ajan(o, 'arastirmaci').durum === 'çalışıyor'), 5000, 'MCP değişikliğinin SSE olayı');
  assert.equal(ajan(olay, 'arastirmaci').aktif_gorev.baslik, 'Rakip fiyat analizi');
  const hata = await mcp.callTool({ name: 'ajan_durum_guncelle', arguments: { ajan: 'raporcu', durum: 'hata' } });
  assert.notEqual(hata.isError, true, hata.content?.[0]?.text);
  await kosulBekle(() => sse.olaylar.find((o) => ajan(o, 'raporcu').durum === 'hata'), 5000, 'hata durumunun SSE olayı');
  sse.kapat();
});
test('görev durdurma ve tamamlama', async () => {
  let y = await post('/api/ajanlar/kodcu/durdur', { tamamlandi: false });
  assert.equal(y.kod, 200, y.veri.mesaj);
  let d = await durumAl();
  assert.equal(ajan(d, 'kodcu').durum, 'boşta');
  assert.equal(ajan(d, 'kodcu').aktif_gorev, null);
  assert.equal(ajan(d, 'kodcu').son_isler[0].durum, 'iptal');
  assert.equal((await post('/api/ajanlar/kodcu/durdur', {})).kod, 409);

  y = await post('/api/ajanlar/arastirmaci/durdur', { tamamlandi: true, sonuc: 'Rapor hazır' });
  assert.equal(y.kod, 200, y.veri.mesaj);
  d = await durumAl();
  assert.equal(ajan(d, 'arastirmaci').son_isler[0].durum, 'tamamlandı');
  assert.equal(ajan(d, 'arastirmaci').son_isler[0].sonuc, 'Rapor hazır');
  const mcpGorevler = await mcp.callTool({ name: 'gorevleri_listele', arguments: {} });
  assert.match(mcpGorevler.content[0].text, /G-0001 \[iptal\][\s\S]*|G-0002 \[tamamlandı\]/);
});
test('hata durumundaki ajana görev atanamaz; hata temizlenir', async () => {
  assert.equal((await post('/api/ajanlar/raporcu/gorev', { baslik: 'Rapor hazırla' })).kod, 409);
  assert.equal((await post('/api/ajanlar/raporcu/durum', { durum: 'boşta' })).kod, 200);
  assert.equal(ajan(await durumAl(), 'raporcu').durum, 'boşta');
});

// Claude Code etkinlik kaydı: testte gerçek hook betiği geçici veri dizinine yazar
function etkinlikYaz(girdi) {
  const s = spawnSync(process.execPath, [path.join(KOK, 'scripts', 'etkinlik-kaydi.mjs')], {
    input: JSON.stringify({ session_id: 'test-oturumu-1234', cwd: KOK, ...girdi }), env: { ...ENV, CLAUDE_PROJECT_DIR: KOK }, encoding: 'utf8',
  });
  assert.equal(s.status, 0, s.stderr);
}
test('etkinlik ve beceri API\'si salt okunur; kayıt yokken etkinlik uydurulmaz', async () => {
  const e = await fetch(`${TABAN}/api/etkinlik`).then((r) => r.json());
  assert.deepEqual(e, { toplam: 0, kayitlar: [], dosyalar: [] });
  const d = await durumAl();
  assert.deepEqual([d.etkinlik.toplam, d.etkinlik.ekip, d.etkinlik.son], [0, [], []]);
  assert.equal((await fetch(`${TABAN}/api/etkinlik?ajan=${encodeURIComponent('<x>')}`)).status, 400);
  assert.equal((await post('/api/etkinlik', {})).kod, 404, 'etkinlik panelden yazılamaz');
  const b = await fetch(`${TABAN}/api/beceriler`).then((r) => r.json());
  const kodcu = b.ajanlar.find((a) => a.id === 'kodcu');
  assert.deepEqual(kodcu.yetenekler, ['kod', 'hata ayıklama', 'kod inceleme', 'bakım']);
  assert.equal(kodcu.tanim.dosya, '.claude/agents/kodcu.md');
  assert.ok(kodcu.tanim.araclar.includes('Edit'));
});

// Tarayıcı testleri
const hazir =`(() => {
  if (window.__ofisHata) throw new Error(window.__ofisHata);
  return !!(window.__ofis && window.__ofis.sahne && window.__ofis.durum && document.getElementById("baglanti").classList.contains("canli"));
})()`;
async function sayfayiAc(genislik, yukseklik, mobil) {
  await sekme.boyut(genislik, yukseklik, mobil);
  await sekme.komut('Page.navigate', { url: TABAN });
  await kosulBekle(() => sekme.calistir(hazir), 120000, '3B sahnenin yüklenmesi');
  await bekle(2000);
}
const metin = (id) => sekme.calistir(`document.getElementById(${JSON.stringify(id)}).textContent.trim()`);
const sahne = (ifade) => sekme.calistir(`window.__ofis.sahne.${ifade}`);
// Kamera geçişi bitene dek bekler (tıklama konumları kamera dururken hesaplanır)
// Yazılım tabanlı çizimde ofis yeniden kurulunca gölgelendiriciler baştan derlenir; ilk kare onlarca saniye sürebilir
const kameraBekle = () => kosulBekle(() => sahne('kameraDuragan()'), 120000, 'kameranın durması')
  .catch(async (e) => { const a = await sahne('kameraHali()'); await bekle(1000); throw new Error(`${e.message} ${JSON.stringify(a)} +1sn: ${JSON.stringify(await sahne('kameraHali()'))} konsol: ${JSON.stringify(sekme.konsolHatalari)}`); });
const panelBasligi = () => sekme.calistir('document.querySelector("#detay.acik h2")?.textContent ?? null');

test('masaüstü: sahne yüklenir, sayaçlar ve düzen doğru', async () => {
  await sayfayiAc(1440, 900, false);
  assert.equal((await sahne('gorunum()')).bina, 'genel', 'GPU ile sahne iki binayla açılır');
  assert.equal(await metin('sToplam'), '3');
  assert.equal(await metin('sCalisan'), '0');
  assert.equal(await metin('sBosta'), '3');
  assert.equal(await metin('sGorev'), '0');

  // Masalar: üst katta, koridorun iki yanında karşılıklı iki sıra; sütunlar hizalı ve eşit aralıklı
  const masalar = await sekme.calistir('window.__ofis.sahne.masalar()');
  assert.ok(masalar.every((m) => m.kat === 1), 'ajan odaları üst katta olmalı');
  const siralar = [...new Set(masalar.map((m) => m.z))];
  assert.equal(siralar.length, 2);
  assert.equal(siralar[0], -siralar[1]);
  const xler = (z) => masalar.filter((m) => m.z === z).map((m) => m.x).sort((a, b) => a - b);
  assert.deepEqual(xler(siralar[0]), xler(siralar[1]), 'karşılıklı masalar aynı hizada olmalı');
  const x = xler(siralar[0]);
  for (let i = 2; i < x.length; i++) assert.equal(x[i] - x[i - 1], x[1] - x[0], 'aralıklar eşit olmalı');

  // Holografik panolar odanın içinde: hangi yöne dönerse dönsün duvarları ve bölme yüksekliğini aşmaz
  const panolar = await sekme.calistir('window.__ofis.sahne.etiketTasmasi()');
  assert.equal(panolar.length, 3);
  for (const e of panolar) {
    assert.ok(e.merkezSapmasi + e.etiketGenisligi / 2 <= e.odaGenisligi / 2, `${e.id} panosu oda sınırını aşıyor`);
    assert.ok(e.ustKenar <= e.bolmeYuksekligi, `${e.id} panosu bölme yüksekliğini aşıyor`);
  }
  // Yatay kaydırma yok
  assert.equal(await sekme.calistir('document.documentElement.scrollWidth <= innerWidth'), true);
});
test('masaüstü: masaya tıklayınca detay paneli açılır', async () => {
  await kameraBekle();
  const p = await sekme.calistir('window.__ofis.sahne.masaKonumu("kodcu")');
  await sekme.tikla(p.x, p.y);
  await kosulBekle(() => sekme.calistir('document.getElementById("detay").classList.contains("acik")'), 3000, 'panelin açılması');
  assert.equal(await sekme.calistir('document.querySelector("#detay h2").textContent'), 'Kodcu');
  assert.match(await sekme.calistir('document.getElementById("detay").innerText'), /Boşta[\s\S]*Aktif görev yok[\s\S]*GÖREV GEÇMİŞİ[\s\S]*Giriş hatasını düzelt[\s\S]*AJAN BİLGİLERİ/);
  // Panel ekranın sağında (açılış geçişi bittikten sonra ölçülür)
  await kosulBekle(async () => {
    const kutu = await sekme.calistir('(() => { const r = document.getElementById("detay").getBoundingClientRect(); return { sol: r.left, sag: r.right, g: innerWidth }; })()');
    return kutu.sol > kutu.g / 2 && kutu.sag <= kutu.g + 0.5;
  }, 5000, 'panelin ekranın sağına yerleşmesi');
});
test('masaüstü: panelden görev başlatılır, sahne canlı güncellenir', async () => {
  await sekme.calistir(`(() => {
    const g = document.getElementById('gBaslik');
    g.value = 'API uç noktalarını test et';
    document.getElementById('gorevForm').requestSubmit();
  })()`);
  await kosulBekle(async () => (await metin('sCalisan')) === '1', 4000, 'çalışan sayacının güncellenmesi');
  assert.equal(await metin('sGorev'), '1');
  assert.equal(ajan(await durumAl(), 'kodcu').aktif_gorev.baslik, 'API uç noktalarını test et');
  assert.match(await sekme.calistir('document.getElementById("detay").innerText'), /Çalışıyor[\s\S]*API uç noktalarını test et[\s\S]*Görevi tamamla/);
  await bekle(600);
  await sekme.ekranGoruntusu('masaustu-panel.png');
});
test('masaüstü: MCP değişikliği sayfaya yenilemeden yansır', async () => {
  await mcp.callTool({ name: 'ajan_gorevlendir', arguments: { ajan: 'raporcu', baslik: 'Haftalık özet raporu' } });
  await mcp.callTool({ name: 'ajan_durum_guncelle', arguments: { ajan: 'arastirmaci', durum: 'hata' } });
  await kosulBekle(async () => (await metin('sCalisan')) === '2', 5000, 'MCP değişikliğinin sayfaya yansıması');
  assert.equal(await metin('sBosta'), '0');
  await sekme.calistir('document.querySelector("[data-islem=kapat]").click()');
  await bekle(700);
  await sekme.ekranGoruntusu('masaustu.png');
});
test('masaüstü: panelden görev durdurulur', async () => {
  await kameraBekle();
  const p = await sekme.calistir('window.__ofis.sahne.masaKonumu("raporcu")');
  await sekme.tikla(p.x, p.y);
  await kosulBekle(() => sekme.calistir('document.querySelector("#detay h2")?.textContent === "Raporcu"'), 3000, 'Raporcu paneli');
  await sekme.calistir('document.querySelector("[data-islem=durdur]").click()');
  await kosulBekle(async () => ajan(await durumAl(), 'raporcu').durum === 'boşta', 4000, 'görevin durması');
  await kosulBekle(async () => (await metin('sCalisan')) === '1', 4000, 'sayaç güncellemesi');
  await sekme.calistir('document.querySelector("[data-islem=kapat]").click()');
});
// --- İki katlı loft ---
test('loft: iki kat ve çatı, kat görünümleri ve ortak mekânlar', async () => {
  await kameraBekle();
  assert.deepEqual((await sahne('katlar()')).map((k) => k.ad), ['Alt Kat', 'Üst Kat', 'Çatı']);
  const loftMekanlari = (await sahne('mekanlar()')).filter((m) => m.bina === 'loft');
  assert.deepEqual(loftMekanlari.map((m) => m.id).sort(), ['galeri', 'gaming', 'kisbahcesi', 'kontrol', 'mola', 'toplanti', 'yasam', 'yemekhane', 'yonetici']);
  assert.deepEqual(loftMekanlari.filter((m) => m.kat === 2).map((m) => m.id).sort(), ['kisbahcesi', 'yemekhane']);
  // Kat düğmesi: alt kat seçilince üst kat gizlenir, sahne yeniden yüklenmez
  await sekme.calistir('document.querySelector("#katDugmeleri [data-kat=\\"0\\"]").click()');
  assert.deepEqual((await sahne('katlar()')).map((k) => k.gorunur), [true, false, false]);
  assert.equal((await sahne('gorunum()')).mod, 0);
  await kameraBekle();
  await bekle(600);
  await sekme.ekranGoruntusu('alt-kat.png');
  await sekme.calistir('document.querySelector("#katDugmeleri [data-kat=\\"1\\"]").click()');
  assert.deepEqual((await sahne('katlar()')).map((k) => k.gorunur), [true, true, false]);
  await kameraBekle();
  await bekle(600);
  await sekme.ekranGoruntusu('ust-kat.png');
  await sekme.calistir('document.querySelector("#katDugmeleri [data-kat=\\"2\\"]").click()');
  assert.deepEqual((await sahne('katlar()')).map((k) => k.gorunur), [true, true, true]);
  await kameraBekle();
  await bekle(600);
  await sekme.ekranGoruntusu('cati.png');
  await sekme.calistir('document.querySelector("#katDugmeleri [data-kat=tum]").click()');
  assert.equal((await sahne('gorunum()')).mod, 'tum');
});
// --- Kampüs: üç katlı kurumsal bina ---
test('kampüs: üç kat, departmanlar ve çekirdek; bina ve kat görünümleri', async () => {
  await kameraBekle();
  assert.deepEqual((await sahne('kampusKatlari()')).map((k) => k.ad), ['1. Kat', '2. Kat', '3. Kat']);
  const kampus = (await sahne('mekanlar()')).filter((m) => m.bina === 'kampus');
  const kat = (k) => kampus.filter((m) => m.kat === k).map((m) => m.id);
  for (const id of ['resepsiyon', 'ceo', 'yonetim-kurulu', 'konferans', 'ik', 'finans', 'hukuk', 'kafeterya', 'sosyal']) assert.ok(kat(0).includes(id), `1. katta ${id}`);
  for (const id of ['backend', 'frontend', 'fullstack', 'mobil', 'uiux', 'qa', 'devops', 'siber', 'ag-sistem', 'it-destek', 'proje', 'toplanti-odalari', 'sessiz', 'telefon']) assert.ok(kat(1).includes(id), `2. katta ${id}`);
  for (const id of ['sunucu', 'network-odasi', 'soc', 'pentest', 'sanallastirma', 'network-lab', 'donanim', 'arge', 'ai-lab', 'veri', 'yedekleme', 'ups', 'depo', 'egitim']) assert.ok(kat(2).includes(id), `3. katta ${id}`);
  // Her katta çekirdek: merdiven, asansör ve teknik dolaplar, WC
  for (const k of [0, 1, 2]) for (const c of ['merdiven', 'asansor', 'wc']) assert.ok(kat(k).includes(`${c}-${k + 1}`), `${k + 1}. katta ${c}`);
  // Bina seçici: kampüs seçilince loft gizlenir, kat düğmeleri kampüsün katlarıdır
  assert.equal(await sekme.calistir('document.querySelectorAll("#binaDugmeleri button").length'), 3);
  await sekme.calistir('document.querySelector("#binaDugmeleri [data-bina=kampus]").click()');
  assert.equal((await sahne('gorunum()')).bina, 'kampus');
  assert.deepEqual(await sekme.calistir('[...document.querySelectorAll("#katDugmeleri button")].map((b) => b.textContent)'), ['Tümü', '1. Kat', '2. Kat', '3. Kat']);
  assert.ok((await sahne('katlar()')).every((k) => !k.gorunur), 'kampüs görünümünde loft gizlenir');
  await sekme.calistir('document.querySelector("#katDugmeleri [data-kat=\\"1\\"]").click()');
  assert.deepEqual((await sahne('kampusKatlari()')).map((k) => k.gorunur), [true, true, false]);
  await kameraBekle();
  await bekle(600);
  await sekme.ekranGoruntusu('kampus-2-kat.png');
  // Oda listesi kampüsün katlarına göre gruplanır; departmana gidilince paneli açılır
  await sekme.calistir('document.getElementById("odaDugme").click()');
  assert.match(await sekme.calistir('document.getElementById("odaListe").innerText'), /kampüs · 1\. kat[\s\S]*kampüs · 2\. kat[\s\S]*kampüs · 3\. kat/i);
  await sekme.calistir('document.querySelector(\'#odaListe [data-mekan="sunucu"]\').click()');
  await kosulBekle(async () => (await panelBasligi()) === 'Ana Sunucu Odası', 3000, 'sunucu odası paneli');
  assert.match(await sekme.calistir('document.getElementById("detay").innerText'), /Kampüs · 3\. Kat[\s\S]*Kartlı geçişli/);
  assert.deepEqual((await sahne('kampusKatlari()')).map((k) => k.gorunur), [true, true, true]);
  await sekme.calistir('document.querySelector("[data-islem=kapat]").click()');
  await sekme.calistir('document.querySelector("#binaDugmeleri [data-bina=genel]").click()');
  assert.ok((await sahne('katlar()')).every((k) => k.gorunur) && (await sahne('kampusKatlari()')).every((k) => k.gorunur), 'genel görünümde iki bina');
  // Testin geri kalanı loft görünümünde sürer (yazılımsal çizimde iki bina birlikte yavaştır)
  await sekme.calistir('document.querySelector("#binaDugmeleri [data-bina=loft]").click()');
  assert.ok((await sahne('kampusKatlari()')).every((k) => !k.gorunur), 'loft görünümünde kampüs gizlenir');
});
test('kampüs: yeni ajan departmanının odasına yerleşir, köprüden lofta yürür ve döner', async () => {
  assert.equal((await post('/api/ajanlar', { id: 'soc-deneme', ad: 'Raven', unvan: 'SOC Analisti', gorev: 'Güvenlik izleme denemesi', calisma_alani: 'kampus', departman: 'soc', karakter: 'kadin' })).kod, 200);
  assert.equal((await post('/api/ajanlar', { id: 'depsiz', ad: 'Depsiz', gorev: 'Departmansız kampüs denemesi', calisma_alani: 'kampus' })).kod, 409, 'departmansız kampüs ajanı');
  assert.equal((await post('/api/ajanlar', { id: 'cakisan', ad: 'Raven', gorev: 'Aynı ad denemesi', calisma_alani: 'kampus', departman: 'qa' })).kod, 409, 'aynı ad');
  try {
  await kosulBekle(async () => (await sahne('masalar()')).some((m) => m.id === 'soc-deneme'), 15000, 'kampüs masası');
  const masa = (await sahne('masalar()')).find((m) => m.id === 'soc-deneme');
  assert.deepEqual([masa.alan, masa.departman, masa.kat], ['kampus', 'soc', 2]);
  assert.equal((await sahne('masalar()')).filter((m) => m.alan === 'oda' && m.id).length, 3, 'kampüs ajanı loftta oda almaz');
  assert.ok((await sahne('koltuklar()')).find((k) => k.id === 'masa:soc-deneme')?.erisilir, 'kampüs masası yürünerek erişilebilir');
  assert.deepEqual((await sahne('duraklar()')).filter((d) => d.id.startsWith('misafir:soc-deneme') && !d.erisilir).map((d) => d.id), []);
  // Dolu departman (Backend, 3 masa): her masanın koltuğuna kapıdan yürünür, yaklaşma noktası koltuğun dibindedir;
  // kapasite dolunca dördüncü ajan reddedilir
  for (const [id, ad] of [['be-1', 'Birinci Deneme'], ['be-2', 'Ikinci Deneme'], ['be-3', 'Ucuncu Deneme']]) {
    assert.equal((await post('/api/ajanlar', { id, ad, gorev: 'Backend denemesi', calisma_alani: 'kampus', departman: 'backend' })).kod, 200);
  }
  assert.equal((await post('/api/ajanlar', { id: 'be-4', ad: 'Dorduncu Deneme', gorev: 'Backend denemesi', calisma_alani: 'kampus', departman: 'backend' })).kod, 409, 'dolu departman');
  await kosulBekle(async () => (await sahne('masalar()')).filter((m) => m.departman === 'backend').length === 3, 15000, 'backend masaları');
  const kampusKoltuklari = (await sahne('koltuklar()')).filter((k) => /^masa:(be-|soc-)/.test(k.id));
  assert.equal(kampusKoltuklari.length, 4);
  for (const k of kampusKoltuklari) {
    assert.ok(k.erisilir, `${k.id} erişilebilir olmalı`);
    assert.ok(k.yakin, `${k.id} koltuğunun yaklaşma noktası koltuğun dibinde olmalı`);
  }
  for (const id of ['be-1', 'be-2', 'be-3']) assert.equal((await fetch(`${TABAN}/api/ajanlar/${id}`, { method: 'DELETE' })).status, 200);
  // Silme ofisi yeniden kurar (gecikmeli, birleştirilmiş); yürüyüş kurulumdan sonra başlamalı, yoksa kurulum hedefi sıfırlar
  await kosulBekle(async () => !(await sahne('masalar()')).some((m) => m.departman === 'backend'), 15000, 'backend masalarının kalkması');
  await bekle(2500);
  // Ajan paneli: çalışma yeri kampüs departmanıdır; seçilince kamera kampüsteki masaya yaklaşır
  await sekme.calistir('window.__ofis.sahne.sec("soc-deneme")');
  await sahne('kameraDuragan()');
  // Kampüsün 3. katından köprüyle loftun gaming odasına ve geri: ışınlanmadan, eşyaların içinden geçmeden
  await sahne('simHizi(6)');
  await sahne('aktorZorla("soc-deneme", { tur: "koltuk", id: "gaming:0" })');
  let engel = 0;
  await kosulBekle(async () => {
    if (await sahne('aktorEngelde("soc-deneme")')) engel++;
    const a = (await sahne('aktorler()')).find((x) => x.id === 'soc-deneme');
    return a.hal === 'otur' && a.yer === 'gaming:0';
  }, 60000, 'kampüsten loftun gaming odasına yürüyüş', 400);
  assert.equal(engel, 0, 'yürürken eşyanın ya da duvarın içine girmemeli');
  await sahne('aktorZorla("soc-deneme", null)');
  await kosulBekle(async () => {
    const a = (await sahne('aktorler()')).find((x) => x.id === 'soc-deneme');
    return a.hal === 'otur' && a.yer === 'masa:soc-deneme';
  }, 60000, 'masaya dönüş', 400);
  } finally {
    // Test yarıda kalsa da eklenen ajanlar kalkar; sonraki testler üç ajanlı ofisle sürer
    await sahne('simHizi(1)');
    for (const id of ['be-1', 'be-2', 'be-3', 'soc-deneme']) await fetch(`${TABAN}/api/ajanlar/${id}`, { method: 'DELETE' }).catch(() => {});
    await kosulBekle(async () => !(await sahne('masalar()')).some((m) => m.alan === 'kampus'), 15000, 'kampüs masasının kalkması');
  }
});
test('loft: yönetici odasına tıklayınca kamera yaklaşır ve yönetici paneli açılır', async () => {
  await sahne('kediZorla("uyu", 600, "yatak")');             // kedi tıklama noktasına denk gelmesin
  await kameraBekle();
  const p = await sahne('mekanKonumu("yonetici")');
  await sekme.tikla(p.x, p.y);
  await kosulBekle(async () => (await panelBasligi()) === 'Pınar Topuz', 3000, 'yönetici paneli');
  assert.equal((await sahne('gorunum()')).odak, true);
  assert.match(await sekme.calistir('document.getElementById("detay").innerText'), /Genel Yönetici · GitHub: CodeByPinar[\s\S]*Bekleyen onay[\s\S]*Mesaiyi bitir/);
  await kameraBekle();
  await bekle(500);
  await sekme.ekranGoruntusu('yonetici-odasi.png');
});
test('loft: toplantı, gaming ve mola odalarına gidilir, oda panelleri açılır', async () => {
  for (const [id, baslik] of [['yemekhane', 'Yemekhane'], ['kisbahcesi', 'Kış Bahçesi'], ['toplanti', 'Toplantı Odası'], ['gaming', 'Gaming Odası'], ['mola', 'Mola Odası ve Mutfak']]) {
    await sekme.calistir('document.getElementById("odaDugme").click()');
    await sekme.calistir(`document.querySelector('#odaListe [data-mekan="${id}"]').click()`);
    await kosulBekle(async () => (await panelBasligi()) === baslik, 3000, `${id} paneli`);
    assert.equal((await sahne('gorunum()')).odak, true);
    await kameraBekle();
    await bekle(500);
    await sekme.ekranGoruntusu(`${id}.png`);
  }
  // Alt kattaki odaya gidilince üst kat ve çatı gizlenir (oda asma katın altındadır)
  assert.deepEqual((await sahne('katlar()')).map((k) => k.gorunur), [true, false, false]);
  // Odaya doğrudan tıklama da çalışır
  await sekme.calistir('document.querySelector("[data-islem=kapat]").click()');
  await sahne('katSec(0)');
  await kameraBekle();
  const p = await sahne('mekanKonumu("toplanti")');
  await sekme.tikla(p.x, p.y);
  await kosulBekle(async () => (await panelBasligi()) === 'Toplantı Odası', 3000, 'toplantı odasına tıklama');
  await sekme.calistir('document.querySelector("[data-islem=kapat]").click()');
  await sahne('katSec("tum")');
});
test('loft: kedi canlı, tıklanınca bilgi paneli açılır', async () => {
  const once = await sahne('kediDurumu()');
  assert.ok(once.etkinlik, 'kedinin bir etkinliği olmalı');
  await sahne('kediZorla("otur", 60, "yatak")');
  await sahne('katSec(0)');
  await kameraBekle();
  const p = await sahne('mekanKonumu("kedi")');
  await sekme.tikla(p.x, p.y);
  await kosulBekle(async () => (await panelBasligi()) === 'Ofis Kedisi', 3000, 'kedi paneli');
  await kosulBekle(() => sekme.calistir('document.getElementById("kediEtkinlik")?.textContent === "Oturuyor"'), 3000, 'kedinin canlı durumu');
  await sekme.calistir('document.querySelector("[data-islem=kediSev]").click()');
  await kosulBekle(async () => (await sahne('kediDurumu()')).etkinlik === 'Mırlıyor', 3000, 'kediyi sevme');
  await kameraBekle();
  await sekme.ekranGoruntusu('kedi.png');
  // Kedi kendi kendine dolaşır: bir süre sonra konumu değişir
  const ilk = await sahne('kediKonumu()');
  await sahne('kediCagir("masa")');
  await kosulBekle(async () => {
    const k = await sahne('kediKonumu()');
    return Math.hypot(k[0] - ilk[0], k[2] - ilk[2]) > 0.4;
  }, 20000, 'kedinin yürümesi');
  await sekme.calistir('document.querySelector("[data-islem=kapat]").click()');
  await sahne('katSec("tum")');
});
test('loft: yeni ajan eklenince odası kurulur; kapasite dolunca yeni kat açılır; silinince düzen yenilenir', async () => {
  // Panelden ekleme: form -> gerçek API -> SSE -> yeni oda ve ajan paneli
  await sekme.calistir('document.getElementById("profilDugme").click()');
  await sekme.calistir('document.querySelector("#profilMenu [data-mekan=yeniAjan]").click()');
  await kosulBekle(async () => (await panelBasligi()) === 'Yeni Ajan', 3000, 'yeni ajan formu');
  await sekme.calistir(`(() => {
    const yaz = (id, deger) => { const el = document.getElementById(id); el.value = deger; el.dispatchEvent(new Event('input', { bubbles: true })); };
    yaz('aAd', 'Tasarımcı');
    yaz('aGorev', 'Arayüz ve görsel tasarım');
    yaz('aYetenek', 'arayüz, görsel');
    document.getElementById('ajanForm').requestSubmit();
  })()`);
  await kosulBekle(async () => (await metin('sToplam')) === '4', 6000, 'yeni ajanın sayaca yansıması');
  await kosulBekle(async () => (await panelBasligi()) === 'Tasarımcı', 6000, 'yeni ajanın paneli');
  assert.equal(ajan(await durumAl(), 'tasarimci').gorev, 'Arayüz ve görsel tasarım');
  let masalar = await sahne('masalar()');
  assert.deepEqual(masalar.filter((m) => m.id).map((m) => m.id), ['kodcu', 'arastirmaci', 'raporcu', 'tasarimci']);
  assert.equal((await post('/api/ajanlar', { id: 'tasarimci', ad: 'Kopya', gorev: 'Aynı kimlik denemesi' })).kod, 409);
  assert.equal((await post('/api/ajanlar', { id: 'Geçersiz Kimlik', ad: 'X', gorev: 'y' })).kod, 400);

  // Çalışma yeri Kontrol Merkezi: ajan oda almaz, alt kattaki konsola oturur; oda sayısı değişmez
  assert.equal((await post('/api/ajanlar', { id: 'nobetci', ad: 'Nöbetçi', gorev: 'Sistem izleme denemesi', calisma_alani: 'kontrol-merkezi' })).kod, 200);
  assert.equal((await post('/api/ajanlar', { id: 'yanlis-yer', ad: 'Yanlış', gorev: 'Geçersiz yer denemesi', calisma_alani: 'bodrum' })).kod, 400);
  await kosulBekle(async () => (await sahne('masalar()')).some((m) => m.id === 'nobetci'), 15000, 'kontrol merkezi konsolu');
  masalar = await sahne('masalar()');
  assert.deepEqual(masalar.filter((m) => m.alan === 'kontrol').map((m) => [m.id, m.kat]), [['nobetci', 0]]);
  assert.equal(masalar.filter((m) => m.alan === 'oda').length, 4, 'konsol ajanı oda kapasitesine sayılmamalı');
  assert.equal(ajan(await durumAl(), 'nobetci').calisma_alani, 'kontrol-merkezi');
  const konsolKoltugu = (await sahne('koltuklar()')).find((k) => k.id === 'masa:nobetci');
  assert.ok(konsolKoltugu?.erisilir, 'konsol koltuğu yürünerek erişilebilir olmalı');
  assert.deepEqual((await sahne('duraklar()')).filter((d) => d.id.startsWith('misafir:nobetci') && !d.erisilir).map((d) => d.id), []);
  assert.equal((await fetch(`${TABAN}/api/ajanlar/nobetci`, { method: 'DELETE' })).status, 200);
  await kosulBekle(async () => !(await sahne('masalar()')).some((m) => m.alan === 'kontrol'), 15000, 'konsolun boşalması');

  // Dokuzuncu ajanla birlikte kat kapasitesi (8 oda) aşılır: yeni çalışma katı
  for (let i = 5; i <= 9; i++) {
    const y = await post('/api/ajanlar', { id: `ajan-${i}`, ad: `Ajan ${i}`, gorev: 'Kapasite denemesi ajanı' });
    assert.equal(y.kod, 200, y.veri.mesaj);
  }
  await kosulBekle(async () => (await metin('sToplam')) === '9', 15000, 'dokuz ajan');
  await kosulBekle(async () => (await sahne('katlar()')).length === 4, 15000, 'üçüncü çalışma katı (çatı en üstte)');
  assert.equal((await sahne('katlar()'))[3].ad, 'Çatı');
  masalar = await sahne('masalar()');
  assert.equal(masalar.filter((m) => m.id && m.kat === 1).length, 8);
  assert.deepEqual(masalar.filter((m) => m.kat === 2).map((m) => m.id), ['ajan-9']);
  assert.equal(await sekme.calistir('document.querySelectorAll("#katDugmeleri button").length'), 5);
  await sekme.calistir('document.querySelector("[data-islem=kapat]")?.click()');
  await kameraBekle();
  await bekle(1500);
  await sekme.ekranGoruntusu('dokuz-ajan.png');

  // Silme: aktif görevi olan silinemez; silinince oda düzeni ve katlar yenilenir
  const sil = (id) => fetch(`${TABAN}/api/ajanlar/${id}`, { method: 'DELETE' }).then(async (r) => ({ kod: r.status, veri: await r.json() }));
  assert.equal((await sil('kodcu')).kod, 409, 'aktif görevi olan ajan silinmemeli');
  for (let i = 5; i <= 9; i++) assert.equal((await sil(`ajan-${i}`)).kod, 200);
  assert.equal((await sil('tasarimci')).kod, 200);
  assert.equal((await sil('hayalet')).kod, 409);
  await kosulBekle(async () => (await metin('sToplam')) === '3', 15000, 'ajanların silinmesi');
  await kosulBekle(async () => (await sahne('katlar()')).length === 3, 15000, 'iki kat ve çatıya dönüş');
  assert.deepEqual((await sahne('masalar()')).filter((m) => m.id).map((m) => m.id), ['kodcu', 'arastirmaci', 'raporcu']);
});
test('loft: profil menüsü, onaylar ve sistem ayarları', async () => {
  const onay = await mcp.callTool({ name: 'onay_iste', arguments: { tur: 'push', ozet: 'main dalını gönder', komut: ['git', 'push', 'origin', 'main'].join(' '), isteyen: 'kodcu' } });
  assert.notEqual(onay.isError, true);
  await sekme.calistir('document.getElementById("profilDugme").click()');
  assert.match(await sekme.calistir('document.getElementById("profilMenu").innerText'), /Profilim[\s\S]*Yönetici Odası[\s\S]*Ajanlar[\s\S]*Görevler[\s\S]*Onaylar[\s\S]*Sistem Ayarları[\s\S]*Mesaiyi Bitir/);
  await kosulBekle(async () => (await metin('mOnayAdet')) === '1', 5000, 'bekleyen onay sayısı');
  await sekme.calistir('document.querySelector("#profilMenu [data-mekan=onaylar]").click()');
  await kosulBekle(() => sekme.calistir('/O-0001[\\s\\S]*main dalını gönder[\\s\\S]*node onay.js onayla O-0001/.test(document.getElementById("detay").innerText)'), 5000, 'onay listesi');
  // Panel yalnızca okur: onaylama uç noktası yoktur
  assert.equal((await post('/api/onaylar', { id: 'O-0001', karar: 'onaylandı' })).kod, 404);
  assert.equal((await fetch(`${TABAN}/api/onaylar`).then((r) => r.json())).onaylar[0].durum, 'bekliyor');

  await sekme.calistir('document.getElementById("profilDugme").click()');
  await sekme.calistir('document.querySelector("#profilMenu [data-mekan=ayarlar]").click()');
  await kosulBekle(async () => (await panelBasligi()) === 'Sistem Ayarları', 3000, 'ayarlar paneli');
  await sekme.calistir('document.querySelector("[data-ayar=isilti]").click()');
  assert.equal(await sekme.calistir('JSON.parse(localStorage.getItem("pinarhq-ayarlar")).isilti'), false);
  await sekme.calistir('document.querySelector("[data-ayar=isilti]").click()');
  await sekme.calistir('document.querySelector("[data-islem=kapat]").click()');
});
test('durum renkleri: bekliyor durumu MCP üzerinden gelir', async () => {
  await mcp.callTool({ name: 'ajan_durum_guncelle', arguments: { ajan: 'arastirmaci', durum: 'bekliyor' } });
  await kosulBekle(async () => ajan(await durumAl(), 'arastirmaci').durum === 'bekliyor', 4000, 'bekliyor durumu');
  assert.match(await sekme.calistir('document.getElementById("lejant").innerText'), /Boşta[\s\S]*Çalışıyor[\s\S]*Bekliyor[\s\S]*Hata[\s\S]*Devre dışı/);
  assert.equal((await post('/api/ajanlar/arastirmaci/durum', { durum: 'boşta' })).kod, 200);
});

// --- Karakter yaşamı ve iletişim ---
const aktor = async (id) => (await sahne('aktorler()')).find((a) => a.id === id);
const yerinde = (id, onEk) => async () => {
  const a = await aktor(id);
  return a.hal === 'otur' && (a.yer || '').startsWith(onEk) ? a : null;
};
test('yaşam: ajanlar masalarında; ekranlar role ve duruma göre', async () => {
  await sahne('simHizi(8)');                                  // yürüyüşler hızlandırılır (başsız tarayıcı yavaştır)
  await sahne('katSec("tum")');
  for (const id of ['kodcu', 'arastirmaci', 'raporcu']) await kosulBekle(yerinde(id, `masa:${id}`), 60000, `${id} masasında`);
  const kodcu = await sahne('aktorBilgi("kodcu")');
  assert.equal(kodcu.masada, true);
  assert.equal(kodcu.mod, 'yaz');
  assert.match(kodcu.metin, /Masasında çalışıyor/);
  assert.match((await sahne('aktorBilgi("raporcu")')).metin, /görev bekliyor/);
});
test('yaşam: engel ızgarası — her koltuk ve durak yürünerek erişilebilir, yollar eşyaların çevresinden dolanır', async () => {
  const koltuklar = await sahne('koltuklar()'), duraklar = await sahne('duraklar()');
  assert.ok(koltuklar.length >= 25, `koltuk sayısı: ${koltuklar.length}`);
  assert.deepEqual(koltuklar.filter((k) => !k.erisilir).map((k) => k.id), [], 'erişilemeyen koltuk olmamalı');
  assert.deepEqual(duraklar.filter((d) => !d.erisilir).map((d) => d.id), [], 'erişilemeyen durak olmamalı');
  for (const k of koltuklar) assert.ok(Math.hypot(k.yak.x - k.x, k.yak.z - k.z) < 1.4, `${k.id} koltuğunun yaklaşma noktası uzakta`);
  // Masa, çalışma masasının ortası ve cam bölme engeldir; koridor boştur
  const kodcu = koltuklar.find((k) => k.id === 'masa:kodcu');
  assert.equal(await sahne(`gezinmeBos(1, ${kodcu.x}, ${kodcu.z + 0.78})`), false, 'masanın üstü yürünebilir olmamalı');
  assert.equal(await sahne(`gezinmeBos(1, ${kodcu.yak.x}, ${kodcu.yak.z})`), true);
  // Odadan koridora yol: düz çizgi masadan ve duvardan geçerdi; yol kapıdan dolanır ve her parçası boştur
  const yol = await sahne(`gezinmeYol(1, ${kodcu.yak.x}, ${kodcu.yak.z}, ${kodcu.x}, ${kodcu.z + 5})`);
  assert.ok(yol && yol.length >= 2, 'odadan koridora yol bulunmalı');
  for (const [x, z] of yol) assert.equal(await sahne(`gezinmeBos(1, ${x}, ${z})`), true, 'yol noktası engelde');
});
test('yönetici: karakteri ofiste yaşar, masa koltuğu yürünerek erişilebilir; yüz fotoğrafı bilgisi durumda', async () => {
  const k = (await sahne('koltuklar()')).find((x) => x.id === 'masa:yonetici');
  assert.ok(k?.erisilir, 'yönetici koltuğu erişilebilir olmalı');
  const y = (await sahne('aktorler()')).find((a) => a.id === 'yonetici');
  assert.ok(y, 'yönetici karakteri olmalı');
  assert.ok((await sahne('aktorBilgi("yonetici")'))?.metin, 'yöneticinin ne yaptığı bilinmeli');
  assert.equal(typeof (await durumAl()).ofis.yonetici.yuz, 'boolean');
});
test('iletişim: mesaj gerçek kayıt oluşturur, alıcının ekranında bildirim belirir', async () => {
  const y = await mcp.callTool({ name: 'mesaj_gonder', arguments: { gonderen: 'arastirmaci', alici: 'kodcu', metin: 'Rakip fiyat listesi hazır', tur: 'koordinasyon' } });
  assert.notEqual(y.isError, true, y.content?.[0]?.text);
  const b = await kosulBekle(async () => { const n = await sahne('aktorBildirimi("kodcu")'); return n?.baslik === 'Araştırmacı' ? n : null; }, 6000, 'mesaj bildirimi');
  assert.match(b.metin, /Rakip fiyat listesi hazır/);
  // Yöneticiden mesaj: panel API'si
  assert.equal((await post('/api/mesajlar', { alici: 'raporcu', metin: 'Rapor taslağını paylaşır mısın?' })).kod, 200);
  assert.equal((await post('/api/mesajlar', { alici: 'hayalet', metin: 'x' })).kod, 409);
  const g = await fetch(`${TABAN}/api/iletisim`).then((r) => r.json());
  assert.deepEqual(g.mesajlar.map((m) => m.gonderen), ['yonetici', 'arastirmaci']);
  assert.equal((await durumAl()).iletisim.sayilar.mesaj, 2);
  // Ajan panelinde mesaj görünür ve yönetici panelden yanıtlayabilir
  await kameraBekle();
  const p = await sahne('masaKonumu("kodcu")');
  await sekme.tikla(p.x, p.y);
  await kosulBekle(() => sekme.calistir('/İLETİŞİM[\\s\\S]*Araştırmacı → Kodcu[\\s\\S]*Rakip fiyat listesi hazır/.test(document.getElementById("detay").innerText)'), 5000, 'ajan panelinde mesaj');
  await sekme.calistir(`(() => { document.getElementById('mMetin').value = 'Teşekkürler, bakıyorum'; document.getElementById('mesajForm').requestSubmit(); })()`);
  await kosulBekle(async () => (await durumAl()).iletisim.sayilar.mesaj === 3, 5000, 'panelden gönderilen mesaj');
  await sekme.calistir('document.querySelector("[data-islem=kapat]").click()');
});
test('iletişim: telefon araması iki ajanı da telefona alır, süre kaydedilir', async () => {
  const y = await mcp.callTool({ name: 'arama_yonet', arguments: { islem: 'baslat', arayan: 'kodcu', aranan: 'raporcu', konu: 'Rapor biçimi' } });
  assert.notEqual(y.isError, true, y.content?.[0]?.text);
  await kosulBekle(async () => /Kodcu (arıyor|ile görüşme)/.test((await sahne('aktorBildirimi("raporcu")'))?.baslik ?? ''), 6000, 'gelen arama bildirimi');
  await kosulBekle(async () => (await sahne('aktorBilgi("kodcu")')).mod === 'telefon', 6000, 'arayanın telefonda olması');
  await kosulBekle(async () => (await sahne('aktorBilgi("raporcu")')).mod === 'telefon', 10000, 'arananın telefonu açması');
  assert.match((await sahne('aktorBilgi("raporcu")')).metin, /Telefonda: Kodcu/);
  await bekle(600);
  await sahne('yakinlas(-4, -5, 3.4, 4.6)');
  await bekle(1500);
  await sekme.ekranGoruntusu('arama.png');
  const bitti = await mcp.callTool({ name: 'arama_yonet', arguments: { islem: 'bitir', id: 'A-0001' } });
  assert.match(bitti.content[0].text, /A-0001 bitti/);
  await kosulBekle(async () => (await sahne('aktorBilgi("kodcu")')).mod !== 'telefon', 6000, 'aramanın bitmesi');
  assert.equal((await fetch(`${TABAN}/api/iletisim`).then((r) => r.json())).aramalar[0].durum, 'bitti');
  await sahne('katSec("tum")');
});
test('iletişim: yönetici toplantı çağırır, ajanlar yürüyerek toplantı odasına gider ve geri döner', async () => {
  await sekme.calistir('document.getElementById("odaDugme").click()');
  await sekme.calistir('document.querySelector(\'#odaListe [data-mekan="toplanti"]\').click()');
  await kosulBekle(async () => (await panelBasligi()) === 'Toplantı Odası', 3000, 'toplantı paneli');
  await sekme.calistir(`(() => {
    document.getElementById('tKonu').value = 'Sürüm planı';
    document.getElementById('tk-arastirmaci').checked = false;
    document.getElementById('toplantiForm').requestSubmit();
  })()`);
  await kosulBekle(async () => (await durumAl()).iletisim.toplantilar.length === 1, 5000, 'toplantı kaydı');
  const t = (await durumAl()).iletisim.toplantilar[0];
  assert.deepEqual([t.tur, t.duzenleyen, t.katilimcilar], ['toplantı', 'yonetici', ['kodcu', 'raporcu']]);
  await kosulBekle(async () => /Toplantı daveti/.test((await sahne('aktorBildirimi("raporcu")'))?.baslik ?? ''), 6000, 'toplantı daveti bildirimi');
  assert.equal((await post('/api/toplantilar', { konu: 'Çakışan toplantı', katilimcilar: ['kodcu'] })).kod, 409);

  // Yürüyüş: ajan katlar arasında merdivenden iner; ışınlanmaz, eşyaların içinden geçmez, diğer ajanın içinden geçmez
  let merdivende = false, yuruyor = false, onceki = await aktor('kodcu'), enBuyukAdim = 0, engelde = 0, enYakin = 9;
  await kosulBekle(async () => {
    const hepsi = await sahne('aktorler()');
    const a = hepsi.find((x) => x.id === 'kodcu'), b = hepsi.find((x) => x.id === 'raporcu');
    enBuyukAdim = Math.max(enBuyukAdim, Math.hypot(a.x - onceki.x, a.y - onceki.y, a.z - onceki.z));
    onceki = a;
    if (a.hal === 'yuru') yuruyor = true;
    if (a.y > 0.4 && a.y < 3.2) merdivende = true;
    if (await sahne('aktorEngelde("kodcu")')) engelde++;
    if (a.hal !== 'otur' && b.hal !== 'otur' && Math.abs(a.y - b.y) < 0.9) enYakin = Math.min(enYakin, Math.hypot(a.x - b.x, a.z - b.z));
    return a.hal === 'otur' && a.yer.startsWith('toplanti:');
  }, 180000, 'kodcunun toplantı odasına varması');
  assert.ok(yuruyor, 'ajan yürüyerek gitmeli');
  assert.ok(merdivende, 'ajan merdivenden inmeli');
  assert.ok(enBuyukAdim < 12, `ajan ışınlanmamalı (en büyük örnek adımı ${enBuyukAdim.toFixed(1)} m)`);
  assert.equal(engelde, 0, 'ajan yürürken duvar ya da eşya içinde bulunmamalı');
  assert.ok(enYakin > 0.3, `ajanlar birbirinin içinden geçmemeli (en yakın ${enYakin.toFixed(2)} m)`);
  await kosulBekle(yerinde('raporcu', 'toplanti:'), 180000, 'raporcunun toplantı odasına varması');
  assert.equal((await aktor('arastirmaci')).yer, 'masa:arastirmaci');
  assert.match((await sahne('aktorBilgi("kodcu")')).metin, /Toplantıda: Sürüm planı/);
  await kameraBekle();
  await bekle(1200);
  await sekme.ekranGoruntusu('toplanti-suren.png');

  // Toplantı panelden bitirilir; ajanlar odalarına döner
  await sekme.calistir('document.querySelector("[data-islem=toplantiBitir]").click()');
  await kosulBekle(async () => (await durumAl()).iletisim.toplantilar.length === 0, 5000, 'toplantının bitmesi');
  await kosulBekle(yerinde('kodcu', 'masa:kodcu'), 180000, 'kodcunun odasına dönmesi');
  await kosulBekle(yerinde('raporcu', 'masa:raporcu'), 180000, 'raporcunun odasına dönmesi');
  await sekme.calistir('document.querySelector("[data-islem=kapat]").click()');
  await sahne('katSec("tum")');
});
test('iletişim: ziyaret — ajan diğerinin odasına yürür', async () => {
  const y = await mcp.callTool({ name: 'toplanti_yonet', arguments: { islem: 'baslat', konu: 'Tablo biçimi', duzenleyen: 'raporcu', katilimcilar: ['raporcu'], yer: 'arastirmaci' } });
  assert.notEqual(y.isError, true, y.content?.[0]?.text);
  await kosulBekle(async () => { const a = await aktor('raporcu'); return a.hal === 'ayakta' && (a.yer || '').startsWith('misafir:arastirmaci'); }, 120000, 'raporcunun ziyarete varması');
  assert.equal((await aktor('arastirmaci')).yer, 'masa:arastirmaci');
  assert.match((await sahne('aktorBilgi("raporcu")')).metin, /ziyaret ediyor/);
  await sahne('yakinlas(-1.4, -8.9, 5, 4.6)');
  await bekle(1500);
  await sekme.ekranGoruntusu('ziyaret.png');
  await mcp.callTool({ name: 'toplanti_yonet', arguments: { islem: 'bitir', id: 'T-0002' } });
  await kosulBekle(yerinde('raporcu', 'masa:raporcu'), 120000, 'raporcunun odasına dönmesi');
  await sahne('katSec("tum")');
});
test('yaşam: mola — ajan mutfağa ve mola odasına gider, mola bitince odasına döner', async () => {
  assert.equal((await post('/api/ajanlar/raporcu/durum', { durum: 'molada' })).kod, 200);
  let mutfakta = false;
  const oturdu = await kosulBekle(async () => {
    const a = await aktor('raporcu');
    if (a.yer === 'kahve' || a.yer === 'su') mutfakta = true;
    return a.hal === 'otur' && /^(mola|yasam):/.test(a.yer || '') ? a : null;
  }, 240000, 'raporcunun mola yerine oturması');
  assert.ok(mutfakta, 'önce mutfakta içeceğini hazırlamalı');
  assert.ok(oturdu.y < 0.5, 'mola odası alt kattadır');
  const b = await sahne('aktorBilgi("raporcu")');
  assert.match(b.metin, /Mola odasında/);
  assert.ok(['ic', 'ye', 'dinlen'].includes(b.mod), `mola pozu: ${b.mod}`);
  await sahne('mekanaGit("mola")');
  await kameraBekle();
  await bekle(1200);
  await sekme.ekranGoruntusu('mola-suren.png');
  assert.equal((await post('/api/ajanlar/raporcu/durum', { durum: 'boşta' })).kod, 200);
  await kosulBekle(yerinde('raporcu', 'masa:raporcu'), 240000, 'raporcunun mola sonrası odasına dönmesi');
  await sahne('katSec("tum")');
});
test('yaşam: mesai bitince boştaki ajanlar serbest zamana geçer, mesai başlayınca odalarına döner', async () => {
  assert.equal((await post('/api/mesai', { islem: 'bitir' })).kod, 200);
  const serbest = await kosulBekle(async () => {
    const a = await aktor('raporcu');
    return a.hal === 'otur' && /^(gaming|yasam|mola):/.test(a.yer || '') ? a : null;
  }, 240000, 'raporcunun serbest zaman yerine gitmesi');
  assert.ok(serbest);
  assert.equal((await aktor('kodcu')).hedef, 'masa:kodcu', 'çalışan ajan görevini bırakmaz');
  assert.match((await sahne('aktorBilgi("raporcu")')).metin, /Gaming odasında|dinleniyor/);
  await sahne('katSec("tum")');
  await kameraBekle();
  await bekle(1000);
  await sekme.ekranGoruntusu('mesai-disi.png');
  assert.equal((await post('/api/mesai', { islem: 'baslat' })).kod, 200);
  await kosulBekle(yerinde('raporcu', 'masa:raporcu'), 240000, 'raporcunun mesai başında odasına dönmesi');
  await kosulBekle(yerinde('arastirmaci', 'masa:arastirmaci'), 240000, 'araştırmacının mesai başında odasına dönmesi');
  assert.deepEqual((await durumAl()).mesai.takvim, { otomatik: false, baslangic: '10:00', bitis: '18:00', baslangicDk: 600, bitisDk: 1080, saatDilimi: 'Europe/Istanbul' });
  await sahne('simHizi(1)');
});

test('gökyüzü: gerçek saate göre gece ve gündüz; hava ölçümüne göre yağış', async () => {
  // Hava servisi testte kapalıdır: çip gizli, yağış uydurulmaz
  assert.equal((await durumAl()).hava.durum, 'kapalı');
  assert.equal(await sekme.calistir('document.getElementById("havaCip").hidden'), true);
  const simdi = await sahne('gokZorla(null)');
  assert.ok(Math.abs(new Date(simdi.zaman).getTime() - Date.now()) < 60000, 'gökyüzü gerçek saati kullanmalı');
  assert.equal(simdi.yagis, null);
  // Selam Türkiye saatine göredir
  const saat = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  const beklenen = saat >= 5 && saat < 11 ? 'Günaydın' : saat >= 11 && saat < 18 ? 'İyi günler' : saat >= 18 && saat < 23 ? 'İyi akşamlar' : 'İyi geceler';
  assert.match(await metin('selam'), new RegExp(`^${beklenen}, `));
  // Güneşin konumu: İstanbul'da yaz öğlesi yüksek, kış gece yarısı ufkun altında
  const konum = { yer: 'İstanbul', enlem: 41.0082, boylam: 28.9784 };
  const zorla = (zaman, hava) => sahne(`gokZorla(${JSON.stringify({ zaman, hava })})`);
  const ogle = await zorla('2026-06-21T10:00:00Z', { durum: 'var', konum, tur: 'açık', bulut: 5, siddet: 0 });
  assert.equal(ogle.evre, 'gündüz');
  assert.ok(ogle.yukseklik > 68 && ogle.yukseklik < 74, `yaz öğlesi güneş yüksekliği: ${ogle.yukseklik}`);
  assert.ok(ogle.isik > 1.8, 'gündüz güneş ışığı güçlü olmalı');
  await bekle(1200);
  await sekme.ekranGoruntusu('gunduz.png');
  const gece = await zorla('2026-12-21T22:00:00Z', { durum: 'var', konum, tur: 'açık', bulut: 0, siddet: 0 });
  assert.equal(gece.evre, 'gece');
  assert.ok(gece.yukseklik < -40);
  const yagmur = await zorla('2026-11-28T10:00:00Z', { durum: 'var', konum, tur: 'yağmur', bulut: 100, siddet: 0.7 });
  assert.deepEqual([yagmur.evre, yagmur.yagis], ['gündüz', 'yağmur']);
  assert.ok(yagmur.isik < ogle.isik, 'kapalı havada güneş ışığı zayıflamalı');
  await bekle(1200);
  await sekme.ekranGoruntusu('yagmur.png');
  assert.equal((await zorla('2026-01-15T19:00:00Z', { durum: 'var', konum, tur: 'kar', bulut: 100, siddet: 0.6 })).yagis, 'kar');
  // Ölçüm yoksa yağış gösterilmez
  assert.equal((await zorla('2026-11-28T10:00:00Z', { durum: 'yok', konum })).yagis, null);
  await sahne('gokZorla(null)');
});

// --- Ekip Merkezi: ekip görünümü, sohbet paneli, beceri haritası, iş sonrası öğrenme ---
const emMetin = (id = 'ekipMerkezi') => sekme.calistir(`document.getElementById(${JSON.stringify(id)}).innerText`);
const tikla = (secici) => sekme.calistir(`document.querySelector(${JSON.stringify(secici)}).click()`);
const emHali = () => sekme.calistir('window.__ofis.ekip.hali()');
async function ajanHazirla(id) {
  const d = await durumAl();
  if (d.mesai.durum !== 'açık') assert.equal((await post('/api/mesai', { islem: 'baslat' })).kod, 200);
  const a = ajan(d, id);
  if (a.aktif_gorev) assert.equal((await post(`/api/ajanlar/${id}/durdur`, { tamamlandi: false })).kod, 200);
  else if (a.durum !== 'boşta') assert.equal((await post(`/api/ajanlar/${id}/durum`, { durum: 'boşta' })).kod, 200);
}

test('masaüstü: ekip merkezi menüden açılır; kayıt yokken "Henüz etkinlik yok"', async () => {
  await sekme.calistir('document.querySelector("#detay.acik [data-islem=kapat]")?.click()');
  await tikla('#profilDugme');
  await tikla('#profilMenu [data-genis=ekip]');
  await kosulBekle(() => sekme.calistir('document.getElementById("ekipMerkezi").classList.contains("acik")'), 3000, 'ekip merkezinin açılması');
  assert.match(await emMetin(), /Ekip Merkezi[\s\S]*Henüz etkinlik yok[\s\S]*scripts\/etkinlik-kaydi\.mjs/);
  assert.equal(await metin('mEkipAdet'), '–');
  assert.equal(await sekme.calistir('document.querySelectorAll("#ekipMerkezi .uye").length'), 0, 'kayıt yokken ajan uydurulmaz');
});

test('masaüstü: ekip merkezi — Claude Code lider ve alt ajanları hook kayıtlarından canlı listelenir', async () => {
  const gizli = ['ghp_', 'b'.repeat(30)].join('');
  etkinlikYaz({ hook_event_name: 'UserPromptSubmit', prompt: 'istem metni yazılmaz' });
  etkinlikYaz({ hook_event_name: 'PostToolUse', tool_name: 'Read', tool_input: { file_path: path.join(KOK, 'CLAUDE.md') } });
  etkinlikYaz({ hook_event_name: 'SubagentStart', agent_id: 'ag-k', agent_type: 'kodcu' });
  etkinlikYaz({ hook_event_name: 'PostToolUse', agent_id: 'ag-k', agent_type: 'kodcu', tool_name: 'Read', tool_input: { file_path: path.join(KOK, 'src', 'gorevler.js') } });
  etkinlikYaz({ hook_event_name: 'PostToolUse', agent_id: 'ag-k', agent_type: 'kodcu', tool_name: 'Edit', tool_input: { file_path: path.join(KOK, 'src', 'gorevler.js') }, duration_ms: 12 });
  etkinlikYaz({ hook_event_name: 'SubagentStart', agent_id: 'ag-e', agent_type: 'Explore' });
  etkinlikYaz({ hook_event_name: 'PostToolUse', agent_id: 'ag-e', agent_type: 'Explore', tool_name: 'Bash', tool_input: { command: `echo ${gizli}`, description: 'Sürümü kontrol et' } });
  etkinlikYaz({ hook_event_name: 'SubagentStop', agent_id: 'ag-e', agent_type: 'Explore' });
  await kosulBekle(async () => /Komut: Sürümü kontrol et/.test(await emMetin()), 6000, 'etkinliğin SSE ile panele gelmesi');
  const uyeler = () => sekme.calistir(`[...document.querySelectorAll('#ekipMerkezi .uye')].map((u) => ({
    rol: u.querySelector('.rol').textContent, ad: u.querySelector('.ad').firstChild.textContent, durum: u.querySelector('.durum-p').textContent,
    simdi: u.querySelector('.simdi').textContent, sayi: u.querySelector('.sayi b').textContent, sohbet: u.dataset.sohbet ?? null }))`);
  assert.deepEqual(await uyeler(), [
    { rol: 'Lider', ad: 'Genel Yönetici', durum: 'Çalışıyor', simdi: 'Okuyor: CLAUDE.md · alt ajanı bekliyor', sayi: '1', sohbet: null },
    { rol: 'Alt ajan', ad: 'Kodcu', durum: 'Çalışıyor', simdi: 'Düzenliyor: src/gorevler.js', sayi: '2', sohbet: 'kodcu' },
    { rol: 'Alt ajan', ad: 'Explore', durum: 'Bitti', simdi: 'Komut: Sürümü kontrol et', sayi: '1', sohbet: null },
  ]);
  assert.equal(await metin('mEkipAdet'), '2');
  const t = await emMetin();
  assert.match(t, /oturum test-otu/);
  assert.ok(!t.includes(gizli) && !t.includes('istem metni'), 'gizli değer ve istem metni görünmemeli');
  await bekle(600);
  await sekme.ekranGoruntusu('ekip-merkezi.png');
  // Alt ajan ve lider bitince durumlar "Bitti" olur
  etkinlikYaz({ hook_event_name: 'SubagentStop', agent_id: 'ag-k', agent_type: 'kodcu' });
  etkinlikYaz({ hook_event_name: 'Stop' });
  await kosulBekle(async () => (await uyeler()).every((u) => u.durum === 'Bitti'), 6000, 'durumların "Bitti" olması');
  assert.equal(await metin('mEkipAdet'), '0');
});

test('masaüstü: sohbet paneli — mesajlar, etkinlik ve dosyalar; kutudan görev ve mesaj verilir', async () => {
  await ajanHazirla('kodcu');
  assert.equal((await post('/api/mesajlar', { alici: 'kodcu', metin: 'Etkinlik panelini gözden geçir' })).kod, 200);
  await tikla('#ekipMerkezi [data-sohbet=kodcu]');
  const govde = () => emMetin('emGovde');
  await kosulBekle(async () => (await emHali()).mod === 'sohbet' && /Etkinlik panelini gözden geçir/.test(await govde()), 5000, 'sohbet mesajları');
  assert.equal(await sekme.calistir('document.querySelector("#emBas h2").textContent'), 'Kodcu');
  assert.equal(await sekme.calistir('document.getElementById("emMetin").placeholder'), 'Ajana bir iş verin…');

  await tikla('#emBas [data-sekme=etkinlik]');
  await kosulBekle(async () => /Düzenliyor: src\/gorevler\.js[\s\S]*Okuyor: src\/gorevler\.js[\s\S]*Başladı: kodcu/.test(await govde()), 3000, 'etkinlik sekmesi');
  assert.ok(!/CLAUDE\.md/.test(await govde()), 'yalnızca bu ajanın kayıtları');
  await tikla('#emBas [data-sekme=dosyalar]');
  await kosulBekle(() => sekme.calistir('!!document.querySelector(".dosya-tablo")'), 3000, 'dosyalar sekmesi');
  assert.deepEqual(await sekme.calistir('[...document.querySelectorAll(".dosya-tablo tbody tr")].map((tr) => [...tr.cells].slice(0, 3).map((c) => c.textContent))'), [['src/gorevler.js', '1', '1']]);

  // Görev: panelin görev ucu (ajan_gorevlendir ile aynı gorevAta yolu)
  await tikla('#emBas [data-sekme=mesajlar]');
  await kosulBekle(() => sekme.calistir('document.querySelector("[data-kip=gorev]")?.getAttribute("aria-pressed") === "true"'), 3000, 'görev kipi');
  const gonderMetin = (m) => sekme.calistir(`(() => { const t = document.getElementById('emMetin'); t.value = ${JSON.stringify(m)}; document.getElementById('emAlt').requestSubmit(); })()`);
  await gonderMetin("Etkinlik kaydını README'ye ekle");
  await kosulBekle(async () => ajan(await durumAl(), 'kodcu').aktif_gorev?.baslik === "Etkinlik kaydını README'ye ekle", 4000, 'sohbetten görev atanması');
  await kosulBekle(async () => /Görev verildi[\s\S]*Etkinlik kaydını README'ye ekle/.test(await govde()), 4000, 'görevin sohbette görünmesi');
  // Ajan çalışırken kutu mesaj kipine geçer
  await kosulBekle(() => sekme.calistir('document.querySelector("[data-kip=mesaj]")?.getAttribute("aria-pressed") === "true"'), 3000, 'mesaj kipi');
  await gonderMetin('Bitince haber ver');
  await kosulBekle(async () => (await fetch(`${TABAN}/api/iletisim?ajan=kodcu`).then((r) => r.json())).mesajlar[0]?.metin === 'Bitince haber ver', 4000, 'sohbetten mesaj');
  await kosulBekle(async () => /Bitince haber ver/.test(await govde()), 4000, 'mesajın sohbette görünmesi');
  await bekle(500);
  await sekme.ekranGoruntusu('sohbet.png');
  assert.equal((await post('/api/ajanlar/kodcu/durdur', { tamamlandi: false })).kod, 200);
});

test('masaüstü: beceri haritası — lider, ekip, ajan, beceri ve bilgi düğümleri; süzme ve son kanıtlar', async () => {
  await tikla('#emBas [data-mod=ekip]');
  await tikla('#emBas [data-mod=harita]');
  await kosulBekle(() => sekme.calistir('!!document.querySelector("#ekipMerkezi .harita-svg")'), 5000, 'haritanın çizilmesi');
  const dugumler = () => sekme.calistir('[...document.querySelectorAll("#ekipMerkezi .hd")].map((x) => x.dataset.id)');
  const hepsi = await dugumler();
  for (const id of ['lider', 'ekip:loft', 'ajan:kodcu', 'ajan:arastirmaci', 'ajan:raporcu', 'beceri:kod', 'bilgi:src/', 'bilgi:CLAUDE.md']) assert.ok(hepsi.includes(id), `${id} düğümü yok`);
  // Başlık CSS ile büyük harfe çevrilir; Türkçe "ı" → "I" düzenli ifadenin /i bayrağıyla eşleşmez
  assert.match(await emMetin(), /SON KANITLAR[\s\S]*src\/gorevler\.js[\s\S]*CLAUDE\.md/);
  // Düğüme gelince bağlantılar vurgulanır
  await sekme.calistir('document.querySelector(\'.hd[data-id="ajan:kodcu"]\').dispatchEvent(new PointerEvent("pointerover", { bubbles: true }))');
  assert.ok(await sekme.calistir('document.querySelector(".harita-svg").classList.contains("odak") && document.querySelectorAll(".harita-svg .hk.yak").length >= 5'));
  // Ajana tıklayınca süzülür
  await sekme.calistir('document.querySelector(\'.hd[data-id="ajan:kodcu"]\').dispatchEvent(new MouseEvent("click", { bubbles: true }))');
  await kosulBekle(async () => (await emHali()).filtre.ajan === 'kodcu', 3000, 'ajan süzgeci');
  const suzulmus = await dugumler();
  assert.deepEqual(suzulmus.filter((id) => !id.startsWith('beceri:')), ['lider', 'ekip:loft', 'ajan:kodcu', 'bilgi:src/']);
  assert.equal(suzulmus.filter((id) => id.startsWith('beceri:')).length, 4);
  assert.match(await emMetin(), /Araçlar: Read, Edit[\s\S]*\.claude\/agents\/kodcu\.md[\s\S]*Sohbeti aç/);
  assert.equal(await sekme.calistir('document.getElementById("emAjan").value'), 'kodcu');
  await bekle(400);
  await sekme.ekranGoruntusu('beceri-haritasi.png');
  // Lider düğümü süzgeci temizler
  await sekme.calistir('document.querySelector(\'.hd[data-id="lider"]\').dispatchEvent(new MouseEvent("click", { bubbles: true }))');
  await kosulBekle(async () => (await emHali()).filtre.ajan === '', 3000, 'süzgecin temizlenmesi');
  await tikla('#emBas [data-em=kapat]');
  await kosulBekle(async () => !(await sekme.calistir('document.getElementById("ekipMerkezi").classList.contains("acik")')), 3000, 'ekip merkezinin kapanması');
});

test('masaüstü: ekip merkezi açıkken kare hızı belirgin düşmez', async () => {
  const olc = () => sekme.calistir(`new Promise((coz) => { let n = 0; const t0 = performance.now();
    const f = () => { n++; performance.now() - t0 < 3000 ? requestAnimationFrame(f) : coz(n * 1000 / (performance.now() - t0)); }; requestAnimationFrame(f); })`);
  await bekle(500);
  const kapali = await olc();
  await sekme.calistir('window.__ofis.ekip.ac("ekip")');
  await bekle(600);
  const ekip = await olc();
  await sekme.calistir('window.__ofis.ekip.ac("harita")');
  await kosulBekle(() => sekme.calistir('!!document.querySelector("#ekipMerkezi .harita-svg")'), 5000, 'harita');
  await bekle(600);
  const harita = await olc();
  await sekme.calistir('window.__ofis.ekip.kapat()');
  console.log(`      kare hızı (yazılım çizimi): kapalı ${kapali.toFixed(1)}, ekip ${ekip.toFixed(1)}, harita ${harita.toFixed(1)} kare/sn`);
  assert.ok(ekip >= kapali * 0.75 && harita >= kapali * 0.75, 'panel açıkken kare hızı %25\'ten fazla düşmemeli');
});

test('masaüstü: iş sonrası öğrenme — görev bitince kart; şimdi çalıştır, ertele; ayardan kapanır', async () => {
  const og = () => sekme.calistir('window.__ofis.ogrenme.hali()');
  const ayarDegistir = async () => {
    await tikla('#profilDugme');
    await tikla('#profilMenu [data-mekan=ayarlar]');
    await kosulBekle(async () => (await panelBasligi()) === 'Sistem Ayarları', 3000, 'ayarlar paneli');
    assert.match(await sekme.calistir('document.getElementById("detay").innerText'), /Proje notları önerisi/);
    await tikla('[data-ayar=ogrenme]');
    await tikla('#detay [data-islem=kapat]');
    return sekme.calistir('JSON.parse(localStorage.getItem("pinarhq-ayarlar")).ogrenme');
  };
  assert.equal(await ayarDegistir(), true);
  await ajanHazirla('kodcu');
  await ajanHazirla('raporcu');
  const isBitir = async (baslik) => {
    assert.equal((await post('/api/ajanlar/kodcu/gorev', { baslik })).kod, 200);
    assert.equal((await post('/api/ajanlar/kodcu/durdur', { tamamlandi: true, sonuc: 'Düzeltildi' })).kod, 200);
    return ajan(await durumAl(), 'kodcu').son_isler[0].id;
  };
  const id = await isBitir('Giriş sayfasını düzelt');
  await kosulBekle(async () => (await og()).acik, 5000, 'öğrenme kartının açılması');
  const h = await og();
  assert.deepEqual(h.bekleyen, [id]);
  assert.ok(h.kalan_sn > 20 && h.kalan_sn <= 30, `geri sayım: ${h.kalan_sn}`);
  assert.match(await emMetin('ogrenmeKart'), /Proje notları güncellensin mi\?[\s\S]*Kodcu "Giriş sayfasını düzelt"[\s\S]*Raporcu[\s\S]*raporlar\/proje-notlari\.md[\s\S]*sn sonra çalışacak[\s\S]*Şimdi çalıştır[\s\S]*10 dk ertele/);
  await bekle(1300);
  assert.ok((await og()).kalan_sn < h.kalan_sn, 'geri sayım ilerlemeli');
  await sekme.ekranGoruntusu('ogrenme-karti.png');
  await tikla('#ogrenmeKart [data-og=calistir]');
  const notGorevi = await kosulBekle(async () => ajan(await durumAl(), 'raporcu').aktif_gorev, 4000, 'notlar görevinin raporcuya atanması');
  assert.equal(notGorevi.baslik, `Proje notlarını güncelle (${id})`);
  assert.match(notGorevi.aciklama, new RegExp(`raporlar/proje-notlari\\.md[\\s\\S]*${id} · Kodcu: Giriş sayfasını düzelt → Düzeltildi`));
  assert.equal(notGorevi.oncelik, 'düşük');
  await kosulBekle(async () => !(await og()).acik && !(await og()).bekleyen.length, 3000, 'kartın kapanması');
  // Notlar görevinin kendisi bitince yeni kart açılmaz
  assert.equal((await post('/api/ajanlar/raporcu/durdur', { tamamlandi: true })).kod, 200);
  await bekle(1500);
  assert.equal((await og()).acik, false);
  // Ertele: kart kapanır, on dakika sonra yeniden açılacak
  await isBitir('Çıkış düğmesini düzelt');
  await kosulBekle(async () => (await og()).acik, 5000, 'ikinci kartın açılması');
  await tikla('#ogrenmeKart [data-og=ertele]');
  await kosulBekle(async () => (await og()).ertelendi, 3000, 'ertelenme');
  const e = await og();
  assert.deepEqual([e.acik, e.ertelendi, e.bekleyen.length], [false, true, 1]);
  assert.ok(e.erteleme_kalan_ms > 590000 && e.erteleme_kalan_ms <= 600000);
  // Sistem Ayarları'ndan kapatılınca bekleyen öneri temizlenir
  assert.equal(await ayarDegistir(), false);
  assert.deepEqual(await og(), { acik: false, bekleyen: [], ertelendi: false, erteleme_kalan_ms: 0, kalan_sn: null });
  await isBitir('Kapalıyken biten iş');
  await bekle(1500);
  assert.equal((await og()).acik, false, 'ayar kapalıyken kart açılmaz');
});

test('mobil: düzen sığar, dokunarak panel açılır', async () => {
  await sayfayiAc(390, 844, true);
  assert.equal(await sekme.calistir('document.documentElement.scrollWidth <= innerWidth'), true);
  const ust = await sekme.calistir('(() => { const r = document.getElementById("ust").getBoundingClientRect(); return { sol: r.left, sag: r.right, g: innerWidth }; })()');
  assert.ok(ust.sol >= 0 && ust.sag <= ust.g, 'üst bar ekrana sığmalı');
  assert.equal(await metin('sToplam'), '3');
  await sekme.ekranGoruntusu('mobil.png');

  await kameraBekle();
  const p = await sekme.calistir('window.__ofis.sahne.masaKonumu("kodcu")');
  await sekme.dokun(p.x, p.y);
  await kosulBekle(() => sekme.calistir('document.getElementById("detay").classList.contains("acik")'), 3000, 'mobil panelin açılması');
  assert.equal(await sekme.calistir('document.querySelector("#detay h2").textContent'), 'Kodcu');
  // Panel alttan kayarak açılır: geçiş bitince ekrana sığmalı
  const sigdi = (k) => k.sol >= 0 && k.sag <= k.g && Math.round(k.alt) <= k.y && k.ust > 0;
  const panelKutu = await kosulBekle(async () => {
    const k = await sekme.calistir('(() => { const r = document.getElementById("detay").getBoundingClientRect(); return { sol: r.left, sag: r.right, alt: r.bottom, ust: r.top, g: innerWidth, y: innerHeight }; })()');
    return sigdi(k) ? k : null;
  }, 5000, 'mobil panelin ekrana yerleşmesi');
  assert.ok(sigdi(panelKutu), 'mobil panel ekrana sığmalı');
  await sekme.ekranGoruntusu('mobil-panel.png');
});
test('mobil: ekip merkezi ve sohbet kutusu ekrana sığar', async () => {
  await sekme.calistir('document.querySelector("#detay [data-genis=sohbet]").click()');
  await kosulBekle(async () => (await emHali()).mod === 'sohbet', 3000, 'mobil sohbet');
  const olc = `(() => { const r = document.getElementById("ekipMerkezi").getBoundingClientRect(), t = document.getElementById("emMetin").getBoundingClientRect();
    return { sol: r.left, sag: r.right, ust: r.top, alt: r.bottom, metinAlt: t.bottom, g: innerWidth, y: innerHeight, kaydirma: document.documentElement.scrollWidth }; })()`;
  const k = await kosulBekle(async () => {
    const o = await sekme.calistir(olc);
    return o.sol >= 0 && o.sag <= o.g + 0.5 && Math.round(o.alt) <= o.y && o.metinAlt <= o.y && o.ust > 0 ? o : null;
  }, 5000, 'sohbetin mobil ekrana yerleşmesi');
  assert.ok(k.kaydirma <= k.g, 'yatay kaydırma olmamalı');
  assert.equal(await sekme.calistir('document.getElementById("detay").classList.contains("acik")'), false, 'sohbet açılınca detay paneli kapanır');
  await sekme.ekranGoruntusu('mobil-sohbet.png');
  await tikla('#emBas [data-mod=ekip]');
  assert.ok(await sekme.calistir('[...document.querySelectorAll("#ekipMerkezi .uye")].every((u) => u.getBoundingClientRect().right <= innerWidth + 0.5)'), 'ekip satırları sığmalı');
  await sekme.calistir('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))');
  await kosulBekle(async () => (await emHali()).mod === null, 3000, 'Escape ile kapanma');
});
test('tarayıcı konsolunda hata yok', async () => {
  assert.deepEqual(sekme.konsolHatalari, []);
});
test('SSE koparsa sayfa kendiliğinden yeniden bağlanır', async () => {
  sekme.dinle = false; // sunucu kapalıyken tarayıcının ağ hatası kaydı beklenen bir durum
  await paneliDurdur();
  await kosulBekle(() => sekme.calistir('document.getElementById("baglanti").classList.contains("koptu")'), 6000, 'kopma göstergesi');
  await paneliBaslat();
  await kosulBekle(() => sekme.calistir('document.getElementById("baglanti").classList.contains("canli")'), 15000, 'yeniden bağlanma');
  await mcp.callTool({ name: 'ajan_durum_guncelle', arguments: { ajan: 'kodcu', durum: 'boşta', sonuc: 'Bitti' } });
  await kosulBekle(async () => (await metin('sCalisan')) === '0', 5000, 'yeniden bağlandıktan sonra canlı güncelleme');
});

// --- Çalıştır ---
const TARAYICI_TESTI = /^(masaüstü|mobil|tarayıcı|SSE koparsa|loft|durum renkleri|yaşam|iletişim|gökyüzü)/;
let gecen = 0, atlanan = 0;
const kalanlar = [];
try {
  await paneliBaslat();
  mcp = new Client({ name: 'panel-test', version: '1.0.0' });
  await mcp.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(KOK, 'index.js')], env: ENV, stderr: 'ignore' }));
  sekme = await sekmeAc().catch((e) => {
    console.log(`  ! Tarayıcı başlatılamadı: ${e.message}`);
    return null;
  });

  for (const [ad, fn] of testler) {
    if (!sekme && TARAYICI_TESTI.test(ad)) {
      atlanan++;
      console.log(`  - ${ad} (tarayıcı yok, atlandı)`);
      continue;
    }
    try {
      await fn();
      gecen++;
      console.log(`  ✓ ${ad}`);
    } catch (e) {
      kalanlar.push(ad);
      if (process.env.TEST_ILK_HATADA_DUR) { console.log(`  ✗ ${ad}
      ${e.message}`); break; }
      console.log(`  ✗ ${ad}\n      ${String(e.message).split('\n').join('\n      ')}`);
    }
  }
} finally {
  await mcp?.close().catch(() => {});
  await paneliDurdur();
  if (tarayici) {
    const kapandi = new Promise((r) => tarayici.once('exit', r));
    tarayici.kill();
    await Promise.race([kapandi, bekle(3000)]);
  }
  await bekle(300);
  fs.rmSync(GECICI, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
console.log(`\n${gecen}/${testler.length - atlanan} panel testi geçti${atlanan ? `, ${atlanan} atlandı` : ''}.`);
process.exit(kalanlar.length ? 1 : 0);
