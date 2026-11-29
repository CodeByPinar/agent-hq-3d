// Mesai takvimi: her gün Türkiye saatiyle (Europe/Istanbul) 10:00'da başlar, 18:00'de biter.
// Geçişler günde bir kez uygulanır; arada elle yapılan başlatma/bitirme (ör. fazla mesai) korunur.
import { oku, yaz } from './depo.js';
import { mesaiBaslat, mesaiBitir } from './mesai.js';

export const SAAT_DILIMI = 'Europe/Istanbul';
const dakikaya = (saat, varsayilan) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(saat || '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : varsayilan;
};
const yaziya = (dk) => `${String(Math.floor(dk / 60)).padStart(2, '0')}:${String(dk % 60).padStart(2, '0')}`;

export const takvimAyari = () => {
  const baslangic = dakikaya(process.env.MESAI_BASLANGIC, 600), bitis = dakikaya(process.env.MESAI_BITIS, 1080);
  return { otomatik: process.env.MESAI_OTOMATIK !== '0', baslangic: yaziya(baslangic), bitis: yaziya(bitis), baslangicDk: baslangic, bitisDk: bitis, saatDilimi: SAAT_DILIMI };
};

const bicim = new Intl.DateTimeFormat('en-CA', { timeZone: SAAT_DILIMI, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function istanbulSimdi(an = new Date()) {
  const p = Object.fromEntries(bicim.formatToParts(an).map((x) => [x.type, x.value]));
  return { tarih: `${p.year}-${p.month}-${p.day}`, saat: `${p.hour}:${p.minute}`, dakika: Number(p.hour) * 60 + Number(p.minute) };
}

// Gerekiyorsa mesaiyi başlatır ya da bitirir. Dönüş: 'başladı' | 'bitti' | null
export function takvimDenetle(an = new Date()) {
  const ayar = takvimAyari();
  if (!ayar.otomatik) return null;
  const { tarih, dakika } = istanbulSimdi(an);
  const ofis = oku('ofis');
  const takvim = ofis.takvim ?? { baslatildi: null, bitirildi: null };
  const isaretle = (alan) => {
    const guncel = oku('ofis');
    guncel.takvim = { ...takvim, [alan]: tarih };
    yaz('ofis', guncel);
    takvim[alan] = tarih;
  };

  if (dakika >= ayar.bitisDk) {
    if (takvim.bitirildi === tarih) return null;
    const acikti = ofis.mesai === 'açık';
    if (acikti) mesaiBitir();
    if (takvim.baslatildi !== tarih) isaretle('baslatildi');   // gün içinde hiç açılmadıysa geriye dönük başlatma olmaz
    isaretle('bitirildi');
    return acikti ? 'bitti' : null;
  }
  if (dakika >= ayar.baslangicDk && takvim.baslatildi !== tarih) {
    const kapaliydi = ofis.mesai !== 'açık';
    if (kapaliydi) mesaiBaslat();
    isaretle('baslatildi');
    return kapaliydi ? 'başladı' : null;
  }
  return null;
}

// Takvimi düzenli aralıklarla denetler; değişiklik olursa geriCagri çağrılır.
export function takvimiCalistir(geriCagri = () => {}, aralikMs = 20000) {
  const adim = () => {
    try {
      const sonuc = takvimDenetle();
      if (sonuc) geriCagri(sonuc);
    } catch (e) {
      console.error(`[takvim] denetlenemedi: ${e.message}`);
    }
  };
  adim();
  return setInterval(adim, aralikMs).unref();
}
