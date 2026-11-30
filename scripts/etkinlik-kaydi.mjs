#!/usr/bin/env node
// Claude Code etkinlik kaydı (hook): lider ajanın ve alt ajanların araç çağrılarını data/etkinlik.jsonl dosyasına
// satır başına bir JSON olarak ekler. PINAR HQ paneli bu dosyayı okuyup Ekip, Sohbet ve Beceri Haritası
// görünümlerinde gösterir.
//
// Olaylar: PostToolUse, PostToolUseFailure, SubagentStart, SubagentStop, UserPromptSubmit, Stop.
// Gizlilik: araç girdisinin tamamı yazılmaz; yalnızca kısa bir özet (dosya yolu, arama deseni, komut açıklaması)
// tutulur. Anahtar/token/parola gibi görünen her şey maskelenir; dosya içerikleri, komut çıktıları ve
// istem metinleri hiç yazılmaz.
// Kayıt asla Claude Code'u durdurmaz: her durumda çıkış kodu 0'dır.
// Yalnızca node: yerleşik modülleri kullanılır; .env ve node_modules okunmaz.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Veri klasörü yalnızca süreç ortamından okunur (.env okunmaz). .env'de SANAL_OFIS_DATA_DIR ayarlıysa
// aynı değeri Claude Code ortamına da verin (ör. settings.json "env"), yoksa panel kayıtları göremez.
const DATA_DIR = process.env.SANAL_OFIS_DATA_DIR ? path.resolve(KOK, process.env.SANAL_OFIS_DATA_DIR) : path.join(KOK, 'data');
export const ETKINLIK_DOSYASI = path.join(DATA_DIR, 'etkinlik.jsonl');
const AZAMI_BOYUT = 2 * 1024 * 1024;   // aşılınca son satırlar tutulur
const TUTULAN_SATIR = 4000;

// --- Maskeleme ---
const GIZLI_DESENLER = [
  /\b(?:sk|pk|rk)-[A-Za-z0-9_-]{12,}/g,
  /\bgh[pousr]_[A-Za-z0-9]{16,}/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/g,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bAIza[0-9A-Za-z_-]{30,}/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  /\b[A-Fa-f0-9]{32,}\b/g,
  /\b[A-Za-z0-9+_-]{40,}={0,2}/g,
];
export function maskele(metin) {
  let t = String(metin ?? '');
  // anahtar=değer biçimleri: değeri gizle
  // Ad içinde anahtar sözcüğü geçen her atama (OPENAI_KEY=…, db_password: …, $env:GH_TOKEN="…")
  t = t.replace(/([A-Za-z0-9_.$:-]*(?:pass(?:word|wd)?|pwd|parola|sifre|şifre|secret|token|key|anahtar|auth\w*|bearer|cookie|credentials?|session)["']?\s*[=:]\s*["']?|bearer\s+)[^\s"'&;,]+/gi, '$1***');
  t = t.replace(/(--?(?:password|passwd|token|secret|api-?key|key)[= ])\S+/gi, '$1***');
  // Her şemadaki adres kimlik bilgisi (https, postgres, redis, mongodb+srv …)
  t = t.replace(/([a-z][\w+.-]*:\/\/)[^/\s:@]+:[^/\s@]+@/gi, '$1***@');
  for (const d of GIZLI_DESENLER) t = t.replace(d, '***');
  return t;
}
const kisalt = (s, n = 80) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};
const temiz = (s, n) => kisalt(maskele(s), n);

// Dosya yolu: proje içindeyse göreli, dışındaysa son iki parça
export function yolGoster(ham, proje) {
  if (!ham) return null;
  const mutlak = path.resolve(proje, String(ham));
  const goreli = path.relative(proje, mutlak);
  if (goreli && !goreli.startsWith('..') && !path.isAbsolute(goreli)) return goreli.split(path.sep).join('/');
  const parca = mutlak.split(/[\\/]+/).filter(Boolean);
  return `…/${parca.slice(-2).join('/')}`;
}

// Araç çağrısının kısa, Türkçe özeti
export function aracOzeti(arac, girdi = {}, proje = KOK) {
  const g = girdi && typeof girdi === 'object' ? girdi : {};
  const dosya = yolGoster(g.file_path || g.notebook_path || null, proje);
  switch (arac) {
    case 'Read': return { islem: 'okuma', ozet: `Okuyor: ${dosya ?? '?'}`, dosya };
    case 'Write': return { islem: 'yazma', ozet: `Yazıyor: ${dosya ?? '?'}`, dosya };
    case 'Edit': case 'MultiEdit': case 'NotebookEdit': return { islem: 'yazma', ozet: `Düzenliyor: ${dosya ?? '?'}`, dosya };
    case 'Grep': return { islem: 'arama', ozet: `Arıyor: ${temiz(g.pattern, 60)}`, dosya: g.path ? yolGoster(g.path, proje) : null };
    case 'Glob': return { islem: 'arama', ozet: `Dosya arıyor: ${temiz(g.pattern, 60)}`, dosya: g.path ? yolGoster(g.path, proje) : null };
    case 'Bash': case 'PowerShell': {
      // Komutun kendisi yazılmaz (token içerebilir); açıklaması ya da yalnızca program adı.
      // Baştaki ortam atamaları (AD=değer, $env:AD=…;) atlanır; program adı düz bir ad değilse yazılmaz.
      const parcalar = String(g.command ?? '').trim().split(/[\s;]+/);
      const program = (parcalar.find((p) => p && !/^\$?[\w:]+=/.test(p) && !/^\$env:/i.test(p)) ?? '').replace(/^.*[\\/]/, '').replace(/^["']|["']$/g, '');
      const ad = /^[\w.+-]{1,40}$/.test(program) ? program : '?';
      return { islem: 'komut', ozet: `Komut: ${g.description ? temiz(g.description, 70) : ad}`, dosya: null };
    }
    case 'WebFetch': {
      let host = '?';
      try { host = new URL(String(g.url)).hostname; } catch { /* geçersiz adres */ }
      return { islem: 'web', ozet: `Web sayfası okuyor: ${host}`, dosya: null };
    }
    case 'WebSearch': return { islem: 'web', ozet: `Web'de arıyor: ${temiz(g.query, 60)}`, dosya: null };
    case 'Agent': case 'Task': return { islem: 'ajan', ozet: `Alt ajan başlatıyor: ${temiz(g.subagent_type || g.description || '?', 50)}`, dosya: null };
    case 'Skill': return { islem: 'diger', ozet: `Beceri kullanıyor: ${temiz(g.skill || g.name || '?', 40)}`, dosya: null };
    case 'TodoWrite': return { islem: 'diger', ozet: 'Yapılacaklar listesini güncelliyor', dosya: null };
    default: {
      const m = String(arac).match(/^mcp__(.+?)__(.+)$/);
      if (m) return { islem: 'diger', ozet: `MCP: ${temiz(m[1], 30)} · ${temiz(m[2], 40)}`, dosya: null };
      return { islem: 'diger', ozet: temiz(arac, 50) || 'Araç', dosya: null };
    }
  }
}

// Hook girdisinden kayıt satırı; tanınmayan olay için null
export function kayitOlustur(girdi, zaman = new Date()) {
  if (!girdi || typeof girdi !== 'object') return null;
  const olay = String(girdi.hook_event_name || '');
  const proje = process.env.CLAUDE_PROJECT_DIR || girdi.cwd || KOK;
  const ortak = {
    zaman: zaman.toISOString(),
    oturum: kisalt(girdi.session_id || 'bilinmiyor', 64),
    klasor: kisalt(path.basename(String(girdi.cwd || proje)), 60),
    ajan_id: girdi.agent_id ? kisalt(girdi.agent_id, 64) : null,
    ajan_turu: girdi.agent_type ? kisalt(girdi.agent_type, 64) : null,
  };
  if (olay === 'PostToolUse' || olay === 'PostToolUseFailure') {
    const arac = kisalt(girdi.tool_name || '?', 80);
    return {
      ...ortak, olay: 'arac', arac, ...aracOzeti(arac, girdi.tool_input, proje),
      hata: olay === 'PostToolUseFailure',
      sure_ms: Number.isFinite(girdi.duration_ms) ? Math.round(girdi.duration_ms) : null,
    };
  }
  if (olay === 'SubagentStart') return { ...ortak, olay: 'baslat', ozet: `Başladı: ${ortak.ajan_turu ?? 'alt ajan'}` };
  if (olay === 'SubagentStop') return { ...ortak, olay: 'bitir', ozet: 'Bitti' };
  // İstem metni yazılmaz; yalnızca liderin işe başladığı/yanıtı bitirdiği an
  if (olay === 'UserPromptSubmit') return { ...ortak, ajan_id: null, ajan_turu: null, olay: 'istem', ozet: 'Yeni istek aldı' };
  if (olay === 'Stop') return { ...ortak, ajan_id: null, ajan_turu: null, olay: 'dur', ozet: 'Yanıtı bitirdi' };
  return null;
}

export function kayitEkle(kayit, dosya = ETKINLIK_DOSYASI) {
  fs.mkdirSync(path.dirname(dosya), { recursive: true });
  fs.appendFileSync(dosya, JSON.stringify(kayit) + '\n', 'utf8');
  if (fs.statSync(dosya).size <= AZAMI_BOYUT) return;
  // Dosya büyüdüyse son satırlar tutulur (geçici dosya + ad değiştirme)
  const satirlar = fs.readFileSync(dosya, 'utf8').split('\n').filter(Boolean).slice(-TUTULAN_SATIR);
  // Not: aynı anda çalışan iki hook'tan birinin satırı bu kısaltma anında kaybolabilir (yalnızca 2 MB eşiğinde)
  const gecici = `${dosya}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(gecici, satirlar.join('\n') + '\n', 'utf8');
    fs.renameSync(gecici, dosya);
  } catch (e) {
    fs.rmSync(gecici, { force: true });
    throw e;
  }
}

async function calistir() {
  let ham = '';
  for await (const parca of process.stdin) {
    ham += parca;
    if (ham.length > 64 * 1024 * 1024) return;   // aşırı büyük girdi kaydedilmez
  }
  let girdi;
  try { girdi = JSON.parse(ham); } catch { return; }
  const kayit = kayitOlustur(girdi);
  if (kayit) kayitEkle(kayit);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await calistir();
  } catch (e) {
    process.stderr.write(`[etkinlik-kaydi] kaydedilemedi: ${e.message}\n`);
  }
  process.exit(0);
}
