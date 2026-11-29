#!/usr/bin/env node
// Claude Code PreToolUse hook'u: yönetici onayı olmayan dış işlemleri çalışmadan durdurur.
// Çıkış 0 = izin, çıkış 2 = engel (stderr'deki mesaj modele iletilir).
import path from 'node:path';

const KABUK_ARACLARI = ['Bash', 'PowerShell'];
const DOSYA_ARACLARI = ['Edit', 'Write', 'NotebookEdit'];

function engelle(mesaj) {
  process.stderr.write(`ENGELLENDİ: ${mesaj}\n`);
  process.exit(2);
}

async function stdinOku() {
  let veri = '';
  for await (const parca of process.stdin) veri += parca;
  return veri;
}

let girdi;
try {
  girdi = JSON.parse(await stdinOku());
} catch {
  // Girdi anlaşılamıyorsa ilgisiz araçları kilitlememek için geçilir.
  process.exit(0);
}

const arac = girdi.tool_name;
const aracGirdisi = girdi.tool_input || {};

try {
  if (DOSYA_ARACLARI.includes(arac)) {
    const { DOSYALAR, mutlakYol } = await import('../src/yollar.js');
    const hedef = aracGirdisi.file_path || aracGirdisi.notebook_path || '';
    const ayni = (a, b) => path.normalize(a).toLowerCase() === path.normalize(b).toLowerCase();
    if (hedef && ayni(mutlakYol(hedef), DOSYALAR.onaylar)) {
      engelle('Onay kayıtları elle değiştirilemez; kararı yalnızca yönetici verir.');
    }
    process.exit(0);
  }

  if (!KABUK_ARACLARI.includes(arac)) process.exit(0);

  const { siniflandir, turAdi } = await import('../src/dis-islem.js');
  const sonuc = siniflandir(aracGirdisi.command);
  if (sonuc.karar === 'serbest') process.exit(0);
  if (sonuc.karar === 'yasak') engelle(sonuc.neden);

  const { onayKullan } = await import('../src/onaylar.js');
  const onay = onayKullan(sonuc.tur);
  if (onay) {
    process.stderr.write(`Onay ${onay.id} kullanıldı (${turAdi(sonuc.tur)}).\n`);
    process.exit(0);
  }
  engelle(
    `${turAdi(sonuc.tur)} için yönetici onayı yok. Önce onay_iste aracıyla onay iste ` +
      `(tur: "${sonuc.tur}"); yönetici terminalden "node onay.js onayla <id>" ile onaylar.`,
  );
} catch (e) {
  // Denetim yapılamıyorsa kapalı tarafta kalınır.
  engelle(`Onay denetimi çalıştırılamadı (${e.message}).`);
}
