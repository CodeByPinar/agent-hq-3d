// Ekip Merkezi: geniş cam panel. Üç görünüm:
//  - ekip   : Claude Code lider ajanı ve alt ajanları (etkinlik kaydı hook'unun gerçek kayıtları)
//  - harita : beceri ve bilgi haritası (ajan tanımları + erişilen dosyalar)
//  - sohbet : tek ajanla Mesajlar / Etkinlik / Dosyalar ve "Ajana bir iş verin…" kutusu
// Kayıt yoksa boş durum gösterilir; hiçbir etkinlik uydurulmaz.
import { haritaVerisi, haritaSvg } from './beceri-haritasi.js';

const STIL = `
  .genis-perde { position: fixed; inset: 0; z-index: 34; background: rgba(4, 6, 16, 0.55); opacity: 0; pointer-events: none; transition: opacity 0.2s; }
  .genis-perde.acik { opacity: 1; pointer-events: auto; }
  .genis {
    position: fixed; z-index: 35; left: 50%; top: calc(var(--top-h) + 24px); bottom: 12px; width: min(1180px, calc(100vw - 24px));
    display: flex; flex-direction: column; border-radius: 18px; overflow: hidden;
    /* Büyük alanda bulanıklaştırma 3B sahnenin kare hızını düşürür: koyu, yarı saydam düz zemin */
    background: linear-gradient(180deg, rgba(15, 19, 46, 0.97), rgba(9, 12, 30, 0.97));
    border: 1px solid rgba(150, 160, 255, 0.22); box-shadow: 0 30px 80px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.05);
    transform: translate(-50%, 16px) scale(0.985); opacity: 0; visibility: hidden;
    transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.2s, visibility 0s linear 0.25s;
  }
  .genis.acik { transform: translate(-50%, 0); opacity: 1; visibility: visible; transition-delay: 0s; }
  .genis::before { content: ""; position: absolute; left: 12%; right: 12%; top: 0; height: 1px; pointer-events: none;
    background: linear-gradient(90deg, transparent, rgba(56, 189, 248, 0.7), rgba(139, 92, 246, 0.8), transparent); }
  .genis-bas { display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
  .genis-bas .avatar { width: 42px; height: 42px; font-size: 16px; }
  .genis-bas h2 { margin: 0; font-size: 17px; }
  .genis-bas p { margin: 2px 0 0; color: var(--muted); font-size: 12.5px; }
  .genis-bas .baslik-kutu { min-width: 0; flex: 1 1 220px; }
  .sekmeler { display: flex; gap: 3px; padding: 4px; border-radius: 12px; border: 1px solid var(--line); background: rgba(255, 255, 255, 0.03); }
  .sekmeler button { border: 0; background: transparent; padding: 7px 13px; border-radius: 9px; cursor: pointer; font-weight: 600; font-size: 13px; color: var(--muted); white-space: nowrap; }
  .sekmeler button:hover { color: var(--text); background: rgba(255, 255, 255, 0.06); }
  .sekmeler button[aria-selected="true"] { color: #0a0d1f; background: linear-gradient(135deg, #5cc8ff, #a66bff); box-shadow: 0 4px 16px rgba(124, 92, 255, 0.4); }
  .sekmeler button .n { margin-left: 6px; font-size: 11px; padding: 0 6px; border-radius: 999px; background: rgba(124, 110, 255, 0.25); }
  .sekmeler button[aria-selected="true"] .n { background: rgba(10, 13, 31, 0.18); }
  .sekmeler button:focus-visible, .genis .uye:focus-visible, .genis .hd:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
  .genis-govde, .harita-kap, .sekmeler, .bos-kutu pre { scrollbar-width: thin; scrollbar-color: rgba(150, 160, 255, 0.35) transparent; }
  .genis-govde { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 16px; }
  .genis h3 { margin: 0 0 10px; font-size: 11.5px; letter-spacing: 0.9px; text-transform: uppercase; color: var(--muted); font-weight: 600; }

  .ekip-izgara { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 16px; align-items: start; }
  .oturum { border: 1px solid var(--line); border-radius: 14px; background: rgba(255, 255, 255, 0.025); margin-bottom: 12px; overflow: hidden; }
  .oturum > header { display: flex; justify-content: space-between; gap: 10px; padding: 9px 12px; color: var(--muted); font-size: 11.5px; border-bottom: 1px solid var(--line); background: rgba(255, 255, 255, 0.02); }
  .oturum > header b { color: #c7d2fe; font-weight: 600; }
  .uye { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; gap: 4px 12px; padding: 11px 12px; border: 0; width: 100%; background: transparent; text-align: left; color: inherit; }
  .uye + .uye { border-top: 1px solid rgba(130, 140, 255, 0.1); }
  .uye.alt { padding-left: 34px; position: relative; }
  .uye.alt::before { content: ""; position: absolute; left: 20px; top: 0; bottom: 50%; width: 9px; border-left: 1px solid var(--line-strong); border-bottom: 1px solid var(--line-strong); border-bottom-left-radius: 6px; }
  button.uye { cursor: pointer; }
  button.uye:hover { background: rgba(124, 110, 255, 0.09); }
  .rol { grid-row: span 2; font-size: 10px; font-weight: 800; letter-spacing: 0.7px; text-transform: uppercase; padding: 3px 8px; border-radius: 7px; border: 1px solid; white-space: nowrap; }
  .rol.lider { color: #ffd58a; border-color: rgba(255, 213, 138, 0.45); background: rgba(255, 213, 138, 0.08); }
  .rol.alt { color: #7dd3fc; border-color: rgba(125, 211, 252, 0.4); background: rgba(125, 211, 252, 0.07); }
  .uye .ad { font-weight: 700; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .uye .ad small { font-weight: 500; color: var(--muted); margin-left: 6px; font-size: 11.5px; }
  .uye .simdi { grid-column: 2; color: #c6cbe8; font-size: 12.5px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: ui-monospace, Consolas, monospace; }
  .uye .sayi { grid-row: span 2; color: var(--muted); font-size: 11.5px; white-space: nowrap; text-align: right; }
  .uye .sayi b { display: block; color: var(--text); font-size: 16px; font-variant-numeric: tabular-nums; }
  .durum-p { grid-row: span 2; display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 700; white-space: nowrap; color: var(--c); border: 1px solid color-mix(in srgb, var(--c) 50%, transparent); background: color-mix(in srgb, var(--c) 12%, transparent); }
  .durum-p i { width: 7px; height: 7px; border-radius: 50%; background: var(--c); }
  .durum-p.calisiyor i { box-shadow: 0 0 8px var(--c); animation: genisNabiz 1.4s ease-in-out infinite; }
  @keyframes genisNabiz { 50% { opacity: 0.35; } }
  .akis { display: grid; gap: 2px; font-size: 12.5px; }
  .akis-satir { display: grid; grid-template-columns: 44px minmax(0, 1fr); gap: 2px 10px; padding: 7px 8px; border-radius: 9px; }
  .akis-satir:hover { background: rgba(255, 255, 255, 0.04); }
  .akis-satir time { color: var(--muted); font-variant-numeric: tabular-nums; font-size: 11.5px; padding-top: 1px; }
  .akis-satir .kim { color: #a5b4fc; font-weight: 600; font-size: 11.5px; }
  .akis-satir .ne { grid-column: 2; overflow-wrap: anywhere; color: #d6daf5; }
  .akis-satir.hata .ne { color: #ffb3c0; }
  .etiket-k { display: inline-block; font-size: 10px; padding: 0 6px; border-radius: 6px; margin-left: 6px; border: 1px solid var(--line); color: var(--muted); }
  .etiket-k.hata { border-color: rgba(255, 77, 109, 0.5); color: #ffb3c0; }
  .bos-kutu { border: 1px dashed var(--line-strong); border-radius: 14px; padding: 22px; text-align: center; color: var(--muted); }
  .bos-kutu b { display: block; color: var(--text); font-size: 15px; margin-bottom: 6px; }
  .bos-kutu pre { text-align: left; margin: 12px auto 0; max-width: 640px; overflow-x: auto; padding: 10px 12px; border-radius: 10px; background: rgba(5, 8, 22, 0.85); border: 1px solid var(--line); color: #c7d2fe; font-size: 11.5px; }

  /* Sohbet */
  .sohbet-akis { display: flex; flex-direction: column; gap: 10px; max-width: 820px; margin: 0 auto; }
  .balon { max-width: min(78%, 560px); padding: 9px 12px; border-radius: 14px; border: 1px solid var(--line); background: rgba(56, 189, 248, 0.06); align-self: flex-start; }
  .balon.ben { align-self: flex-end; background: linear-gradient(135deg, rgba(92, 200, 255, 0.16), rgba(166, 107, 255, 0.18)); border-color: rgba(166, 107, 255, 0.4); }
  .balon .ust-satir { display: flex; justify-content: space-between; gap: 10px; color: var(--muted); font-size: 11px; }
  .balon p { margin: 3px 0 0; overflow-wrap: anywhere; white-space: pre-wrap; }
  .olay-kart { align-self: center; width: min(100%, 560px); border: 1px solid var(--line); border-radius: 12px; padding: 9px 12px; background: rgba(255, 255, 255, 0.03); font-size: 13px; }
  .olay-kart.aktif { border-color: rgba(168, 85, 247, 0.55); background: rgba(168, 85, 247, 0.1); }
  .olay-kart.tamam { border-color: rgba(52, 211, 153, 0.4); background: rgba(52, 211, 153, 0.06); }
  .olay-kart .ust-satir { display: flex; justify-content: space-between; gap: 10px; color: var(--muted); font-size: 11px; }
  .olay-kart p { margin: 3px 0 0; overflow-wrap: anywhere; }
  .dosya-tablo { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  .dosya-tablo th { text-align: left; color: var(--muted); font-weight: 600; font-size: 11px; letter-spacing: 0.5px; padding: 6px 8px; border-bottom: 1px solid var(--line); }
  .dosya-tablo td { padding: 7px 8px; border-bottom: 1px solid rgba(130, 140, 255, 0.08); }
  .dosya-tablo td:first-child { font-family: ui-monospace, Consolas, monospace; overflow-wrap: anywhere; }
  .dosya-tablo .s { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .genis-alt { border-top: 1px solid var(--line); padding: 12px 16px; display: grid; gap: 8px; background: rgba(255, 255, 255, 0.02); }
  .genis-alt[hidden] { display: none; }
  .genis-alt .kutu { display: flex; gap: 8px; align-items: flex-end; }
  .genis-alt textarea { flex: 1; min-height: 44px; max-height: 140px; resize: vertical; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--line-strong); background: rgba(5, 8, 22, 0.75); font: inherit; color: inherit; }
  .genis-alt textarea:focus-visible { outline: 2px solid var(--blue); outline-offset: 1px; }
  .genis-alt .alt-satir { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
  .kip { display: inline-flex; gap: 2px; padding: 3px; border-radius: 10px; border: 1px solid var(--line); }
  .kip button { border: 0; background: transparent; color: var(--muted); padding: 5px 11px; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 12.5px; }
  .kip button[aria-pressed="true"] { color: var(--text); background: rgba(124, 92, 255, 0.28); box-shadow: inset 0 0 0 1px rgba(166, 107, 255, 0.6); }

  /* Harita */
  .harita-izgara { display: grid; grid-template-columns: minmax(0, 1fr) 260px; gap: 16px; align-items: start; }
  .harita-arac { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 10px; }
  .harita-arac select { padding: 7px 10px; border-radius: 10px; border: 1px solid var(--line-strong); background: rgba(5, 8, 22, 0.75); }
  .harita-arac select option { background: var(--panel-solid); }
  .harita-arac .sayilar { margin-left: auto; color: var(--muted); font-size: 12px; }
  .harita-kap { border: 1px solid var(--line); border-radius: 14px; background: radial-gradient(800px 400px at 50% 0%, rgba(88, 80, 236, 0.1), transparent 70%), rgba(5, 8, 22, 0.5); overflow: auto; overscroll-behavior: contain; max-height: calc(100dvh - var(--top-h) - 220px); }
  .harita-svg { display: block; min-width: 760px; width: 100%; height: auto; }
  .harita-svg .hs { fill: #8f97c4; font-size: 10.5px; letter-spacing: 1.2px; font-weight: 700; }
  .harita-svg .hk { fill: none; stroke: rgba(150, 160, 255, 0.22); transition: stroke 0.15s, opacity 0.15s; }
  .harita-svg .hk.kanit { stroke: rgba(52, 211, 153, 0.32); stroke-dasharray: 4 3; }
  .harita-svg .hd { cursor: pointer; }
  .harita-svg .hd rect { fill: rgba(14, 18, 40, 0.95); stroke: var(--hc); stroke-opacity: 0.55; transition: stroke-opacity 0.15s, fill 0.15s; }
  .harita-svg .hd circle { fill: var(--hc); }
  .harita-svg .hd text { fill: #e8ebff; font-size: 12px; font-weight: 600; pointer-events: none; }
  .harita-svg .hd.lider { --hc: #ffd58a; } .harita-svg .hd.ekip { --hc: #a78bfa; } .harita-svg .hd.ajan { --hc: #38bdf8; }
  .harita-svg .hd.beceri { --hc: #f472b6; } .harita-svg .hd.bilgi { --hc: #34d399; }
  .harita-svg .hd.beceri text, .harita-svg .hd.bilgi text { font-weight: 500; font-size: 11.5px; }
  .harita-svg .hd:hover rect, .harita-svg .hd.secili rect, .harita-svg .hd.yak rect { stroke-opacity: 1; fill: color-mix(in srgb, var(--hc) 16%, #0e1228); }
  .harita-svg.odak .hk { opacity: 0.12; } .harita-svg.odak .hk.yak { opacity: 1; stroke: rgba(196, 161, 255, 0.85); }
  .harita-svg.odak .hd { opacity: 0.35; } .harita-svg.odak .hd.yak { opacity: 1; }
  .yan-kart { border: 1px solid var(--line); border-radius: 14px; padding: 12px; background: rgba(255, 255, 255, 0.025); margin-bottom: 12px; }
  .yan-kart p { margin: 0 0 8px; font-size: 12.5px; color: #c6cbe8; }
  .kanit { display: grid; gap: 1px; padding: 6px 0; border-bottom: 1px solid rgba(130, 140, 255, 0.08); font-size: 12px; }
  .kanit:last-child { border-bottom: 0; }
  .kanit span { color: var(--muted); font-size: 11px; }
  .kanit code { overflow-wrap: anywhere; color: #c7d2fe; }

  @media (max-width: 900px) {
    .ekip-izgara, .harita-izgara { grid-template-columns: 1fr; }
  }
  @media (max-width: 720px) {
    .genis { top: calc(var(--top-h) + 14px); bottom: 0; width: 100vw; border-radius: 18px 18px 0 0; border-bottom: 0; padding-bottom: env(safe-area-inset-bottom); }
    .genis-bas { padding: 12px; gap: 10px; }
    .genis-bas .avatar { display: none; }
    .sekmeler { order: 3; width: 100%; overflow-x: auto; }
    .sekmeler button { flex: 1; padding: 7px 8px; }
    .genis-govde { padding: 12px; }
    .uye { grid-template-columns: auto minmax(0, 1fr) auto; }
    .uye .sayi { display: none; }
    .balon { max-width: 90%; }
    .genis-alt { padding: 10px 12px; }
    .harita-kap { max-height: none; }
  }
  @media (prefers-reduced-motion: reduce) {
    .genis, .genis-perde { transition: none; }
    .durum-p.calisiyor i { animation: none; }
  }
`;

const DURUM_P = {
  'çalışıyor': { ad: 'Çalışıyor', renk: '#c084fc', sinif: 'calisiyor' },
  bitti: { ad: 'Bitti', renk: '#34d399', sinif: 'bitti' },
  sessiz: { ad: 'Sessiz', renk: '#94a3b8', sinif: 'sessiz' },
};
const AYAR_SATIRI = `"PostToolUse": [{ "hooks": [{ "type": "command", "command": "node \\"$CLAUDE_PROJECT_DIR/scripts/etkinlik-kaydi.mjs\\"", "async": true }] }]`;

export function ekipMerkeziKur(o) {
  const { esc, gonder, bildir, durumAl, gecenSure, saat, durumBilgisi, ajanRengi, basHarfler, ekipAdi, paneliKapat } = o;
  const stil = document.createElement('style');
  stil.textContent = STIL;
  document.head.append(stil);
  const perde = Object.assign(document.createElement('div'), { className: 'genis-perde' });
  const el = document.createElement('section');
  el.className = 'genis';
  el.id = 'ekipMerkezi';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Ekip Merkezi');
  el.inert = true;
  el.innerHTML = '<div class="genis-bas" id="emBas"></div><div class="genis-govde" id="emGovde"></div><form class="genis-alt" id="emAlt" autocomplete="off" hidden></form>';
  document.body.append(perde, el);
  const bas = el.querySelector('#emBas'), govde = el.querySelector('#emGovde'), alt = el.querySelector('#emAlt');

  let mod = null;            // 'ekip' | 'harita' | 'sohbet'
  let ajanId = null, sekme = 'mesajlar', kip = 'gorev';
  let imza = '', sonVeriImza = '';
  let sohbetVeri = null;     // { iletisim, etkinlik }
  let haritaHam = null, haritaKayit = null, filtre = { ekip: '', ajan: '' };
  let istekNo = 0, haritaTazeleniyor = false;

  const durum = () => durumAl();
  const ajanAdi = (id) => durum()?.ajanlar.find((a) => a.id === id)?.ad ?? null;
  const kisiAdi = (id) => (id === 'yonetici' ? 'Siz' : ajanAdi(id) ?? id);
  const altAjanAdi = (tur) => ajanAdi(tur) ?? tur ?? 'alt ajan';
  const durumHapi = (d, ek = '') => {
    const b = DURUM_P[d] ?? DURUM_P.sessiz;
    return `<span class="durum-p ${b.sinif}" style="--c:${b.renk}"${ek}><i></i>${b.ad}</span>`;
  };

  // ---------- Ekip ----------
  function ekipIcerigi(d) {
    const e = d.etkinlik ?? { toplam: 0, ekip: [], son: [] };
    if (!e.toplam) {
      return `<div class="bos-kutu"><b>Henüz etkinlik yok</b>
        Claude Code'daki lider ajan ve alt ajanlar araç kullandıkça burada canlı listelenir.
        Kayıt için proje ayarlarına etkinlik hook'u eklenmelidir (README › Ekip Merkezi):
        <pre>${esc(AYAR_SATIRI)}</pre></div>`;
    }
    const oturumlar = e.ekip.length ? e.ekip.map((s) => {
      const lider = s.lider;
      const liderSatir = `<div class="uye lider" data-uye="lider">
          <span class="rol lider">Lider</span>
          <span class="ad">${esc(d.ofis?.yonetici?.unvan ?? 'Genel Yönetici')}<small>Claude Code ana oturumu</small></span>
          <span class="sayi"><b>${lider?.arac_sayisi ?? 0}</b>araç</span>
          ${lider ? durumHapi(lider.durum, lider.durum === 'sessiz' ? ' title="15 dakikadır kayıt gelmedi"' : '') : '<span class="durum-p" style="--c:#64748b"><i></i>Kayıt yok</span>'}
          <span class="simdi" title="${esc(lider?.simdi ?? '')}">${esc(lider ? (lider.bekledigi?.length && lider.simdi ? `${lider.simdi} · alt ajanı bekliyor` : lider.simdi ?? '—') : 'Lider kaydı yok')}</span>
        </div>`;
      const altlar = s.alt_ajanlar.map((a) => {
        const pinar = ajanAdi(a.tur);
        const etiket = `<span class="rol alt">Alt ajan</span>
          <span class="ad">${esc(altAjanAdi(a.tur))}<small>${esc(pinar ? a.tur : 'Claude Code alt ajanı')}</small></span>
          <span class="sayi"><b>${a.arac_sayisi}</b>araç${a.hata_sayisi ? ` · ${a.hata_sayisi} hata` : ''}</span>
          ${durumHapi(a.durum)}
          <span class="simdi" title="${esc(a.simdi ?? '')}">${esc(a.simdi ?? '—')}</span>`;
        return pinar
          ? `<button type="button" class="uye alt" data-sohbet="${esc(a.tur)}" title="${esc(pinar)} ile sohbeti aç">${etiket}</button>`
          : `<div class="uye alt">${etiket}</div>`;
      }).join('');
      return `<article class="oturum">
        <header><span><b>${esc(s.klasor ?? 'Claude Code')}</b> · oturum ${esc(String(s.oturum).slice(0, 8))}</span><span>${esc(gecenSure(s.son))}</span></header>
        ${liderSatir}${altlar}
      </article>`;
    }).join('') : '<p class="bos">Son 24 saatte etkin oturum yok.</p>';
    const akis = e.son.map((k) => `
        <div class="akis-satir${k.hata ? ' hata' : ''}">
          <time datetime="${esc(k.zaman)}">${esc(saat(k.zaman))}</time>
          <span class="kim">${esc(k.ajan_id ? altAjanAdi(k.ajan_turu) : 'Lider')}${k.arac ? `<span class="etiket-k">${esc(k.arac)}</span>` : ''}${k.hata ? '<span class="etiket-k hata">hata</span>' : ''}</span>
          <span class="ne">${esc(k.ozet ?? '')}</span>
        </div>`).join('');
    return `<div class="ekip-izgara">
      <section><h3>Ekip · lider ve alt ajanlar</h3>${oturumlar}</section>
      <section><h3>Son etkinlik</h3><div class="akis">${akis}</div></section>
    </div>`;
  }

  // ---------- Sohbet ----------
  function sohbetMesajlari(a) {
    const ogeler = [];
    for (const m of sohbetVeri?.iletisim?.mesajlar ?? []) ogeler.push({ z: m.zaman, html: `
        <div class="balon${m.gonderen === 'yonetici' ? ' ben' : ''}">
          <div class="ust-satir"><span>${esc(kisiAdi(m.gonderen))} → ${esc(kisiAdi(m.alici))}${m.tur && m.tur !== 'mesaj' ? ` · ${esc(m.tur)}` : ''}</span><span>${esc(saat(m.zaman))}</span></div>
          <p>${esc(m.metin)}</p>
        </div>` });
    const gorevler = [...(a.aktif_gorev ? [a.aktif_gorev] : []), ...a.son_isler];
    for (const g of gorevler) {
      ogeler.push({ z: g.olusturma, html: `
        <div class="olay-kart${g.durum === 'aktif' ? ' aktif' : ''}">
          <div class="ust-satir"><span>Görev verildi · ${esc(g.id)} · ${esc(g.oncelik)}</span><span>${esc(saat(g.olusturma))}</span></div>
          <p><b>${esc(g.baslik)}</b></p>${g.aciklama ? `<p class="not">${esc(g.aciklama)}</p>` : ''}
        </div>` });
      if (g.bitis) ogeler.push({ z: g.bitis, html: `
        <div class="olay-kart ${g.durum === 'tamamlandı' ? 'tamam' : ''}">
          <div class="ust-satir"><span>${esc(g.id)} · ${esc(g.durum)}</span><span>${esc(saat(g.bitis))}</span></div>
          <p>${esc(g.sonuc ?? (g.durum === 'tamamlandı' ? 'Tamamlandı.' : 'Durduruldu.'))}</p>
        </div>` });
    }
    for (const t of sohbetVeri?.iletisim?.toplantilar ?? []) ogeler.push({ z: t.baslangic, html: `
        <div class="olay-kart"><div class="ust-satir"><span>${esc(t.tur)} · ${esc(t.id)} · ${esc(t.durum)}</span><span>${esc(saat(t.baslangic))}</span></div><p>${esc(t.konu)}</p></div>` });
    for (const c of sohbetVeri?.iletisim?.aramalar ?? []) ogeler.push({ z: c.baslangic, html: `
        <div class="olay-kart"><div class="ust-satir"><span>Arama · ${esc(c.id)} · ${esc(c.durum)}</span><span>${esc(saat(c.baslangic))}</span></div><p>${esc(kisiAdi(c.arayan))} → ${esc(kisiAdi(c.aranan))}${c.konu ? ` · ${esc(c.konu)}` : ''}</p></div>` });
    ogeler.sort((p, q) => String(p.z).localeCompare(String(q.z)));
    if (!sohbetVeri) return '<p class="bos">Yükleniyor…</p>';
    if (!ogeler.length) return `<div class="bos-kutu"><b>Henüz mesaj yok</b>${esc(a.ad)} ile ilk mesajı ya da görevi aşağıdaki kutudan gönderin.</div>`;
    return `<div class="sohbet-akis">${ogeler.map((x) => x.html).join('')}</div>`;
  }
  function sohbetEtkinlik(a) {
    const e = sohbetVeri?.etkinlik;
    if (!e) return '<p class="bos">Yükleniyor…</p>';
    if (!e.kayitlar.length) {
      return `<div class="bos-kutu"><b>Henüz etkinlik yok</b>${esc(a.ad)} Claude Code'da alt ajan (<code>${esc(a.id)}</code>) olarak çalıştığında araç çağrıları burada görünür.</div>`;
    }
    return `<div class="akis">${e.kayitlar.map((k) => `
        <div class="akis-satir${k.hata ? ' hata' : ''}">
          <time datetime="${esc(k.zaman)}">${esc(saat(k.zaman))}</time>
          <span class="kim">${esc(gecenSure(k.zaman))}${k.arac ? `<span class="etiket-k">${esc(k.arac)}</span>` : ''}${k.hata ? '<span class="etiket-k hata">hata</span>' : ''}${Number.isFinite(k.sure_ms) ? `<span class="etiket-k">${k.sure_ms} ms</span>` : ''}</span>
          <span class="ne">${esc(k.ozet ?? '')}</span>
        </div>`).join('')}</div>`;
  }
  function sohbetDosyalar(a) {
    const e = sohbetVeri?.etkinlik;
    if (!e) return '<p class="bos">Yükleniyor…</p>';
    if (!e.dosyalar.length) return `<div class="bos-kutu"><b>Dosya kaydı yok</b>${esc(a.ad)} adlı ajanın okuduğu ya da yazdığı dosyalar etkinlik kayıtlarından listelenir.</div>`;
    return `<table class="dosya-tablo"><thead><tr><th>Dosya</th><th class="s">Okuma</th><th class="s">Yazma</th><th class="s">Son erişim</th></tr></thead><tbody>${e.dosyalar.map((f) => `
        <tr><td>${esc(f.yol)}</td><td class="s">${f.okuma}</td><td class="s">${f.yazma}</td><td class="s">${esc(gecenSure(f.son))}</td></tr>`).join('')}</tbody></table>`;
  }
  const gorevVerilebilir = (a, d) => a && d.mesai.durum === 'açık' && a.durum === 'boşta' && !a.aktif_gorev;
  function altKutuCiz() {
    const d = durum(), a = d?.ajanlar.find((x) => x.id === ajanId);
    if (!a) return;
    const metin = alt.querySelector('textarea')?.value ?? '';
    const uygun = gorevVerilebilir(a, d);
    if (!uygun && kip === 'gorev' && !alt.dataset.elle) kip = 'mesaj';
    if (uygun && !alt.dataset.elle) kip = 'gorev';
    alt.innerHTML = `
      <div class="kutu">
        <textarea id="emMetin" rows="2" maxlength="2000" placeholder="Ajana bir iş verin…" aria-label="${esc(a.ad)} adlı ajana iş ya da mesaj"></textarea>
        <button class="dugme ana" type="submit">Gönder</button>
      </div>
      <div class="alt-satir">
        <div class="kip" role="group" aria-label="Gönderim türü">
          <button type="button" data-kip="gorev" aria-pressed="${kip === 'gorev'}">Görev olarak ver</button>
          <button type="button" data-kip="mesaj" aria-pressed="${kip === 'mesaj'}">Mesaj gönder</button>
        </div>
        <span class="not" id="emIpucu">${kip === 'gorev'
          ? (uygun ? 'Görev, ajan_gorevlendir ile aynı yoldan atanır. Enter gönderir, Shift+Enter yeni satır.' : d.mesai.durum !== 'açık' ? 'Görev için önce mesaiyi başlatın; mesaj gönderebilirsiniz.' : `${esc(a.ad)} şu an "${esc(durumBilgisi(a.durum).ad)}"; görev için boşta olmalı.`)
          : 'Mesaj iletişim kayıtlarına yazılır; ajanın ekranında bildirim belirir.'}</span>
      </div>`;
    const t = alt.querySelector('textarea');
    t.value = metin;
    alt.dataset.imza = JSON.stringify([ajanId, kip, alt.dataset.elle ?? '', a.durum, a.aktif_gorev?.id, d.mesai.durum]);
  }

  // ---------- Harita ----------
  function haritaIcerigi(d) {
    if (!haritaHam || !haritaKayit) return '<p class="bos">Harita yükleniyor…</p>';
    // Ajan listesi canlı durumdan: yeni eklenen ajan da görünür; tanım ve yetenek sunucudan
    const tanim = new Map(haritaHam.ajanlar.map((a) => [a.id, a]));
    const ajanlar = d.ajanlar.map((a) => ({ ...a, tanim: tanim.get(a.id)?.tanim ?? null }));
    const ekipler = new Map();
    for (const a of ajanlar) { const e = ekipAdi(a); ekipler.set(e.anahtar, e.ad); }
    if (filtre.ekip && !ekipler.has(filtre.ekip)) filtre.ekip = '';
    if (filtre.ajan && !ajanlar.some((a) => a.id === filtre.ajan && (!filtre.ekip || ekipAdi(a).anahtar === filtre.ekip))) filtre.ajan = '';
    const veri = haritaVerisi({ ajanlar, kayitlar: haritaKayit, ekipAdi, liderAdi: d.ofis?.yonetici?.unvan ?? 'Genel Yönetici' }, filtre);
    const seciliAjan = filtre.ajan ? ajanlar.find((a) => a.id === filtre.ajan) : null;
    const ajanSecenek = ajanlar.filter((a) => !filtre.ekip || ekipAdi(a).anahtar === filtre.ekip);
    const kanitlar = veri.kanitlar.length ? veri.kanitlar.map((k) => `
        <div class="kanit"><span>${esc(k.ajan_id ? altAjanAdi(k.ajan_turu) : 'Lider')} · ${k.islem === 'yazma' ? 'yazdı' : 'okudu'} · ${esc(gecenSure(k.zaman))}</span><code>${esc(k.dosya)}</code></div>`).join('')
      : '<p class="bos">Bu seçim için dosya erişimi kaydı yok. Kanıtlar Claude Code etkinlik kayıtlarından gelir.</p>';
    return `<div class="harita-arac">
        <select id="emEkip" aria-label="Ekibe göre süz"><option value="">Tüm ekipler</option>${[...ekipler].map(([k, ad]) => `<option value="${esc(k)}" ${filtre.ekip === k ? 'selected' : ''}>${esc(ad)}</option>`).join('')}</select>
        <select id="emAjan" aria-label="Ajana göre süz"><option value="">Tüm ajanlar</option>${ajanSecenek.map((a) => `<option value="${esc(a.id)}" ${filtre.ajan === a.id ? 'selected' : ''}>${esc(a.ad)}</option>`).join('')}</select>
        ${filtre.ekip || filtre.ajan ? '<button class="dugme" type="button" data-harita="sifirla">Süzgeci temizle</button>' : ''}
        <span class="sayilar" id="emSayilar">${veri.sayilar.ekip} ekip · ${veri.sayilar.ajan} ajan · ${veri.sayilar.beceri} beceri · ${veri.sayilar.bilgi} bilgi düğümü</span>
      </div>
      <div class="harita-izgara">
        <div class="harita-kap" id="emHarita">${haritaSvg(veri, esc, seciliAjan ? `ajan:${seciliAjan.id}` : null)}</div>
        <aside>
          ${seciliAjan ? `<div class="yan-kart">
            <h3>${esc(seciliAjan.ad)}</h3>
            <p>${esc(seciliAjan.tanim?.aciklama || seciliAjan.gorev)}</p>
            ${seciliAjan.tanim ? `<p class="not">Araçlar: ${seciliAjan.tanim.araclar.map(esc).join(', ') || '—'} · <code>${esc(seciliAjan.tanim.dosya)}</code></p>` : '<p class="not">Claude Code ajan tanımı (.claude/agents) yok.</p>'}
            <button class="dugme" type="button" data-sohbet="${esc(seciliAjan.id)}">Sohbeti aç</button>
          </div>` : ''}
          <div class="yan-kart"><h3>Son kanıtlar</h3>${kanitlar}</div>
          <p class="not">Düğüme tıklayın: ekip ve ajan süzülür, Lider süzgeci temizler. Beceriler ajan kayıtlarından, bilgi düğümleri okunan/yazılan dosyaların klasörlerinden gelir.</p>
        </aside>
      </div>`;
  }
  async function haritaYukle() {
    try {
      const [b, e] = await Promise.all([fetch('/api/beceriler'), fetch('/api/etkinlik?limit=500')]);
      if (!b.ok || !e.ok) throw new Error();
      haritaHam = await b.json();
      haritaKayit = (await e.json()).kayitlar.reverse();   // eskiden yeniye
    } catch {
      haritaHam = { ajanlar: [] };
      haritaKayit = [];
      bildir('Beceri haritası verisi alınamadı.', true);
    }
    imza = '';
    ciz();
  }

  // Her çağrı yeni bir istek açar; yalnızca en son isteğin yanıtı kullanılır (ajan değişimi ve SSE yarışı olmaz)
  async function sohbetYukle() {
    if (!ajanId) return;
    const no = ++istekNo, id = ajanId;
    let veri;
    try {
      const q = encodeURIComponent(id);
      const [i, e] = await Promise.all([fetch(`/api/iletisim?ajan=${q}`), fetch(`/api/etkinlik?ajan=${q}&limit=300`)]);
      if (!i.ok || !e.ok) throw new Error();
      veri = { iletisim: await i.json(), etkinlik: await e.json() };
    } catch {
      if (no !== istekNo) return;
      veri = { iletisim: { mesajlar: [], aramalar: [], toplantilar: [] }, etkinlik: { kayitlar: [], dosyalar: [], toplam: 0 } };
      bildir('Sohbet kayıtları alınamadı.', true);
    }
    if (no !== istekNo || id !== ajanId) return;
    sohbetVeri = veri;
    imza = '';
    ciz(true);
  }

  // ---------- Çizim ----------
  function basCiz(d) {
    if (mod === 'sohbet') {
      const a = d.ajanlar.find((x) => x.id === ajanId);
      const db = durumBilgisi(a.durum);
      const n = (s) => (sohbetVeri ? `<span class="n">${s}</span>` : '');
      const mesajSay = sohbetVeri ? sohbetVeri.iletisim.mesajlar.length : 0;
      return `<div class="avatar" style="background:${ajanRengi(a.id)}">${esc(basHarfler(a.ad))}</div>
        <div class="baslik-kutu"><h2>${esc(a.ad)}</h2><p>${esc(a.unvan || a.gorev)} · <span style="color:${db.renk}">${esc(db.ad)}</span>${a.aktif_gorev ? ` · ${esc(a.aktif_gorev.baslik)}` : ''}</p></div>
        <nav class="sekmeler" role="tablist" aria-label="Sohbet sekmeleri">
          <button type="button" role="tab" data-sekme="mesajlar" aria-selected="${sekme === 'mesajlar'}">Mesajlar${n(mesajSay)}</button>
          <button type="button" role="tab" data-sekme="etkinlik" aria-selected="${sekme === 'etkinlik'}">Etkinlik${n(sohbetVeri?.etkinlik.toplam ?? 0)}</button>
          <button type="button" role="tab" data-sekme="dosyalar" aria-selected="${sekme === 'dosyalar'}">Dosyalar${n(sohbetVeri?.etkinlik.dosyalar.length ?? 0)}</button>
        </nav>
        <button class="dugme" type="button" data-mod="ekip" title="Ekip görünümü">Ekip</button>
        <button class="dugme kapat" type="button" data-em="kapat" aria-label="Paneli kapat">×</button>`;
    }
    const e = d.etkinlik ?? { ekip: [] };
    const calisan = e.ekip.reduce((t, s) => t + (s.lider?.durum === 'çalışıyor' ? 1 : 0) + s.alt_ajanlar.filter((a) => a.durum === 'çalışıyor').length, 0);
    return `<div class="avatar" style="background:linear-gradient(135deg,#ffd58a,#a78bfa)">◎</div>
      <div class="baslik-kutu"><h2>Ekip Merkezi</h2><p>${mod === 'ekip' ? `Claude Code lider ve alt ajanları · ${calisan} çalışıyor · ${e.toplam ?? 0} kayıt` : 'Lider → ekip → ajan → beceri → erişilen bilgi'}</p></div>
      <nav class="sekmeler" role="tablist" aria-label="Ekip Merkezi sekmeleri">
        <button type="button" role="tab" data-mod="ekip" aria-selected="${mod === 'ekip'}">Ekip</button>
        <button type="button" role="tab" data-mod="harita" aria-selected="${mod === 'harita'}">Beceri haritası</button>
      </nav>
      <button class="dugme kapat" type="button" data-em="kapat" aria-label="Paneli kapat">×</button>`;
  }

  function ciz(enAlta = false) {
    const d = durum();
    if (!mod || !d) return;
    if (mod === 'sohbet' && !d.ajanlar.some((a) => a.id === ajanId)) return kapat();
    const a = mod === 'sohbet' ? d.ajanlar.find((x) => x.id === ajanId) : null;
    const yeni = JSON.stringify([mod, ajanId, sekme, filtre, mod === 'ekip' ? [d.etkinlik, d.ofis] : null,
      a ? [a, d.mesai.durum, sohbetVeri] : null, mod === 'harita' ? [d.ajanlar.map((x) => [x.id, x.ad, x.departman, x.calisma_alani]), !!haritaHam, haritaKayit?.length] : null]);
    if (yeni === imza) return;
    imza = yeni;
    const kayma = govde.scrollTop, altta = govde.scrollHeight - govde.scrollTop - govde.clientHeight < 40;
    const odak = document.activeElement?.closest?.('#emBas') ? document.activeElement.dataset.sekme ?? document.activeElement.dataset.mod : null;
    bas.innerHTML = basCiz(d);
    govde.innerHTML = mod === 'ekip' ? ekipIcerigi(d) : mod === 'harita' ? haritaIcerigi(d)
      : sekme === 'mesajlar' ? sohbetMesajlari(a) : sekme === 'etkinlik' ? sohbetEtkinlik(a) : sohbetDosyalar(a);
    if (odak) bas.querySelector(`[data-sekme="${odak}"], [data-mod="${odak}"]`)?.focus();
    if (mod === 'sohbet') {
      if (!alt.querySelector('textarea') || alt.dataset.ajan !== ajanId) { alt.dataset.ajan = ajanId; delete alt.dataset.elle; altKutuCiz(); }
      else ipucuGuncelle(d, a);
      govde.scrollTop = sekme === 'mesajlar' && (enAlta || altta) ? govde.scrollHeight : kayma;
    } else govde.scrollTop = kayma;
  }
  function ipucuGuncelle() {
    // Yazılan metin ve imleç kaybolmasın: yalnızca kip ya da uygunluk değiştiyse kutu yenilenir
    const d = durum(), a = d?.ajanlar.find((x) => x.id === ajanId);
    const anahtar = JSON.stringify([ajanId, kip, alt.dataset.elle ?? '', a?.durum, a?.aktif_gorev?.id, d?.mesai.durum]);
    if (anahtar === alt.dataset.imza) return;
    const t0 = alt.querySelector('textarea');
    const metin = t0.value, odakta = document.activeElement === t0, [s0, s1] = [t0.selectionStart, t0.selectionEnd];
    altKutuCiz();
    const t = alt.querySelector('textarea');
    t.value = metin;
    if (odakta) { t.focus(); t.setSelectionRange(s0, s1); }
  }

  function ac(yeniMod, arg = null) {
    if (yeniMod === 'sohbet') {
      if (!durum()?.ajanlar.some((a) => a.id === arg)) return;
      if (ajanId !== arg) { sohbetVeri = null; sekme = 'mesajlar'; }
      ajanId = arg;
      sonVeriImza = '';
      sohbetYukle();
    } else {
      ajanId = null;
      if (yeniMod === 'harita' && (mod !== 'harita' || !haritaHam)) { haritaHam = null; haritaKayit = null; haritaYukle(); }
    }
    mod = yeniMod;
    alt.hidden = mod !== 'sohbet';
    if (mod !== 'sohbet') alt.innerHTML = '';
    imza = '';
    paneliKapat?.();
    el.classList.add('acik');
    perde.classList.add('acik');
    el.inert = false;
    document.body.classList.add('genis-acik');
    ciz(true);
    // Dokunmatik ekranda klavye kendiliğinden açılmasın
    if (mod === 'sohbet' && matchMedia('(pointer: fine)').matches) setTimeout(() => alt.querySelector('textarea')?.focus({ preventScroll: true }), 60);
  }
  function kapat() {
    mod = null;
    ajanId = null;
    el.classList.remove('acik');
    perde.classList.remove('acik');
    el.inert = true;
    document.body.classList.remove('genis-acik');
  }

  // Canlı güncelleme: SSE durumundan; sohbet açıksa ilgili kayıtlar değişince yeniden okunur
  function guncelle(d) {
    if (!mod) return;
    if (mod === 'sohbet') {
      const a = d.ajanlar.find((x) => x.id === ajanId);
      const veriImza = JSON.stringify([d.iletisim?.sayilar, d.etkinlik?.son_zaman, a?.aktif_gorev?.id, a?.son_isler?.[0]?.id]);
      if (sonVeriImza && veriImza !== sonVeriImza) sohbetYukle();
      sonVeriImza = veriImza;
    } else if (mod === 'harita' && haritaKayit && !haritaTazeleniyor && (d.etkinlik?.son_zaman ?? null) !== (haritaKayit.at(-1)?.zaman ?? null)) {
      haritaTazeleniyor = true;
      fetch('/api/etkinlik?limit=500').then((r) => r.json()).then((e) => { haritaKayit = e.kayitlar.reverse(); imza = ''; ciz(); })
        .catch(() => {}).finally(() => { haritaTazeleniyor = false; });
    }
    ciz();
  }

  // ---------- Olaylar ----------
  perde.addEventListener('click', kapat);
  el.addEventListener('click', (e) => {
    const t = e.target.closest('[data-em], [data-mod], [data-sekme], [data-sohbet], [data-kip], [data-harita], .hd');
    if (!t) return;
    if (t.dataset.em === 'kapat') return kapat();
    if (t.dataset.mod) return ac(t.dataset.mod);
    if (t.dataset.sohbet) return ac('sohbet', t.dataset.sohbet);
    if (t.dataset.sekme) { sekme = t.dataset.sekme; imza = ''; return ciz(sekme === 'mesajlar'); }
    if (t.dataset.kip) { kip = t.dataset.kip; alt.dataset.elle = '1'; return ipucuGuncelle(durum()); }
    if (t.dataset.harita === 'sifirla') { filtre = { ekip: '', ajan: '' }; return ciz(); }
    if (t.classList.contains('hd')) {
      const id = t.dataset.id;
      if (id === 'lider') filtre = { ekip: '', ajan: '' };
      else if (id.startsWith('ekip:')) filtre = { ekip: id.slice(5), ajan: '' };
      else if (id.startsWith('ajan:')) filtre = { ...filtre, ajan: id.slice(5) };
      else return;
      ciz();
    }
  });
  el.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('hd')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'emMetin') { e.preventDefault(); alt.requestSubmit(); }
  });
  el.addEventListener('change', (e) => {
    if (e.target.id === 'emEkip') { filtre = { ekip: e.target.value, ajan: '' }; ciz(); }
    if (e.target.id === 'emAjan') { filtre = { ...filtre, ajan: e.target.value }; ciz(); }
  });
  // Haritada düğümün üstüne gelince bağlantıları vurgula
  el.addEventListener('pointerover', (e) => {
    const svg = e.target.closest?.('.harita-svg');
    if (!svg) return;
    const hd = e.target.closest('.hd');
    svg.querySelectorAll('.yak').forEach((x) => x.classList.remove('yak'));
    svg.classList.toggle('odak', !!hd);
    if (!hd) return;
    const id = hd.dataset.id;
    hd.classList.add('yak');
    for (const k of svg.querySelectorAll('.hk')) {
      if (k.dataset.a !== id && k.dataset.b !== id) continue;
      k.classList.add('yak');
      svg.querySelector(`.hd[data-id="${CSS.escape(k.dataset.a === id ? k.dataset.b : k.dataset.a)}"]`)?.classList.add('yak');
    }
  });
  el.addEventListener('pointerleave', () => el.querySelector('.harita-svg')?.classList.remove('odak'), true);
  alt.addEventListener('submit', async (e) => {
    e.preventDefault();
    const t = alt.querySelector('textarea'), dugme = alt.querySelector('button[type=submit]');
    const metin = t.value.trim();
    if (!metin || !ajanId) return;
    let tamam;
    if (kip === 'gorev') {
      const tekSatir = metin.replace(/\s+/g, ' ');
      if (tekSatir.length < 3) return bildir('Görev en az 3 karakter olmalı.', true);
      const baslik = tekSatir.length > 120 ? `${tekSatir.slice(0, 119)}…` : tekSatir;
      tamam = await gonder(`/api/ajanlar/${encodeURIComponent(ajanId)}/gorev`, { baslik, ...(baslik !== metin ? { aciklama: metin } : {}), oncelik: 'normal' }, dugme);
    } else {
      tamam = await gonder('/api/mesajlar', { alici: ajanId, metin: metin.slice(0, 500) }, dugme);
    }
    if (tamam) {
      const t2 = alt.querySelector('textarea');
      if (t2) t2.value = '';
      sohbetYukle();
    }
  });

  return {
    ac, kapat, guncelle,
    acikMi: () => !!mod,
    hali: () => ({ mod, ajan: ajanId, sekme, kip, filtre: { ...filtre } }),
  };
}
