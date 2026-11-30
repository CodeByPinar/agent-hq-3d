// Onay kapısının ortak çekirdeği: yollar, imza doğrulama, push bağlamı ve tek seferlik tüketim.
// Yalnızca node: yerleşik modüllerini kullanır; .env, dotenv ve node_modules okumaz (kapı bunlardan etkilenmesin).
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Ortam yalnızca sürecin kendi ortamından okunur (.env yüklenmez).
const ortamYolu = (ad, varsayilan) => (process.env[ad] ? path.resolve(KOK, process.env[ad]) : varsayilan);
export const DATA_DIR = ortamYolu('SANAL_OFIS_DATA_DIR', path.join(KOK, 'data'));
export const ONAY_DOSYASI = path.join(DATA_DIR, 'approvals.json');
// Ev dizini ortam değişkeninden değil işletim sisteminin kullanıcı kaydından alınır.
export const ANAHTAR_DIZINI = ortamYolu('PINAR_HQ_ANAHTAR_DIZINI', path.join(os.userInfo().homedir, '.pinar-hq'));
export const ACIK_ANAHTAR = path.join(ANAHTAR_DIZINI, 'onay-acik.pem');
export const OZEL_ANAHTAR = path.join(ANAHTAR_DIZINI, 'onay-ozel.pem');
export const DEFTER_DIZINI = path.join(ANAHTAR_DIZINI, 'kullanilan');

export const SURUM = 'pinar-onay-v1';

// İmzalanan içerik: alanlar JSON dizisi olarak sıralanır (ayraç karışıklığı olmaz). Değişen "durum" alanı imzaya girmez.
export function imzaVerisi(k) {
  return Buffer.from(JSON.stringify([
    SURUM, k.id, k.nonce, k.tur, k.ozet, k.detay ?? null, k.komut ?? null, k.hedef ?? null, k.sha ?? null,
    k.karar, k.karar_zamani, k.gecerlilik_bitis,
  ]), 'utf8');
}

let acikAnahtar;
function acikAnahtariOku() {
  if (acikAnahtar === undefined) {
    try {
      acikAnahtar = crypto.createPublicKey(fs.readFileSync(ACIK_ANAHTAR, 'utf8'));
    } catch {
      acikAnahtar = null;
    }
  }
  return acikAnahtar;
}

// 'geçerli' | 'imzasız' | 'geçersiz' | 'anahtar yok'
export function imzaDurumu(k) {
  if (!k || !k.imza) return 'imzasız';
  const anahtar = acikAnahtariOku();
  if (!anahtar) return 'anahtar yok';
  try {
    return crypto.verify(null, imzaVerisi(k), anahtar, Buffer.from(String(k.imza), 'base64')) ? 'geçerli' : 'geçersiz';
  } catch {
    return 'geçersiz';
  }
}

export const komutNormal = (k) => String(k ?? '').trim().replace(/\s+/g, ' ');

// Kontrol karakterleri, yön değiştiriciler ve sıfır genişlikli karakterler (terminalde onay ekranını yanıltabilir)
// Kontrol, yön, sıfır genişlikli, dolgu ve etiket karakterleri (sayısal aralıklarla)
const GORUNMEZ_ARALIK = [[0x0, 0x9], [0xb, 0x1f], [0x7f, 0x9f], [0xad, 0xad], [0x34f, 0x34f], [0x115f, 0x1160], [0x17b4, 0x17b5],
  [0x180b, 0x180f], [0x200b, 0x200f], [0x2028, 0x202e], [0x2060, 0x206f], [0x2800, 0x2800], [0x3164, 0x3164], [0xfe00, 0xfe0f],
  [0xfeff, 0xfeff], [0xffa0, 0xffa0], [0xfff9, 0xfffb], [0xe0000, 0xe007f]];
const GORUNMEZ_SINIF = '[' + GORUNMEZ_ARALIK.map(([a, b]) => '\\u{' + a.toString(16) + '}-\\u{' + b.toString(16) + '}').join('') + ']';
export const GORUNMEZ = new RegExp(GORUNMEZ_SINIF, 'u');
const GORUNMEZ_HEPSI = new RegExp(GORUNMEZ_SINIF, 'gu');
export const goster = (s) => String(s ?? '').replace(GORUNMEZ_HEPSI, (c) => '\\u{' + c.codePointAt(0).toString(16) + '}');

// --- git: mutlak yol ve temiz ortamla çalıştırılır (proje klasörüne bırakılmış sahte git.exe ve GIT_* değişkenleri etkisiz) ---
let gitYoluOnbellek;
export function gitYolu() {
  if (gitYoluOnbellek !== undefined) return gitYoluOnbellek;
  const adlar = process.platform === 'win32' ? ['git.exe'] : ['git'];
  gitYoluOnbellek = null;
  for (const dizin of String(process.env.PATH || process.env.Path || '').split(path.delimiter)) {
    if (!dizin || !path.isAbsolute(dizin) || path.resolve(dizin).toLowerCase() === KOK.toLowerCase()) continue;
    for (const ad of adlar) {
      const aday = path.join(dizin, ad);
      if (fs.existsSync(aday)) return (gitYoluOnbellek = aday);
    }
  }
  return gitYoluOnbellek;
}
function git(args) {
  const yol = gitYolu();
  if (!yol) throw new Error('git bulunamadı');
  const ortam = {};
  for (const ad of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'USERPROFILE', 'HOME', 'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA', 'TEMP', 'TMP']) {
    if (process.env[ad]) ortam[ad] = process.env[ad];
  }
  return execFileSync(yol, args, { cwd: KOK, env: ortam, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 }).trim();
}

// Onaylanabilir push komutu biçimi: git push [-u|--set-upstream|-f|--force|--force-with-lease] <uzak> <dal>[:<hedef-dal>]
export function pushKomutuCoz(komut) {
  const t = komutNormal(komut).split(' ');
  if (t[0] !== 'git' || t[1] !== 'push') return null;
  const secenekler = [];
  const kalan = [];
  for (const x of t.slice(2)) {
    if (/^(-u|--set-upstream|-f|--force|--force-with-lease)$/.test(x)) secenekler.push(x);
    else if (x.startsWith('-')) return null;
    else kalan.push(x);
  }
  if (kalan.length !== 2) return null;
  const [uzak, refspec] = kalan;
  if (!/^[A-Za-z0-9._-]+$/.test(uzak)) return null;
  const m = refspec.match(/^\+?([A-Za-z0-9._/-]+)(?::([A-Za-z0-9._/-]+))?$/);
  if (!m) return null;
  return { uzak, kaynak: m[1], hedefDal: m[2] || m[1], secenekler };
}

// Push komutunun gerçek hedef adresi ve gönderilecek commit; istek anında kayda yazılır, kullanım anında yeniden denetlenir.
export function pushBaglami(komut) {
  const p = pushKomutuCoz(komut);
  if (!p) return null;
  const hedef = git(['remote', 'get-url', '--push', p.uzak]);
  const sha = git(['rev-parse', '--verify', `${p.kaynak}^{commit}`]);
  return { hedef: `${hedef} ${p.hedefDal}`, sha };
}

// --- Onay kayıtları ---
export function onaylariOku() {
  try {
    return JSON.parse(fs.readFileSync(ONAY_DOSYASI, 'utf8')).onaylar || [];
  } catch {
    return [];
  }
}

function durumYaz(id, alanlar) {
  for (let deneme = 0; deneme < 5; deneme++) {
    try {
      const veri = JSON.parse(fs.readFileSync(ONAY_DOSYASI, 'utf8'));
      const kayit = veri.onaylar.find((o) => o.id === id);
      if (!kayit) return;
      Object.assign(kayit, alanlar);
      const gecici = `${ONAY_DOSYASI}.${process.pid}.tmp`;
      fs.writeFileSync(gecici, JSON.stringify(veri, null, 2) + '\n', 'utf8');
      fs.renameSync(gecici, ONAY_DOSYASI);
      return;
    } catch {
      const son = Date.now() + 40;
      while (Date.now() < son) { /* kısa bekleme: dosya başka süreçte açık olabilir */ }
    }
  }
}

const kullanildiMi = (nonce) => fs.existsSync(path.join(DEFTER_DIZINI, String(nonce)));

// Tek seferlik tüketim: nonce dosyası 'wx' ile oluşturulur; paralel iki çağrıdan yalnızca biri başarır.
function tuket(nonce) {
  fs.mkdirSync(DEFTER_DIZINI, { recursive: true });
  try {
    fs.closeSync(fs.openSync(path.join(DEFTER_DIZINI, String(nonce)), 'wx'));
    return true;
  } catch {
    return false;
  }
}

function ayniDizin(a, b) {
  try {
    return fs.realpathSync.native(a).toLowerCase() === fs.realpathSync.native(b).toLowerCase();
  } catch {
    return false;
  }
}

// Komut için kullanılabilir, imzası geçerli bir onay varsa tüketir ve döndürür; yoksa { yok: neden }.
export function onayKullan({ tur, komut, cwd }) {
  const simdi = Date.now();
  const normal = komutNormal(komut);
  let neden = 'uygun onay yok';
  for (const o of onaylariOku()) {
    if (o.tur !== tur || o.karar !== 'onaylandı') continue;
    if (imzaDurumu(o) !== 'geçerli') { neden = `${o.id} imzası geçersiz`; continue; }
    if (!(Date.parse(o.gecerlilik_bitis) > simdi)) {
      if (o.durum === 'onaylandı') durumYaz(o.id, { durum: 'süresi doldu' });
      neden = `${o.id} süresi dolmuş`;
      continue;
    }
    if (kullanildiMi(o.nonce)) { neden = `${o.id} daha önce kullanılmış`; continue; }
    if (o.komut) {
      if (komutNormal(o.komut) !== normal) { neden = `${o.id} başka bir komut için verilmiş: ${o.komut}`; continue; }
      if (cwd && !ayniDizin(cwd, KOK)) { neden = `${o.id} yalnızca proje klasöründe geçerli`; continue; }
    }
    if (tur === 'push') {
      let b = null;
      try { b = pushBaglami(o.komut); } catch { b = null; }
      if (!b) { neden = `${o.id} için push hedefi çözülemedi`; continue; }
      if (b.hedef !== o.hedef) { neden = `${o.id} onaylandıktan sonra push hedefi değişmiş (${b.hedef})`; continue; }
      if (b.sha !== o.sha) { neden = `${o.id} onaylandıktan sonra gönderilecek commit değişmiş`; continue; }
    }
    if (!tuket(o.nonce)) { neden = `${o.id} daha önce kullanılmış`; continue; }
    durumYaz(o.id, { durum: 'kullanıldı', kullanim_zamani: new Date().toISOString() });
    return o;
  }
  return { yok: neden };
}
