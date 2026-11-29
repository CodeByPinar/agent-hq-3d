import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, YEDEK_DIR, DOSYALAR } from './yollar.js';
import { OfisHatasi, simdi } from './yardimci.js';

const VARSAYILAN_AJANLAR = [
  {
    id: 'kodcu',
    ad: 'Kodcu',
    gorev: 'Yazılım geliştirme, hata ayıklama, kod inceleme ve bakım',
    yetenekler: ['kod', 'hata ayıklama', 'kod inceleme', 'bakım'],
  },
  {
    id: 'arastirmaci',
    ad: 'Araştırmacı',
    gorev: 'Rakip analizi, teknoloji araştırması, pazar ve trend analizi',
    yetenekler: ['rakip analizi', 'teknoloji araştırması', 'pazar analizi'],
  },
  {
    id: 'raporcu',
    ad: 'Raporcu',
    gorev: 'Veri analizi, Excel tabloları, teknik dokümantasyon ve raporlama',
    yetenekler: ['veri analizi', 'excel', 'dokümantasyon', 'rapor'],
  },
];

const VARSAYILANLAR = {
  ofis: () => ({ mesai: 'kapalı', baslangic: null, bitis: null, ajanlar: {}, gecmis: [] }),
  ajanlar: () => ({
    ajanlar: VARSAYILAN_AJANLAR.map((a) => ({ ...a, durum: 'boşta', aktif_gorev: null, guncelleme: simdi() })),
  }),
  gorevler: () => ({ gorevler: [] }),
  onaylar: () => ({ onaylar: [] }),
  iletisim: () => ({ mesajlar: [], aramalar: [], toplantilar: [] }),
};

export function oku(ad) {
  const dosya = DOSYALAR[ad];
  if (!fs.existsSync(dosya)) {
    const veri = VARSAYILANLAR[ad]();
    yaz(ad, veri);
    return veri;
  }
  try {
    return JSON.parse(fs.readFileSync(dosya, 'utf8'));
  } catch (e) {
    throw new OfisHatasi(`${path.basename(dosya)} okunamadı (bozuk JSON olabilir): ${e.message}`);
  }
}

// Yarım yazılmış dosya kalmasın diye önce geçici dosyaya yazılır, sonra adı değiştirilir.
export function yaz(ad, veri) {
  const dosya = DOSYALAR[ad];
  fs.mkdirSync(path.dirname(dosya), { recursive: true });
  const gecici = `${dosya}.${process.pid}.tmp`;
  fs.writeFileSync(gecici, JSON.stringify(veri, null, 2) + '\n', 'utf8');
  fs.renameSync(gecici, dosya);
}

export function hazirla() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(YEDEK_DIR, { recursive: true });
  for (const ad of Object.keys(DOSYALAR)) oku(ad);
}
