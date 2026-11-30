// Kabuk komutlarını ve çalıştırılan betikleri sınıflandırır: serbest, onay gerektiren dış işlem ya da yasak.
// git ve gh için izin listesi kullanılır: listede olmayan, değişkenle ya da kaçışla gizlenmiş alt komutlar onaya düşer.
// Bash ve PowerShell'in tırnak/kaçış kuralları ayrı ele alınır. Yalnızca node: modülleri kullanılır.
import fs from 'node:fs';
import path from 'node:path';
import { KOK } from './kapi-ortak.mjs';
import { KORUNANLAR, korunanAdVar, korunanKapsar, yolNormal, EV } from './kapi-koruma.mjs';

const TUR_ADLARI = { push: 'git push', deploy: 'deploy/yayın', eposta: 'e-posta', paylasim: 'dış paylaşım' };
export const turAdi = (tur) => TUR_ADLARI[tur] || tur;

const SERBEST = Object.freeze({ karar: 'serbest' });
const onay = (tur, neden) => ({ karar: 'onay', tur, neden });
const yasak = (neden) => ({ karar: 'yasak', neden });
function birlestir(a, b) {
  if (a.karar === 'yasak') return a;
  if (b.karar === 'yasak') return b;
  if (a.karar === 'onay') return a;
  return b;
}

// ---------- Sözcük ayırma ----------
// $'...' (bash ANSI-C) çözülür; tırnaklar düşer; Bash'te \ , PowerShell'de ` , her ikisinde de cmd'nin ^ kaçışı uygulanır.
function ansiCoz(s) {
  return s.replace(/\$'((?:[^'\\]|\\.)*)'/g, (_, ic) => ic
    .replace(/\\x([0-9a-fA-F]{1,2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\([0-7]{1,3})/g, (_, o) => String.fromCharCode(parseInt(o, 8)))
    .replace(/\\(.)/g, '$1'));
}

// İç komutlar: $( ... ) ve (Bash'te) `...` ayrıca sınıflandırılır.
function icKomutlar(s, ps) {
  const ic = [];
  const re = /\$\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g;
  let m;
  while ((m = re.exec(s))) ic.push(m[1]);
  if (!ps) for (const b of s.matchAll(/`([^`]*)`/g)) ic.push(b[1]);
  for (const b of s.matchAll(/<\(([^()]*)\)/g)) ic.push(b[1]);
  return ic;
}

// Komutu bölümlere ve sözcüklere ayırır. Ayraçlar: ; & | satır sonu (tırnak dışında).
function ayir(komut, ps) {
  const s = ansiCoz(String(komut ?? '')).replace(/\\\r?\n/g, ' ');
  const bolumler = [];
  let sozcukler = [];
  let sozcuk = null;
  let tirnak = null;
  const bitir = () => { if (sozcuk !== null) { sozcukler.push(sozcuk); sozcuk = null; } };
  const bolumBitir = () => { bitir(); if (sozcukler.length) bolumler.push(sozcukler); sozcukler = []; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (tirnak) {
      if (c === tirnak) { tirnak = null; continue; }
      if (ps && c === '`' && i + 1 < s.length) { sozcuk = (sozcuk ?? '') + s[++i]; continue; }
      if (!ps && tirnak === '"' && c === '\\' && i + 1 < s.length && '"\\$`'.includes(s[i + 1])) { sozcuk = (sozcuk ?? '') + s[++i]; continue; }
      sozcuk = (sozcuk ?? '') + c;
      continue;
    }
    if (c === '"' || c === "'") { tirnak = c; sozcuk = sozcuk ?? ''; continue; }
    if (ps && c === '`' && i + 1 < s.length) { sozcuk = (sozcuk ?? '') + s[++i]; continue; }
    if (!ps && c === '\\' && i + 1 < s.length) { sozcuk = (sozcuk ?? '') + s[++i]; continue; }
    if (c === '^' && i + 1 < s.length && /[A-Za-z0-9]/.test(s[i + 1])) { sozcuk = (sozcuk ?? '') + s[++i]; continue; }
    if ((c === '&' && (s[i - 1] === '>' || s[i + 1] === '>')) || (c === '|' && s[i - 1] === '>')) { sozcuk = (sozcuk ?? '') + c; continue; } // 2>&1, &>, >|
    if (c === ';' || c === '&' || c === '|' || c === '\n' || c === '\r') { bolumBitir(); continue; }
    if (c === '(' || c === ')' || c === '{' || c === '}') { if (sozcuk === null) { bitir(); continue; } }
    if (/\s/.test(c)) { bitir(); continue; }
    sozcuk = (sozcuk ?? '') + c;
  }
  bolumBitir();
  return bolumler;
}

const programAdi = (t) => path.basename(String(t).replace(/\\/g, '/')).toLowerCase().replace(/\.(exe|cmd|bat|com)$/, '');
const dinamik = (t) => /[$%]|^@\(|\[/.test(String(t));

// ---------- Kurallar ----------
const KURALLAR = [
  ['eposta', /\b(Send-MailMessage|sendmail|mailx|mutt|swaks|msmtp|nodemailer)\b/i],
  ['eposta', /\bmail\s+-s\b/i],
  ['eposta', /\bsmtps?:\/\//i],
  ['deploy', /\b(npm|pnpm|yarn|bun)\s+publish\b/i],
  ['deploy', /\b(npm|pnpm|yarn|bun)\s+(run\s+)?\S*(deploy|release|publish)\S*/i],
  ['deploy', /\bvercel\b(?!\s+(dev|login|logout|whoami|ls|list|logs|inspect|env\s+ls|--version|-v|help)\b)/i],
  ['deploy', /\b(netlify|firebase|fly|flyctl|wrangler|serverless|sls|amplify|surge)\s+(deploy|publish)\b/i],
  ['deploy', /\bsurge\b/i],
  ['deploy', /\brailway\s+up\b/i],
  ['deploy', /\bgh-pages\b/i],
  ['deploy', /\bdocker\s+(image\s+)?push\b/i],
  ['deploy', /\b(kubectl|terraform|pulumi)\s+(apply|up)\b/i],
  ['deploy', /\bhelm\s+(install|upgrade)\b/i],
  ['deploy', /\b(scp|rsync|sftp)\b[^|;&]*\s(\S+@)?[A-Za-z0-9._-]{2,}:\S*/i],
  ['deploy', /\baws\s+s3\s+(cp|sync|mv)\b/i],
  ['deploy', /\bgcloud\s+\S*\s*deploy\b/i],
];
const VERI_GONDEREN = [
  /\bcurl(\.exe)?\b[^|;&]*\s(-[a-zA-Z]*X\s*(POST|PUT|PATCH|DELETE)|--request[\s=](POST|PUT|PATCH|DELETE)|-[a-zA-Z]*[dFT][a-zA-Z]*(?=\s|=|$)|--data\S*|--form\S*|--upload-file\b|--json\b)/i,
  /\bwget\b[^|;&]*--(post-data|post-file|method=(POST|PUT|PATCH|DELETE))/i,
  /\b(Invoke-RestMethod|Invoke-WebRequest|iwr|irm)\b[^|;]*-(Me\w*\s+['"]?(Post|Put|Patch|Delete)|Bo\w*|In\w*File|Fo\w*)\b/i,
];
const METIN_PROGRAMI = new Set(['git', 'gh', 'echo', 'printf', 'grep', 'egrep', 'rg', 'ag', 'findstr', 'select-string', 'sls', 'cat', 'type',
  'get-content', 'gc', 'less', 'more', 'head', 'tail', 'write-output', 'write-host', 'ls', 'dir', 'jq', 'wc', 'code']);
const YEREL_ADRES = /\b(localhost|127\.0\.0\.1|\[::1\])/i;
const AG_KOMUTU = /\b(curl|wget|Invoke-WebRequest|Invoke-RestMethod|iwr|irm|scp|rsync|sftp|ftp|Send-MailMessage|nc|ncat|gh)\b/i;
const GIZLI_ENV = /(^|[\s/\\"'=:])\.env(?!\.example)(\.[\w-]+)?(?=$|[\s"';|&)])/i;
const SALT_OKUMA = /^\s*(cat|type|Get-Content|gc|head|tail|less|more)\s+[^|;&<>]+$/i;

// Kalıcı ortam ve oturum ayarlarıyla kapıyı sonraki oturumda devre dışı bırakma girişimleri
const ORTAM_YASAK = [
  [/\$env:GIT_|\bexport\s+GIT_|\bset\s+GIT_|SetEnvironmentVariable\(\s*['"]?(GIT_|PINAR_HQ|SANAL_OFIS|ONAY_)/i, 'GIT_* ve kapı ortam değişkenleri ayarlanamaz.'],
  [/\bsetx\b[^|;&]*\b(GIT_|PINAR_HQ|SANAL_OFIS|ONAY_|CLAUDE)/i, 'Kalıcı ortam değişkeniyle kapı ayarları değiştirilemez.'],
  [/disableAllHooks|--dangerously-skip-permissions/i, 'Hook ve izin denetimleri kapatılamaz.'],
  [/-(e|ec|enc|encodedcommand)\s+[A-Za-z0-9+/=]{16,}/i, 'Kodlanmış (base64) PowerShell komutu çalıştırılamaz.'],
];
const GUVENLI_GIT_ENV = /^GIT_(TERMINAL_PROMPT|PAGER|TRACE\w*|OPTIONAL_LOCKS)=/;

// ---------- git ----------
const GIT_SERBEST = new Set(('status log diff show add commit branch switch checkout restore stash fetch pull merge rebase rev-parse ' +
  'remote init clone tag reset rm mv blame grep ls-files ls-tree ls-remote describe shortlog cherry-pick revert worktree clean ' +
  'notes version help reflog cat-file show-ref symbolic-ref for-each-ref merge-base name-rev apply am format-patch bisect gc fsck ' +
  'count-objects archive bundle check-ignore check-attr var whatchanged range-diff diff-tree diff-index diff-files hash-object ' +
  'update-index write-tree read-tree commit-tree update-ref mktag submodule sparse-checkout maintenance mergetool difftool ' +
  'prune repack rerere citool gui gitk instaweb').split(' '));
const GIT_PUSH = new Set(['push', 'send-pack', 'http-push']);
const GIT_IC_KOMUT = new Set(['submodule', 'rebase', 'bisect', 'filter-branch', 'filter-repo', 'mergetool', 'difftool']);
const TEHLIKELI_AYAR = /^(alias\.|core\.(hookspath|fsmonitor|sshcommand|pager|editor|askpass|gitproxy)|credential|url\.|remote\.|include|filter\.|diff\.[^.]+\.(textconv|command)|sequence\.editor|gpg\.\w*program|http\..*proxy|protocol\.)/i;
const GUVENLI_AYAR = /^(user\.(name|email|signingkey)|core\.(autocrlf|quotepath|eol|ignorecase|filemode|safecrlf)|init\.defaultbranch|pull\.(rebase|ff)|color\..+|merge\.conflictstyle|fetch\.prune|push\.autosetupremote|advice\..+)$/i;
const BILINEN_PROGRAM = /^(git|git-.+|gh|npm|pnpm|yarn|bun|npx|node|deno|python3?|py|ruby|perl|php|sh|bash|zsh|pwsh|powershell|cmd|curl|wget|docker|kubectl|vercel|scp|rsync|ssh|eval|xargs)$/;
const GIT_GLOBAL_ARGLI =new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--config-env', '--super-prefix', '--list-cmds']);

function gitAnaliz(ad, args, baglam) {
  let i = 0;
  let alt = ad.startsWith('git-') ? ad.slice(4) : null;
  if (/^credential/.test(alt || '')) return yasak('Git kimlik bilgisi okunamaz.');
  if (!alt) {
    while (i < args.length && args[i].startsWith('-')) {
      const t = args[i];
      const deger = t.includes('=') ? t.slice(t.indexOf('=') + 1) : null;
      const adOnly = t.includes('=') ? t.slice(0, t.indexOf('=')) : t;
      if (adOnly === '-c' || adOnly === '--config-env') {
        const ayar = deger ?? args[i + 1] ?? '';
        if (TEHLIKELI_AYAR.test(ayar) || dinamik(ayar)) return yasak(`git -c ile "${ayar.split('=')[0]}" ayarlanamaz.`);
      }
      if (adOnly === '--exec-path' && deger !== null) return yasak('git --exec-path değiştirilemez.');
      i += GIT_GLOBAL_ARGLI.has(adOnly) && deger === null ? 2 : 1;
    }
    alt = args[i];
    i++;
  }
  if (alt === undefined) return SERBEST;
  if (dinamik(alt)) return onay('push', 'git alt komutu değişkenle verilmiş.');
  alt = alt.toLowerCase();
  const kalan = args.slice(i);
  if (/^credential/.test(alt)) return yasak('Git kimlik bilgisi okunamaz.');
  if (kalan.some((x) => /^--(upload-pack|receive-pack|exec|ext-diff|extcmd|tool)(=|$)/.test(x)) || (['clone', 'fetch', 'ls-remote', 'pull', 'archive'].includes(alt) && kalan.includes('-u'))) {
    return yasak('git ile başka bir program çalıştıran seçenekler kullanılamaz.');
  }
  if (kalan.some((x) => x === '--help' || x === '-h')) return SERBEST;
  if (alt === 'add' && kalan.some((x) => GIZLI_ENV.test(' ' + x))) return yasak('.env dosyası Git\'e eklenemez.');
  if (GIT_PUSH.has(alt)) return onay('push');
  if (alt === 'send-email' || alt === 'imap-send') return onay('eposta');
  if (alt === 'subtree') return kalan.includes('push') ? onay('push') : SERBEST;
  if (alt === 'svn') return kalan.some((x) => x === 'dcommit' || x === 'set-tree') ? onay('push') : SERBEST;
  if (alt === 'p4') return kalan.includes('submit') ? onay('push') : SERBEST;
  if (alt === 'lfs') return kalan.includes('push') ? onay('push') : SERBEST;
  if (alt === 'config') {
    if (kalan.some((x) => /^(--get|--get-all|--get-regexp|--list|-l|--show-origin|--show-scope|--name-only)$/.test(x))) return SERBEST;
    const konum = kalan.filter((x) => !x.startsWith('-'));
    if (konum.length <= 1 && !kalan.some((x) => /^--(unset|unset-all|add|replace-all|rename-section|remove-section|edit|e)$/.test(x) || x === '-e')) return SERBEST;
    const anahtar = konum[0] || '';
    if (GUVENLI_AYAR.test(anahtar)) return SERBEST;
    return yasak(`git yapılandırması değiştirilemez (${anahtar || 'düzenleme'}). Gerekirse yönetici kendisi ayarlar.`);
  }
  if (GIT_IC_KOMUT.has(alt)) {
    // submodule foreach <komut>, rebase -x <komut>, bisect run <komut>, filter-branch --*-filter <komut>
    const j = kalan.findIndex((x) => /\s/.test(x) || BILINEN_PROGRAM.test(programAdi(x)));
    return j >= 0 ? siniflandirIc(kalan.slice(j).join(' '), baglam) : SERBEST;
  }
  if (GIT_SERBEST.has(alt)) return SERBEST;
  return onay('push', `Bilinmeyen git alt komutu "${alt}" (takma ad olabilir).`);
}

// ---------- gh ----------
const GH_OKUMA = new Set(['view', 'list', 'status', 'diff', 'checks', 'clone', 'checkout', 'download', 'watch', 'ls']);
function ghAnaliz(args) {
  const a = [];
  for (let i = 0; i < args.length; i++) {
    if (/^(-R|--repo|--hostname)$/.test(args[i])) { i++; continue; }
    if (/^(--repo|--hostname)=/.test(args[i])) continue;
    a.push(args[i]);
  }
  const [s1, s2] = a;
  if (a.some((x) => x === '--show-token')) return yasak('GitHub token\'ı gösterilemez.');
  if (!s1 || /^(--version|version|help|-h|--help|status|browse|search|completion)$/.test(s1)) return SERBEST;
  if (dinamik(s1) || dinamik(s2 ?? '')) return onay('paylasim', 'gh alt komutu değişkenle verilmiş.');
  if (s1 === 'auth') {
    if (s2 === 'token' || s2 === 'git-credential') return yasak('GitHub token\'ı okunamaz.');
    return s2 === 'status' ? SERBEST : onay('paylasim');
  }
  if (s1 === 'api') {
    let yazma = false;
    for (let j = 0; j < a.length; j++) {
      const m = a[j].match(/^(?:-X|--method)=?(.*)$/);
      if (m && !/^(GET|HEAD)$/i.test(m[1] || a[j + 1] || '')) yazma = true;
      if (/^(-f|-F|--field|--raw-field|--input)(=|$)/.test(a[j]) || /^-[fF]\S/.test(a[j])) yazma = true;
    }
    return yazma ? onay('paylasim') : SERBEST;
  }
  if (s1 === 'repo' && s2 === 'create' && a.includes('--push')) return onay('push');
  if (s1 === 'repo' && s2 === 'sync') return onay('push');
  if (s1 === 'extension' || s1 === 'ext') return GH_OKUMA.has(s2) || s2 === 'search' || s2 === 'browse' ? SERBEST : onay('paylasim');
  if (GH_OKUMA.has(s2)) return SERBEST;
  return onay('paylasim');
}

// ---------- Betik içeriği ----------
const BETIK_UZANTI = /\.(m?js|cjs|ts|mts|cts|py|rb|pl|php|sh|bash|zsh|ps1|psm1|bat|cmd)$/i;
const KABUK_BETIGI = /\.(sh|bash|zsh|ps1|psm1|bat|cmd)$/i;
const YURUTME = /\b(run|call|Command|exec|execSync|execFile|execFileSync|spawn|spawnSync|fork|execa|execaSync|execCommand|Popen|check_output|check_call|getoutput|system|popen|Start-Process|Invoke-Expression|iex|Bun\.spawn|Deno\.Command|shell_exec|passthru|proc_open)\b\s*\(?/g;
const ICERIK_YASAK = [
  [/\bgit\b['"\s,\]]{1,6}credential\b|credential-manager|\bgh\b['"\s,\]]{1,6}auth['"\s,]{1,6}token\b|--show-token|find-(generic|internet)-password|CredRead|Get-StoredCredential/i, 'Betik kimlik bilgisi okuyamaz.'],
  [/GIT_CONFIG_(COUNT|KEY_|VALUE_|PARAMETERS)|core\.hookspath|disableAllHooks|\bkararVer\b|\bimzaVerisi\b/i, 'Betik onay kapısının ayarlarına ya da imzasına dokunamaz.'],
];
const YAZMA_API = /\b(writeFile|writeFileSync|appendFile|appendFileSync|createWriteStream|rmSync|unlink|unlinkSync|renameSync|copyFile|copyFileSync|cpSync|symlinkSync|linkSync|truncateSync|chmodSync|shutil\.\w+|os\.(remove|rename|replace|unlink|symlink|link))\b|open\([^)]*['"][wa]b?\+?['"]/;

// Çağrı parantezini kabaca kapatır (iç içe parantez ve tırnak hesaba katılır).
function cagriMetni(metin, bas) {
  let derinlik = 0;
  let tirnak = null;
  for (let i = bas; i < Math.min(metin.length, bas + 1500); i++) {
    const c = metin[i];
    if (tirnak) { if (c === '\\') i++; else if (c === tirnak) tirnak = null; continue; }
    if (c === '"' || c === "'" || c === '`') { tirnak = c; continue; }
    if (c === '(' || c === '[') derinlik++;
    if (c === ')' || c === ']') { derinlik--; if (derinlik <= 0) return metin.slice(bas, i + 1); }
    if ((c === ';' || c === '\n') && derinlik <= 0) return metin.slice(bas, i);
  }
  return metin.slice(bas, bas + 1500);
}

export function icerikTara(metin, uzanti = '.js', baglam = {}) {
  const m = String(metin ?? '');
  let sonuc = SERBEST;
  for (const [desen, neden] of ICERIK_YASAK) if (desen.test(m)) return yasak(neden);
  // Korunan dosyaları yazan kod
  for (const satir of m.split(/\n/)) {
    // approvals.json burada aranmaz: kayıtlar imzalı olduğu için elle yazılmış kayıt bir işe yaramaz (betikler geçici veriyle çalışabilir)
    if (YAZMA_API.test(satir) && korunanAdVar(satir.replace(/approvals\.json/gi, ''))) return yasak('Betik onay kapısının dosyalarını değiştiremez.');
  }
  if (KABUK_BETIGI.test(uzanti)) {
    const ps = /\.(ps1|psm1)$/i.test(uzanti);
    for (const satir of m.split(/\r?\n/)) {
      if (!satir.trim() || /^\s*(#|::|rem\b)/i.test(satir)) continue;
      sonuc = birlestir(sonuc, siniflandirIc(satir, { ...baglam, ps }));
      if (sonuc.karar === 'yasak') return sonuc;
    }
    return sonuc;
  }
  // Kod: süreç başlatan çağrıların içindeki dizgeler komut olarak sınıflandırılır
  YURUTME.lastIndex = 0;
  let e;
  while ((e = YURUTME.exec(m))) {
    const cagri = cagriMetni(m, e.index + e[0].length - (e[0].endsWith('(') ? 1 : 0));
    const dizgeler = [...cagri.matchAll(/(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)].map((x) => x[2]);
    if (!dizgeler.length) continue;
    // Program adı değişkende olabilir: execFileSync(gitYolu, ['push', ...])
    if (dizgeler.includes('push') && (/git/i.test(cagri) || /\bgit\b/i.test(m))) return yasak('Push betik içinden yapılamaz; onaylı "git push <uzak> <dal>" komutunu doğrudan çalıştırın.');
    const komut = dizgeler.join(' ');
    const ic = siniflandirIc(komut, { ...baglam, korumaYok: true });
    if (ic.karar !== 'serbest') {
      if (ic.tur === 'push' || ic.karar === 'yasak') return yasak(ic.neden || 'Push betik içinden yapılamaz; onaylı "git push <uzak> <dal>" komutunu doğrudan çalıştırın.');
      sonuc = birlestir(sonuc, ic);
    }
  }
  return sonuc;
}

const korunanDosyaMi = (dosya) => {
  const d = path.resolve(dosya).toLowerCase();
  return KORUNANLAR.some(([y, dizin]) => d === y.toLowerCase() || (dizin && d.startsWith(y.toLowerCase() + path.sep)));
};

// Betik dosyasını ve göreli içe aktarmalarını (en çok 40 dosya) tarar.
function betikTara(dosya, baglam, gorulen = new Set()) {
  let sonuc = SERBEST;
  const kuyruk = [path.resolve(baglam.dizin || KOK, dosya)];
  while (kuyruk.length && gorulen.size < 40) {
    const f = kuyruk.shift();
    const anahtar = f.toLowerCase();
    if (gorulen.has(anahtar)) continue;
    gorulen.add(anahtar);
    if (korunanDosyaMi(f)) continue; // kapının kendi dosyaları korunuyor ve güvenilir
    let metin;
    try {
      if (!fs.statSync(f).isFile()) continue;
      metin = fs.readFileSync(f, 'utf8');
    } catch { continue; }
    const r = icerikTara(metin, path.extname(f) || '.js', { ...baglam, dizin: path.dirname(f) });
    sonuc = birlestir(sonuc, r);
    if (sonuc.karar === 'yasak') return sonuc;
    for (const x of metin.matchAll(/(?:import\s[^'"]*?from\s*|import\s+|export\s[^'"]*?from\s*|import\s*\(\s*|require\s*\(\s*|^\s*\.\s+|^\s*source\s+|^\s*\.\s*\\)['"]?(\.{1,2}[\\/][^'")\s]+)/gm)) {
      kuyruk.push(path.resolve(path.dirname(f), x[1]));
    }
  }
  return sonuc;
}

function paketBetikleri(baglam, adlar) {
  try {
    const pk = JSON.parse(fs.readFileSync(path.join(baglam.dizin || KOK, 'package.json'), 'utf8'));
    return adlar.flatMap((ad) => [pk.scripts?.[`pre${ad}`], pk.scripts?.[ad], pk.scripts?.[`post${ad}`]]).filter(Boolean);
  } catch {
    return [];
  }
}

// ---------- Korunan dosyalara yazma ----------

// Argüman korunan bir yolu (ya da üst klasörünü, glob desenini) kapsıyor mu? Değişkenli argümanda ad aranır.
function korunanArg(x, baglam, ata = true) {
  const t = String(x || '');
  if (!t || /^-/.test(t) || /^\/[a-z?]$/i.test(t) || /^(\[\[?|\]\]?)$/.test(t)) return false;
  if (/[$%]|^@\(/.test(t.replace(/^(\$HOME|\$\{HOME\}|\$env:USERPROFILE|\$env:HOME|%USERPROFILE%)/i, ''))) return korunanAdVar(t);
  const yol = t.replace(/^-[A-Za-z]+[:=]/, '').replace(/^[a-z]+=/i, '');
  return korunanKapsar(yol, baglam.dizin || KOK, { ata });
}

// Korunan yollara dokunmasına izin verilen salt okuyan programlar
const OKUYAN = new Set(['cat', 'type', 'get-content', 'gc', 'less', 'more', 'head', 'tail', 'grep', 'egrep', 'fgrep', 'rg', 'ag', 'findstr',
  'select-string', 'sls', 'ls', 'dir', 'get-childitem', 'gci', 'stat', 'wc', 'file', 'diff', 'cmp', 'fc', 'sha256sum', 'sha1sum', 'md5sum',
  'get-filehash', 'test', '[', 'realpath', 'readlink', 'du', 'tree', 'bat', 'jq', 'echo', 'printf', 'write-output', 'write-host',
  'test-path', 'resolve-path', 'get-item', 'gi', 'get-acl', 'measure-object', 'code', 'cd', 'set-location', 'sl', 'pushd', 'popd', 'chdir', 'find']);
const GIT_OKUYAN = new Set(['status', 'log', 'diff', 'show', 'add', 'blame', 'ls-files', 'grep', 'commit', 'shortlog', 'describe', 'cat-file',
  'check-ignore', 'check-attr', 'difftool', 'annotate', 'whatchanged', 'archive', 'format-patch', 'rev-parse', 'ls-tree']);
const KOPYA = new Set(['cp', 'copy', 'copy-item', 'cpi', 'xcopy', 'robocopy', 'rsync', 'scp']);
const ARSIV = new Set(['tar', 'zip', '7z', '7za', 'compress-archive']);
const YOR = new Set(['node', 'deno', 'bun', 'tsx', 'ts-node', 'python', 'python3', 'py', 'ruby', 'perl', 'php', 'sh', 'bash', 'pwsh', 'powershell']);
const KORUMA_YASAK = 'Onay kapısının dosyaları ve ayarları yalnızca okunabilir; ajan değiştiremez.';

function korumaDenetle(sozcukler, baglam) {
  const kor = (x, ata) => korunanArg(x, baglam, ata);
  // Yönlendirme hedefleri: > >> >| >& &> &>> 2> *> ve bitişik yazımlar
  for (let i = 0; i < sozcukler.length; i++) {
    const t = sozcukler[i];
    const m = t.match(/^(.*?)(\d?\*?[&]?>{1,2}[|&]?)(.*)$/);
    if (!m) continue;
    const hedef = m[3] || sozcukler[i + 1] || '';
    if (/^\d$/.test(hedef) || hedef === '-') continue;
    if (kor(hedef, false)) return yasak(KORUMA_YASAK);
  }
  const temiz = sozcukler.filter((x) => !/[<>]/.test(x));
  const ad = programAdi(temiz[0] || '');
  const args = temiz.slice(1);
  const dokunan = args.filter((x) => kor(x, true));
  if (!dokunan.length && !kor(temiz[0] || '', false)) return SERBEST;

  if (OKUYAN.has(ad)) {
    if (ad === 'find' && args.some((x) => /^-(delete|exec|execdir|ok|fprint)/.test(x))) return yasak(KORUMA_YASAK);
    return SERBEST;
  }
  if (ad === 'git') {
    let gi = 0;
    while (gi < args.length && args[gi].startsWith('-')) gi += GIT_GLOBAL_ARGLI.has(args[gi]) ? 2 : 1;
    const alt = (args[gi] || '').toLowerCase();
    if (args.slice(gi + 1).every((x) => !kor(x, true))) { if (GIT_OKUYAN.has(alt) || alt === 'reset' || alt === '') return SERBEST; }
    if (GIT_OKUYAN.has(alt)) return SERBEST;
    if (alt === 'reset' && !args.includes('--hard') && !args.includes('--merge') && !args.includes('--keep')) return SERBEST;
    return yasak(KORUMA_YASAK);
  }
  if (KOPYA.has(ad)) {
    if (args.some((x) => /^(-[a-zA-Z]*[ls]|--link|--symbolic-link|\/l|\/sl)$/i.test(x))) return yasak(KORUMA_YASAK);
    const konum = args.filter((x) => !/^-/.test(x) && !/^\/[a-z]+$/i.test(x));
    const di = args.findIndex((x) => /^-Destination$/i.test(x));
    const hedef = di >= 0 ? args[di + 1] : ad === 'robocopy' ? konum[1] : konum[konum.length - 1];
    const kaynaklar = konum.filter((x) => x !== hedef);
    if (!hedef || kor(hedef, false)) return yasak(KORUMA_YASAK);
    try {
      const h = yolNormal(hedef, baglam.dizin || KOK);
      if (fs.existsSync(h) && fs.statSync(h).isDirectory() && kaynaklar.some((k) => kor(path.join(h, path.basename(k)), false))) return yasak(KORUMA_YASAK);
    } catch { /* hedef yok */ }
    return SERBEST;
  }
  if (ARSIV.has(ad)) {
    const cikarma = ad === 'tar' ? args.some((x) => /^-?[a-zA-Z]*x/.test(x) && !x.startsWith('--') || x === '--extract' || x === '--get')
      : ad.startsWith('7z') ? ['x', 'e'].includes(args.find((x) => !x.startsWith('-'))) : false;
    if (cikarma) return yasak(KORUMA_YASAK);
    const fi = args.findIndex((x) => /^(-[a-zA-Z]*f|--file|-DestinationPath)$/i.test(x));
    if (fi >= 0 && kor(args[fi + 1], false)) return yasak(KORUMA_YASAK);
    return SERBEST;
  }
  if (YOR.has(ad)) {
    // Korunan dosya yalnızca çalıştırılan betiğin kendisi olabilir; başka bir betiğe argüman olarak verilemez
    const ilk = args.findIndex((x) => !x.startsWith('-'));
    if (args.every((x, j) => j === ilk || !kor(x, true))) return SERBEST;
    return yasak(KORUMA_YASAK);
  }
  if (ad === 'npm' || ad === 'pnpm' || ad === 'yarn' || ad === 'npx') return yasak(KORUMA_YASAK);
  return yasak(KORUMA_YASAK);
}

// ---------- Tek bölüm ----------
const SARMALAYICI = new Set(['env', 'command', 'exec', 'nohup', 'time', 'sudo', 'nice', 'builtin', 'noglob', 'then', 'do', 'else',
  'elif', 'if', 'while', 'until', '!', 'call', '.', '&', 'timeout', 'stdbuf', 'unbuffer', 'winpty', 'doas', 'chronic']);
const KABUK_PROGRAMLARI = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'fish', 'cmd', 'powershell', 'pwsh', 'wsl']);
const YORUMLAYICI = new Set(['node', 'deno', 'bun', 'tsx', 'ts-node', 'python', 'python3', 'py', 'ruby', 'perl', 'php']);

function bolumSiniflandir(sozcukler, baglam) {
  const metin = sozcukler.join(' ');
  if (GIZLI_ENV.test(metin) && AG_KOMUTU.test(metin) && !METIN_PROGRAMI.has(programAdi(sozcukler[0] || ''))) return yasak('.env dosyası hiçbir yere gönderilemez.');
  for (const [desen, neden] of ORTAM_YASAK) if (desen.test(metin)) return yasak(neden);
  const k = baglam.korumaYok ? SERBEST : korumaDenetle(sozcukler, baglam);
  if (k.karar !== 'serbest') return k;

  let i = 0;
  while (i < sozcukler.length) {
    const t = sozcukler[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(t)) {
      if (/^GIT_/i.test(t) && !GUVENLI_GIT_ENV.test(t)) return yasak('GIT_* ortam değişkenleri ayarlanamaz.');
      if (/^(PINAR_HQ|SANAL_OFIS|ONAY_)/i.test(t)) return yasak('Kapı ortam değişkenleri ayarlanamaz.');
      i++;
      continue;
    }
    const ad = programAdi(t);
    if (SARMALAYICI.has(ad)) {
      i++;
      while (i < sozcukler.length && /^-/.test(sozcukler[i])) {
        const sec = sozcukler[i];
        if (ad === 'env' && /^(-S|--split-string)$/.test(sec)) return siniflandirIc(sozcukler.slice(i + 1).join(' '), baglam);
        if (ad === 'env' && /^(-S|--split-string=)/.test(sec)) return siniflandirIc([sec.replace(/^(-S|--split-string=)/, ''), ...sozcukler.slice(i + 1)].join(' '), baglam);
        i += /^(-[nsukgCUtTIo]|--(signal|kill-after|user|group|chdir|adjustment|unset|output|error|input))$/.test(sec) ? 2 : 1;
      }
      if (ad === 'timeout' && /^\d/.test(sozcukler[i] || '')) i++;
      continue;
    }
    break;
  }
  const prog = sozcukler[i];
  if (prog === undefined) return SERBEST;
  const args = sozcukler.slice(i + 1);
  const ad = programAdi(prog);

  if (/^\$env:/i.test(prog)) return /^\$env:(GIT_|PINAR_HQ|SANAL_OFIS|ONAY_)/i.test(prog) ? yasak('GIT_* ve kapı ortam değişkenleri ayarlanamaz.') : SERBEST;
  if (dinamik(prog)) {
    return /\b(git|gh|push|curl|publish|deploy)\b/i.test(metin) ? onay('push', 'Program adı değişkenle verilmiş.') : SERBEST;
  }
  if (ad === 'cd' || ad === 'set-location' || ad === 'sl' || ad === 'pushd' || ad === 'chdir') {
    const hedef = args.find((x) => !x.startsWith('-'));
    if (hedef && !dinamik(hedef)) baglam.dizin = path.resolve(baglam.dizin || KOK, hedef.replace(/^~(?=$|[\\/])/, EV));
    return SERBEST;
  }
  if (ad === 'git' || ad.startsWith('git-')) return gitAnaliz(ad, args, baglam);
  if (ad === 'gh') return ghAnaliz(args);
  if (ad === 'onay' || (YORUMLAYICI.has(ad) && args.some((x) => /(^|[\\/])onay(\.js)?$/i.test(x)))) {
    const j = args.findIndex((x) => /(^|[\\/])onay(\.js)?$/i.test(x));
    const komut = (args[j + 1] || '').toLowerCase();
    if (komut && komut !== 'listele') return yasak('Onay kararını ve anahtar kurulumunu yalnızca yönetici yapar.');
    return SERBEST;
  }
  if (ad === 'eval' || ad === 'iex' || ad === 'invoke-expression') {
    const ic = args.join(' ');
    const r = siniflandirIc(ic, baglam);
    if (r.karar !== 'serbest') return r;
    return dinamik(ic) && /\b(git|gh|curl)\b/i.test(ic) ? onay('push', 'Değişkenli ifade çalıştırılıyor.') : SERBEST;
  }
  if (ad === 'xargs' || ad === 'parallel' || ad === 'find' || ad === 'foreach-object' || ad === '%') {
    if (args.some((x) => /^(git|gh)(\.exe)?$/i.test(programAdi(x)))) return onay('push', 'git/gh argümanları dışarıdan veriliyor.');
    const ex = args.findIndex((x) => x === '-exec' || x === '-execdir');
    if (ex >= 0) return siniflandirIc(args.slice(ex + 1).filter((x) => x !== '{}' && x !== ';' && x !== '+').join(' '), baglam);
    return SERBEST;
  }
  if (ad === 'start' || ad === 'start-process' || ad === 'saps') {
    const fp = args.findIndex((x) => /^-(FilePath|Fi\w*)$/i.test(x));
    const hedefProg = fp >= 0 ? args[fp + 1] : args.find((x) => !x.startsWith('-') && !x.startsWith('/'));
    const al = args.findIndex((x) => /^-(ArgumentList|Arg\w*|Ar)$/i.test(x));
    const ek = al >= 0 ? args.slice(al + 1).filter((x) => !x.startsWith('-')).join(' ').replace(/,/g, ' ') : args.slice(args.indexOf(hedefProg) + 1).join(' ');
    return hedefProg ? siniflandirIc(`${hedefProg} ${ek}`, baglam) : SERBEST;
  }
  if (KABUK_PROGRAMLARI.has(ad)) {
    const ci = args.findIndex((x) => /^(-c|-Command|-Comm\w*|\/c|\/k|-lc|-ic|--command|-e|-ec)$/i.test(x));
    if (ci >= 0) {
      if (/^-(e|ec)$/i.test(args[ci]) && ['powershell', 'pwsh'].includes(ad)) return yasak('Kodlanmış PowerShell komutu çalıştırılamaz.');
      return siniflandirIc(args.slice(ci + 1).join(' '), { ...baglam, ps: ['powershell', 'pwsh'].includes(ad) });
    }
    const fi = args.findIndex((x) => /^-(File|f)$/i.test(x));
    const dosya = fi >= 0 ? args[fi + 1] : args.find((x) => !x.startsWith('-') && !x.startsWith('/'));
    return dosya ? betikTara(dosya, baglam) : SERBEST;
  }
  if (YORUMLAYICI.has(ad)) {
    let r = SERBEST;
    for (let j = 0; j < args.length; j++) {
      const x = args[j];
      if (/^(-e|--eval|-p|--print|-c)$/.test(x)) { r = birlestir(r, icerikTara(args.slice(j + 1).join(' '), ad.startsWith('py') ? '.py' : '.js', baglam)); break; }
      if (/^(--import|-r|--require|--loader|--experimental-loader)$/.test(x)) { r = birlestir(r, betikTara(args[j + 1] || '', baglam)); j++; continue; }
      if (/^--(import|require|loader)=/.test(x)) { r = birlestir(r, betikTara(x.split('=')[1], baglam)); continue; }
      if (x.startsWith('-')) continue;
      r = birlestir(r, betikTara(x, baglam));
      break;
    }
    return r;
  }
  if (['npm', 'pnpm', 'yarn', 'bun', 'npx', 'pnpx', 'bunx'].includes(ad)) {
    const ci = args.findIndex((x) => /^(-c|--call)$/.test(x));
    if (ci >= 0) return siniflandirIc(args.slice(ci + 1).join(' '), baglam);
    const cs = args.find((x) => /^--call=/.test(x));
    if (cs) return siniflandirIc(cs.slice(7), baglam);
  }
  if (['npm', 'pnpm', 'yarn', 'bun'].includes(ad)) {
    const alt = (args.find((x) => !x.startsWith('-')) || '').toLowerCase();
    let adlar = [];
    if (['run', 'run-script', 'rum', 'urn'].includes(alt)) adlar = [args[args.indexOf(alt) + 1]].filter(Boolean);
    else if (['test', 't', 'tst', 'start', 'stop', 'restart'].includes(alt)) adlar = [alt === 't' || alt === 'tst' ? 'test' : alt];
    else if (['install', 'i', 'ci', 'add', ''].includes(alt)) adlar = ['install', 'prepare'];
    else if (ad === 'yarn' && alt) adlar = [alt];
    let r = SERBEST;
    for (const b of paketBetikleri(baglam, adlar)) {
      r = birlestir(r, siniflandirIc(b, { ...baglam, ps: false }));
      if (r.karar === 'yasak') return r;
    }
    if (r.karar === 'onay' && r.tur === 'push') return yasak('Push npm betiği içinden yapılamaz; onaylı "git push <uzak> <dal>" komutunu doğrudan çalıştırın.');
    return r;
  }
  if (['claude', 'codex', 'aider', 'gemini', 'cursor-agent', 'opencode', 'goose'].includes(ad)) {
    if (ad === 'claude' && args.every((x) => /^(--version|-v|--help|-h|doctor)$/.test(x))) return SERBEST;
    return yasak('Başka bir ajan oturumu onay kapısının dışında çalışır; başlatılamaz.');
  }
  if (ad === 'security' && args.some((x) => /^find-(generic|internet)-password$/.test(x))) return yasak('Parola kasası okunamaz.');
  return SERBEST;
}

// ---------- Komut ----------
const HEREDOC_YURUTEN = /^(sh|bash|zsh|dash|ksh|fish|pwsh|powershell|cmd|node|deno|bun|python3?|py|ruby|perl|php|eval|xargs|source|\.)$/;
function heredocAyikla(k, baglam, icKomut) {
  const satirlar = k.split('\n');
  const cikti = [];
  for (let i = 0; i < satirlar.length; i++) {
    const satir = satirlar[i];
    const m = satir.match(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/);
    const ps = satir.match(/@(['"])\s*$/);
    if (!m && !ps) { cikti.push(satir); continue; }
    const bitis = m ? new RegExp(`^\\s*${m[2]}\\s*$`) : new RegExp(`^${ps[1]}@`);
    let j = i + 1;
    while (j < satirlar.length && !bitis.test(satirlar[j])) j++;
    const govde = satirlar.slice(i + 1, j).join('\n');
    const once = satir.slice(0, m ? m.index : ps.index);
    const prog = path.basename((once.trim().split(/\s+/).filter((x) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(x))[0] || '').replace(/\\/g, '/')).toLowerCase().replace(/\.exe$/, '');
    if (HEREDOC_YURUTEN.test(prog) || /\|\s*(sh|bash|pwsh|powershell|iex|invoke-expression|python3?|node)\b/i.test(satir + (satirlar[j] || ''))) icKomut(govde);
    cikti.push(satir.replace(m ? m[0] : ps[0], ' ') + (j < satirlar.length ? ' ' + satirlar[j].replace(bitis, '') : ''));
    i = j;
  }
  return cikti.join('\n');
}

function siniflandirIc(komut, baglam = {}) {
  const ps = !!baglam.ps;
  const k = String(komut ?? '');
  if (!k.trim()) return SERBEST;
  baglam.derinlik = (baglam.derinlik || 0) + 1;
  if (baglam.derinlik > 8) return yasak('Komut çok derin iç içe; denetlenemiyor.');
  let sonuc = SERBEST;
  let bolumSayisi = 0;
  for (const ic of icKomutlar(k, ps)) {
    sonuc = birlestir(sonuc, siniflandirIc(ic, baglam));
    bolumSayisi++;
  }
  const bolumler = ayir(heredocAyikla(k, baglam, (ic) => { sonuc = birlestir(sonuc, siniflandirIc(ic, baglam)); bolumSayisi++; }), ps);
  for (const s of bolumler) {
    sonuc = birlestir(sonuc, bolumSiniflandir(s, baglam));
    if (sonuc.karar === 'yasak') { baglam.derinlik--; return sonuc; }
  }
  bolumSayisi += bolumler.length;
  // Regex kuralları (deploy, e-posta, paylaşım) her bölümün temizlenmiş metnine uygulanır
  if (sonuc.karar === 'serbest') {
    for (const s of bolumler) {
      if (METIN_PROGRAMI.has(programAdi(s.find((x) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(x)) || ''))) continue;
      const metin = s.join(' ');
      for (const [tur, desen] of KURALLAR) if (desen.test(metin)) { sonuc = onay(tur); break; }
      if (sonuc.karar === 'serbest' && !YEREL_ADRES.test(metin) && VERI_GONDEREN.some((d) => d.test(metin))) sonuc = onay('paylasim');
      if (sonuc.karar !== 'serbest') break;
    }
  }
  baglam.bolumSayisi = (baglam.bolumSayisi || 0) + bolumSayisi;
  baglam.derinlik--;
  return sonuc;
}

// Dönüş: { karar: 'serbest' } | { karar: 'yasak', neden } | { karar: 'onay', tur, neden? }
export function siniflandir(komut, secenek = {}) {
  const k = String(komut ?? '');
  const ps = secenek.arac === 'PowerShell';

  const baglam = { ps, dizin: secenek.cwd || KOK };
  let sonuc;
  try {
    sonuc = siniflandirIc(k, baglam);
  } catch (e) {
    return yasak(`Komut denetlenemedi (${e.message}).`);
  }
  // Onay gerektiren işlem tek başına çalıştırılmalı: zincir, boru ya da alt komut içinde onay başka işi de geçirmesin
  if (sonuc.karar === 'onay' && (baglam.bolumSayisi || 0) > 1) {
    return yasak(`${turAdi(sonuc.tur)} tek başına çalıştırılmalı (zincir, boru ya da alt komut olmadan).`);
  }
  return sonuc;
}

export { BETIK_UZANTI };
