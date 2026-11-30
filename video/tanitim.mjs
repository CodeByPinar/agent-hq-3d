// PINAR HQ tanıtım videosu
// Hikâye: sorun → çözüm → 4 adım (görev ver, takip et, birlikte çalışma, onay) → kontrol merkezi, kampüs ve çatı → sonuç.
// Sahnedeki her değişiklik gerçek bir MCP çağrısıyla olur; çağrı ekranda terminal kartı olarak gösterilir.
//
// Kullanım:  node video/tanitim.mjs            -> video/PINAR-HQ-tanitim.mp4
//            node video/tanitim.mjs --deneme   -> her sahneden iki kare (video/deneme/)
// Gerçek veriye dokunmaz: data/ geçici klasöre kopyalanır, panel ve MCP sunucusu bu kopyayla çalışır,
// panel ayrı portta açılır, hava servisine istek atılmaz.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DENEME = process.argv.includes('--deneme');
// --foto: video yerine site için temiz kareler (katman yok, 2x çözünürlük) -> site/medya/<sahne>.jpg
const FOTO = process.argv.includes('--foto');
const FOTO_DIR = path.join(KOK, 'site', 'medya');
const FPS = 30, GEN = 1920, YUK = 1080;
const OLCEK = FOTO ? 2 : Number(process.env.TANITIM_OLCEK) || 1.5;           // süper örnekleme: 2880x1620 çekilir, 1080p'ye küçültülür
const GOK = process.env.TANITIM_GOK ?? '2026-11-29T15:10:00Z';     // gökyüzü anı: 18:10 İstanbul, akşam ışığı ("" = gerçek saat)
const PORT = Number(process.env.TANITIM_PORT) || 3471, CDP_PORT = PORT + 6000, TABAN = `http://127.0.0.1:${PORT}`;
const GECICI = fs.mkdtempSync(path.join(process.env.TANITIM_GECICI || os.tmpdir(), 'pinar-tanitim-'));
const KARELER = path.join(GECICI, 'kareler');
const CIKTI = path.join(KOK, 'video', 'PINAR-HQ-tanitim.mp4');
const DENEME_DIR = path.join(KOK, 'video', 'deneme');
fs.mkdirSync(KARELER, { recursive: true });

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
async function kosulBekle(fn, sure, ad) {
  const bitis = Date.now() + sure;
  for (;;) {
    const s = await fn().catch(() => null);
    if (s) return s;
    if (Date.now() > bitis) throw new Error(`Zaman aşımı: ${ad}`);
    await bekle(200);
  }
}
const log = (...a) => console.log(new Date().toLocaleTimeString('tr-TR'), ...a);
const sinirla = (x) => Math.max(0, Math.min(1, x));
const yumusat = (x) => { x = sinirla(x); return x * x * (3 - 2 * x); };

// --- Geçici veri: ajan tanımları gerçek ofisten; görev, onay ve iletişim kayıtları boş başlar ---
const DATA = path.join(GECICI, 'data');
fs.mkdirSync(DATA, { recursive: true });
const ajanlar = JSON.parse(fs.readFileSync(path.join(KOK, 'data', 'agents.json'), 'utf8'));
for (const a of ajanlar.ajanlar) { a.durum = 'boşta'; a.aktif_gorev = null; }
fs.writeFileSync(path.join(DATA, 'agents.json'), JSON.stringify(ajanlar, null, 2));
fs.writeFileSync(path.join(DATA, 'tasks.json'), JSON.stringify({ gorevler: [] }));
fs.writeFileSync(path.join(DATA, 'approvals.json'), JSON.stringify({ onaylar: [] }));
fs.writeFileSync(path.join(DATA, 'communications.json'), JSON.stringify({ mesajlar: [], aramalar: [], toplantilar: [] }));
const ENV = {
  ...process.env, SANAL_OFIS_DATA_DIR: DATA, SANAL_OFIS_YEDEK_DIR: path.join(GECICI, 'yedek'),
  PANEL_PORT: String(PORT), MESAI_OTOMATIK: '0', HAVA_CANLI: '0',
};

// Portlar boş olmalı: başka bir panel ya da tarayıcı yanıt verirse yanlış veriye bağlanmamak için dur.
for (const p of [PORT, CDP_PORT]) {
  if (await fetch(`http://127.0.0.1:${p}/`).then(() => true, () => false)) {
    console.error(`HATA: ${p} portu kullanımda. TANITIM_PORT ile başka bir port verin.`);
    fs.rmSync(GECICI, { recursive: true, force: true });
    process.exit(1);
  }
}

// --- MCP istemcisi: videodaki her değişiklik gerçek araç çağrısıyla yapılır ---
const mcp = new Client({ name: 'tanitim-videosu', version: '1.0.0' });
await mcp.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(KOK, 'index.js')], env: ENV, stderr: 'ignore' }));
async function arac(name, args) {
  const y = await mcp.callTool({ name, arguments: args });
  const metin = (y.content?.[0]?.text ?? '').split('\n')[0];
  if (y.isError) throw new Error(`${name}: ${metin}`);
  log(`MCP ${name}:`, metin);
  return metin;
}

// --- Panel sunucusu ---
const panel = spawn(process.execPath, [path.join(KOK, 'panel', 'sunucu.js')], { env: ENV, stdio: ['ignore', 'ignore', 'inherit'] });

// --- Tarayıcı (CDP) ---
function tarayiciBul() {
  return [process.env.TARAYICI,
    `${process.env.ProgramFiles}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env['ProgramFiles(x86)']}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env['ProgramFiles(x86)']}\\Microsoft\\Edge\\Application\\msedge.exe`,
    `${process.env.ProgramFiles}\\Microsoft\\Edge\\Application\\msedge.exe`,
  ].find((a) => a && fs.existsSync(a));
}
let tarayici = null;
class Sekme {
  constructor(ws) {
    this.ws = ws; this.sira = 0; this.bekleyen = new Map();
    ws.addEventListener('message', (m) => {
      const v = JSON.parse(m.data);
      if (v.id && this.bekleyen.has(v.id)) {
        const { coz, reddet } = this.bekleyen.get(v.id);
        this.bekleyen.delete(v.id);
        v.error ? reddet(new Error(v.error.message)) : coz(v.result);
      } else if (v.method === 'Runtime.exceptionThrown') console.error('[sayfa]', v.params.exceptionDetails.exception?.description || v.params.exceptionDetails.text);
    });
  }
  komut(method, params = {}) {
    const id = ++this.sira;
    return new Promise((coz, reddet) => { this.bekleyen.set(id, { coz, reddet }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  async js(ifade) {
    const s = await this.komut('Runtime.evaluate', { expression: ifade, returnByValue: true, awaitPromise: true });
    if (s.exceptionDetails) throw new Error(s.exceptionDetails.exception?.description || s.exceptionDetails.text);
    return s.result.value;
  }
  fare(type, x, y, buttons = 0) {
    return this.komut('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? (buttons ? 'left' : 'none') : 'left', buttons, clickCount: 1 });
  }
}

// Sahte saat: kayıt başlayınca performance.now ve requestAnimationFrame elle ilerletilir (her kare tam 1/30 sn).
const SAHTE_SAAT = `(() => {
  const gRaf = window.requestAnimationFrame.bind(window), gNow = performance.now.bind(performance);
  let sahte = false, t = 0; const kuyruk = [];
  performance.now = () => (sahte ? t : gNow());
  window.requestAnimationFrame = (cb) => (sahte ? (kuyruk.push(cb), kuyruk.length) : gRaf(cb));
  window.__zaman = {
    baslat() { sahte = true; t = gNow(); },
    adim(ms) { t += ms; const k = kuyruk.splice(0); for (const cb of k) { try { cb(t); } catch (e) { console.error(e); } } return k.length; },
  };
})();`;

// --- Videonun katmanı: başlık perdesi, adım kartı, MCP terminal kartı, vurgu çerçevesi, oda halkası, geçiş ---
const KATMAN = `(() => {
  const F = "'Segoe UI Variable Display', 'Segoe UI', system-ui, sans-serif", M = "'Cascadia Code', Consolas, ui-monospace, monospace";
  const st = document.createElement('style');
  st.textContent = \`
    .tnt { position: fixed; pointer-events: none; z-index: 9990; opacity: 0; will-change: opacity, transform; }
    #tnt-yazi { left: 48px; bottom: 96px; width: 820px; padding: 26px 32px 28px; border-radius: 22px;
      background: linear-gradient(140deg, rgba(9,12,30,.93), rgba(22,14,48,.90)); border: 1px solid rgba(167,139,250,.35);
      box-shadow: 0 30px 80px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.06); }
    #tnt-yazi .tust { display: flex; align-items: center; gap: 14px; margin-bottom: 14px; }
    #tnt-yazi .t-et { font: 700 15px/1 \${F}; letter-spacing: .2em; color: #38bdf8; }
    #tnt-yazi .t-nk { display: flex; gap: 7px; margin-left: auto; }
    #tnt-yazi .t-nk i { width: 34px; height: 6px; border-radius: 3px; background: rgba(148,163,184,.25); }
    #tnt-yazi .t-nk i.t-on { background: linear-gradient(90deg, #38bdf8, #a78bfa); box-shadow: 0 0 12px rgba(139,92,246,.7); }
    #tnt-yazi .t-nk i.t-gc { background: rgba(167,139,250,.55); }
    #tnt-yazi h3 { margin: 0 0 10px; font: 700 48px/1.1 \${F}; color: #fff; letter-spacing: -.015em; }
    #tnt-yazi p { margin: 0; font: 400 25px/1.42 \${F}; color: #cbd5f5; }
    #tnt-yazi b { color: #fff; font-weight: 600; }

    #tnt-olay { left: 48px; top: 104px; width: 700px; border-radius: 16px; overflow: hidden;
      background: rgba(6,9,22,.95); border: 1px solid rgba(56,189,248,.45); box-shadow: 0 24px 70px rgba(0,0,0,.55), 0 0 40px rgba(56,189,248,.12); }
    #tnt-olay .t-bas { display: flex; align-items: center; gap: 9px; padding: 11px 16px; background: rgba(56,189,248,.08);
      border-bottom: 1px solid rgba(56,189,248,.18); font: 600 15px/1 \${F}; color: #7dd3fc; letter-spacing: .04em; }
    #tnt-olay .t-bas i { width: 11px; height: 11px; border-radius: 50%; background: #334155; }
    #tnt-olay .t-bas i:nth-child(1) { background: #f87171; } #tnt-olay .t-bas i:nth-child(2) { background: #fbbf24; } #tnt-olay .t-bas i:nth-child(3) { background: #34d399; }
    #tnt-olay .t-bas span { margin-left: 8px; }
    #tnt-olay .t-gv { padding: 16px 20px 18px; font: 500 22px/1.5 \${M}; color: #e2e8f0; }
    #tnt-olay .t-gv .t-k { color: #64748b; } #tnt-olay .t-gv .t-a { color: #38bdf8; font-weight: 700; } #tnt-olay .t-gv .t-s { color: #fcd34d; }
    #tnt-olay .t-sn { margin-top: 8px; font: 500 19px/1.45 \${M}; color: #6ee7b7; }

    #tnt-vurgu { border-radius: 14px; border: 3px solid #a78bfa; box-shadow: 0 0 0 6px rgba(167,139,250,.18), 0 0 40px rgba(139,92,246,.75); }
    #tnt-halka { width: 150px; height: 150px; margin: -75px 0 0 -75px; border-radius: 50%; border: 4px solid #c4b5fd;
      box-shadow: 0 0 30px rgba(167,139,250,.9), inset 0 0 30px rgba(167,139,250,.5); }
    #tnt-halka b { position: absolute; left: 50%; top: -46px; transform: translateX(-50%); white-space: nowrap; padding: 6px 14px; border-radius: 999px;
      background: #7c3aed; color: #fff; font: 700 18px/1 \${F}; box-shadow: 0 8px 24px rgba(0,0,0,.4); }

    #tnt-gecis { inset: 0; z-index: 9995; background: #05060f; }
    #tnt-perde { inset: 0; z-index: 9998; display: grid; place-items: center; text-align: center;
      background: radial-gradient(ellipse 70% 60% at center, rgba(14,10,40,.80) 0%, rgba(4,5,16,.96) 75%); }
    #tnt-perde .t-ic { max-width: 1400px; transform: translateY(var(--y, 0px)); }
    #tnt-perde .tk { font: 700 20px/1 \${F}; letter-spacing: .32em; color: #38bdf8; margin-bottom: 28px; }
    #tnt-perde .t-logo { display: inline-grid; place-items: center; width: 104px; height: 104px; border-radius: 28px; margin-bottom: 30px;
      background: linear-gradient(135deg, #38bdf8, #8b5cf6); box-shadow: 0 0 90px rgba(139,92,246,.6); font: 800 42px/1 \${F}; color: #fff; }
    #tnt-perde h1 { margin: 0; font: 800 var(--h1, 120px)/1.04 \${F}; letter-spacing: -.03em;
      background: linear-gradient(90deg, #e0f2fe, #c4b5fd); -webkit-background-clip: text; color: transparent; }
    #tnt-perde h2 { margin: 28px auto 0; max-width: 1180px; font: 400 36px/1.4 \${F}; color: #d6dcf8; }
    #tnt-perde h2 b { color: #fff; font-weight: 600; }
    #tnt-perde .t-kod { display: inline-block; margin-top: 40px; padding: 14px 26px; border-radius: 14px; border: 1px solid rgba(56,189,248,.4);
      background: rgba(6,9,22,.8); font: 500 26px/1 \${M}; color: #7dd3fc; }
  \`;
  document.head.append(st);
  const el = (id) => { const d = document.createElement('div'); d.id = id; d.className = 'tnt'; document.body.append(d); return d; };
  const yazi = el('tnt-yazi'), olay = el('tnt-olay'), vurgu = el('tnt-vurgu'), halka = el('tnt-halka'), gecis = el('tnt-gecis'), perde = el('tnt-perde');
  const onceki = new Map();
  const html = (d, h) => { if (onceki.get(d) !== h) { d.innerHTML = h; onceki.set(d, h); } };
  // Vurgulanacak öğe: CSS seçici ya da "metin:..." (o metni içeren en küçük kart)
  function bul(hedef) {
    if (!hedef.startsWith('metin:')) return document.querySelector(hedef);
    const m = hedef.slice(6);
    let en = null, alan = Infinity;
    for (const e of document.querySelectorAll('#detay *')) {
      if (!e.textContent.includes(m)) continue;
      const r = e.getBoundingClientRect();
      if (r.height < 44 || r.height > 140 || r.width < 200) continue;
      if (r.width * r.height < alan) { alan = r.width * r.height; en = e; }
    }
    return en;
  }
  window.__k = (s) => {
    // Adım kartı
    if (s.yazi) {
      const n = s.yazi.adim ? '<span class="t-nk">' + [1, 2, 3, 4].map((i) => '<i class="' + (i === s.yazi.adim ? 't-on' : i < s.yazi.adim ? 't-gc' : '') + '"></i>').join('') + '</span>' : '';
      html(yazi, '<div class="tust"><span class="t-et">' + s.yazi.etiket + '</span>' + n + '</div><h3>' + s.yazi.baslik + '</h3><p>' + s.yazi.alt + '</p>');
    }
    yazi.style.opacity = s.yazi ? s.yazi.op : 0;
    yazi.style.transform = 'translateY(' + (1 - (s.yazi?.op ?? 0)) * 22 + 'px)';
    // MCP terminal kartı
    if (s.olay) html(olay, '<div class="t-bas"><i></i><i></i><i></i><span>' + s.olay.kim + '</span></div><div class="t-gv">' + s.olay.satir +
      '<div class="t-sn" style="opacity:' + s.olay.sonucOp + '">' + (s.olay.sonuc || '&nbsp;') + '</div></div>');
    olay.style.opacity = s.olay ? s.olay.op : 0;
    const sag = s.olay?.sag;
    olay.style.left = sag ? 'auto' : '48px'; olay.style.right = sag ? '48px' : 'auto';
    olay.style.transform = 'translateX(' + (1 - (s.olay?.op ?? 0)) * (sag ? 30 : -30) + 'px)';
    // Vurgu çerçevesi
    const v = s.vurgu && bul(s.vurgu.hedef);
    if (v) {
      const r = v.getBoundingClientRect(), p = 8, b = 1 + 0.025 * Math.sin(s.vurgu.faz * 6);
      Object.assign(vurgu.style, { left: r.left - p + 'px', top: r.top - p + 'px', width: r.width + 2 * p + 'px', height: r.height + 2 * p + 'px', transform: 'scale(' + b + ')' });
    }
    vurgu.style.opacity = v ? s.vurgu.op : 0;
    // Oda halkası (3B noktanın ekran konumu)
    const n = s.halka && window.__ofis.sahne.masaKonumu(s.halka.ajan);
    if (n) {
      html(halka, '<b>' + s.halka.etiket + '</b>');
      const b = 0.92 + 0.1 * Math.sin(s.halka.faz * 5);
      Object.assign(halka.style, { left: n.x + 'px', top: n.y + 'px', transform: 'scale(' + b + ')' });
    }
    halka.style.opacity = n ? s.halka.op : 0;
    // Başlık perdesi
    if (s.perde) html(perde, '<div class="t-ic" style="--h1:' + (s.perde.h1 || 120) + 'px">' + (s.perde.ust ? '<div class="tk">' + s.perde.ust + '</div>' : '') +
      (s.perde.logo ? '<div><div class="t-logo">HQ</div></div>' : '') + '<h1>' + s.perde.baslik + '</h1>' + (s.perde.alt ? '<h2>' + s.perde.alt + '</h2>' : '') +
      (s.perde.kod ? '<div class="t-kod">' + s.perde.kod + '</div>' : '') + '</div>');
    perde.style.opacity = s.perde ? s.perde.op : 0;
    perde.style.setProperty('--y', (1 - (s.perde?.op ?? 0)) * 26 + 'px');
    gecis.style.opacity = s.gecis || 0;
  };
  // Panel arayüzünü gerçek tıklama yoluyla sürer
  window.__tikla = (secici, oznitelik, deger) => {
    const kap = document.querySelector(secici);
    const b = document.createElement('button'); b.setAttribute(oznitelik, deger); b.style.display = 'none';
    kap.append(b); b.click(); b.remove();
  };
})();`;

// --- Senaryo ---
const S = (ifade) => `window.__ofis.sahne.${ifade}`;
const ARGS = (o) => Object.entries(o).map(([k, v]) => `<span class="t-k">${k}=</span><span class="t-s">${typeof v === 'string' ? `"${v}"` : JSON.stringify(v)}</span>`).join(' ');
const cagri = (ad, args) => `<span class="t-k">›</span> <span class="t-a">${ad}</span> ${ARGS(args)}`;
const KIM_MCP = 'CLAUDE CODE  →  MCP · sanal-ofis';

// Sahne alanları:
//   sure, hazirla (kayıttan önce; kamera ve panel), isinma (kaydedilmeyen kare sayısı), sim (karakter hızı),
//   dondur (px/kare yavaş dönüş; yalnızca genel planlar), perde | yazi, olaylar [{ t, yap, olay }], vurgu, halka, yaklas
const SAHNELER = [
  { ad: 'baslik', sure: 4.5, hazirla: [S("binaSec('genel')")], yaklas: 0.05, perdeCik: true,
    perde: { ust: 'CLAUDE CODE  +  MCP', logo: true, baslik: 'PINAR HQ', alt: 'Yapay zekâ ajanlarınız için <b>canlı 3B ofis</b>' } },
  { ad: 'sorun', sure: 6, yaklas: 0.05, perdeCik: true,
    perde: { ust: 'SORUN', h1: 84, baslik: 'Ajanlarınız çalışıyor.<br>Peki ne yapıyorlar?',
      alt: 'Claude Code ajanları arka planda iş görür. <b>Kim ne yapıyor, kim bekliyor, neyi onaylamanız gerekiyor</b> — hepsi terminal çıktısında kaybolur.' } },
  { ad: 'cozum', sure: 7, foto: 5, yaklas: 0.05,
    yazi: { etiket: 'ÇÖZÜM', baslik: 'Ekibinizi görün', alt: 'PINAR HQ, ajanlarınızı MCP üzerinden canlı bir ofise taşır: <b>loft ve üç katlı kampüs</b>. Her çalışanın adı, unvanı ve masası var; görevler, toplantılar ve onaylar anında burada görünür.' } },

  { ad: 'gorev', sure: 9.5, foto: 9, hazirla: [S("binaSec('loft')"), S('katSec(1)')], olaySag: true,
    yazi: { etiket: 'ADIM 1', adim: 1, baslik: 'Görev verin', alt: 'Claude Code\'a verdiğiniz iş, ilgili ajanın odasına <b>anında</b> düşer. Ajan masasında çalışmaya başlar.' },
    olaylar: [
      { t: 0.9, yap: () => arac('ajan_gorevlendir', { ajan: 'kodcu', baslik: 'Giriş sayfası hatasını düzelt', oncelik: 'yüksek' }),
        olay: { kim: KIM_MCP, satir: cagri('ajan_gorevlendir', { ajan: 'kodcu', baslik: 'Giriş sayfası hatasını düzelt' }) }, halka: { ajan: 'kodcu', etiket: 'Ekin Aydın · çalışıyor' } },
      { t: 3.6, yap: () => arac('ajan_gorevlendir', { ajan: 'arastirmaci', baslik: 'Rakip fiyat analizi' }),
        olay: { kim: KIM_MCP, satir: cagri('ajan_gorevlendir', { ajan: 'arastirmaci', baslik: 'Rakip fiyat analizi' }) }, halka: { ajan: 'arastirmaci', etiket: 'Deniz Kaya · çalışıyor' } },
      { t: 6.3, yap: () => arac('ajan_gorevlendir', { ajan: 'raporcu', baslik: 'Haftalık ilerleme raporu' }),
        olay: { kim: KIM_MCP, satir: cagri('ajan_gorevlendir', { ajan: 'raporcu', baslik: 'Haftalık ilerleme raporu' }) }, halka: { ajan: 'raporcu', etiket: 'Umut Demir · çalışıyor' } },
    ],
    vurgu: { hedef: '.sayac.calisan', bas: 1.3 } },

  { ad: 'takip', sure: 8, foto: 6.5, hazirla: ["__tikla('#profilMenu', 'data-ajan', 'kodcu')"], yaklas: 0.07,
    yazi: { etiket: 'ADIM 2', adim: 2, baslik: 'Takip edin', alt: 'Kimin ne yaptığı tek bakışta: odadaki monitörde <b>gerçek görev</b>, yan panelde durum, öncelik ve geçmiş.' },
    vurgu: { hedef: 'metin:Giriş sayfası hatasını düzelt', bas: 1.2 } },

  // Isınma uzun: üç ajan üst kattan inip kayıt başlamadan toplantı masasına oturur (480 karede biri hâlâ yürüyordu)
  { ad: 'ekip', sure: 8.5, foto: 8.3, isinma: 1200, sim: 3, simKayit: 1.4,
    hazirla: [
      () => arac('toplanti_yonet', { islem: 'baslat', konu: 'Sprint planlama', duzenleyen: 'yonetici', katilimcilar: ['kodcu', 'arastirmaci', 'raporcu'] }),
      "__tikla('#katCubugu', 'data-mekan', 'toplanti')",
    ],
    yazi: { etiket: 'ADIM 3', adim: 3, baslik: 'Birlikte çalışırlar', alt: 'Toplantı, arama ve mesajlar gerçek kayıtlardan gelir. Ajanlar <b>toplantı odasına yürür</b>, masaya oturur.' },
    olaylar: [{ t: 0.5, olay: { kim: KIM_MCP, satir: cagri('toplanti_yonet', { islem: 'baslat', konu: 'Sprint planlama' }), sonuc: '✓ T-0001 başladı — kodcu, arastirmaci, raporcu' } }],
    vurgu: { hedef: 'metin:Sprint planlama', bas: 1.4 } },

  { ad: 'kontrol', sure: 8, foto: 6.5, isinma: 150, hazirla: [
      () => arac('ajan_gorevlendir', { ajan: 'izleyici', baslik: 'Gece test çalışmasını izle', oncelik: 'normal' }),
      "__tikla('#katCubugu', 'data-mekan', 'kontrol')",
    ], yaklas: 0.06,
    yazi: { etiket: 'OPERASYON', baslik: 'Kontrol Merkezi', alt: 'İzleme, güvenlik ve yayın ajanları <b>kapalı operasyon odasında</b> konsollardan sistemi izler. Video duvarında onay kuyruğu ve aktif görevler canlıdır.' },
    olaylar: [{ t: 0.6, olay: { kim: KIM_MCP, satir: cagri('ajan_gorevlendir', { ajan: 'izleyici', baslik: 'Gece test çalışmasını izle' }), sonuc: '✓ G-0004 · Barış Koç konsolunda çalışıyor' } }] },

  { ad: 'kampus', sure: 9, foto: 6.5, hazirla: ["document.querySelector('[data-islem=kapat]')?.click()", S("binaSec('kampus')")], yaklas: 0.06,
    yazi: { etiket: 'KAMPÜS', baslik: 'Üç katlı kampüs', alt: 'Loftun yanında, cam köprüyle bağlı kurumsal bina: <b>40\'tan fazla oda, 22 uzman ajan</b>. Yönetim ve karşılama, yazılım departmanları, sunucu ve laboratuvarlar.' } },

  { ad: 'departman', sure: 9.5, foto: 8.5, hazirla: ["__tikla('#katCubugu', 'data-mekan', 'backend')"], yaklas: 0.05, olaySag: false,
    yazi: { etiket: 'DEPARTMAN', baslik: 'Her ajan kendi ekibinde', alt: 'Backend ekibi: Atlas, Mert ve Nova. Görev ilgili uzmana gider; ajan <b>departmanındaki masasında</b> çalışmaya başlar.' },
    olaylar: [
      { t: 0.9, yap: () => arac('ajan_gorevlendir', { ajan: 'php-api', baslik: 'Ödeme API uç noktası', oncelik: 'yüksek' }),
        olay: { kim: KIM_MCP, satir: cagri('ajan_gorevlendir', { ajan: 'php-api', baslik: 'Ödeme API uç noktası' }) }, halka: { ajan: 'php-api', etiket: 'Atlas · çalışıyor' } },
      { t: 4.6, yap: () => arac('ajan_gorevlendir', { ajan: 'go-node', baslik: 'Bildirim mikroservisi' }),
        olay: { kim: KIM_MCP, satir: cagri('ajan_gorevlendir', { ajan: 'go-node', baslik: 'Bildirim mikroservisi' }) }, halka: { ajan: 'go-node', etiket: 'Nova · çalışıyor' } },
    ],
    vurgu: { hedef: 'metin:Atlas', bas: 1.6 } },

  { ad: 'onay', sure: 10, foto: 4, hazirla: [S("binaSec('loft')"), "__tikla('#profilMenu', 'data-mekan', 'onaylar')"],
    yazi: { etiket: 'ADIM 4', adim: 4, baslik: 'Kritik işler size sorulur', alt: 'Push, deploy, e-posta: ajan önce <b>onay ister</b>. Onay olmadan komut çalışmaz; kararı yalnızca siz verirsiniz.' },
    olaylar: [
      { t: 0.9, yap: () => arac('onay_iste', { tur: 'push', ozet: 'Giriş hatası düzeltmesini main dalına gönder', detay: 'git push origin main', isteyen: 'kodcu' }),
        olay: { kim: 'KODCU  →  MCP · sanal-ofis', satir: cagri('onay_iste', { tur: 'push', ozet: 'main dalına gönder' }) } },
      { t: 5.6, olay: { kim: 'SİZ  →  terminal', satir: '<span class="t-k">$</span> <span class="t-a">node onay.js onayla</span> <span class="t-s">O-0001</span>',
        sonuc: '✓ Push yalnızca bu onaydan sonra, bir kez çalışır' } },
    ],
    vurgu: { hedef: 'metin:main dalına gönder', bas: 1.6 } },

  { ad: 'cati', sure: 8.5, foto: 6, isinma: 420, sim: 3, simKayit: 1.2, yaklas: 0.07,
    hazirla: [
      S("aktorZorla('incelemeci', { tur: 'koltuk', id: 'yemekhane:0', mod: 'ye' })"),
      S("aktorZorla('test-uzmani', { tur: 'koltuk', id: 'yemekhane:1', mod: 'ye' })"),
      S("aktorZorla('asistan', { tur: 'koltuk', id: 'yemekhane:3', mod: 'ic' })"),
      S("aktorZorla('guvenlik', { tur: 'koltuk', id: 'kisbahcesi:0', mod: 'dinlen' })"),
      "__tikla('#katCubugu', 'data-mekan', 'yemekhane')",
    ],
    yazi: { etiket: 'OFİS YAŞAMI', baslik: 'Molada çatıya çıkarlar', alt: 'Merdivenden çatıya: <b>pergolalı yemekhane</b> ve cam seralı <b>kış bahçesi</b>. Molada yemek seçen ajan büfeden tabağını alır, terasta yer.' } },

  { ad: 'sonuc', sure: 8, foto: 7.5, hazirla: [
      "document.querySelector('[data-islem=kapat]')?.click()",
      ...['incelemeci', 'test-uzmani', 'asistan', 'guvenlik'].map((id) => S(`aktorZorla('${id}', null)`)),
      S("binaSec('genel')"),
    ], yaklas: 0.05, sim: 1.6, simKayit: 1.6,
    yazi: { etiket: 'SONUÇ', baslik: 'Her şey kayıt altında', alt: 'Görevler tamamlandı ve geçmişe yazıldı. Ajanlar odalarına döner; <b>ekip yeni işe hazır</b>.' },
    olaylar: [
      { t: 0.7, yap: async () => { await arac('toplanti_yonet', { islem: 'bitir', id: 'T-0001', sonuc: 'Sprint planı hazır' });
        for (const a of ['kodcu', 'arastirmaci', 'raporcu', 'izleyici', 'php-api', 'go-node']) await arac('ajan_durum_guncelle', { ajan: a, durum: 'boşta', sonuc: 'Tamamlandı' });
        return 'G-0001…G-0006 tamamlandı · T-0001 bitti'; },
        olay: { kim: KIM_MCP, satir: cagri('ajan_durum_guncelle', { ajan: 'kodcu', durum: 'boşta' }) + '<br>' + cagri('ajan_durum_guncelle', { ajan: '…', durum: 'boşta' }) } },
    ],
    vurgu: { hedef: '.sayac.bosta', bas: 1.2 } },

  { ad: 'kapanis', sure: 6.5,
    perde: { ust: 'PINAR HQ', logo: true, h1: 104, baslik: 'Görün. Yönetin. Onaylayın.',
      alt: 'Claude Code ajanlarınız için canlı 3B ofis — <b>MCP ile, kendi bilgisayarınızda</b>.', kod: 'npm run panel  →  localhost:3333' } },
];

// Katman durumu (her kare)
function katman(sh, t, olayDurum) {
  const s = {};
  const giris = sinirla((t - 0.15) / 0.5), cikis = sinirla((sh.sure - t - 0.1) / 0.45);
  if (sh.perde) {
    const op = sh.ad === 'baslik' ? Math.min(1, cikis * 1.0) : (sh.perdeCik ? yumusat((t - 0.1) / 0.6) * cikis : yumusat((t - 0.1) / 0.8));
    s.perde = { ...sh.perde, op: +op.toFixed(3) };
  }
  if (sh.yazi) s.yazi = { ...sh.yazi, op: +(yumusat((t - 0.35) / 0.5) * cikis).toFixed(3) };
  const aktif = olayDurum.filter((o) => t >= o.t).pop();
  if (aktif?.olay) {
    const sonraki = olayDurum.find((o) => o.t > aktif.t);
    const bit = sonraki ? sonraki.t - 0.25 : sh.sure - 0.1;
    const op = yumusat((t - aktif.t) / 0.3) * sinirla((bit - t) / 0.25);
    s.olay = { ...aktif.olay, sag: !!sh.olaySag, sonuc: aktif.olay.sonuc ?? aktif.sonuc ?? '', sonucOp: +yumusat((t - aktif.t - 0.55) / 0.3).toFixed(3), op: +op.toFixed(3) };
  }
  if (aktif?.halka) {
    const sonraki = olayDurum.find((o) => o.t > aktif.t);
    const bit = sonraki ? sonraki.t - 0.2 : sh.sure - 0.2;
    s.halka = { ...aktif.halka, faz: t, op: +(yumusat((t - aktif.t - 0.35) / 0.35) * sinirla((bit - t) / 0.3)).toFixed(3) };
  }
  if (sh.vurgu && t >= sh.vurgu.bas) s.vurgu = { hedef: sh.vurgu.hedef, faz: t, op: +(yumusat((t - sh.vurgu.bas) / 0.4) * cikis).toFixed(3) };
  // Sahne geçişi: kısa koyulaşma
  if (!sh.perde) s.gecis = +(Math.max(1 - t / 0.28, 1 - (sh.sure - t) / 0.22, 0) * 0.9).toFixed(3);
  return s;
}

async function main() {
  await kosulBekle(() => fetch(`${TABAN}/api/durum`).then((r) => r.ok), 15000, 'panel sunucusu');
  log('Panel hazır:', TABAN);
  await arac('mesai_yonet', { islem: 'baslat' });

  const yol = tarayiciBul();
  if (!yol) throw new Error('Chrome ya da Edge bulunamadı.');
  tarayici = spawn(yol, [
    '--headless=new', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${path.join(GECICI, 'tarayici')}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--hide-scrollbars',
    '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--use-angle=d3d11', '--force-color-profile=srgb', `--window-size=${GEN},${YUK}`, 'about:blank',
  ], { stdio: 'ignore' });
  const hedefler = await kosulBekle(() => fetch(`http://127.0.0.1:${CDP_PORT}/json`).then((r) => r.json()), 20000, 'tarayıcı');
  const ws = new WebSocket(hedefler.find((h) => h.type === 'page').webSocketDebuggerUrl);
  await new Promise((c, r) => { ws.addEventListener('open', c, { once: true }); ws.addEventListener('error', r, { once: true }); });
  const s = new Sekme(ws);
  await s.komut('Runtime.enable');
  await s.komut('Page.enable');
  await s.komut('Emulation.setDeviceMetricsOverride', { width: GEN, height: YUK, deviceScaleFactor: OLCEK, mobile: false });
  await s.komut('Page.addScriptToEvaluateOnNewDocument', { source: SAHTE_SAAT });
  await s.komut('Page.navigate', { url: TABAN });
  await kosulBekle(() => s.js(`(() => { if (window.__ofisHata) throw new Error(window.__ofisHata);
    return !!(window.__ofis?.sahne && window.__ofis.durum && document.getElementById('baglanti').classList.contains('canli')); })()`), 180000, '3B sahne');
  await s.js(KATMAN);
  if (GOK) log('Gökyüzü sabitlendi:', JSON.stringify(await s.js(S(`gokZorla({ zaman: ${JSON.stringify(GOK)} })`))));
  await bekle(2500);
  await s.js('__zaman.baslat()');
  const adim = async (n = 1) => {
    for (let i = 0; i < n; i += 10) {
      await s.js(`(() => { for (let i = 0; i < ${Math.min(10, n - i)}; i++) __zaman.adim(${1000 / FPS}); })()`);
      if (n > 1) await bekle(15);
    }
  };

  // Isınma: ajanlar masalarına yerleşsin, gölgeler ve ekranlar otursun (kaydedilmez)
  await s.js(S('simHizi(6)'));
  for (let i = 0; i < 150; i++) await adim();
  log('Isınma bitti');

  let kareNo = 0, aci = 0;
  const merkez = { x: 760, y: 560 };
  // Panel 7 pikselden kısa sürüklemeyi tıklama sayar; kısa dönüşler iki uzun sürüklemeye bölünür
  const surukle = async (dx) => {
    if (Math.abs(dx) < 20) { await surukle(60); dx -= 60; }
    await s.fare('mousePressed', merkez.x, merkez.y, 1);
    await s.fare('mouseMoved', merkez.x + dx, merkez.y, 1);
    await s.fare('mouseReleased', merkez.x + dx, merkez.y, 0);
  };

  for (const sh of SAHNELER) {
    const kareSay = Math.round(sh.sure * FPS);
    await s.js(S(`simHizi(${sh.sim ?? 1})`));
    for (const h of sh.hazirla || []) {
      if (typeof h !== 'function') { await s.js(h); continue; }
      const once = await s.js('JSON.stringify(window.__ofis.durum)');
      await h();
      await kosulBekle(async () => (await s.js('JSON.stringify(window.__ofis.durum)')) !== once, 5000, 'panelin MCP değişikliğini alması');
    }
    // Dönüş sahne ortasında izometrik açıya denk gelsin (odaya yaklaşma kadrajı bu açıya göre hesaplanır)
    const hedefAci = sh.dondur ? -sh.dondur * kareSay / 2 : 0;
    if (Math.abs(hedefAci - aci) > 0.5) await surukle(hedefAci - aci);
    aci = hedefAci;
    await adim(sh.isinma ?? 70);
    await s.js(S(`simHizi(${sh.simKayit ?? 1})`));
    // Yavaş yakınlaşma: kamera oturduktan sonra hedef sabit, zoom artar
    const kamBas = sh.yaklas ? await s.js(S('kameraHali()')) : null;
    let fx = merkez.x;
    if (sh.dondur) await s.fare('mousePressed', fx, merkez.y, 1);
    const olaylar = (sh.olaylar || []).map((o) => ({ ...o, yapildi: false }));
    const sahneBas = Date.now();
    for (let k = 0; k < kareSay; k++) {
      const t = k / FPS;
      for (const o of olaylar) {
        if (!o.yapildi && t >= o.t) {
          o.yapildi = true;
          if (o.yap) o.sonuc = '✓ ' + (await o.yap() || 'tamam').replace(/\.$/, '');
        }
      }
      if (sh.dondur) { fx += sh.dondur; await s.fare('mouseMoved', fx, merkez.y, 1); }
      if (kamBas) {
        const [x, y, z] = kamBas.bakis;
        await s.js(S(`yakinlas(${x}, ${z}, ${kamBas.zoom * (1 + sh.yaklas * yumusat(t / sh.sure))}, ${y})`));
      }
      await s.js(`__k(${JSON.stringify(FOTO ? {} : katman(sh, t, olaylar))})`);
      await adim();
      if (FOTO) {
        if (sh.foto !== undefined && k === Math.round(sh.foto * FPS)) {
          const { data } = await s.komut('Page.captureScreenshot', { format: 'png' });
          fs.writeFileSync(path.join(GECICI, `${sh.ad}.png`), Buffer.from(data, 'base64'));
          log('Fotoğraf:', sh.ad);
        }
        kareNo++;
        continue;
      }
      const secili = DENEME && (k === Math.floor(kareSay * 0.3) || k === Math.floor(kareSay * 0.75));
      if (!DENEME || secili) {
        const { data } = await s.komut('Page.captureScreenshot', { format: 'jpeg', quality: 93 });
        if (DENEME) {
          fs.mkdirSync(DENEME_DIR, { recursive: true });
          fs.writeFileSync(path.join(DENEME_DIR, `${sh.ad}-${k < kareSay / 2 ? 'a' : 'b'}.jpg`), Buffer.from(data, 'base64'));
        } else fs.writeFileSync(path.join(KARELER, `${String(kareNo).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64'));
      }
      kareNo++;
    }
    if (sh.dondur) { await s.fare('mouseReleased', fx, merkez.y, 0); aci += fx - merkez.x; }
    if (process.env.TANITIM_TANI) log('Ajanlar:', JSON.stringify(await s.js("window.__ofis.sahne.aktorler().filter((a) => ['kodcu','arastirmaci','raporcu'].includes(a.id)).map((a) => [a.id, a.hal, a.yer, a.x.toFixed(1), a.y.toFixed(1), a.z.toFixed(1)])")));
    log(`Sahne "${sh.ad}" bitti: ${kareSay} kare, ${((Date.now() - sahneBas) / kareSay).toFixed(0)} ms/kare`);
  }

  if (DENEME) { log('Deneme kareleri:', DENEME_DIR); return; }
  if (FOTO) {
    fs.mkdirSync(FOTO_DIR, { recursive: true });
    for (const sh of SAHNELER.filter((x) => x.foto !== undefined)) {
      const r = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', path.join(GECICI, `${sh.ad}.png`),
        '-vf', 'scale=1920:-2:flags=lanczos', '-q:v', '2', path.join(FOTO_DIR, `${sh.ad}.jpg`)], { stdio: 'inherit' });
      if (r.status !== 0) throw new Error(`${sh.ad} fotoğrafı dönüştürülemedi`);
    }
    log('Fotoğraflar:', FOTO_DIR);
    return;
  }
  log('ffmpeg ile MP4 oluşturuluyor…');
  const sure = kareNo / FPS;
  const sessiz = path.join(GECICI, 'sessiz.mp4');
  const sonuc = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(KARELER, '%05d.jpg'),
    '-vf', `scale=${GEN}:${YUK}:flags=lanczos,fade=t=in:st=0:d=0.8,fade=t=out:st=${(sure - 1).toFixed(2)}:d=1`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', sessiz], { stdio: 'inherit' });
  if (sonuc.status !== 0) throw new Error('ffmpeg başarısız oldu');
  muzikEkle(sessiz, sure);
  log('Hazır:', CIKTI);
}

// Müzik: Mixkit "Cherry on Top" (Michael Ramir C.), Mixkit Stock Music Free License — ticari kullanım serbest, atıf gerekmez.
// Kaynak: https://mixkit.co/free-stock-music/mood/cheerful/  ·  dosya: video/muzik-kaynak/mixkit-cherry-on-top.mp3
// Parçanın başından video süresi kadar alınır, son 3 saniyede kısılır, ses -20 LUFS'a ayarlanır (arka plan seviyesi).
// TANITIM_MUZIK=<dosya> başka bir parça kullanır; TANITIM_MUZIKSIZ=1 ya da dosya yoksa video sessiz kaydedilir.
const MUZIK = process.env.TANITIM_MUZIK || path.join(KOK, 'video', 'muzik-kaynak', 'mixkit-cherry-on-top.mp3');
function muzikEkle(sessiz, sure) {
  const var_ = !process.env.TANITIM_MUZIKSIZ && fs.existsSync(MUZIK);
  if (!var_ && !process.env.TANITIM_MUZIKSIZ) log('UYARI: müzik dosyası yok, video sessiz kaydediliyor:', MUZIK);
  const args = var_
    ? ['-i', sessiz, '-i', MUZIK, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
      '-af', `atrim=0:${sure.toFixed(3)},asetpts=N/SR/TB,afade=t=in:d=0.4,afade=t=out:st=${(sure - 3).toFixed(3)}:d=3,loudnorm=I=-20:TP=-2:LRA=11`,
      '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest']
    : ['-i', sessiz, '-c', 'copy'];
  const m = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args, '-movflags', '+faststart', CIKTI], { stdio: 'inherit' });
  if (m.status !== 0) throw new Error('ffmpeg ses birleştirme başarısız oldu');
}

main().catch((e) => { console.error('HATA:', e.stack || e.message); process.exitCode = 1; }).finally(async () => {
  tarayici?.kill();
  panel.kill();
  await mcp.close().catch(() => {});
  await bekle(800);
  if (!process.env.TANITIM_KARELERI_SAKLA) fs.rmSync(GECICI, { recursive: true, force: true, maxRetries: 5 });
});
