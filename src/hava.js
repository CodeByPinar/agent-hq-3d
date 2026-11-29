// Gerçek hava durumu: Open-Meteo'dan (anahtar gerektirmez) anlık ölçüm alınır ve bellekte tutulur.
// Dışarıya yalnızca .env'deki konumun enlem ve boylamı gönderilir. HAVA_CANLI=0 ile tümüyle kapatılır;
// servise ulaşılamazsa son bilinen değer "eski" olarak işaretlenir, hiç veri yoksa uydurma değer üretilmez.

const YENILEME_MS = 10 * 60 * 1000, ZAMAN_ASIMI_MS = 8000;

export function havaAyari() {
  const sayi = (v, varsayilan, alt, ust) => {
    const n = Number(v);
    return v !== undefined && v !== '' && Number.isFinite(n) && n >= alt && n <= ust ? n : varsayilan;
  };
  return {
    canli: process.env.HAVA_CANLI !== '0',
    yer: process.env.HAVA_YER || 'İstanbul',
    enlem: sayi(process.env.HAVA_ENLEM, 41.0082, -90, 90),
    boylam: sayi(process.env.HAVA_BOYLAM, 28.9784, -180, 180),
  };
}

// WMO hava kodu -> tür ve Türkçe açıklama
export function kodCoz(kod) {
  if (kod === 0) return { tur: 'açık', metin: 'Açık' };
  if (kod === 1) return { tur: 'açık', metin: 'Az bulutlu' };
  if (kod === 2) return { tur: 'bulutlu', metin: 'Parçalı bulutlu' };
  if (kod === 3) return { tur: 'kapalı', metin: 'Kapalı' };
  if (kod === 45 || kod === 48) return { tur: 'sis', metin: 'Sisli' };
  if (kod >= 51 && kod <= 57) return { tur: 'yağmur', metin: 'Çisenti', siddet: 0.3 };
  if (kod >= 61 && kod <= 67) return { tur: 'yağmur', metin: kod >= 65 ? 'Kuvvetli yağmur' : kod >= 63 ? 'Yağmurlu' : 'Hafif yağmur', siddet: kod >= 65 ? 1 : kod >= 63 ? 0.65 : 0.4 };
  if ((kod >= 71 && kod <= 77) || kod === 85 || kod === 86) return { tur: 'kar', metin: kod === 75 || kod === 86 ? 'Yoğun kar' : 'Kar yağışlı', siddet: kod === 75 || kod === 86 ? 1 : 0.6 };
  if (kod >= 80 && kod <= 82) return { tur: 'yağmur', metin: 'Sağanak yağmur', siddet: kod === 82 ? 1 : 0.75 };
  if (kod >= 95) return { tur: 'fırtına', metin: 'Gök gürültülü fırtına', siddet: 1 };
  return { tur: 'bilinmiyor', metin: 'Bilinmiyor' };
}

let son = null;       // son başarılı ölçüm
let hata = null;      // son denemenin hatası (başarılıysa null)

// Arayüze giden özet. Veri yoksa durum 'yok' ya da 'kapalı' döner.
export function havaDurumu() {
  const a = havaAyari();
  const konum = { yer: a.yer, enlem: a.enlem, boylam: a.boylam };
  if (!a.canli) return { durum: 'kapalı', konum };
  if (!son) return { durum: 'yok', konum, neden: hata ?? 'Henüz ölçüm alınmadı.' };
  return { durum: 'var', konum, ...son, eski: Date.now() - new Date(son.alindi).getTime() > YENILEME_MS * 3, kaynak: 'Open-Meteo' };
}

// Servisten anlık ölçümü alır. getir: sınama için değiştirilebilir fetch.
export async function havaYenile(getir = fetch) {
  const a = havaAyari();
  if (!a.canli) return havaDurumu();
  const adres = `https://api.open-meteo.com/v1/forecast?latitude=${a.enlem}&longitude=${a.boylam}`
    + '&current=temperature_2m,apparent_temperature,weather_code,cloud_cover,wind_speed_10m,precipitation,is_day&timezone=auto';
  try {
    const yanit = await getir(adres, { signal: AbortSignal.timeout(ZAMAN_ASIMI_MS) });
    if (!yanit.ok) throw new Error(`Hava servisi ${yanit.status} döndürdü.`);
    const c = (await yanit.json())?.current;
    if (!c || typeof c.weather_code !== 'number' || typeof c.temperature_2m !== 'number') throw new Error('Hava servisi beklenmeyen bir yanıt verdi.');
    const k = kodCoz(c.weather_code);
    son = {
      alindi: new Date().toISOString(), olcum: c.time, kod: c.weather_code, tur: k.tur, metin: k.metin, siddet: k.siddet ?? 0,
      sicaklik: c.temperature_2m, hissedilen: c.apparent_temperature ?? null, bulut: typeof c.cloud_cover === 'number' ? c.cloud_cover : null,
      ruzgar: c.wind_speed_10m ?? null, yagis: c.precipitation ?? null,
    };
    hata = null;
  } catch (e) {
    hata = e.name === 'TimeoutError' ? 'Hava servisi zamanında yanıt vermedi.' : `Hava verisi alınamadı: ${e.message}`;
  }
  return havaDurumu();
}

// Düzenli yenileme: başlangıçta ve her 10 dakikada bir. Değişiklikte geri çağrı çalışır. Durdurma işlevi döner.
export function havaIzle(geriCagri) {
  if (!havaAyari().canli) return () => {};
  let onceki = '';
  const tur = async () => {
    const d = await havaYenile();
    const imza = JSON.stringify([d.durum, d.kod, d.sicaklik, d.bulut, d.eski]);
    if (imza !== onceki) { onceki = imza; geriCagri?.(d); }
  };
  tur();
  const z = setInterval(tur, YENILEME_MS);
  z.unref?.();
  return () => clearInterval(z);
}

// Yalnızca sınamalar için: bellekteki ölçümü temizler
export function havaSifirla() { son = null; hata = null; }
