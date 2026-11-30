import { z } from 'zod';
import { TURLER, onayIste, onaylariGetir, onayGorunumu } from '../onaylar.js';
import { turAdi } from '../dis-islem.js';
import { OfisHatasi, guvenli, kisaZaman } from '../yardimci.js';

const satir = (o) => `- ${o.id} [${o.durum}] ${turAdi(o.tur)}: ${o.ozet}${o.komut ? ` | komut: ${o.komut}` : ''} (${kisaZaman(o.istek_zamani)})`;

export function kaydet(server) {
  server.registerTool(
    'onay_iste',
    {
      title: 'Yönetici onayı iste',
      description:
        'Push, deploy, e-posta ve dış paylaşım öncesinde yönetici onayı ister ya da onay durumunu sorgular. ' +
        'Bu araç onay VEREMEZ; kararı yalnızca yönetici terminalden "node onay.js onayla <id>" ile, parolasını girerek verir. ' +
        'push ve deploy için çalıştırılacak tam komut (komut) zorunludur; onay yalnızca o komut için, tek sefer geçerlidir. ' +
        'Push komutu "git push [-u] <uzak> <dal>" biçiminde olmalı; onay o andaki hedef adrese ve commit\'e bağlanır.',
      inputSchema: {
        islem: z.enum(['iste', 'durum']).default('iste'),
        tur: z.enum(TURLER).optional().describe('iste için zorunlu: push | deploy | eposta | paylasim'),
        ozet: z.string().trim().min(5).max(200).optional().describe('iste için zorunlu: ne yapılacağının tek cümlelik özeti'),
        komut: z.string().trim().min(3).max(500).optional().describe('Çalıştırılacak tam kabuk komutu (push ve deploy için zorunlu), ör. "git push -u origin main"'),
        detay: z.string().trim().max(4000).optional().describe('Gönderilecek içerik, hedef vb.'),
        isteyen: z.string().trim().min(1).max(40).default('asistan').describe('Onayı isteyen ajan'),
        id: z.string().trim().regex(/^O-\d+$/i, 'Örn. O-0001').optional().describe('durum sorgusu için onay kimliği'),
      },
    },
    guvenli(({ islem, tur, ozet, komut, detay, isteyen, id }) => {
      if (islem === 'durum') {
        const hepsi = onaylariGetir().map(onayGorunumu);
        if (id) {
          const kayit = hepsi.find((o) => o.id.toLowerCase() === id.toLowerCase());
          if (!kayit) throw new OfisHatasi(`${id} kimlikli onay kaydı yok.`);
          return satir(kayit).slice(2) + (kayit.not ? ` | not: ${kayit.not}` : '');
        }
        const bekleyen = hepsi.filter((o) => o.durum === 'bekliyor');
        const hazir = hepsi.filter((o) => o.durum === 'onaylandı');
        if (!bekleyen.length && !hazir.length) return 'Bekleyen ya da kullanılmamış onay yok.';
        return `${bekleyen.length} bekleyen, ${hazir.length} kullanılmamış onay:\n${[...bekleyen, ...hazir].map(satir).join('\n')}`;
      }

      if (!tur || !ozet) throw new OfisHatasi('Onay istemek için "tur" ve "ozet" zorunludur.');
      const kayit = onayIste({ tur, ozet, detay: detay ?? null, komut: komut ?? null, isteyen });
      return (
        `Onay istendi: ${kayit.id} (${turAdi(tur)}) — durum: bekliyor.` +
        (kayit.komut ? ` Komut: ${kayit.komut}.` : '') +
        (kayit.hedef ? ` Hedef: ${kayit.hedef}, commit ${kayit.sha.slice(0, 7)}.` : '') +
        ` İşlem onaylanana dek engelli. Yönetici terminalden karar verir: node onay.js onayla ${kayit.id}`
      );
    }),
  );
}
