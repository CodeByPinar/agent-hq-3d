// Ajanlar arası iletişim kayıtları: mesajlar, telefon aramaları, toplantılar ve ziyaretler.
// MCP araçları ve panel sunucusu ortak kullanır. Kayıtlar yalnızca gerçek çağrılarla oluşur;
// paneldeki 3B canlandırmalar bu kayıtlardan türetilir.
import { oku, yaz } from './depo.js';
import { OfisHatasi, simdi, siradakiId } from './yardimci.js';

export const YONETICI = 'yonetici';
export const MESAJ_TURLERI = ['mesaj', 'koordinasyon', 'bilgi'];
export const TOPLANTI_ODASI = 'toplanti_odasi';

const ajanIdleri = () => oku('ajanlar').ajanlar.map((a) => a.id);

function kisiDogrula(id, yoneticiOlabilir = true) {
  if (yoneticiOlabilir && id === YONETICI) return id;
  const idler = ajanIdleri();
  if (!idler.includes(id)) {
    throw new OfisHatasi(`"${id}" adında ajan yok. Mevcut: ${idler.join(', ')}${yoneticiOlabilir ? `, ${YONETICI}` : ''}`);
  }
  return id;
}

// Ajanın sürmekte olan araması ya da toplantısı
export function mesguliyet(veri, ajan) {
  const arama = veri.aramalar.find((a) => a.durum === 'sürüyor' && (a.arayan === ajan || a.aranan === ajan));
  if (arama) return { tur: 'arama', id: arama.id };
  const toplanti = veri.toplantilar.find((t) => t.durum === 'sürüyor' && t.katilimcilar.includes(ajan));
  if (toplanti) return { tur: toplanti.tur, id: toplanti.id };
  return null;
}

export function mesajGonder({ gonderen, alici, metin, tur = 'mesaj' }) {
  kisiDogrula(gonderen);
  kisiDogrula(alici);
  if (gonderen === alici) throw new OfisHatasi('Gönderen ve alıcı aynı olamaz.');
  const veri = oku('iletisim');
  const mesaj = { id: siradakiId('M', veri.mesajlar), gonderen, alici, metin, tur, zaman: simdi() };
  veri.mesajlar.push(mesaj);
  yaz('iletisim', veri);
  return mesaj;
}

export function aramaBaslat({ arayan, aranan, konu = null }) {
  kisiDogrula(arayan, false);
  kisiDogrula(aranan, false);
  if (arayan === aranan) throw new OfisHatasi('Bir ajan kendini arayamaz.');
  const veri = oku('iletisim');
  for (const ajan of [arayan, aranan]) {
    const m = mesguliyet(veri, ajan);
    if (m) throw new OfisHatasi(`${ajan} şu an meşgul (${m.tur}: ${m.id}).`);
  }
  const arama = { id: siradakiId('A', veri.aramalar), arayan, aranan, konu, durum: 'sürüyor', baslangic: simdi(), bitis: null, sure_sn: null };
  veri.aramalar.push(arama);
  yaz('iletisim', veri);
  return arama;
}

// id ya da taraflardan birinin kimliğiyle sürmekte olan aramayı bitirir.
export function aramaBitir(kimlik) {
  const veri = oku('iletisim');
  const arama = veri.aramalar.find((a) => a.durum === 'sürüyor' && (a.id === kimlik || a.arayan === kimlik || a.aranan === kimlik));
  if (!arama) throw new OfisHatasi(`"${kimlik}" için sürmekte olan arama yok.`);
  arama.durum = 'bitti';
  arama.bitis = simdi();
  arama.sure_sn = Math.max(0, Math.round((new Date(arama.bitis) - new Date(arama.baslangic)) / 1000));
  yaz('iletisim', veri);
  return arama;
}

// yer: TOPLANTI_ODASI ya da bir ajanın kimliği (o ajanın odasında ziyaret).
export function toplantiBaslat({ konu, duzenleyen, katilimcilar, yer = TOPLANTI_ODASI }) {
  kisiDogrula(duzenleyen);
  const liste = [...new Set(katilimcilar)].map((k) => kisiDogrula(k, false));
  const ziyaret = yer !== TOPLANTI_ODASI;
  if (ziyaret) {
    kisiDogrula(yer, false);
    if (!liste.includes(yer)) liste.unshift(yer);         // ev sahibi her zaman katılımcıdır
    if (liste.length < 2) throw new OfisHatasi('Ziyaret için ev sahibinden başka en az bir ajan gerekir.');
  } else if (!liste.length) {
    throw new OfisHatasi('Toplantı için en az bir katılımcı gerekir.');
  }
  const veri = oku('iletisim');
  for (const ajan of liste) {
    const m = mesguliyet(veri, ajan);
    if (m) throw new OfisHatasi(`${ajan} şu an meşgul (${m.tur}: ${m.id}).`);
  }
  const toplanti = {
    id: siradakiId('T', veri.toplantilar), tur: ziyaret ? 'ziyaret' : 'toplantı', konu, duzenleyen, katilimcilar: liste, yer,
    durum: 'sürüyor', baslangic: simdi(), bitis: null, sonuc: null,
  };
  veri.toplantilar.push(toplanti);
  yaz('iletisim', veri);
  return toplanti;
}

export function toplantiBitir(id, sonuc = null) {
  const veri = oku('iletisim');
  const toplanti = veri.toplantilar.find((t) => t.id.toLowerCase() === String(id).toLowerCase());
  if (!toplanti) throw new OfisHatasi(`${id} kimlikli toplantı yok.`);
  if (toplanti.durum !== 'sürüyor') throw new OfisHatasi(`${toplanti.id} zaten bitmiş.`);
  toplanti.durum = 'bitti';
  toplanti.bitis = simdi();
  toplanti.sonuc = sonuc;
  yaz('iletisim', veri);
  return toplanti;
}

const ilgili = (ajan) => (k) => !ajan || k.gonderen === ajan || k.alici === ajan || k.arayan === ajan || k.aranan === ajan || k.katilimcilar?.includes(ajan) || k.duzenleyen === ajan;

// Geçmiş: en yeniden eskiye. tur: 'mesaj' | 'arama' | 'toplanti' | 'hepsi'
export function gecmis({ ajan = null, tur = 'hepsi', limit = 30 } = {}) {
  const veri = oku('iletisim');
  const sec = (liste) => liste.filter(ilgili(ajan)).slice(-limit).reverse();
  return {
    mesajlar: tur === 'hepsi' || tur === 'mesaj' ? sec(veri.mesajlar) : [],
    aramalar: tur === 'hepsi' || tur === 'arama' ? sec(veri.aramalar) : [],
    toplantilar: tur === 'hepsi' || tur === 'toplanti' ? sec(veri.toplantilar) : [],
  };
}

// Canlı yayın için özet: sürmekte olan görüşmeler ve son mesajlar
export function canliOzet() {
  const veri = oku('iletisim');
  return {
    aramalar: veri.aramalar.filter((a) => a.durum === 'sürüyor'),
    toplantilar: veri.toplantilar.filter((t) => t.durum === 'sürüyor'),
    mesajlar: veri.mesajlar.slice(-15),
    sayilar: { mesaj: veri.mesajlar.length, arama: veri.aramalar.length, toplanti: veri.toplantilar.length },
  };
}
