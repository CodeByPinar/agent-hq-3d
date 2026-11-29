import { z } from 'zod';
import { oku } from '../depo.js';
import { durumOzeti } from '../ajan-durum.js';
import { mesaiBaslat, mesaiBitir } from '../mesai.js';
import { guvenli, kisaZaman } from '../yardimci.js';
import { takvimAyari, istanbulSimdi } from '../mesai-takvimi.js';

export function kaydet(server) {
  server.registerTool(
    'mesai_yonet',
    {
      title: 'Mesai yönetimi',
      description: 'Ofis mesaisini başlatır, bitirir ya da durumunu gösterir.',
      inputSchema: {
        islem: z.enum(['baslat', 'bitir', 'durum']).describe('baslat | bitir | durum'),
      },
    },
    guvenli(({ islem }) => {
      const ofis = oku('ofis');

      if (islem === 'durum') {
        const zaman = ofis.mesai === 'açık' ? ` (başlangıç: ${kisaZaman(ofis.baslangic)})` : '';
        const t = takvimAyari();
        const takvim = t.otomatik ? ` Takvim: her gün ${t.baslangic}–${t.bitis} (İstanbul saati ${istanbulSimdi().saat}).` : '';
        return `Mesai ${ofis.mesai}${zaman}. ${durumOzeti()}.${takvim}`;
      }

      if (islem === 'baslat') {
        mesaiBaslat();
        return `Mesai başladı. ${durumOzeti()}.`;
      }

      const aktif = mesaiBitir();
      const uyari = aktif ? ` Uyarı: ${aktif} görev hâlâ aktif.` : '';
      return `Mesai bitti. ${durumOzeti()}.${uyari}`;
    }),
  );
}
