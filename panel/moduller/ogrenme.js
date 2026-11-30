// İş sonrası öğrenme: bir görev tamamlanınca köşede kart belirir ("Proje notları güncellensin mi?").
// Geri sayım bitince ya da "Şimdi çalıştır" ile notları güncelleme görevi boştaki ilgili ajana atanır
// (panelin görev ucu: ajan_gorevlendir ile aynı gorevAta yolu). "10 dk ertele" kartı on dakika sonra yeniden açar.
// Sistem Ayarları › İş sonrası öğrenme ile kapatılır. Yalnızca gerçek tamamlanan görevler kart açar.

export const NOT_BASLIGI = 'Proje notlarını güncelle';
export const NOT_DOSYASI = 'raporlar/proje-notlari.md';
const ADAYLAR = ['raporcu', 'asistan', 'proje-yonetimi'];   // notları güncelleyecek ajan (ilk uygun olan)
const GERI_SAYIM_SN = 30;
const ERTELEME_MS = 10 * 60 * 1000;

const STIL = `
  .ogrenme-kart {
    position: fixed; right: 12px; bottom: 12px; z-index: 45; width: 340px; max-width: calc(100vw - 24px);
    padding: 14px 14px 12px; border-radius: 16px; display: grid; gap: 10px;
    background: linear-gradient(180deg, rgba(17, 22, 54, 0.97), rgba(10, 13, 34, 0.97));
    border: 1px solid rgba(166, 107, 255, 0.45); box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55), 0 0 30px rgba(124, 92, 255, 0.18);
    transform: translateY(16px); opacity: 0; visibility: hidden;
    transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.2s, visibility 0s linear 0.25s, right 0.28s;
  }
  .ogrenme-kart.acik { transform: none; opacity: 1; visibility: visible; transition-delay: 0s; }
  body.panel-acik .ogrenme-kart { right: 392px; }
  .ogrenme-kart .bas { display: flex; gap: 11px; align-items: flex-start; }
  .ogrenme-kart .ikon { width: 34px; height: 34px; border-radius: 10px; flex: none; display: grid; place-items: center; color: #0a0d1f; font-weight: 800; background: linear-gradient(135deg, #5cc8ff, #a66bff); }
  .ogrenme-kart h4 { margin: 0; font-size: 14.5px; }
  .ogrenme-kart p { margin: 3px 0 0; color: var(--muted); font-size: 12.5px; overflow-wrap: anywhere; }
  .ogrenme-kart .kapat { width: 28px; height: 28px; font-size: 16px; }
  .ogrenme-kart .cubuk { height: 4px; border-radius: 4px; background: rgba(255, 255, 255, 0.08); overflow: hidden; }
  .ogrenme-kart .cubuk i { display: block; height: 100%; background: linear-gradient(90deg, #5cc8ff, #a66bff); transform-origin: left; }
  .ogrenme-kart .sayac-yazi { color: var(--muted); font-size: 11.5px; font-variant-numeric: tabular-nums; }
  .ogrenme-kart .satir { display: flex; gap: 8px; }
  .ogrenme-kart .satir .dugme { flex: 1; }
  @media (max-width: 720px) {
    .ogrenme-kart { left: 8px; right: 8px; width: auto; max-width: none; bottom: 108px; }
    body.panel-acik .ogrenme-kart { right: 8px; bottom: calc(50dvh + 8px); }
  }
  @media (prefers-reduced-motion: reduce) { .ogrenme-kart { transition: none; } }
`;

export function ogrenmeKur({ esc, gonder, bildir, durumAl, ayarlar }) {
  const stil = document.createElement('style');
  stil.textContent = STIL;
  document.head.append(stil);
  const kart = document.createElement('div');
  kart.className = 'ogrenme-kart';
  kart.id = 'ogrenmeKart';
  kart.setAttribute('role', 'alertdialog');
  kart.setAttribute('aria-labelledby', 'ogrenmeBaslik');
  kart.inert = true;
  document.body.append(kart);

  let gorulen = null;          // daha önce görülen tamamlanmış görevler (sayfa açılışındakiler kart açmaz)
  let bekleyen = [];           // { id, baslik, ajan, ajanAd, sonuc }
  let bitis = 0, sayacZaman = null, ertelemeZaman = null, ertelemeBitis = 0, calisiyor = false;

  const acikMi = () => kart.classList.contains('acik');
  function sayacDurdur() {
    clearInterval(sayacZaman);
    sayacZaman = null;
  }
  function gizle() {
    sayacDurdur();
    kart.classList.remove('acik');
    kart.inert = true;
  }

  // Notları güncelleyecek ajan: ilk uygun aday (mesai açık ve ajan boşta olmalı; görev ucu aynı kuralı uygular)
  function hedefAjan(d) {
    if (d.mesai?.durum !== 'açık') return null;
    for (const id of ADAYLAR) {
      const a = d.ajanlar.find((x) => x.id === id);
      if (a && a.durum === 'boşta' && !a.aktif_gorev) return a;
    }
    return null;
  }

  function ciz() {
    const d = durumAl();
    const hedef = d && hedefAjan(d);
    const ilk = bekleyen[0];
    const kalan = Math.max(0, Math.ceil((bitis - Date.now()) / 1000));
    kart.innerHTML = `
      <div class="bas">
        <div class="ikon" aria-hidden="true">✎</div>
        <div style="min-width:0;flex:1">
          <h4 id="ogrenmeBaslik">Proje notları güncellensin mi?</h4>
          <p>${bekleyen.length > 1 ? `${bekleyen.length} görev tamamlandı (son: ${esc(ilk.ajanAd)} · ${esc(ilk.id)}).` : `${esc(ilk.ajanAd)} "${esc(ilk.baslik)}" görevini tamamladı.`}
          ${hedef ? `${esc(hedef.ad)} öğrenilenleri <code>${NOT_DOSYASI}</code> dosyasına işler.` : d?.mesai?.durum !== 'açık' ? 'Mesai kapalı; mesai açılınca çalıştırılabilir.' : 'Notları güncelleyecek ajan (raporcu, asistan) şu an boşta değil.'}</p>
        </div>
        <button class="dugme kapat" type="button" data-og="vazgec" aria-label="Kartı kapat">×</button>
      </div>
      ${hedef && durumAnahtari(d) === basarisizAnahtar ? '<span class="sayac-yazi">Son deneme başarısız; yeniden denemek için "Şimdi çalıştır".</span>' : ''}
      ${hedef && durumAnahtari(d) !== basarisizAnahtar ? `<div class="cubuk"><i id="ogrenmeCubuk" style="transform:scaleX(${(kalan / GERI_SAYIM_SN).toFixed(3)})"></i></div>
      <span class="sayac-yazi" id="ogrenmeSayac">${kalan} sn sonra çalışacak</span>` : ''}
      <div class="satir">
        <button class="dugme ana" type="button" data-og="calistir" ${hedef ? '' : 'disabled'}>Şimdi çalıştır</button>
        <button class="dugme" type="button" data-og="ertele">10 dk ertele</button>
      </div>`;
    if (!hedef) sayacDurdur();
  }

  // Hedef ajan ve mesai durumu: hata sonrası geri sayım yalnızca bu değişince yeniden başlar
  const durumAnahtari = (d) => JSON.stringify([d && hedefAjan(d)?.id, d?.mesai?.durum]);
  let basarisizAnahtar = null;

  function goster() {
    if (!ayarlar.ogrenme || !bekleyen.length || ertelemeZaman) return;
    bitis = Date.now() + GERI_SAYIM_SN * 1000;
    ciz();
    kart.classList.add('acik');
    kart.inert = false;
    sayacDurdur();
    const d = durumAl();
    if (!d || !hedefAjan(d) || durumAnahtari(d) === basarisizAnahtar) return;   // uygun ajan yokken geri sayım işlemez
    sayacZaman = setInterval(() => {
      const kalan = Math.max(0, Math.ceil((bitis - Date.now()) / 1000));
      const s = kart.querySelector('#ogrenmeSayac'), c = kart.querySelector('#ogrenmeCubuk');
      if (s) s.textContent = `${kalan} sn sonra çalışacak`;
      if (c) c.style.transform = `scaleX(${(kalan / GERI_SAYIM_SN).toFixed(3)})`;
      if (kalan <= 0) calistir();
    }, 250);
  }

  async function calistir() {
    if (calisiyor || !bekleyen.length) return;
    const d = durumAl();
    const hedef = d && hedefAjan(d);
    if (!hedef) {
      sayacDurdur();
      ciz();
      return bildir('Notları güncelleyecek boşta ajan yok; kart ertelenebilir.', true);
    }
    calisiyor = true;
    sayacDurdur();
    const isler = bekleyen.slice();
    const idler = isler.map((i) => i.id);
    const baslik = `${NOT_BASLIGI} (${idler.slice(0, 3).join(', ')}${idler.length > 3 ? ` +${idler.length - 3}` : ''})`;
    const aciklama = [
      `Tamamlanan işlerden öğrenilenleri ${NOT_DOSYASI} dosyasına ekle (dosya varsa önce yedek/ klasörüne kopyala).`,
      ...isler.map((i) => `- ${i.id} · ${i.ajanAd}: ${i.baslik}${i.sonuc ? ` → ${i.sonuc}` : ''}`),
    ].join('\n').slice(0, 2000);
    const tamam = await gonder(`/api/ajanlar/${encodeURIComponent(hedef.id)}/gorev`, { baslik: baslik.slice(0, 120), aciklama, oncelik: 'düşük' }, kart.querySelector('[data-og=calistir]'));
    calisiyor = false;
    if (tamam) {
      basarisizAnahtar = null;
      bekleyen = bekleyen.filter((i) => !idler.includes(i.id));
      gizle();
      if (bekleyen.length) goster();
    } else {
      basarisizAnahtar = durumAnahtari(durumAl());   // aynı koşulda kendiliğinden yeniden denenmez
      if (acikMi()) ciz();
    }
  }

  function ertele() {
    gizle();
    clearTimeout(ertelemeZaman);
    ertelemeBitis = Date.now() + ERTELEME_MS;
    ertelemeZaman = setTimeout(() => {
      ertelemeZaman = null;
      goster();
    }, ERTELEME_MS);
    bildir('Not güncellemesi 10 dakika ertelendi.');
  }

  kart.addEventListener('click', (e) => {
    const islem = e.target.closest('[data-og]')?.dataset.og;
    if (islem === 'calistir') calistir();
    else if (islem === 'ertele') ertele();
    else if (islem === 'vazgec') {
      bekleyen = [];
      gizle();
    }
  });

  // SSE durumundan yeni tamamlanan görevleri yakalar
  function guncelle(d) {
    const tamamlananlar = [];
    for (const a of d.ajanlar) for (const g of a.son_isler) if (g.durum === 'tamamlandı') tamamlananlar.push({ g, a });
    if (gorulen === null) {
      gorulen = new Set(tamamlananlar.map(({ g }) => g.id));
      return;
    }
    for (const { g, a } of tamamlananlar) {
      if (gorulen.has(g.id)) continue;
      gorulen.add(g.id);
      if (!ayarlar.ogrenme || String(g.baslik).startsWith(NOT_BASLIGI)) continue;   // notların kendisi döngü açmaz
      bekleyen.unshift({ id: g.id, baslik: g.baslik, ajan: a.id, ajanAd: a.ad, sonuc: g.sonuc });
    }
    if (!bekleyen.length) return;
    if (!acikMi()) return goster();
    if (calisiyor) return;
    ciz();
    // Uygun ajan yeni boşaldıysa ya da mesai açıldıysa geri sayım başlar; aynı koşulda başarısız deneme tekrarlanmaz
    if (!sayacZaman && hedefAjan(d) && durumAnahtari(d) !== basarisizAnahtar) goster();
  }

  function ayarDegisti() {
    if (ayarlar.ogrenme) return;
    bekleyen = [];
    clearTimeout(ertelemeZaman);
    ertelemeZaman = null;
    gizle();
  }

  return {
    guncelle, ayarDegisti, calistir, ertele,
    hali: () => ({ acik: acikMi(), bekleyen: bekleyen.map((i) => i.id), ertelendi: !!ertelemeZaman, erteleme_kalan_ms: ertelemeZaman ? ertelemeBitis - Date.now() : 0, kalan_sn: acikMi() ? Math.max(0, Math.ceil((bitis - Date.now()) / 1000)) : null }),
  };
}
