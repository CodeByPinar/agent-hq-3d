import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { z } from 'zod';
import { mutlakYol, gizliDosyaMi } from '../yollar.js';
import { OfisHatasi, guvenli } from '../yardimci.js';

const calistir = promisify(execFile);
const BOYUT_SINIRI = 1024 * 1024;
const BULGU_SINIRI = 25;
const JS_UZANTILARI = new Set(['.js', '.mjs', '.cjs']);
const ONEM_SIRASI = { yüksek: 0, orta: 1, düşük: 2 };

// [önem, desen, açıklama] — satır bazlı sezgisel kurallar
const KURALLAR = [
  ['yüksek', /(api[_-]?key|secret|token|passw(or)?d|sifre|parola)\w*\s*[:=]\s*['"`][^'"`\s]{8,}['"`]/i, 'Olası gömülü anahtar/şifre (.env\'e taşı)'],
  ['yüksek', /\b(sk|pk|ghp|gho|xox[bap])[-_][A-Za-z0-9_-]{16,}/, 'Anahtar biçimine benzeyen değer'],
  ['yüksek', /\beval\s*\(|new\s+Function\s*\(/, 'eval / new Function kullanımı'],
  ['orta', /catch\s*(\([^)]*\))?\s*\{\s*\}/, 'Boş catch bloğu (hata yutuluyor)'],
  ['orta', /child_process|\bexec(Sync)?\s*\(/, 'Kabuk komutu çalıştırma; girdiyi doğrula'],
  ['orta', /[^=!<>]==[^=]|!=[^=]/, 'Gevşek karşılaştırma (== / !=)'],
  ['düşük', /^\s*var\s+\w/, 'var yerine let/const kullan'],
  ['düşük', /\bconsole\.log\s*\(/, 'console.log kalmış'],
  ['düşük', /\b(TODO|FIXME|HACK|XXX)\b/, 'Tamamlanmamış not (TODO/FIXME)'],
  ['düşük', /\bdebugger\b\s*;?\s*$/, 'debugger ifadesi kalmış'],
];

async function sozdizimiDenetle(dosya) {
  try {
    await calistir(process.execPath, ['--check', dosya], { timeout: 15000, windowsHide: true });
    return null;
  } catch (e) {
    const cikti = String(e.stderr || e.message);
    const satirNo = cikti.match(/:(\d+)\s*$/m)?.[1];
    const mesaj = cikti.split('\n').find((s) => /Error/.test(s))?.trim() || 'Sözdizimi hatası';
    return { onem: 'yüksek', satir: satirNo ? Number(satirNo) : 0, mesaj: `Sözdizimi: ${mesaj}` };
  }
}

// Kaba sezgi: "function" ya da ok fonksiyonu ile açılan bloğun süslü parantez dengesini izler.
function uzunFonksiyonlar(satirlar, esik = 80) {
  const bulgular = [];
  const yigin = [];
  let derinlik = 0;
  satirlar.forEach((s, i) => {
    const baslangic = /\bfunction\b|=>\s*\{\s*$/.test(s);
    for (const c of s) {
      if (c === '{') {
        derinlik++;
        if (baslangic && !yigin.some((y) => y.satir === i + 1)) yigin.push({ satir: i + 1, derinlik });
      } else if (c === '}') {
        const son = yigin[yigin.length - 1];
        if (son && son.derinlik === derinlik) {
          yigin.pop();
          const uzunluk = i + 1 - son.satir + 1;
          if (uzunluk > esik) {
            bulgular.push({ onem: 'orta', satir: son.satir, mesaj: `Uzun fonksiyon (${uzunluk} satır); bölmeyi düşün` });
          }
        }
        derinlik--;
      }
    }
  });
  return bulgular;
}

export function kaydet(server) {
  server.registerTool(
    'kod_incele',
    {
      title: 'Kod inceleme',
      description: 'Tek bir kod dosyasını salt-okunur inceler: sözdizimi (JS), olası hatalar, güvenlik ve kalite bulguları.',
      inputSchema: {
        dosya: z.string().trim().min(1).max(500).describe('İncelenecek dosyanın yolu'),
      },
    },
    guvenli(async ({ dosya }) => {
      const yol = mutlakYol(dosya);
      if (gizliDosyaMi(yol)) throw new OfisHatasi('.env dosyası incelenmez.');
      if (!fs.existsSync(yol) || !fs.statSync(yol).isFile()) throw new OfisHatasi(`Dosya bulunamadı: ${dosya}`);
      const boyut = fs.statSync(yol).size;
      if (boyut > BOYUT_SINIRI) throw new OfisHatasi('Dosya 1 MB sınırını aşıyor.');
      const icerik = fs.readFileSync(yol, 'utf8');
      if (icerik.includes('\u0000')) throw new OfisHatasi('İkili dosya incelenemez.');

      const satirlar = icerik.split(/\r?\n/);
      const uzanti = path.extname(yol).toLowerCase();
      const bulgular = [];

      if (JS_UZANTILARI.has(uzanti)) {
        const sozdizimi = await sozdizimiDenetle(yol);
        if (sozdizimi) bulgular.push(sozdizimi);
      }

      let uzunSatir = 0;
      satirlar.forEach((s, i) => {
        if (s.length > 120) uzunSatir++;
        for (const [onem, desen, mesaj] of KURALLAR) {
          if (desen.test(s)) bulgular.push({ onem, satir: i + 1, mesaj });
        }
      });
      bulgular.push(...uzunFonksiyonlar(satirlar));
      if (uzunSatir) bulgular.push({ onem: 'düşük', satir: 0, mesaj: `${uzunSatir} satır 120 karakterden uzun` });
      if (satirlar.length > 500) {
        bulgular.push({ onem: 'orta', satir: 0, mesaj: `Dosya büyük (${satirlar.length} satır); modüllere bölmeyi düşün` });
      }

      const baslik = `${path.basename(yol)}: ${satirlar.length} satır`;
      if (!bulgular.length) return `${baslik}. Bulgu yok.`;

      bulgular.sort((a, b) => ONEM_SIRASI[a.onem] - ONEM_SIRASI[b.onem] || a.satir - b.satir);
      const say = (o) => bulgular.filter((b) => b.onem === o).length;
      const liste = bulgular
        .slice(0, BULGU_SINIRI)
        .map((b) => `- [${b.onem}]${b.satir ? ` satır ${b.satir}:` : ''} ${b.mesaj}`);
      const fazlasi = bulgular.length > BULGU_SINIRI ? `\n… ${bulgular.length - BULGU_SINIRI} bulgu daha var.` : '';
      return (
        `${baslik}, ${bulgular.length} bulgu (${say('yüksek')} yüksek, ${say('orta')} orta, ${say('düşük')} düşük):\n` +
        `${liste.join('\n')}${fazlasi}\nNot: Sezgisel taramadır; yanlış alarm içerebilir.`
      );
    }),
  );
}
