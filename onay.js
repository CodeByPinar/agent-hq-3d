#!/usr/bin/env node
// Yönetici onay aracı. MCP üzerinden erişilemez; ajanların çalıştırması onay kapısınca engellenir.
//   node onay.js kur [--yenile]     İmza anahtarını oluşturur (parolanız sorulur; bir kez yapılır)
//   node onay.js listele            Bekleyen onayları ve son kararları gösterir
//   node onay.js onayla <id>        Kaydı gösterir, parolanızı sorar ve kararı imzalar
//   node onay.js reddet <id> [not]  Kaydı reddeder
// Onay ancak parolanızla açılan özel anahtarla imzalanırsa geçerlidir; parola hiçbir dosyaya yazılmaz.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { hazirla } from './src/depo.js';
import { onaylariGetir, kararVer, kayitBul, onayGorunumu } from './src/onaylar.js';
import { turAdi } from './src/dis-islem.js';
import { kisaZaman } from './src/yardimci.js';
import { ACIK_ANAHTAR, OZEL_ANAHTAR, ANAHTAR_DIZINI, goster, imzaDurumu } from './hooks/kapi-ortak.mjs';

const satir = (o) =>
  `${goster(o.id)}  [${goster(o.durum)}]  ${turAdi(o.tur)}  —  ${goster(o.ozet)}  (isteyen: ${goster(o.isteyen)}, ${kisaZaman(o.istek_zamani)})`;

// Parola: ONAY_PAROLA ortam değişkeni (yalnızca testler ve otomasyon için), yoksa terminalden gizli giriş.
async function parolaSor(soru) {
  if (process.env.ONAY_PAROLA) return process.env.ONAY_PAROLA;
  if (!process.stdin.isTTY) {
    let veri = '';
    for await (const p of process.stdin) veri += p;
    return veri.split(/\r?\n/)[0];
  }
  process.stdout.write(soru);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding('utf8');
  return new Promise((coz) => {
    let parola = '';
    const dinle = (parca) => {
      for (const c of parca) {
        if (c === '\r' || c === '\n') {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdin.off('data', dinle);
          process.stdout.write('\n');
          coz(parola);
          return;
        }
        if (c === '\u0003') { process.stdout.write('\n'); process.exit(130); }
        if (c === '\u007f' || c === '\b') parola = parola.slice(0, -1);
        else parola += c;
      }
    };
    process.stdin.on('data', dinle);
  });
}

function kaydiGoster(o) {
  console.log(`  ${satir(o)}`);
  if (o.komut) console.log(`      Komut : ${goster(o.komut)}`);
  if (o.hedef) console.log(`      Hedef : ${goster(o.hedef)}`);
  if (o.sha) console.log(`      Commit: ${goster(o.sha)}`);
  if (o.detay) console.log(`      Detay : ${goster(o.detay)}`);
}

async function kur(yenile) {
  if (fs.existsSync(OZEL_ANAHTAR) && !yenile) {
    throw new Error(`İmza anahtarı zaten var (${ANAHTAR_DIZINI}). Yenilemek için: node onay.js kur --yenile (eski onaylar geçersiz olur).`);
  }
  const p1 = await parolaSor('Yeni onay parolası (en az 8 karakter): ');
  if (p1.length < 8) throw new Error('Parola en az 8 karakter olmalı.');
  const p2 = process.env.ONAY_PAROLA ? p1 : await parolaSor('Parolayı tekrar yazın: ');
  if (p1 !== p2) throw new Error('Parolalar uyuşmuyor.');
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem', cipher: 'aes-256-cbc', passphrase: p1 },
  });
  fs.mkdirSync(ANAHTAR_DIZINI, { recursive: true });
  fs.writeFileSync(OZEL_ANAHTAR, privateKey, { mode: 0o600 });
  fs.writeFileSync(ACIK_ANAHTAR, publicKey, { mode: 0o644 });
  console.log(`İmza anahtarı oluşturuldu: ${ANAHTAR_DIZINI}\nÖzel anahtar parolanızla şifreli. Parolayı kimseyle ve hiçbir ajanla paylaşmayın.`);
}

async function imzalayici() {
  if (!fs.existsSync(OZEL_ANAHTAR)) throw new Error('İmza anahtarı yok. Önce bir kez: node onay.js kur');
  const parola = await parolaSor('Onay parolanız: ');
  let anahtar;
  try {
    anahtar = crypto.createPrivateKey({ key: fs.readFileSync(OZEL_ANAHTAR, 'utf8'), format: 'pem', passphrase: parola });
  } catch {
    throw new Error('Parola yanlış ya da anahtar bozuk.');
  }
  return (veri) => crypto.sign(null, veri, anahtar).toString('base64');
}

const [komut, id, ...kalan] = process.argv.slice(2);

try {
  hazirla();
  if (komut === 'kur') {
    await kur(id === '--yenile');
  } else if (!komut || komut === 'listele') {
    const hepsi = onaylariGetir();
    const bekleyen = hepsi.filter((o) => o.durum === 'bekliyor');
    console.log(bekleyen.length ? `Bekleyen onaylar (${bekleyen.length}):` : 'Bekleyen onay yok.');
    for (const o of bekleyen) kaydiGoster(o);
    const son = hepsi.filter((o) => o.durum !== 'bekliyor').slice(-5).map(onayGorunumu);
    if (son.length) {
      console.log('Son kararlar:');
      for (const o of son) console.log(`  ${satir(o)}`);
    }
    if (!fs.existsSync(ACIK_ANAHTAR)) console.log('\nUyarı: imza anahtarı kurulmamış. Onay verebilmek için bir kez: node onay.js kur');
  } else if (komut === 'onayla' || komut === 'reddet') {
    if (!id) throw new Error(`Kullanım: node onay.js ${komut} <id>`);
    const kayit = kayitBul(id);
    if (kayit.durum !== 'bekliyor') throw new Error(`${kayit.id} zaten "${kayit.durum}" durumunda.`);
    console.log(komut === 'onayla' ? 'Onaylanacak kayıt:' : 'Reddedilecek kayıt:');
    kaydiGoster(kayit);
    const gecerlilikDk = Math.min(Math.max(Number(process.env.ONAY_GECERLILIK_DK) || 30, 0.001), 240);
    if (komut === 'onayla') {
      const imzala = await imzalayici();
      const k = kararVer(kayit, 'onaylandı', { gecerlilikDk, imzala });
      if (imzaDurumu(k) !== 'geçerli') throw new Error('İmza doğrulanamadı; anahtar dosyaları tutarsız olabilir.');
      console.log(`${k.id} onaylandı ve imzalandı: ${turAdi(k.tur)}. Tek kullanımlık, yalnızca bu komut için, ${gecerlilikDk} dk geçerli.`);
    } else {
      kararVer(kayit, 'reddedildi', { not: kalan.join(' ') || null, gecerlilikDk });
      console.log(`${kayit.id} reddedildi.`);
    }
  } else {
    throw new Error('Kullanım: node onay.js kur | listele | onayla <id> | reddet <id> [not]');
  }
} catch (e) {
  console.error(`HATA: ${e.message}`);
  process.exit(1);
}
