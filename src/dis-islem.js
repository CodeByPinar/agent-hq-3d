// Kabuk komutlarını sınıflandırır: serbest, onay gerektiren dış işlem ya da tümden yasak.
// Kaba ama temkinli: şüpheli durumda engelleme tarafında kalır.

const AG_KOMUTU = /\b(curl|wget|Invoke-WebRequest|Invoke-RestMethod|iwr|irm|scp|rsync|sftp|ftp|Send-MailMessage|nc|ncat)\b/i;
const GIZLI_ENV = /(^|[\s/\\"'=:])\.env(?!\.example)(\.[\w-]+)?(?=$|[\s"';|&)])/i;
const SALT_OKUMA = /^\s*(cat|type|Get-Content|gc|head|tail|less|more)\s+[^|;&<>]+$/i;
const YEREL_ADRES = /\b(localhost|127\.0\.0\.1|\[::1\])/i;

const KURALLAR = [
  ['eposta', /\b(Send-MailMessage|sendmail|mailx|mutt|swaks|msmtp|nodemailer)\b/i],
  ['eposta', /\bmail\s+-s\b/i],
  ['eposta', /\bsmtps?:\/\//i],

  ['push', /\bgit\s+(?:-\S+(?:\s+\S+)?\s+)*push\b/i],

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
  ['deploy', /\bgh\s+(release\s+(create|upload)|workflow\s+run)\b/i],
  ['deploy', /\b(scp|rsync|sftp)\b[^|;&]*\S+@?\S*:\S*/i],
  ['deploy', /\baws\s+s3\s+(cp|sync|mv)\b/i],
  ['deploy', /\bgcloud\s+\S*\s*deploy\b/i],

  ['paylasim', /\bgh\s+(gist\s+create|pr\s+(create|comment|merge|review)|issue\s+(create|comment))\b/i],
  ['paylasim', /\bgh\s+api\b[^|;&]*(-X\s*(POST|PUT|PATCH|DELETE)|--method\s+(POST|PUT|PATCH|DELETE)|\s-f\b|\s-F\b|--field\b|--raw-field\b|--input\b)/i],
];

const VERI_GONDEREN = [
  /\bcurl(\.exe)?\b[^|;&]*\s(-X\s*(POST|PUT|PATCH|DELETE)|--request\s+(POST|PUT|PATCH|DELETE)|-d\b|--data\S*|-F\b|--form\S*|-T\b|--upload-file\b|--json\b)/i,
  /\bwget\b[^|;&]*--(post-data|post-file|method=(POST|PUT|PATCH|DELETE))/i,
  /\b(Invoke-RestMethod|Invoke-WebRequest|iwr|irm)\b[^|;]*-(Method\s+['"]?(Post|Put|Patch|Delete)|Body|InFile|Form)\b/i,
];

const TUR_ADLARI = { push: 'git push', deploy: 'deploy/yayın', eposta: 'e-posta', paylasim: 'dış paylaşım' };
export const turAdi = (tur) => TUR_ADLARI[tur] || tur;

// Dönüş: { karar: 'serbest' } | { karar: 'yasak', neden } | { karar: 'onay', tur }
export function siniflandir(komut) {
  const k = String(komut || '');

  const satirIciKod = /\bnode(\.exe)?\b[^|;&]*\s(-e|--eval|-p|--print)\b[^|;&]*(onaylar|kararVer|onay\.js)/i;
  if (/\bonay\.js\b[^|;&]*\b(onayla|reddet)\b/i.test(k) || satirIciKod.test(k)) {
    return { karar: 'yasak', neden: 'Onay kararını yalnızca yönetici verir.' };
  }
  if (/approvals\.json/i.test(k) && !SALT_OKUMA.test(k)) {
    return { karar: 'yasak', neden: 'Onay kayıtları elle değiştirilemez; kararı yalnızca yönetici verir.' };
  }
  if (GIZLI_ENV.test(k)) {
    if (/\bgit\s+(?:-\S+(?:\s+\S+)?\s+)*add\b/i.test(k)) {
      return { karar: 'yasak', neden: '.env dosyası Git\'e eklenemez.' };
    }
    if (AG_KOMUTU.test(k)) {
      return { karar: 'yasak', neden: '.env dosyası hiçbir yere gönderilemez.' };
    }
  }

  for (const [tur, desen] of KURALLAR) {
    if (desen.test(k)) return { karar: 'onay', tur };
  }
  if (!YEREL_ADRES.test(k) && VERI_GONDEREN.some((d) => d.test(k))) {
    return { karar: 'onay', tur: 'paylasim' };
  }
  return { karar: 'serbest' };
}
