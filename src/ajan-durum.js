// Ajan durumlarının tek değişim noktası. Araçlar durumu doğrudan yazmaz, bu modülü çağırır.
// Tanımlar agents.json'da durur; her değişiklik office_state.json'daki özete de yansıtılır.
import { oku, yaz } from './depo.js';
import { OfisHatasi, simdi } from './yardimci.js';
import { DEPARTMANLAR, DEPARTMAN_IDLERI, EKIP_ROLLERI } from '../panel/moduller/kampus-plan.js';

export { DEPARTMAN_IDLERI, EKIP_ROLLERI };
export const DURUMLAR = ['boşta', 'çalışıyor', 'bekliyor', 'hata', 'molada', 'devre dışı'];
// Ajanın masası: loftta kendi odası, alt kattaki kapalı Kontrol Merkezi'nde konsol ya da kampüs binasında
// departmanının odasındaki masa
export const CALISMA_ALANLARI = ['oda', 'kontrol-merkezi', 'kampus'];
export const departmanAdi = (id) => DEPARTMANLAR.find((d) => d.id === id)?.ad ?? id;
// Panelde ajanı temsil eden 3B karakter modeli
export const KARAKTER_TURLERI = ['kadin', 'erkek', 'android'];

function ajanBul(veri, ajanId) {
  const ajan = veri.ajanlar.find((a) => a.id === ajanId);
  if (!ajan) {
    throw new OfisHatasi(`"${ajanId}" adında ajan yok. Mevcut: ${veri.ajanlar.map((a) => a.id).join(', ')}`);
  }
  return ajan;
}

export function ajanGetir(ajanId) {
  return ajanBul(oku('ajanlar'), ajanId);
}

// agents.json'daki güncel durumu office_state.json'a yazar.
export function ofiseYansit(ajanVerisi = oku('ajanlar')) {
  const ofis = oku('ofis');
  ofis.ajanlar = Object.fromEntries(
    ajanVerisi.ajanlar.map((a) => [a.id, { durum: a.durum, aktif_gorev: a.aktif_gorev, guncelleme: a.guncelleme }]),
  );
  yaz('ofis', ofis);
}

function uygula(ajanId, degisiklik) {
  const veri = oku('ajanlar');
  const ajan = ajanBul(veri, ajanId);
  Object.assign(ajan, degisiklik, { guncelleme: simdi() });
  yaz('ajanlar', veri);
  ofiseYansit(veri);
  return ajan;
}

export function calismayaBasla(ajanId, gorevId = null) {
  return uygula(ajanId, { durum: 'çalışıyor', aktif_gorev: gorevId });
}

// Ajanı boşa alır; aktif görevi varsa kapatır (varsayılan: tamamlandı; durdurulduysa: iptal).
export function isiBitir(ajanId, sonuc = null, gorevDurumu = 'tamamlandı') {
  const onceki = ajanGetir(ajanId);
  let kapananGorev = null;
  if (onceki.aktif_gorev) {
    const gorevVerisi = oku('gorevler');
    const gorev = gorevVerisi.gorevler.find((g) => g.id === onceki.aktif_gorev);
    if (gorev && gorev.durum === 'aktif') {
      gorev.durum = gorevDurumu;
      gorev.bitis = simdi();
      gorev.sonuc = sonuc;
      yaz('gorevler', gorevVerisi);
      kapananGorev = gorev;
    }
  }
  const ajan = uygula(ajanId, { durum: 'boşta', aktif_gorev: null });
  return { ajan, kapananGorev };
}

export function durumAyarla(ajanId, durum) {
  if (!DURUMLAR.includes(durum)) throw new OfisHatasi(`Geçersiz durum: ${durum}`);
  return uygula(ajanId, { durum });
}

// Aynı ad iki ajanda olmaz: yeni ajan mevcut biriyle karışmasın. Tek kelimelik bir ad, başka bir ajanın ilk adıyla da
// çakışır ("Deniz" ile "Deniz Kaya"). Büyük-küçük harf ve noktalı/noktasız i farkı gözetilmez ("Ilgaz" = "ilgaz").
const adParcalari = (s) => String(s).trim().toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').split(/\s+/);
export function adCakismasi(ad, ajanlar) {
  const x = adParcalari(ad);
  return ajanlar.find((a) => {
    const y = adParcalari(a.ad);
    return x.join(' ') === y.join(' ') || ((x.length === 1 || y.length === 1) && x[0] === y[0]);
  }) ?? null;
}

// Departman doluysa açıklama döner (masa kapasitesi kat planından gelir)
export function departmanDolu(departman, ajanlar) {
  const d = DEPARTMANLAR.find((x) => x.id === departman);
  const sayi = ajanlar.filter((a) => a.calisma_alani === 'kampus' && a.departman === departman).length;
  return d && sayi >= d.kapasite ? `${d.ad} dolu: odada ${d.kapasite} masa var. Ajanı başka bir departmana ya da loftta bir odaya ekleyin.` : null;
}

export function ajanEkle({ id, ad, unvan = null, gorev, yetenekler = [], calisma_alani = 'oda', karakter = null, departman = null, ekip_rolu = null }) {
  const veri = oku('ajanlar');
  if (veri.ajanlar.some((a) => a.id === id)) throw new OfisHatasi(`"${id}" kimlikli ajan zaten var.`);
  if (!CALISMA_ALANLARI.includes(calisma_alani)) throw new OfisHatasi(`Geçersiz çalışma alanı: ${calisma_alani}. Seçenekler: ${CALISMA_ALANLARI.join(', ')}`);
  if (karakter !== null && !KARAKTER_TURLERI.includes(karakter)) throw new OfisHatasi(`Geçersiz karakter: ${karakter}. Seçenekler: ${KARAKTER_TURLERI.join(', ')}`);
  // Kampüs ajanı bir departmana bağlıdır; departman yalnızca kampüs ajanlarında anlamlıdır
  if (calisma_alani === 'kampus') {
    if (!DEPARTMAN_IDLERI.includes(departman)) throw new OfisHatasi(`Kampüs ajanı için geçerli bir departman gerekli. Seçenekler: ${DEPARTMAN_IDLERI.join(', ')}`);
    if (ekip_rolu !== null && !EKIP_ROLLERI.includes(ekip_rolu)) throw new OfisHatasi(`Geçersiz ekip rolü: ${ekip_rolu}. Seçenekler: ${EKIP_ROLLERI.join(', ')}`);
    const dolu = departmanDolu(departman, veri.ajanlar);
    if (dolu) throw new OfisHatasi(dolu);
  } else if (departman !== null || ekip_rolu !== null) {
    throw new OfisHatasi('Departman ve ekip rolü yalnızca çalışma alanı "kampus" olan ajanlara verilir.');
  }
  const ayniAd = adCakismasi(ad, veri.ajanlar);
  if (ayniAd) throw new OfisHatasi(`"${ad}" adı mevcut bir ajanla çakışıyor (${ayniAd.id}: ${ayniAd.ad}). Yeni ajana farklı bir ad verin.`);
  const ajan = { id, ad, unvan, gorev, yetenekler, calisma_alani, karakter, durum: 'boşta', aktif_gorev: null, guncelleme: simdi() };
  if (calisma_alani === 'kampus') Object.assign(ajan, { departman, ekip_rolu: ekip_rolu ?? 'uzman' });
  veri.ajanlar.push(ajan);
  yaz('ajanlar', veri);
  ofiseYansit(veri);
  return ajan;
}

// Aktif görevi olan ajan silinmez; görev kayıtları geçmiş olarak kalır.
export function ajanSil(ajanId) {
  const veri = oku('ajanlar');
  const ajan = ajanBul(veri, ajanId);
  if (ajan.aktif_gorev) throw new OfisHatasi(`${ajanId} üzerinde aktif görev var (${ajan.aktif_gorev}). Önce görevi bitir ya da durdur.`);
  veri.ajanlar = veri.ajanlar.filter((a) => a.id !== ajanId);
  yaz('ajanlar', veri);
  ofiseYansit(veri);
  return ajan;
}

// Örn: "3 ajan: 2 boşta, 1 çalışıyor"
export function durumOzeti() {
  const { ajanlar } = oku('ajanlar');
  const sayim = {};
  for (const a of ajanlar) sayim[a.durum] = (sayim[a.durum] || 0) + 1;
  const parcalar = DURUMLAR.filter((d) => sayim[d]).map((d) => `${sayim[d]} ${d}`);
  return `${ajanlar.length} ajan: ${parcalar.join(', ')}`;
}
