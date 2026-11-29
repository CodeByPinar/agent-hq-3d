import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { KOK, YEDEK_DIR, mutlakYol, kokIcindeMi, gizliDosyaMi } from '../yollar.js';
import { OfisHatasi, guvenli, tarihDamgasi } from '../yardimci.js';

export function kaydet(server) {
  server.registerTool(
    'yedek_al',
    {
      title: 'Yedek al',
      description:
        'Bir dosyayı değiştirmeden ya da silmeden önce yedek/ klasörüne tarihli kopyasını alır (yedek/<ad>.<YYYYMMDD-HHMM>).',
      inputSchema: {
        dosya: z.string().trim().min(1).max(500).describe('Proje köküne göre ya da mutlak dosya yolu'),
      },
    },
    guvenli(({ dosya }) => {
      const kaynak = mutlakYol(dosya);
      if (!kokIcindeMi(kaynak)) throw new OfisHatasi('Yalnızca proje klasörü içindeki dosyalar yedeklenir.');
      if (gizliDosyaMi(kaynak)) throw new OfisHatasi('.env dosyası yedeklenmez (anahtarlar kopyalanmaz).');
      if (!fs.existsSync(kaynak)) throw new OfisHatasi(`Dosya bulunamadı: ${dosya}`);
      if (!fs.statSync(kaynak).isFile()) throw new OfisHatasi('Yalnızca dosyalar yedeklenir, klasör değil.');

      fs.mkdirSync(YEDEK_DIR, { recursive: true });
      const taban = `${path.basename(kaynak)}.${tarihDamgasi()}`;
      let hedef = path.join(YEDEK_DIR, taban);
      for (let n = 2; fs.existsSync(hedef); n++) hedef = path.join(YEDEK_DIR, `${taban}-${n}`);
      fs.copyFileSync(kaynak, hedef, fs.constants.COPYFILE_EXCL);
      return `Yedek alındı: ${path.relative(KOK, hedef).replaceAll('\\', '/')}`;
    }),
  );
}
