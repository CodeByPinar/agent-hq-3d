// Bilgisayar ekranları: her ajanın çift monitörü rolüne ve gerçek görev durumuna göre canlı içerik gösterir.
//   kod       : kod düzenleyici + terminal ve test çıktıları
//   arastirma : tarayıcı (arama sonuçları, makale) + veri tablosu
//   rapor     : hesap tablosu + rapor belgesi ve grafik
//   tasarim   : tasarım tuvali (çerçeveler, katmanlar) + renk ve bileşen paneli
//   ag        : ağ topolojisi + terminal
// Ajan çalışmıyorsa bekleme ekranı, masasında değilse kilit ekranı görünür. Mesaj, arama ve toplantı
// bildirimleri gerçek iletişim kayıtlarından gelir ve ekranın üstünde belirir.

const YAZI = 'system-ui, "Segoe UI", sans-serif', TEK = 'ui-monospace, Consolas, monospace';
const istSaat = () => new Date().toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' });

// Rol: kimlik, unvan, görev tanımı ve yeteneklerden çıkarılır. Sıra önemlidir: önce ayırt edici ifadeler denenir
// (ör. izleme görevinde "test sonuçları", kod incelemede "rapor" geçer).
export function rolBul(ajan) {
  const m = `${ajan.id} ${ajan.unvan ?? ''} ${ajan.gorev} ${(ajan.yetenekler || []).join(' ')}`.toLocaleLowerCase('tr-TR');
  if (/izleme|izleyici|monitor/.test(m)) return 'izleme';
  if (/sürüm|yayın|yayin|build|release/.test(m)) return 'yayin';
  if (/sızıntı|onay denetimi|güvenlik uzman|bilgi güvenliği|güvenlik analiz|penetrasyon|sızma test/.test(m)) return 'guvenlik';
  if (/ui\/ux|arayüz tasarım|deneyim tasarım|tasarımcı|tasarım stüdyo/.test(m)) return 'tasarim';
  if (/ağ yönetim|network|cisco|sanallaştırma|proxmox|kubernetes|bulut altyapı/.test(m)) return 'ag';
  if (/yazılım|geliştir|developer|program/.test(m)) return 'kod';
  if (/incele|review/.test(m)) return 'inceleme';
  if (/test|kalite güvence|qa\b/.test(m)) return 'test';
  if (/araştır|arastir|pazar|rakip|trend|research/.test(m)) return 'arastirma';
  if (/rapor|excel|tablo|doküman|veri analiz/.test(m)) return 'rapor';
  if (/asistan|taslak|toplantı not|planlama|sekreter/.test(m)) return 'asistan';
  if (/kod/.test(m)) return 'kod';
  return 'genel';
}

// Rol başına iki monitörün içeriği (çalışırken)
const ROL_EKRANLARI = {
  kod: [kodEditoru, terminal],
  inceleme: [kodEditoru, raporBelgesi],
  test: [terminal, kodEditoru],
  arastirma: [tarayici, veriTablosu],
  rapor: [hesapTablosu, raporBelgesi],
  asistan: [raporBelgesi, tarayici],
  izleme: [veriTablosu, terminal],
  guvenlik: [terminal, raporBelgesi],
  yayin: [terminal, hesapTablosu],
  tasarim: [tasarimTuvali, tasarimPaneli],
  ag: [agTopolojisi, terminal],
};

// Tasarım aracı: çerçeveler ve imleç
function tasarimTuvali(c, G, Y, K, tohum, t) {
  zemin(c, G, Y, '#1e1e24');
  baslikCubugu(c, G, 'tasarım — ekranlar', '#f9a8d4');
  const r = K.rastgele(tohum * 3 + 1);
  for (let i = 0; i < 3; i++) {
    const x = 16 + i * ((G - 32) / 3), w = (G - 32) / 3 - 14, y = 34;
    c.fillStyle = '#f8fafc';
    c.fillRect(x, y, w, Y - 50);
    c.fillStyle = ['#a78bfa', '#38bdf8', '#f472b6'][i];
    c.fillRect(x + 6, y + 8, w - 12, 18);
    c.fillStyle = '#e2e8f0';
    for (let k = 0; k < 4; k++) c.fillRect(x + 6, y + 34 + k * 16, (w - 12) * (0.5 + r() * 0.5), 9);
    c.fillStyle = '#cbd5e1';
    c.fillRect(x + 6, Y - 40, w - 12, 18);
  }
  const ix = 30 + ((t * 40 + tohum * 17) % (G - 60)), iy = 60 + Math.abs(Math.sin(t * 0.8)) * (Y - 110);
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(ix, iy); c.lineTo(ix + 9, iy + 12); c.lineTo(ix + 3, iy + 12); c.closePath();
  c.fill();
}
function tasarimPaneli(c, G, Y, K, tohum, t) {
  zemin(c, G, Y, '#18181d');
  baslikCubugu(c, G, 'bileşenler ve renkler', '#f9a8d4');
  const renkler = ['#a78bfa', '#38bdf8', '#f472b6', '#34d399', '#fbbf24', '#0f172a'];
  renkler.forEach((rk, i) => { c.fillStyle = rk; c.fillRect(14 + i * 34, 34, 26, 26); });
  c.font = `9px ${TEK}`;
  c.fillStyle = '#cbd5e1';
  ['Button / Primary', 'Card / Elevated', 'Input / Default', 'Modal / Dialog'].forEach((ad, i) => {
    const y = 80 + i * 22;
    c.fillStyle = i === Math.floor(t) % 4 ? '#2a2540' : 'transparent';
    c.fillRect(10, y - 9, G - 20, 18);
    c.fillStyle = '#cbd5e1';
    c.fillText(ad, 16, y + 3);
  });
}
// Ağ topolojisi: düğümler ve akan paketler
function agTopolojisi(c, G, Y, K, tohum, t) {
  zemin(c, G, Y, '#06101c');
  baslikCubugu(c, G, 'ağ topolojisi', '#7dd3fc');
  const n = [[G / 2, 44], [G * 0.25, 100], [G * 0.75, 100], [G * 0.12, 160], [G * 0.38, 160], [G * 0.62, 160], [G * 0.88, 160]];
  const kenar = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]];
  c.strokeStyle = '#1e3a5f';
  c.lineWidth = 2;
  for (const [a, b] of kenar) { c.beginPath(); c.moveTo(...n[a]); c.lineTo(...n[b]); c.stroke(); }
  kenar.forEach(([a, b], i) => {
    const k = (t * 0.7 + i * 0.37 + tohum) % 1;
    c.fillStyle = '#38bdf8';
    c.fillRect(n[a][0] + (n[b][0] - n[a][0]) * k - 2, n[a][1] + (n[b][1] - n[a][1]) * k - 2, 4, 4);
  });
  n.forEach(([x, y], i) => { c.fillStyle = i ? '#a78bfa' : '#34d399'; c.fillRect(x - 12, y - 8, 24, 16); });
}

const zemin = (c, G, Y, renk = '#070a18') => { c.globalAlpha = 1; c.fillStyle = renk; c.fillRect(0, 0, G, Y); };
function baslikCubugu(c, G, yazi, renk) {
  c.fillStyle = '#10152e';
  c.fillRect(0, 0, G, 20);
  for (const [i, r] of ['#ff5f57', '#febc2e', '#28c840'].entries()) { c.fillStyle = r; c.beginPath(); c.arc(11 + i * 11, 10, 3, 0, 7); c.fill(); }
  c.fillStyle = renk;
  c.fillRect(48, 17, 120, 3);
  c.fillStyle = '#c9d0f5';
  c.font = `600 11px ${YAZI}`;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(yazi, 52, 10);
}

// --- Kodcu ---
const TESTLER = ['girdi doğrulama', 'yetki denetimi', 'hata yolları', 'kenar durumlar', 'ayrıştırıcı birimi', 'uçtan uca akış', 'eşzamanlılık', 'geri uyumluluk'];
function kodEditoru(c, G, Y, K, tohum, t, gorev) {
  zemin(c, G, Y, '#0a0e22');
  baslikCubugu(c, G, K.kisalt(c, `${gorev.id.toLowerCase()}.js — ${gorev.baslik}`, G - 70), '#a78bfa');
  const satirY = 13, gorunen = Math.floor((Y - 30) / satirY);
  const ilerleme = t * 2.4;                                  // saniyede yazılan satır sayısı
  const ilk = Math.max(0, Math.floor(ilerleme) - gorunen + 2);
  c.font = `10px ${TEK}`;
  for (let s = 0; s < gorunen; s++) {
    const no = ilk + s;
    if (no > ilerleme) break;
    const r = K.rastgele(tohum * 131 + no * 17);
    const y = 30 + s * satirY;
    c.fillStyle = '#3d4675';
    c.textAlign = 'right';
    c.fillText(String(no + 1), 22, y + 4);
    const tam = no < Math.floor(ilerleme), oran = tam ? 1 : ilerleme % 1;
    let x = 30 + Math.floor(r() * 4) * 12;
    const parca = 2 + Math.floor(r() * 4), genislikler = [];
    for (let k = 0; k < parca; k++) genislikler.push(14 + r() * 58);
    const toplam = genislikler.reduce((a, b) => a + b + 6, 0);
    let kalan = toplam * oran;
    for (const w of genislikler) {
      if (kalan <= 0) break;
      const gw = Math.min(w, kalan);
      c.fillStyle = ['#c4b5fd', '#7dd3fc', '#86efac', '#fda4af', '#e2e8f0', '#fcd34d'][Math.floor(r() * 6)];
      c.fillRect(x, y, gw, 5);
      x += gw + 6;
      kalan -= w + 6;
    }
    if (!tam && Math.floor(t * 3) % 2) { c.fillStyle = '#ffffff'; c.fillRect(x - 4, y - 2, 2, 9); }   // imleç
  }
  // Küçük harita
  c.fillStyle = 'rgba(160, 170, 255, 0.12)';
  c.fillRect(G - 26, 24, 22, Y - 28);
  c.fillStyle = 'rgba(160, 170, 255, 0.3)';
  c.fillRect(G - 26, 24 + ((ilerleme * 3) % (Y - 60)), 22, 26);
}
function terminal(c, G, Y, K, tohum, t, gorev) {
  zemin(c, G, Y, '#05070f');
  baslikCubugu(c, G, 'terminal — npm test', '#34d399');
  c.font = `10px ${TEK}`;
  c.textAlign = 'left';
  const dongu = (t * 1.6) % (TESTLER.length + 6), biten = Math.min(TESTLER.length, Math.floor(dongu));
  let y = 34;
  c.fillStyle = '#93c5fd';
  c.fillText(`$ npm test -- ${gorev.id}`, 8, y);
  y += 14;
  for (let i = 0; i < biten; i++) {
    c.fillStyle = '#4ade80';
    c.fillText('✓', 10, y);
    c.fillStyle = '#cbd5e1';
    c.fillText(TESTLER[(i + tohum) % TESTLER.length], 24, y);
    c.fillStyle = '#64748b';
    c.textAlign = 'right';
    c.fillText(`${8 + ((tohum * 7 + i * 13) % 40)} ms`, G - 10, y);
    c.textAlign = 'left';
    y += 13;
  }
  if (biten < TESTLER.length) {
    c.fillStyle = '#fcd34d';
    c.fillText(`${'⠋⠙⠹⠸⠼⠴⠦⠧'[Math.floor(t * 10) % 8]} ${TESTLER[(biten + tohum) % TESTLER.length]}`, 10, y);
  } else {
    c.fillStyle = '#4ade80';
    c.fillText(`${TESTLER.length}/${TESTLER.length} test geçti`, 10, y + 4);
  }
  c.fillStyle = '#1e293b';
  c.fillRect(8, Y - 14, G - 16, 6);
  c.fillStyle = '#4ade80';
  c.fillRect(8, Y - 14, (G - 16) * (biten / TESTLER.length), 6);
}

// --- Araştırmacı ---
function tarayici(c, G, Y, K, tohum, t, gorev) {
  zemin(c, G, Y, '#0b1024');
  c.fillStyle = '#151b3a';
  c.fillRect(0, 0, G, 30);
  c.fillStyle = '#232b55';
  c.beginPath();
  c.roundRect(34, 7, G - 46, 16, 8);
  c.fill();
  c.fillStyle = '#aab3e0';
  c.font = `10px ${YAZI}`;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(K.kisalt(c, `🔍 ${gorev.baslik}`, G - 64), 42, 15);
  for (const [i, r] of ['#64748b', '#64748b'].entries()) { c.fillStyle = r; c.beginPath(); c.arc(12 + i * 12, 15, 3.5, 0, 7); c.fill(); }
  const sayfa = Math.floor(t / 7) % 2, kay = (t * 9) % 26;
  c.save();
  c.beginPath();
  c.rect(0, 30, G, Y - 30);
  c.clip();
  if (sayfa === 0) {                                        // arama sonuçları
    const secili = Math.floor(t / 1.7) % 5;
    for (let i = 0; i < 6; i++) {
      const r = K.rastgele(tohum * 41 + i + Math.floor(t / 7) * 9), y = 40 + i * 30 - kay * 0.5;
      if (i === secili) { c.fillStyle = 'rgba(125, 211, 252, 0.1)'; c.fillRect(6, y - 5, G - 12, 28); }
      c.fillStyle = '#7dd3fc';
      c.fillRect(12, y, 90 + r() * 130, 6);
      c.fillStyle = '#34d399';
      c.fillRect(12, y + 9, 60 + r() * 60, 3);
      c.fillStyle = '#64748b';
      c.fillRect(12, y + 15, G - 40 - r() * 60, 3);
    }
  } else {                                                  // makale
    c.fillStyle = '#e2e8f0';
    c.fillRect(14, 40 - kay, G * 0.6, 9);
    c.fillStyle = '#1e2a55';
    c.fillRect(14, 56 - kay, G * 0.42, 50);
    c.strokeStyle = '#7dd3fc';
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i <= 12; i++) c.lineTo(18 + i * (G * 0.42 - 8) / 12, 96 - kay - Math.abs(Math.sin(i * 0.7 + tohum)) * 30);
    c.stroke();
    for (let i = 0; i < 14; i++) {
      const r = K.rastgele(tohum + i * 3);
      c.fillStyle = '#64748b';
      c.fillRect(i < 6 ? G * 0.5 : 14, (i < 6 ? 58 + i * 8 : 116 + (i - 6) * 8) - kay, (i < 6 ? G * 0.44 : G - 30) * (0.6 + r() * 0.4), 3);
    }
  }
  c.restore();
}
function veriTablosu(c, G, Y, K, tohum, t) {
  zemin(c, G, Y, '#090d1f');
  baslikCubugu(c, G, 'bulgular — veri tablosu', '#7dd3fc');
  const satir = 6, dolan = (t * 1.3) % (satir + 3);
  c.font = `9px ${TEK}`;
  c.textBaseline = 'middle';
  const kolon = [10, G * 0.42, G * 0.62, G * 0.82];
  c.fillStyle = '#1b2247';
  c.fillRect(6, 26, G - 12, 14);
  c.fillStyle = '#aab3e0';
  c.textAlign = 'left';
  ['Kaynak', 'Pay %', 'Fiyat', 'Puan'].forEach((b, i) => c.fillText(b, kolon[i], 33));
  for (let i = 0; i < satir; i++) {
    if (i > dolan) break;
    const r = K.rastgele(tohum * 7 + i + Math.floor(t / ((satir + 3) / 1.3)) * 5), y = 48 + i * 13;
    c.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'transparent';
    c.fillRect(6, y - 6, G - 12, 13);
    c.fillStyle = '#7dd3fc';
    c.fillRect(kolon[0], y - 2, 40 + r() * 60, 4);
    c.fillStyle = '#e2e8f0';
    c.fillText((r() * 40).toFixed(1), kolon[1], y);
    c.fillText(`${Math.round(20 + r() * 400)}`, kolon[2], y);
    c.fillStyle = r() > 0.4 ? '#4ade80' : '#fbbf24';
    c.fillText((3 + r() * 2).toFixed(1), kolon[3], y);
  }
  for (let i = 0; i < 9; i++) {                             // küçük sütun grafiği
    const h = 8 + Math.abs(Math.sin(i * 0.9 + tohum + t * 0.6)) * 42;
    c.fillStyle = i % 2 ? '#38bdf8' : '#818cf8';
    c.fillRect(14 + i * ((G - 28) / 9), Y - 8 - h * 0.7, (G - 28) / 9 - 6, h * 0.7);
  }
}

// --- Raporcu ---
function hesapTablosu(c, G, Y, K, tohum, t) {
  zemin(c, G, Y, '#0b1220');
  c.fillStyle = '#14532d';
  c.fillRect(0, 0, G, 18);
  c.fillStyle = '#dcfce7';
  c.font = `600 10px ${YAZI}`;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText('Tablo — veriler.xlsx', 8, 9);
  const kolonSayi = 6, satirSayi = 9, kg = (G - 26) / kolonSayi, sy = (Y - 48) / satirSayi;
  const dolan = Math.floor((t * 4) % (kolonSayi * satirSayi + 12));
  c.fillStyle = '#111a30';
  c.fillRect(0, 18, G, 14);
  c.fillStyle = '#94a3b8';
  c.font = `9px ${TEK}`;
  c.fillText(`fx  =TOPLA(B2:B${2 + (dolan % satirSayi)})`, 8, 25);
  for (let s = 0; s <= satirSayi; s++) for (let k = 0; k <= kolonSayi; k++) {
    const x = k === 0 ? 0 : 26 + (k - 1) * kg, y = 32 + s * sy, w = k === 0 ? 26 : kg;
    c.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    c.lineWidth = 1;
    c.strokeRect(x + 0.5, y + 0.5, w, sy);
    c.textAlign = 'center';
    if (s === 0 || k === 0) {
      c.fillStyle = '#16213d';
      c.fillRect(x + 1, y + 1, w - 1, sy - 1);
      c.fillStyle = '#94a3b8';
      if (s === 0 && k > 0) c.fillText('ABCDEF'[k - 1], x + w / 2, y + sy / 2);
      if (k === 0 && s > 0) c.fillText(String(s), x + w / 2, y + sy / 2);
      continue;
    }
    const sira = (s - 1) * kolonSayi + (k - 1);
    if (sira < dolan) {
      const r = K.rastgele(tohum * 3 + sira);
      c.fillStyle = k === kolonSayi ? '#86efac' : '#e2e8f0';
      c.fillText(k === 1 ? ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl'][s - 1] : String(Math.round(r() * 900 + 40)), x + w / 2, y + sy / 2);
    }
    if (sira === Math.min(dolan, kolonSayi * satirSayi - 1)) { c.strokeStyle = '#4ade80'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, w - 2, sy - 2); }
  }
}
function raporBelgesi(c, G, Y, K, tohum, t, gorev) {
  zemin(c, G, Y, '#111827');
  const sx = G * 0.1, sg = G * 0.8;
  c.fillStyle = '#e8ebf5';
  c.fillRect(sx, 8, sg, Y);
  c.fillStyle = '#1e1b4b';
  c.font = `700 12px ${YAZI}`;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(K.kisalt(c, gorev.baslik, sg - 20), sx + 10, 24);
  c.fillStyle = '#8b5cf6';
  c.fillRect(sx + 10, 33, 46, 2);
  const yazilan = (t * 3) % 16;
  for (let i = 0; i < 6; i++) {
    if (i > yazilan) break;
    const r = K.rastgele(tohum + i * 5);
    c.fillStyle = '#64748b';
    c.fillRect(sx + 10, 42 + i * 8, (sg * 0.5 - 14) * (i === Math.floor(yazilan) ? yazilan % 1 : 0.7 + r() * 0.3), 3);
  }
  // Grafik: büyüyen sütunlar ve halka
  for (let i = 0; i < 5; i++) {
    const h = (20 + ((tohum * 13 + i * 29) % 42)) * Math.min(1, ((t * 0.5) % 4) / 1.5 + 0.2);
    c.fillStyle = ['#8b5cf6', '#38bdf8', '#34d399', '#f472b6', '#fbbf24'][i];
    c.fillRect(sx + sg * 0.55 + i * (sg * 0.08), 96 - h, sg * 0.06, h);
  }
  c.strokeStyle = '#cbd5e1';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(sx + sg * 0.53, 96.5);
  c.lineTo(sx + sg * 0.96, 96.5);
  c.stroke();
  const cx = sx + sg * 0.28, cy = Y - 42, yay = ((t * 0.9) % 4) / 4;
  c.lineWidth = 12;
  c.strokeStyle = '#cbd5e1';
  c.beginPath();
  c.arc(cx, cy, 24, 0, 7);
  c.stroke();
  c.strokeStyle = '#8b5cf6';
  c.beginPath();
  c.arc(cx, cy, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (0.25 + yay * 0.6));
  c.stroke();
  for (let i = 0; i < 4; i++) { c.fillStyle = '#64748b'; c.fillRect(sx + sg * 0.55, Y - 60 + i * 9, sg * 0.36, 3); }
}

// --- Genel (rolü belli olmayan ajanlar) ---
function genelPano(c, G, Y, K, tohum, t, renk) {
  zemin(c, G, Y, '#070a18');
  baslikCubugu(c, G, 'çalışma panosu', renk);
  c.strokeStyle = 'rgba(140, 150, 255, 0.18)';
  c.lineWidth = 1;
  for (let y = 44; y < Y; y += 28) { c.beginPath(); c.moveTo(8, y); c.lineTo(G - 8, y); c.stroke(); }
  c.strokeStyle = renk;
  c.lineWidth = 3;
  c.beginPath();
  for (let x = 0; x <= 40; x++) c.lineTo(8 + x * ((G - 16) / 40), Y * 0.55 + Math.sin(x * 0.45 + t * 1.6 + tohum) * 22 + Math.sin(x * 0.17 - t) * 16);
  c.stroke();
  for (let k = 0; k < 8; k++) {
    c.fillStyle = k % 2 ? '#7dd3fc' : renk;
    const h = 10 + Math.abs(Math.sin(t * 1.3 + k + tohum)) * 28;
    c.fillRect(14 + k * 18, Y - 10 - h, 11, h);
  }
}

// --- Çalışmıyorken ---
function beklemeEkrani(c, G, Y, t, ust, alt, renk) {
  const gr = c.createLinearGradient(0, 0, G, Y);
  gr.addColorStop(0, '#0a1030');
  gr.addColorStop(1, '#1a1040');
  c.globalAlpha = 1;
  c.fillStyle = gr;
  c.fillRect(0, 0, G, Y);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#ffffff';
  c.font = `700 ${Math.round(Y * 0.3)}px ${YAZI}`;
  c.fillText(istSaat(), G / 2, Y * 0.4);
  c.fillStyle = renk;
  c.font = `600 ${Math.round(Y * 0.1)}px ${YAZI}`;
  c.fillText(ust, G / 2, Y * 0.66);
  if (alt) {
    c.fillStyle = '#9aa3d4';
    c.font = `500 ${Math.round(Y * 0.075)}px ${YAZI}`;
    c.fillText(alt, G / 2, Y * 0.8);
  }
  c.strokeStyle = renk;
  c.globalAlpha = 0.5;
  c.lineWidth = 2;
  c.beginPath();
  for (let x = 0; x <= 30; x++) c.lineTo(x * (G / 30), Y - 10 - Math.sin(x * 0.5 + t * 1.2) * 4);
  c.stroke();
  c.globalAlpha = 1;
}
function ekranKoruyucu(c, G, Y, t, tohum) {
  zemin(c, G, Y, '#05070f');
  const w = 108, h = 30;
  const zikzak = (v, ust) => { const p = v % (2 * ust); return p > ust ? 2 * ust - p : p; };
  const x = zikzak(t * 22 + tohum * 37, G - w), y = zikzak(t * 15 + tohum * 11, Y - h);
  const gr = c.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, '#7dd3fc');
  gr.addColorStop(1, '#c4a1ff');
  c.fillStyle = gr;
  c.font = `800 22px ${YAZI}`;
  c.textAlign = 'left';
  c.textBaseline = 'top';
  c.fillText('PINAR HQ', x, y);
}

// Bildirim balonu: mesaj, gelen arama ya da toplantı daveti
function bildirimCiz(c, G, Y, b, t) {
  const g = Math.min(G - 16, 250), h = 44, x = G - g - 8;
  const sars = b.calar ? Math.sin(t * 40) * 2.5 : 0;
  const y = 8 + Math.max(0, 1 - b.yas * 4) * -50;             // yukarıdan kayarak girer
  c.save();
  c.translate(sars, y);
  c.shadowColor = b.renk;
  c.shadowBlur = b.calar ? 16 + Math.sin(t * 10) * 8 : 10;
  c.fillStyle = 'rgba(13, 17, 40, 0.96)';
  c.beginPath();
  c.roundRect(x, 0, g, h, 9);
  c.fill();
  c.shadowBlur = 0;
  c.strokeStyle = b.renk;
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = b.renk;
  c.beginPath();
  c.arc(x + 20, h / 2, 12, 0, 7);
  c.fill();
  c.fillStyle = '#0a0d1f';
  c.font = `700 14px ${YAZI}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(b.ikon, x + 20, h / 2 + 1);
  c.textAlign = 'left';
  c.fillStyle = '#ffffff';
  c.font = `700 12px ${YAZI}`;
  c.fillText(b.baslik, x + 40, 15);
  c.fillStyle = '#c6cbe8';
  c.font = `500 11px ${YAZI}`;
  c.fillText(b.metin, x + 40, 31);
  c.restore();
}

// oda.ekran: iki tuval. b: { ajan, rol, renk, masada, yokNedeni, bildirim, tohum }
export function ekranlariCiz(K, oda, b, t) {
  const { ajan } = b, gorev = ajan.aktif_gorev;
  for (let n = 0; n < 2; n++) {
    const { tuval, ctx: c, doku } = oda.ekran[n];
    const G = tuval.width, Y = tuval.height;
    c.save();
    if (ajan.durum === 'devre dışı') zemin(c, G, Y, '#020308');
    else if (!b.masada) {
      if (n === 0) beklemeEkrani(c, G, Y, t, b.yokNedeni || 'Uzakta', 'Ekran kilitli', '#94a3b8');
      else ekranKoruyucu(c, G, Y, t, b.tohum);
    } else if (ajan.durum === 'çalışıyor' && gorev) {
      if (ROL_EKRANLARI[b.rol]) ROL_EKRANLARI[b.rol][n](c, G, Y, K, b.tohum, t, gorev);
      else if (n === 0) genelPano(c, G, Y, K, b.tohum, t, b.renk);
      else terminal(c, G, Y, K, b.tohum, t, gorev);
    } else if (ajan.durum === 'hata') {
      zemin(c, G, Y, Math.floor(t * 2) % 2 ? '#3a0612' : '#22040b');
      c.fillStyle = '#ff4d6d';
      c.font = `700 ${Math.round(Y * 0.2)}px ${YAZI}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(n === 0 ? '⚠ HATA' : 'İNCELE', G / 2, Y * 0.45);
      if (gorev) { c.fillStyle = '#fecdd3'; c.font = `500 ${Math.round(Y * 0.075)}px ${YAZI}`; c.fillText(K.kisalt(c, gorev.baslik, G - 30), G / 2, Y * 0.7); }
    } else if (ajan.durum === 'bekliyor') {
      if (n === 0) beklemeEkrani(c, G, Y, t, `YANIT BEKLENİYOR${'.'.repeat(1 + (Math.floor(t * 1.5) % 3))}`, gorev ? K.kisalt(c, gorev.baslik, G - 40) : '', '#facc15');
      else ekranKoruyucu(c, G, Y, t, b.tohum);
    } else if (n === 0) beklemeEkrani(c, G, Y, t, b.mesaiAcik ? 'Görev bekleniyor' : 'Mesai dışı', 'PINAR HQ', b.renk);
    else ekranKoruyucu(c, G, Y, t, b.tohum);
    c.restore();
    if (n === 1 && b.bildirim && ajan.durum !== 'devre dışı') bildirimCiz(c, G, Y, b.bildirim, t);
    doku.needsUpdate = true;
  }
}
