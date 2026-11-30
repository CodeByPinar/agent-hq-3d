import { z } from 'zod';
import { oku } from '../depo.js';
import { DURUMLAR, CALISMA_ALANLARI, KARAKTER_TURLERI, DEPARTMAN_IDLERI, EKIP_ROLLERI, departmanAdi, ajanGetir, ajanEkle, ajanSil, isiBitir, durumAyarla } from '../ajan-durum.js';
import { gorevAta, ONCELIKLER } from '../gorevler.js';
import { OfisHatasi, guvenli } from '../yardimci.js';

const ajanId = z.string().trim().min(1).max(40).describe('Ajan kimliği, örn. kodcu');

export function kaydet(server) {
  server.registerTool(
    'ajanlari_listele',
    {
      title: 'Ajanları listele',
      description: 'Tüm ajanları, görev tanımlarını ve güncel durumlarını listeler.',
      inputSchema: {
        durum: z.enum(DURUMLAR).optional().describe('Yalnızca bu durumdaki ajanlar'),
      },
    },
    guvenli(({ durum }) => {
      const { ajanlar } = oku('ajanlar');
      const secilen = durum ? ajanlar.filter((a) => a.durum === durum) : ajanlar;
      if (!secilen.length) return durum ? `"${durum}" durumunda ajan yok.` : 'Kayıtlı ajan yok.';
      const satirlar = secilen.map(
        (a) => `- ${a.id} [${a.durum}]${a.calisma_alani === 'kontrol-merkezi' ? ' {kontrol merkezi}' : a.calisma_alani === 'kampus' ? ` {kampüs: ${departmanAdi(a.departman)}${a.ekip_rolu === 'lider' ? ', ekip lideri' : ''}}` : ''}${a.aktif_gorev ? ` (görev: ${a.aktif_gorev})` : ''} — ${a.gorev} · ${a.ad}${a.unvan ? ` (${a.unvan})` : ''}`,
      );
      return `${secilen.length} ajan:\n${satirlar.join('\n')}`;
    }),
  );

  server.registerTool(
    'ajan_gorevlendir',
    {
      title: 'Ajan görevlendir',
      description: 'Bir ajana görev atar; ajan "çalışıyor" durumuna geçer. Mesai açık olmalıdır.',
      inputSchema: {
        ajan: ajanId,
        baslik: z.string().trim().min(3).max(120).describe('Görevin kısa başlığı'),
        aciklama: z.string().trim().max(2000).optional().describe('Görev ayrıntısı'),
        oncelik: z.enum(ONCELIKLER).default('normal'),
      },
    },
    guvenli(({ ajan, baslik, aciklama, oncelik }) => {
      const gorev = gorevAta({ ajan, baslik, aciklama: aciklama ?? null, oncelik });
      return `${gorev.id} görevi ${ajan} ajanına atandı: "${baslik}" (öncelik: ${oncelik}). Ajan çalışıyor.`;
    }),
  );

  server.registerTool(
    'ajan_durum_guncelle',
    {
      title: 'Ajan durumunu güncelle',
      description:
        'Ajanın durumunu değiştirir. "boşta" yapılınca ajanın aktif görevi tamamlandı olarak kapanır (sonuc ile).',
      inputSchema: {
        ajan: ajanId,
        durum: z.enum(DURUMLAR),
        sonuc: z.string().trim().max(2000).optional().describe('İş bitiminde görev sonucu özeti'),
      },
    },
    guvenli(({ ajan, durum, sonuc }) => {
      if (durum === 'boşta') {
        const { kapananGorev } = isiBitir(ajan, sonuc ?? null);
        return kapananGorev
          ? `${ajan} boşta. ${kapananGorev.id} görevi tamamlandı.`
          : `${ajan} boşta.`;
      }
      const onceki = ajanGetir(ajan);
      if (durum === 'devre dışı' && onceki.aktif_gorev) {
        throw new OfisHatasi(`${ajan} üzerinde aktif görev var (${onceki.aktif_gorev}). Önce "boşta" yap.`);
      }
      durumAyarla(ajan, durum);
      return `${ajan} durumu: ${onceki.durum} → ${durum}.`;
    }),
  );

  server.registerTool(
    'ajan_ekle',
    {
      title: 'Ajan ekle',
      description: 'Ofise yeni bir ajan ekler.',
      inputSchema: {
        id: z
          .string()
          .trim()
          .regex(/^[a-z0-9][a-z0-9-]{1,30}$/, 'Küçük harf, rakam ve tire kullanın (2-31 karakter).')
          .describe('Benzersiz kimlik, örn. tasarimci'),
        ad: z.string().trim().min(2).max(60).describe('Çalışanın kişi adı, örn. Ekin Aydın'),
        unvan: z.string().trim().min(2).max(60).optional().describe('Resmî unvan, örn. Kıdemli Yazılım Geliştirici'),
        gorev: z.string().trim().min(5).max(300).describe('Ajanın görev tanımı'),
        yetenekler: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
        calisma_alani: z
          .enum(CALISMA_ALANLARI)
          .default('oda')
          .describe("Masanın yeri: 'oda' (loftta kendi odası), 'kontrol-merkezi' (alt kattaki operasyon konsolu) ya da 'kampus' (kampüs binasında departmanının odası)"),
        karakter: z.enum(KARAKTER_TURLERI).optional().describe("Paneldeki 3B karakter: 'kadin', 'erkek' ya da 'android'"),
        departman: z.enum(DEPARTMAN_IDLERI).optional().describe('Kampüs ajanının departmanı (yalnızca calisma_alani: kampus)'),
        ekip_rolu: z.enum(EKIP_ROLLERI).optional().describe("Kampüs ajanının ekipteki rolü: 'lider' ya da 'uzman' (varsayılan)"),
      },
    },
    guvenli((girdi) => {
      const ajan = ajanEkle(girdi);
      const yer = ajan.calisma_alani === 'kontrol-merkezi' ? 'Kontrol Merkezi konsolu' : ajan.calisma_alani === 'kampus' ? `kampüs, ${departmanAdi(ajan.departman)}` : 'kendi odası';
      return `${ajan.id} (${ajan.ad}) ajanı eklendi. Çalışma yeri: ${yer}. Durum: boşta.`;
    }),
  );

  server.registerTool(
    'ajan_sil',
    {
      title: 'Ajan sil',
      description: 'Bir ajanı ofisten kaldırır. Aktif görevi olan ajan silinemez; görev geçmişi korunur.',
      inputSchema: { ajan: ajanId },
    },
    guvenli(({ ajan }) => {
      const silinen = ajanSil(ajan);
      return `${silinen.id} (${silinen.ad}) ajanı kaldırıldı. Görev geçmişi korundu.`;
    }),
  );
}
