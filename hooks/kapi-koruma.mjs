// Kapının kendini koruması: kapı dosyaları, onay kayıtları, anahtar dizini, Claude Code ayarları ve git yapılandırması
// ajan tarafından değiştirilemez. Bu dosyalar yalnızca yönetici tarafından, Claude Code dışında düzenlenir.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { KOK, ANAHTAR_DIZINI, ONAY_DOSYASI } from './kapi-ortak.mjs';

const EV = os.userInfo().homedir;
const k = (...p) => path.join(KOK, ...p);
const e = (...p) => path.join(EV, ...p);

// [yol, dizin mi]
export const KORUNANLAR = [
  [k('hooks'), true],
  [k('onay.js'), false],
  [k('src', 'onaylar.js'), false],
  [k('src', 'dis-islem.js'), false],
  [k('src', 'araclar', 'onay-iste.js'), false],
  [k('.claude', 'settings.json'), false],
  [k('.claude', 'settings.local.json'), false],
  [k('.mcp.json'), false],
  [k('.git'), true],
  [ONAY_DOSYASI, false],
  [ANAHTAR_DIZINI, true],
  [e('.claude', 'settings.json'), false],
  [e('.claude', 'settings.local.json'), false],
  [e('.gitconfig'), false],
  [e('.config', 'git'), true],
  [e('.bashrc'), false],
  [e('.bash_profile'), false],
  [e('.profile'), false],
  [e('.zshrc'), false],
  [e('Documents', 'WindowsPowerShell'), true],
  [e('Documents', 'PowerShell'), true],
];

// Kabuk komutlarında aranan adlar (yol biçimi ne olursa olsun; büyük/küçük harf duyarsız)
export const KORUNAN_ADLAR = [
  'onay-kapisi', 'kapi-ortak', 'kapi-koruma', 'kapi-siniflandir', 'onay.js', 'onaylar.js', 'dis-islem', 'onay-iste',
  'settings.json', 'settings.local.json', '.mcp.json', '.git/', '.git\\', '.gitconfig', '.pinar-hq', 'onay-acik.pem',
  'onay-ozel.pem', 'approvals.json', '.bashrc', '.bash_profile', '.zshrc', '.profile', 'profile.ps1', 'hooks/', 'hooks\\',
];
const kucuk = (s) => s.replace(/\\/g, '/').toLowerCase();
const ADLAR_KUCUK = KORUNAN_ADLAR.map(kucuk);
export const korunanAdVar = (metin) => {
  const m = kucuk(String(metin));
  return ADLAR_KUCUK.some((a) => m.includes(a));
};

// Yolun gerçek hâli: var olan en yakın ata realpath ile çözülür (junction, symlink ve 8.3 kısa adlar açılır).
function gercekYol(yol) {
  let ata = path.resolve(yol);
  const kalan = [];
  while (!fs.existsSync(ata)) {
    const ust = path.dirname(ata);
    if (ust === ata) break;
    kalan.unshift(path.basename(ata));
    ata = ust;
  }
  let cozulmus = ata;
  try { cozulmus = fs.realpathSync.native(ata); } catch { /* çözülemezse olduğu gibi */ }
  return path.join(cozulmus, ...kalan);
}

const korunanGercek = () => KORUNANLAR.map(([y, d]) => [kucuk(gercekYol(y)), d]);

// Kabuktaki ve araçtaki yol yazımlarını gerçek yola çevirir: PowerShell sağlayıcı öneki, ~ ve ev değişkenleri,
// Git Bash/Cygwin/WSL sürücü yolları; Windows'un yok saydığı ADS soneki ve bileşen sonu nokta/boşluk atılır.
export function yolNormal(ham, dizin = KOK) {
  let t = String(ham ?? '').trim();
  t = t.replace(/^(?:Microsoft\.PowerShell\.Core\\)?FileSystem::/i, '');
  t = t.replace(/^(\$HOME|\$\{HOME\}|\$env:USERPROFILE|\$env:HOME|%USERPROFILE%|%HOMEDRIVE%%HOMEPATH%|~)(?=$|[\\/])/i, EV);
  if (/^~[^\\/]+/.test(t)) t = path.join(path.dirname(EV), t.slice(1));
  if (process.platform === 'win32') {
    const m = t.match(/^\/(?:cygdrive\/|mnt\/)?([a-zA-Z])(?:\/(.*))?$/);
    if (m) t = `${m[1]}:/${m[2] || ''}`;
  }
  t = t.replace(/:\$?[A-Za-z_]*:?\$DATA$/i, '').replace(/::\$DATA$/i, '');
  t = t.split(/([\\/]+)/).map((b) => (b === '.' || b === '..' || /^[\\/]+$/.test(b) ? b : b.replace(/[. ]+$/, ''))).join('');
  return path.resolve(dizin, t);
}

// Yol (ya da glob deseni) korunan bir dosyayı kapsıyor mu? ata: korunan yolun üst klasörü de sayılsın (silme/taşıma için).
export function korunanKapsar(ham, dizin = KOK, { ata = true } = {}) {
  const hedefler = korunanGercek();
  const kontrol = (y) => hedefler.some(([k, d]) => y === k || (d && y.startsWith(k + '/')) || (ata && k.startsWith(y.replace(/\/$/, '') + '/')));
  if (/[*?[]/.test(String(ham))) {
    // Bileşen bileşen eşleştirme: desen korunan yolu, içini ya da (ata ise) üst klasörünü kapsıyorsa true
    const P = kucuk(yolNormal(ham, dizin)).split('/');
    if (P.includes('**')) return true;
    let bilesenRe;
    try {
      // Kapanmamış ya da geçersiz [ ] düz karakter sayılır
      const kacir = (x) => x.replace(/[.+^${}()|\\[\]]/g, '\\$&');
      bilesenRe = P.map((b) => {
        try { return new RegExp(`^${b.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`); }
        catch { return new RegExp(`^${kacir(b).replace(/\\\*/g, '.*').replace(/\*/g, '.*').replace(/\?/g, '.')}$`); }
      });
    } catch { return true; }
    return hedefler.some(([k, d]) => {
      const K = k.split('/');
      const n = Math.min(P.length, K.length);
      for (let i = 0; i < n; i++) if (!bilesenRe[i].test(K[i])) return false;
      if (P.length === K.length) return true;
      if (P.length > K.length) return d;
      return ata;
    });
  }
  return kontrol(kucuk(gercekYol(yolNormal(ham, dizin))));
}

// Dosya aracının hedefi korunuyorsa neden döner; değilse null.
export function yolKorunuyor(hedef) {
  const ham = String(hedef || '').replace(/^(?:Microsoft\.PowerShell\.Core\\)?FileSystem::/i, '');
  if (!ham) return null;
  if (korunanKapsar(ham, KOK, { ata: false })) {
    return 'Bu dosya onay kapısının parçası ya da ayarıdır; ajan değiştiremez. Gerekirse yönetici Claude Code dışında düzenler.';
  }
  // ADS (dosya::$DATA), \\?\ ve UNC yolları, sonu nokta ya da boşlukla biten bileşenler Windows'ta başka bir dosyaya çözülebilir
  const bilesenler = ham.split(/[\\/]+/);
  if (/::/.test(ham) || /^[\\/]{2}/.test(ham) || bilesenler.some((b) => b !== '.' && b !== '..' && /[. ]$/.test(b))) {
    return 'Belirsiz dosya yolu reddedildi.';
  }
  try {
    const st = fs.statSync(yolNormal(ham));
    if (st.isFile() && st.nlink > 1) return 'Sabit bağlantılı (hard link) dosya düzenlenemez.';
  } catch { /* dosya henüz yok */ }
  return null;
}

export { EV };
