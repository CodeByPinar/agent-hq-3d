// Onay kayıtları: MCP aracı (istek), onay.js (yöneticinin parolayla imzaladığı karar) ve hook (denetim) ortak kullanır.
// Kayıtlar approvals.json'da durur ama yetki imzadadır: imzası geçerli olmayan "onaylandı" kaydı hiçbir işlemi açmaz.
import crypto from 'node:crypto';
import { oku, yaz } from './depo.js';
import { OfisHatasi, simdi, siradakiId } from './yardimci.js';
import { GORUNMEZ, imzaDurumu, imzaVerisi, komutNormal, pushBaglami, pushKomutuCoz } from '../hooks/kapi-ortak.mjs';

export const TURLER = ['push', 'deploy', 'eposta', 'paylasim'];
// Kabukta çalışan türlerde onay tam komuta bağlanır
export const KOMUT_ZORUNLU = ['push', 'deploy'];

export function onayIste({ tur, ozet, detay = null, komut = null, isteyen = 'asistan' }) {
  for (const [ad, deger] of [['ozet', ozet], ['detay', detay], ['komut', komut], ['isteyen', isteyen]]) {
    if (deger != null && GORUNMEZ.test(String(deger))) throw new OfisHatasi(`"${ad}" alanında kontrol ya da görünmez karakter olamaz.`);
  }
  const normal = komut ? komutNormal(komut) : null;
  if (KOMUT_ZORUNLU.includes(tur) && !normal) {
    throw new OfisHatasi(`${tur} onayı için çalıştırılacak tam komut (komut) zorunludur.`);
  }
  let hedef = null;
  let sha = null;
  if (tur === 'push') {
    if (!pushKomutuCoz(normal)) {
      throw new OfisHatasi('Push komutu "git push [-u] <uzak> <dal>" biçiminde, tek uzak ve tek dalla verilmeli.');
    }
    try {
      ({ hedef, sha } = pushBaglami(normal));
    } catch (e) {
      throw new OfisHatasi(`Push hedefi çözülemedi (uzak ya da dal yok olabilir): ${e.message.split('\n')[0]}`);
    }
  }
  const veri = oku('onaylar');
  const kayit = {
    id: siradakiId('O', veri.onaylar),
    nonce: crypto.randomUUID(),
    tur,
    ozet,
    detay,
    komut: normal,
    hedef,
    sha,
    isteyen,
    durum: 'bekliyor',
    istek_zamani: simdi(),
    karar: null,
    karar_zamani: null,
    gecerlilik_bitis: null,
    imza: null,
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

// Kaydın panelde ve durum sorgusunda gösterilecek hâli: imza denetlenir.
export function onayGorunumu(o) {
  const imza = o.karar ? imzaDurumu(o) : null;
  const durum = o.durum === 'onaylandı' && imza !== 'geçerli' ? 'imzasız (geçersiz)' : o.durum;
  return { ...o, durum, imza };
}

export const kayitBul = (id) => {
  const kayit = onaylariGetir().find((o) => o.id.toLowerCase() === String(id).toLowerCase());
  if (!kayit) throw new OfisHatasi(`${id} kimlikli onay kaydı yok.`);
  return kayit;
};

// Yalnızca yönetici CLI'ı (onay.js) çağırır. imzala: yöneticinin parolasıyla açılan özel anahtarla imzalayan işlev.
// beklenen: yöneticiye gösterilen kayıt; dosyadaki kayıt bu arada değiştirildiyse karar verilmez.
export function kararVer(beklenen, karar, { not = null, gecerlilikDk = 30, imzala }) {
  const veri = oku('onaylar');
  const kayit = veri.onaylar.find((o) => o.id === beklenen.id);
  if (!kayit) throw new OfisHatasi(`${beklenen.id} kimlikli onay kaydı yok.`);
  if (kayit.durum !== 'bekliyor' || kayit.karar) throw new OfisHatasi(`${kayit.id} zaten "${kayit.durum}" durumunda.`);
  if (JSON.stringify(kayit) !== JSON.stringify(beklenen)) throw new OfisHatasi(`${kayit.id} gösterildikten sonra değiştirildi; yeniden bakın.`);
  kayit.karar = karar;
  kayit.durum = karar;
  kayit.karar_zamani = simdi();
  kayit.gecerlilik_bitis = new Date(Date.now() + gecerlilikDk * 60 * 1000).toISOString();
  kayit.not = not;
  if (karar === 'onaylandı') kayit.imza = imzala(imzaVerisi(kayit));
  yaz('onaylar', veri);
  return kayit;
}
