import { z } from 'zod';
import { MESAJ_TURLERI, TOPLANTI_ODASI, YONETICI, mesajGonder, aramaBaslat, aramaBitir, toplantiBaslat, toplantiBitir, gecmis } from '../iletisim.js';
import { OfisHatasi, guvenli, kisaZaman } from '../yardimci.js';

const kisi = z.string().trim().min(1).max(40);

export function kaydet(server) {
  server.registerTool(
    'mesaj_gonder',
    {
      title: 'Mesaj gönder',
      description: `Bir ajandan diğerine (ya da "${YONETICI}" ile yöneticiye) mesaj gönderir; görev koordinasyonu için kullanılır. Alıcının ekranında bildirim belirir, kayıt geçmişe eklenir.`,
      inputSchema: {
        gonderen: kisi.describe(`Gönderen ajan kimliği ya da "${YONETICI}"`),
        alici: kisi.describe(`Alıcı ajan kimliği ya da "${YONETICI}"`),
        metin: z.string().trim().min(1).max(500),
        tur: z.enum(MESAJ_TURLERI).default('mesaj'),
      },
    },
    guvenli((girdi) => {
      const m = mesajGonder(girdi);
      return `${m.id} gönderildi: ${m.gonderen} → ${m.alici}.`;
    }),
  );

  server.registerTool(
    'arama_yonet',
    {
      title: 'Telefon araması',
      description: 'İki ajan arasında telefon araması başlatır ya da bitirir. Arama sürerken iki ajan da telefonda görünür; süre geçmişe kaydedilir.',
      inputSchema: {
        islem: z.enum(['baslat', 'bitir']),
        arayan: kisi.optional().describe('baslat için zorunlu'),
        aranan: kisi.optional().describe('baslat için zorunlu'),
        konu: z.string().trim().max(200).optional(),
        id: kisi.optional().describe('bitir için: arama kimliği (A-0001) ya da taraflardan birinin kimliği'),
      },
    },
    guvenli(({ islem, arayan, aranan, konu, id }) => {
      if (islem === 'baslat') {
        if (!arayan || !aranan) throw new OfisHatasi('Arama başlatmak için "arayan" ve "aranan" zorunludur.');
        const a = aramaBaslat({ arayan, aranan, konu: konu ?? null });
        return `${a.id} başladı: ${a.arayan} → ${a.aranan}${a.konu ? ` (${a.konu})` : ''}. Bitirmek için: arama_yonet bitir ${a.id}`;
      }
      if (!id) throw new OfisHatasi('Aramayı bitirmek için "id" zorunludur.');
      const a = aramaBitir(id);
      return `${a.id} bitti: ${a.arayan} ↔ ${a.aranan}, ${a.sure_sn} sn.`;
    }),
  );

  server.registerTool(
    'toplanti_yonet',
    {
      title: 'Toplantı ve ziyaret',
      description:
        `Toplantı başlatır ya da bitirir. yer "${TOPLANTI_ODASI}" ise katılımcılar toplantı odasında toplanır; ` +
        'yer bir ajan kimliğiyse diğer katılımcılar o ajanı odasında ziyaret eder. Katılımcılara davet bildirimi gider.',
      inputSchema: {
        islem: z.enum(['baslat', 'bitir']),
        konu: z.string().trim().min(3).max(200).optional().describe('baslat için zorunlu'),
        duzenleyen: kisi.optional().describe(`baslat için zorunlu: ajan kimliği ya da "${YONETICI}"`),
        katilimcilar: z.array(kisi).min(1).max(8).optional().describe('baslat için zorunlu: ajan kimlikleri'),
        yer: kisi.default(TOPLANTI_ODASI).describe(`"${TOPLANTI_ODASI}" ya da ziyaret edilecek ajanın kimliği`),
        id: kisi.optional().describe('bitir için: toplantı kimliği (T-0001)'),
        sonuc: z.string().trim().max(1000).optional().describe('bitir için: toplantı sonucu'),
      },
    },
    guvenli(({ islem, konu, duzenleyen, katilimcilar, yer, id, sonuc }) => {
      if (islem === 'baslat') {
        if (!konu || !duzenleyen || !katilimcilar) throw new OfisHatasi('Toplantı başlatmak için "konu", "duzenleyen" ve "katilimcilar" zorunludur.');
        const t = toplantiBaslat({ konu, duzenleyen, katilimcilar, yer });
        return `${t.id} başladı (${t.tur}): "${t.konu}" — ${t.katilimcilar.join(', ')}. Bitirmek için: toplanti_yonet bitir ${t.id}`;
      }
      if (!id) throw new OfisHatasi('Toplantıyı bitirmek için "id" zorunludur.');
      const t = toplantiBitir(id, sonuc ?? null);
      return `${t.id} bitti: "${t.konu}".`;
    }),
  );

  server.registerTool(
    'iletisim_gecmisi',
    {
      title: 'İletişim geçmişi',
      description: 'Mesaj, arama ve toplantı geçmişini listeler. Kayıtlar tüm ajanlara açıktır.',
      inputSchema: {
        ajan: kisi.optional().describe('Yalnızca bu kişinin taraf olduğu kayıtlar'),
        tur: z.enum(['mesaj', 'arama', 'toplanti', 'hepsi']).default('hepsi'),
        limit: z.number().int().min(1).max(100).default(15),
      },
    },
    guvenli(({ ajan, tur, limit }) => {
      const g = gecmis({ ajan: ajan ?? null, tur, limit });
      const satirlar = [
        ...g.mesajlar.map((m) => `- ${m.id} [${m.tur}] ${kisaZaman(m.zaman)} ${m.gonderen} → ${m.alici}: ${m.metin}`),
        ...g.aramalar.map((a) => `- ${a.id} [arama, ${a.durum}] ${kisaZaman(a.baslangic)} ${a.arayan} → ${a.aranan}${a.sure_sn !== null ? `, ${a.sure_sn} sn` : ''}${a.konu ? `: ${a.konu}` : ''}`),
        ...g.toplantilar.map((t) => `- ${t.id} [${t.tur}, ${t.durum}] ${kisaZaman(t.baslangic)} "${t.konu}" — ${t.katilimcilar.join(', ')}${t.sonuc ? ` | sonuç: ${t.sonuc}` : ''}`),
      ];
      if (!satirlar.length) return 'Eşleşen iletişim kaydı yok.';
      return `${g.mesajlar.length} mesaj, ${g.aramalar.length} arama, ${g.toplantilar.length} toplantı:\n${satirlar.join('\n')}`;
    }),
  );
}
