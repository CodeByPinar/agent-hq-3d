#!/usr/bin/env node
// Claude Code PreToolUse hook'u: yönetici onayı olmayan dış işlemleri çalışmadan durdurur, kapının kendi dosyalarını korur.
// Çıkış 0 = izin (yalnızca açıkça verilir), çıkış 2 = engel. Her türlü hata engel tarafında kalır; ayar dosyasındaki
// "|| exit 2" de bu dosya hiç çalışamazsa (sözdizimi hatası, eksik dosya) kapıyı kapalı tutar.
// Yalnızca node: yerleşik modülleri ve aynı klasördeki .mjs dosyaları kullanılır; .env ve node_modules okunmaz.

function engelle(mesaj) {
  process.stderr.write(`ENGELLENDİ: ${mesaj}\n`);
  process.exit(2);
}

process.on('uncaughtException', (e) => engelle(`Onay denetimi çalıştırılamadı (${e.message}).`));
process.on('unhandledRejection', (e) => engelle(`Onay denetimi çalıştırılamadı (${e?.message ?? e}).`));

const KABUK_ARACLARI = ['Bash', 'PowerShell'];
const DOSYA_ARACLARI = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'];
// Kod çalıştıran MCP araçları (ad içinde bu sözcüklerden biri geçenler) aynı denetimden geçer.
const KOD_CALISTIRAN = /(exec|execute|run|eval|shell|terminal|python|bash|command|script|code)/i;

async function stdinOku() {
  let veri = '';
  for await (const parca of process.stdin) veri += parca;
  return veri;
}

let girdi;
try {
  girdi = JSON.parse(await stdinOku());
} catch {
  engelle('Hook girdisi okunamadı.');
}

const arac = String(girdi.tool_name || '');
const aracGirdisi = girdi.tool_input || {};
const cwd = girdi.cwd || process.cwd();

const { yolKorunuyor } = await import('./kapi-koruma.mjs');
const { siniflandir, icerikTara, turAdi } = await import('./kapi-siniflandir.mjs');

if (DOSYA_ARACLARI.includes(arac)) {
  const hedef = aracGirdisi.file_path || aracGirdisi.notebook_path || '';
  const neden = yolKorunuyor(hedef);
  if (neden) engelle(neden);
  process.exit(0);
}

let sonuc;
if (KABUK_ARACLARI.includes(arac)) {
  sonuc = siniflandir(aracGirdisi.command, { arac, cwd });
} else if (arac.startsWith('mcp__')) {
  if (!KOD_CALISTIRAN.test(arac.split('__').pop())) process.exit(0);
  // Bütün dizge alanları: komut gibi görünenler komut olarak, diğerleri betik içeriği olarak taranır
  sonuc = { karar: 'serbest' };
  const dizgeler = [];
  const topla = (v) => {
    if (typeof v === 'string') dizgeler.push(v);
    else if (Array.isArray(v)) v.forEach(topla);
    else if (v && typeof v === 'object') Object.values(v).forEach(topla);
  };
  topla(aracGirdisi);
  for (const d of dizgeler) {
    for (const r of [icerikTara(d, '.py'), icerikTara(d, '.sh')]) {
      if (r.karar !== 'serbest') { sonuc = r.karar === 'yasak' ? r : { karar: 'yasak', neden: `${turAdi(r.tur)} bu araçla yapılamaz; onaylı komutu kabukta tek başına çalıştırın.` }; break; }
    }
    if (sonuc.karar !== 'serbest') break;
  }
} else {
  process.exit(0);
}

if (sonuc.karar === 'serbest') process.exit(0);
if (sonuc.karar === 'yasak') engelle(sonuc.neden);

const { onayKullan } = await import('./kapi-ortak.mjs');
const kullanilan = onayKullan({ tur: sonuc.tur, komut: aracGirdisi.command, cwd });
if (!kullanilan.yok) {
  process.stderr.write(`Onay ${kullanilan.id} kullanıldı (${turAdi(sonuc.tur)}).\n`);
  process.exit(0);
}
engelle(
  `${turAdi(sonuc.tur)} için geçerli yönetici onayı yok (${kullanilan.yok}).${sonuc.neden ? ` ${sonuc.neden}` : ''} ` +
    `Önce onay_iste aracıyla tam komutu (komut alanı) vererek onay iste (tur: "${sonuc.tur}"); ` +
    'yönetici terminalden "node onay.js onayla <id>" ile parolasını girerek onaylar.',
);
