import { z } from 'zod';
import { oku } from '../depo.js';
import { guvenli, kisaZaman } from '../yardimci.js';

export function kaydet(server) {
  server.registerTool(
    'gorevleri_listele',
    {
      title: 'Görevleri listele',
      description: 'Aktif ve tamamlanan görevleri listeler. Tüm ajanların kayıtları herkese açıktır.',
      inputSchema: {
        durum: z.enum(['aktif', 'tamamlandı', 'iptal', 'hepsi']).default('hepsi'),
        ajan: z.string().trim().min(1).max(40).optional().describe('Yalnızca bu ajanın görevleri'),
        limit: z.number().int().min(1).max(100).default(20),
      },
    },
    guvenli(({ durum, ajan, limit }) => {
      const { gorevler } = oku('gorevler');
      const secilen = gorevler
        .filter((g) => (durum === 'hepsi' || g.durum === durum) && (!ajan || g.ajan === ajan))
        .reverse();
      if (!secilen.length) return 'Eşleşen görev yok.';

      const aktif = secilen.filter((g) => g.durum === 'aktif').length;
      const biten = secilen.filter((g) => g.durum === 'tamamlandı').length;
      const satirlar = secilen.slice(0, limit).map((g) => {
        const zaman = g.bitis ? `${kisaZaman(g.olusturma)} → ${kisaZaman(g.bitis)}` : kisaZaman(g.olusturma);
        const sonuc = g.sonuc ? ` | sonuç: ${g.sonuc}` : '';
        return `- ${g.id} [${g.durum}] ${g.ajan}: ${g.baslik} (${g.oncelik}, ${zaman})${sonuc}`;
      });
      const fazlasi = secilen.length > limit ? `\n… ${secilen.length - limit} görev daha var.` : '';
      return `${secilen.length} görev (${aktif} aktif, ${biten} tamamlandı):\n${satirlar.join('\n')}${fazlasi}`;
    }),
  );
}
