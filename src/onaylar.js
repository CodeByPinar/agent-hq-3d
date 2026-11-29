// Onay kayıtları: MCP aracı (istek), onay.js (yönetici kararı) ve hook (denetim) ortak kullanır.
import { oku, yaz } from './depo.js';
import { OfisHatasi, simdi, siradakiId } from './yardimci.js';

export const TURLER = ['push', 'deploy', 'eposta', 'paylasim'];

const gecerlilikMs = () => (Number(process.env.ONAY_GECERLILIK_DK) || 30) * 60 * 1000;

export function onayIste({ tur, ozet, detay = null, isteyen = 'asistan' }) {
  const veri = oku('onaylar');
  const kayit = {
    id: siradakiId('O', veri.onaylar),
    tur,
    ozet,
    detay,
    isteyen,
    durum: 'bekliyor',
    istek_zamani: simdi(),
    karar_zamani: null,
    kullanim_zamani: null,
    not: null,
  };
  veri.onaylar.push(kayit);
  yaz('onaylar', veri);
  return kayit;
}

export function onaylariGetir() {
  return oku('onaylar').onaylar;
}

// Yalnızca yönetici CLI'ı (onay.js) çağırır.
export function kararVer(id, karar, not = null) {
  const veri = oku('onaylar');
  const kayit = veri.onaylar.find((o) => o.id.toLowerCase() === String(id).toLowerCase());
  if (!kayit) throw new OfisHatasi(`${id} kimlikli onay kaydı yok.`);
  if (kayit.durum !== 'bekliyor') throw new OfisHatasi(`${kayit.id} zaten "${kayit.durum}" durumunda.`);
  kayit.durum = karar;
  kayit.karar_zamani = simdi();
  kayit.not = not;
  yaz('onaylar', veri);
  return kayit;
}

// Türe uygun, süresi dolmamış bir onay varsa tek seferlik tüketir ve döndürür; yoksa null.
export function onayKullan(tur) {
  const veri = oku('onaylar');
  const su_an = Date.now();
  let degisti = false;
  let bulunan = null;
  for (const o of veri.onaylar) {
    if (o.durum !== 'onaylandı') continue;
    if (su_an - new Date(o.karar_zamani).getTime() > gecerlilikMs()) {
      o.durum = 'süresi doldu';
      degisti = true;
    } else if (!bulunan && o.tur === tur) {
      o.durum = 'kullanıldı';
      o.kullanim_zamani = simdi();
      bulunan = o;
      degisti = true;
    }
  }
  if (degisti) yaz('onaylar', veri);
  return bulunan;
}
