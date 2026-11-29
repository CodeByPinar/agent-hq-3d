#!/usr/bin/env node
// Yönetici onay aracı. MCP üzerinden erişilemez; yalnızca yönetici terminalden çalıştırır.
//   node onay.js listele
//   node onay.js onayla <id>
//   node onay.js reddet <id> [not]
import { hazirla } from './src/depo.js';
import { onaylariGetir, kararVer } from './src/onaylar.js';
import { turAdi } from './src/dis-islem.js';
import { kisaZaman } from './src/yardimci.js';

const satir = (o) =>
  `${o.id}  [${o.durum}]  ${turAdi(o.tur)}  —  ${o.ozet}  (isteyen: ${o.isteyen}, ${kisaZaman(o.istek_zamani)})`;

const [komut, id, ...kalan] = process.argv.slice(2);

try {
  hazirla();
  if (!komut || komut === 'listele') {
    const hepsi = onaylariGetir();
    const bekleyen = hepsi.filter((o) => o.durum === 'bekliyor');
    console.log(bekleyen.length ? `Bekleyen onaylar (${bekleyen.length}):` : 'Bekleyen onay yok.');
    for (const o of bekleyen) {
      console.log(`  ${satir(o)}`);
      if (o.detay) console.log(`      Detay: ${o.detay}`);
    }
    const son = hepsi.filter((o) => o.durum !== 'bekliyor').slice(-5);
    if (son.length) {
      console.log('Son kararlar:');
      for (const o of son) console.log(`  ${satir(o)}`);
    }
  } else if (komut === 'onayla' || komut === 'reddet') {
    if (!id) throw new Error(`Kullanım: node onay.js ${komut} <id>`);
    const kayit = kararVer(id, komut === 'onayla' ? 'onaylandı' : 'reddedildi', kalan.join(' ') || null);
    console.log(
      komut === 'onayla'
        ? `${kayit.id} onaylandı: ${turAdi(kayit.tur)} — ${kayit.ozet}. Tek kullanımlık, ${Number(process.env.ONAY_GECERLILIK_DK) || 30} dk geçerli.`
        : `${kayit.id} reddedildi.`,
    );
  } else {
    throw new Error('Kullanım: node onay.js listele | onayla <id> | reddet <id> [not]');
  }
} catch (e) {
  console.error(`HATA: ${e.message}`);
  process.exit(1);
}
