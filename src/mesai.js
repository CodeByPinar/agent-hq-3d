// Mesai mantığı: MCP aracı ve panel sunucusu ortak kullanır.
import { oku, yaz } from './depo.js';
import { ofiseYansit } from './ajan-durum.js';
import { OfisHatasi, simdi, kisaZaman } from './yardimci.js';

export function mesaiBaslat() {
  const ofis = oku('ofis');
  if (ofis.mesai === 'açık') throw new OfisHatasi(`Mesai zaten açık (başlangıç: ${kisaZaman(ofis.baslangic)}).`);
  ofis.mesai = 'açık';
  ofis.baslangic = simdi();
  ofis.bitis = null;
  yaz('ofis', ofis);
  ofiseYansit();
  return ofis;
}

// Dönüş: hâlâ aktif olan görev sayısı
export function mesaiBitir() {
  const ofis = oku('ofis');
  if (ofis.mesai !== 'açık') throw new OfisHatasi('Mesai zaten kapalı.');
  ofis.mesai = 'kapalı';
  ofis.bitis = simdi();
  ofis.gecmis.push({ baslangic: ofis.baslangic, bitis: ofis.bitis });
  yaz('ofis', ofis);
  ofiseYansit();
  return oku('gorevler').gorevler.filter((g) => g.durum === 'aktif').length;
}
