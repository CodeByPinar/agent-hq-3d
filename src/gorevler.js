// Görev atama mantığı: MCP aracı ve panel sunucusu ortak kullanır.
import { oku, yaz } from './depo.js';
import { ajanGetir, calismayaBasla } from './ajan-durum.js';
import { OfisHatasi, simdi, siradakiId } from './yardimci.js';

export const ONCELIKLER = ['düşük', 'normal', 'yüksek'];

export function gorevAta({ ajan, baslik, aciklama = null, oncelik = 'normal' }) {
  if (oku('ofis').mesai !== 'açık') throw new OfisHatasi('Mesai kapalı. Önce mesai_yonet ile mesaiyi başlat.');
  const kayit = ajanGetir(ajan);
  if (kayit.durum === 'devre dışı') throw new OfisHatasi(`${ajan} devre dışı; görev atanamaz.`);
  if (kayit.durum === 'hata') throw new OfisHatasi(`${ajan} hata durumunda; önce hatayı temizle.`);
  if (kayit.durum === 'çalışıyor') {
    throw new OfisHatasi(`${ajan} zaten çalışıyor (görev: ${kayit.aktif_gorev ?? '-'}). Önce işini bitir.`);
  }
  if (kayit.aktif_gorev) throw new OfisHatasi(`${ajan} üzerinde bitmemiş görev var (${kayit.aktif_gorev}). Önce işini bitir.`);

  const veri = oku('gorevler');
  const gorev = {
    id: siradakiId('G', veri.gorevler),
    ajan,
    baslik,
    aciklama,
    oncelik,
    durum: 'aktif',
    olusturma: simdi(),
    bitis: null,
    sonuc: null,
  };
  veri.gorevler.push(gorev);
  yaz('gorevler', veri);
  calismayaBasla(ajan, gorev.id);
  return gorev;
}
