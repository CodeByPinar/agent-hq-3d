// Yeni araç eklemek için: bu klasöre bir modül yaz (kaydet(server) dışa aktarsın) ve listeye ekle.
import { kaydet as mesaiYonet } from './mesai-yonet.js';
import { kaydet as ajanlar } from './ajanlar.js';
import { kaydet as gorevler } from './gorevler.js';
import { kaydet as projeAnaliz } from './proje-analiz.js';
import { kaydet as kodIncele } from './kod-incele.js';
import { kaydet as yedekAl } from './yedek-al.js';
import { kaydet as onayIste } from './onay-iste.js';
import { kaydet as iletisim } from './iletisim.js';

const ARACLAR = [mesaiYonet, ajanlar, gorevler, projeAnaliz, kodIncele, yedekAl, onayIste, iletisim];

export function araclariKaydet(server) {
  for (const kaydet of ARACLAR) kaydet(server);
}
