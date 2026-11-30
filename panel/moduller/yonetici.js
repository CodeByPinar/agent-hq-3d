// Genel Yönetici odası: alt katta, çift yükseklikli galeri boşluğunda; ajan odalarından büyük ve prestijli.
// Sıcak, lüks ve yaşanabilir bir yönetici ofisi: krem sıva duvara yazılı isim, arkadan ışıklı ceviz çıta panel ve
// yüzer raflar (kitaplar, sarkan sarmaşıklar), çerçeveli dağ manzarası, ceviz masa, lavanta deri yönetici koltuğu,
// masanın önünde lila kadife iki misafir koltuğu ile mermer sehpa (ortanca, mumlar, kitaplar), yün bukle halı,
// pencere önünde dinlenme köşesi ve kedinin peluş yatağı.
import { TAVAN, KAT_Y } from './mimari.js';
import { zeminKapla, tiklamaAlani, camDuvar, tabela, malzeme } from './ortak.js';
import { kumas, boya, yunHali, sarmasik, ortanca, mum, mermerSehpa, kitapYigini, tubKoltuk, panjur, pampasVazo, modernKanepe, saksiliBitki } from './dekor.js';

const ALTIN = 0xffc46b;
const SICAK_LED = 0xffd29a;
const LAVANTA = 0xb79ad6;



// Yüksek sırtlı, kapitone deri yönetici koltuğu (yerel +z yönüne bakar); lavanta deri, şampanya krom
function yoneticiKoltugu(K, ebeveyn, x, z, ry) {
  const { yumusak, silindir, ekle, kureGeo, mal } = K;
  const deri = malzeme('deriLavanta', () => new K.THREE.MeshPhysicalMaterial({ color: 0x9b82b8, roughness: 0.45, sheen: 0.5, sheenColor: 0xe9dcf5, sheenRoughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.5 }));
  const krom = malzeme('kromSampanya', () => new K.THREE.MeshStandardMaterial({ color: 0xd9ccb4, metalness: 1, roughness: 0.25, envMapIntensity: 0.8 }));
  const g = new K.THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const kol = yumusak(0.055, 0.035, 0.34, krom, Math.sin(a) * 0.17, 0.08, Math.cos(a) * 0.17, g, { r: 0.014 });
    kol.rotation.y = a;
    ekle(kureGeo(0.034, 10), mal.siyah, Math.sin(a) * 0.34, 0.034, Math.cos(a) * 0.34, g);
  }
  silindir(0.03, 0.04, 0.3, krom, 0, 0.25, 0, g);
  yumusak(0.6, 0.15, 0.58, deri, 0, 0.5, 0.02, g, { r: 0.065 });                     // oturma minderi
  const sirt = new K.THREE.Group();                                                // hafif yatık yüksek sırt
  sirt.position.set(0, 0.56, -0.27);
  sirt.rotation.x = -0.14;
  yumusak(0.62, 0.9, 0.13, deri, 0, 0.47, 0, sirt, { r: 0.06 });
  for (const yy of [0.2, 0.47, 0.74]) yumusak(0.5, 0.22, 0.05, deri, 0, yy, 0.07, sirt, { r: 0.024 });   // kapitone dilimler
  yumusak(0.4, 0.2, 0.12, deri, 0, 0.98, 0.03, sirt, { r: 0.055 });                 // baş yastığı
  g.add(sirt);
  for (const s of [-1, 1]) {                                                       // krom kollu, deri kaplı kolçak
    yumusak(0.035, 0.24, 0.035, krom, s * 0.33, 0.6, 0.18, g, { r: 0.012 });
    yumusak(0.035, 0.24, 0.035, krom, s * 0.33, 0.6, -0.2, g, { r: 0.012 });
    yumusak(0.09, 0.05, 0.46, deri, s * 0.33, 0.74, 0, g, { r: 0.022 });
  }
  ebeveyn.add(g);
  return g;
}


// Arkası LED'li yüzer ceviz raf; rafın üst yüzünün yüksekliğini döndürür
function yuzerRaf(K, grup, x, y, z, uzunluk, ceviz, led) {
  K.yumusak(uzunluk, 0.04, 0.24, ceviz, x, y, z, grup, { r: 0.008 });
  K.blok(uzunluk - 0.08, 0.008, 0.012, led, x, y - 0.024, z + 0.1, grup, { golge: false, al: false });
  return y + 0.02;
}






// Duvara yazılı isim: ince harfler, </> ayırıcı, unvan ve GitHub satırı (bilgiler backend'den gelir)
const GITHUB_YOLU = 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z';
function duvarYazisi(c, G, Y, y) {
  const KOYU = '#3a302e', MOR = '#8360bf';
  c.clearRect(0, 0, G, Y);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = KOYU;
  c.font = '400 196px "Segoe UI Semilight", "Segoe UI", system-ui, sans-serif';
  c.letterSpacing = '6px';
  c.fillText(String(y?.ad ?? 'Pınar Topuz'), G / 2, 190);
  // Ayırıcı: iki ince çizgi ve ortada </>
  c.strokeStyle = KOYU;
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(G / 2 - 640, 372); c.lineTo(G / 2 - 140, 372);
  c.moveTo(G / 2 + 140, 372); c.lineTo(G / 2 + 640, 372);
  c.stroke();
  c.fillStyle = MOR;
  c.font = '700 110px "Cascadia Code", Consolas, monospace';
  c.letterSpacing = '0px';
  c.fillText('</>', G / 2, 372);
  c.fillStyle = KOYU;
  c.font = '500 118px "Segoe UI", system-ui, sans-serif';
  c.letterSpacing = '6px';
  c.fillText('General Manager', G / 2, 540);
  // GitHub işareti ve kullanıcı adı (son kısım mor)
  const kullanici = String(y?.github ?? 'CodeByPinar');
  const bol = kullanici.match(/^(.*?)([A-ZÇĞİÖŞÜ][a-zçğıöşü]+)$/) || [null, kullanici, ''];
  c.font = '600 88px "Segoe UI", system-ui, sans-serif';
  c.letterSpacing = '1px';
  const on = 'GitHub: ' + bol[1];
  const gO = c.measureText(on).width, gS = c.measureText(bol[2]).width, ikon = 96, bosluk = 26;
  let px = G / 2 - (ikon + bosluk + gO + gS) / 2;
  c.save();
  c.translate(px, 700 - ikon / 2);
  c.scale(ikon / 16, ikon / 16);
  c.fillStyle = KOYU;
  c.fill(new Path2D(GITHUB_YOLU));
  c.restore();
  px += ikon + bosluk;
  c.textAlign = 'left';
  c.fillStyle = KOYU;
  c.fillText(on, px, 704);
  c.fillStyle = MOR;
  c.fillText(bol[2], px + gO, 704);
}

// Çerçeveli dağ manzarası baskısı: lavanta gökyüzü, karlı zirve, çam silueti; ince ceviz çerçeve ve paspartu
function dagTablosu(K, grup, x, y, z, gen, yuk, cerceveMal) {
  const { THREE } = K;
  K.yumusak(gen + 0.07, yuk + 0.07, 0.035, cerceveMal, x, y, z + 0.0175, grup, { r: 0.006 });
  const r = K.rastgele(77);
  const t = K.tuvalDoku(640, 820, (c, G, Y) => {
    c.fillStyle = '#f7f2ea';                                   // paspartu
    c.fillRect(0, 0, G, Y);
    const m = 52, w = G - m * 2, h = Y - m * 2;
    c.save();
    c.beginPath(); c.rect(m, m, w, h); c.clip();
    const gok = c.createLinearGradient(0, m, 0, m + h);
    gok.addColorStop(0, '#a99cc9'); gok.addColorStop(0.5, '#d8cfe6'); gok.addColorStop(1, '#f1ecf4');
    c.fillStyle = gok; c.fillRect(m, m, w, h);
    const zirve = (cx, cy, gen2, renk, kar) => {
      c.fillStyle = renk;
      c.beginPath(); c.moveTo(cx - gen2, m + h * 0.78); c.lineTo(cx, cy); c.lineTo(cx + gen2, m + h * 0.78); c.fill();
      c.fillStyle = kar;
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx - gen2 * 0.28, cy + h * 0.12); c.lineTo(cx - gen2 * 0.08, cy + h * 0.09);
      c.lineTo(cx + gen2 * 0.05, cy + h * 0.14); c.lineTo(cx + gen2 * 0.3, cy + h * 0.11); c.fill();
    };
    zirve(m + w * 0.25, m + h * 0.42, w * 0.38, '#8f86ad', '#eeeaf4');
    zirve(m + w * 0.62, m + h * 0.22, w * 0.5, '#6f6893', '#ffffff');
    c.fillStyle = '#ece8f0';                                   // karlı zemin
    c.fillRect(m, m + h * 0.74, w, h * 0.3);
    for (let i = 0; i < 26; i++) {                             // çam silueti
      const tx = m + r() * w, ty = m + h * (0.72 + r() * 0.18), tb = 30 + r() * 70;
      c.fillStyle = r() < 0.5 ? '#2f3a36' : '#3d4a44';
      c.beginPath(); c.moveTo(tx, ty - tb); c.lineTo(tx - tb * 0.28, ty); c.lineTo(tx + tb * 0.28, ty); c.fill();
    }
    c.restore();
  });
  K.atilacak.push(t.doku);
  const tuval = new THREE.MeshStandardMaterial({ map: t.doku, roughness: 0.8, emissive: 0xffffff, emissiveMap: t.doku, emissiveIntensity: 0.12 });
  K.atilacak.push(tuval);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(gen, yuk), tuval);
  p.position.set(x, y, z + 0.036);
  grup.add(p);
}

// Piksel kedi lambası: sıcak ışıklı küçük küp, önünde piksel kedi yüzü
function pikselKedi(K, grup, x, y, z) {
  const t = K.tuvalDoku(16, 16, (c) => {
    const p = ['0100000010', '0110000110', '0111111110', '0111111110', '0101111010', '0111111110', '0111001110', '0011111100', '0001111000'];
    c.fillStyle = '#ffffff';
    p.forEach((s, j) => [...s].forEach((b, i) => { if (b === '1') c.fillRect(3 + i, 3 + j, 1, 1); }));
    c.fillStyle = '#ffb36b'; c.fillRect(6, 9, 1, 1); c.fillRect(9, 9, 1, 1);
  });
  t.doku.magFilter = K.THREE.NearestFilter;
  K.atilacak.push(t.doku);
  const yuz = new K.THREE.MeshStandardMaterial({ color: 0x1a1410, map: t.doku, emissive: 0xffe3c2, emissiveMap: t.doku, emissiveIntensity: 1.6, transparent: true });
  K.atilacak.push(yuz);
  K.yumusak(0.15, 0.15, 0.08, malzeme('pikselGovde', () => new K.THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.4, emissive: 0xffd9a8, emissiveIntensity: 0.6 })), x, y + 0.075, z, grup, { r: 0.012 });
  const on = new K.THREE.Mesh(new K.THREE.PlaneGeometry(0.13, 0.13), yuz);
  on.position.set(x, y + 0.075, z + 0.041);
  grup.add(on);
}

// Kupa: lavanta seramik, kulplu
function kupa(K, grup, x, y, z) {
  const m = malzeme('kupa', () => new K.THREE.MeshStandardMaterial({ color: 0xd9cbe8, roughness: 0.35 }));
  K.silindir(0.04, 0.036, 0.095, m, x, y + 0.0475, z, grup, { seg: 20 });
  K.ekle(K.onbellek('kupaKulp', () => new K.THREE.TorusGeometry(0.025, 0.007, 8, 16, Math.PI)), m, x + 0.04, y + 0.05, z, grup, { rz: -Math.PI / 2 });
}

// Kedinin köşesi: peluş simit yatak, seramik mama ve su kapları, keten sarılı tırmalama direği
function kediKosesi(K, grup, x, z) {
  const { silindir, ekle, yumusak, mal, THREE } = K;
  const pelus = malzeme('kediYatakPelus', () => kumas(K, 'curly_teddy_natural', 2.2, 0.6, 0xf1e8ef));
  const pelusIc = malzeme('kediYatakIc', () => kumas(K, 'curly_teddy_natural', 1.4, 1.4, 0xe2d3e4));
  // Yatak: kalın peluş halka ve gömük minder
  ekle(K.onbellek('pelusHalka', () => new THREE.TorusGeometry(0.31, 0.12, 18, 40)), pelus, x, 0.11, z, grup, { rx: Math.PI / 2 });
  silindir(0.3, 0.31, 0.09, pelusIc, x, 0.05, z, grup, { seg: 40 });
  // Mama ve su kapları, keçe altlık
  yumusak(0.62, 0.012, 0.3, malzeme('kecealtlik', () => new THREE.MeshStandardMaterial({ color: 0xcbb8d9, roughness: 1 })), x - 1.35, 0.008, z + 0.25, grup, { r: 0.005, golge: false });
  for (const [dx, icerik] of [[-0.14, 0x8a5a36], [0.14, 0x9fd3ef]]) {
    silindir(0.095, 0.075, 0.05, mal.seramik, x - 1.35 + dx, 0.04, z + 0.25, grup, { seg: 24 });
    silindir(0.078, 0.078, 0.008, malzeme(`kap${icerik}`, () => new THREE.MeshStandardMaterial({ color: icerik, roughness: 0.4 })), x - 1.35 + dx, 0.062, z + 0.25, grup, { seg: 24, golge: false });
  }
  // Tırmalama direği ve platform: keten ip, lila kadife
  const ip = malzeme('tirmalama', () => kumas(K, 'wool_boucle', 0.6, 3, 0xc8b28e));
  const kadife = malzeme('kadifeLila', () => kumas(K, 'velour_velvet', 1, 1, 0xc6b0de, { roughness: 0.85, envMapIntensity: 0.25 }));
  silindir(0.3, 0.3, 0.04, kadife, x + 0.25, 0.02, z - 1.55, grup, { seg: 32 });
  silindir(0.055, 0.055, 0.82, ip, x + 0.25, 0.45, z - 1.55, grup, { seg: 16 });
  silindir(0.24, 0.24, 0.05, kadife, x + 0.25, 0.885, z - 1.55, grup, { seg: 32 });
  ekle(K.kureGeo(0.045, 10), malzeme('oyuncak', () => K.isikli(0xf472b6, 0.8)), x + 0.02, 0.6, z - 1.4, grup, { golge: false });
}


// Beyaz, ince çerçeveli tek monitör (hepsi bir arada bilgisayar): canlı ofis verisi gösterir; yerel +z yönüne bakar
function beyazMonitor(K, ebeveyn, x, y, z, ry, ekranMal) {
  const { THREE } = K;
  const beyaz = malzeme('beyazAlu', () => new THREE.MeshStandardMaterial({ color: 0xf3f2ef, metalness: 0.15, roughness: 0.3, envMapIntensity: 0.7 }));
  const siyah = malzeme('cerceveSiyah', () => new THREE.MeshStandardMaterial({ color: 0x18161a, roughness: 0.3 }));
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  const G = 0.66, Y = 0.39, CENE = 0.07;
  K.yumusak(G, Y + CENE, 0.018, beyaz, 0, 0.17 + (Y + CENE) / 2, 0, g, { r: 0.012 });        // gövde (arkası beyaz)
  K.yumusak(G - 0.012, Y - 0.006, 0.002, siyah, 0, 0.17 + CENE + Y / 2, 0.0095, g, { r: 0.004, golge: false });   // ince siyah çerçeve
  const ekran = new THREE.Mesh(new THREE.PlaneGeometry(G - 0.03, Y - 0.025), ekranMal);
  ekran.position.set(0, 0.17 + CENE + Y / 2, 0.011);
  g.add(ekran);
  // Bükülmüş ayak ve taban
  const ayak = K.yumusak(0.17, 0.25, 0.012, beyaz, 0, 0.13, -0.06, g, { r: 0.004 });
  ayak.rotation.x = -0.32;
  K.yumusak(0.18, 0.008, 0.17, beyaz, 0, 0.004, -0.02, g, { r: 0.004 });
  ebeveyn.add(g);
  return g;
}



// İnce alüminyum dizüstü (macOS ekranlı): kapak ~105° açık, ekran yerel +z yönüne (kullanıcıya) bakar
function macbook(K, ebeveyn, x, y, z, ry) {
  const { THREE } = K;
  const alu = malzeme('macAlu', () => new THREE.MeshStandardMaterial({ color: 0xd6d7da, metalness: 0.9, roughness: 0.28, envMapIntensity: 0.9 }));
  const koyu = malzeme('macKlavye', () => new THREE.MeshStandardMaterial({ color: 0x1e1e22, roughness: 0.6 }));
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  const G = 0.31, D = 0.215;
  K.yumusak(G, 0.011, D, alu, 0, 0.0055, 0, g, { r: 0.004 });                                 // gövde
  K.blok(G - 0.04, 0.0012, 0.095, koyu, 0, 0.0115, -0.035, g, { golge: false });               // klavye
  K.blok(0.12, 0.0008, 0.07, malzeme('macIzci', () => new THREE.MeshStandardMaterial({ color: 0xc9cacd, metalness: 0.6, roughness: 0.35 })), 0, 0.0112, 0.06, g, { golge: false });   // izleme dörtgeni
  // Kapak: arka kenardan menteşeli, hafif geriye yatık
  const kapak = new THREE.Group();
  kapak.position.set(0, 0.011, -D / 2 + 0.004);
  kapak.rotation.x = -0.26;
  K.yumusak(G, 0.205, 0.006, alu, 0, 0.1025, -0.003, kapak, { r: 0.004 });
  const ekranDoku = K.tuvalDoku(620, 400, (c, W, H) => {
    // Duvar kağıdı: lavanta-mavi yumuşak dalgalar
    const gr = c.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, '#2b2350'); gr.addColorStop(0.5, '#7b5ea7'); gr.addColorStop(1, '#e4a6c1');
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = `rgba(255, 255, 255, ${0.06 + i * 0.03})`;
      c.beginPath(); c.moveTo(0, H * (0.55 + i * 0.1));
      c.bezierCurveTo(W * 0.3, H * (0.35 + i * 0.1), W * 0.6, H * (0.85 + i * 0.05), W, H * (0.5 + i * 0.1));
      c.lineTo(W, H); c.lineTo(0, H); c.fill();
    }
    c.fillStyle = 'rgba(30, 24, 48, 0.55)'; c.fillRect(0, 0, W, 16);                    // menü çubuğu
    c.fillStyle = '#fff'; c.font = '600 10px system-ui'; c.fillText('Kod   Dosya   Düzen   Görünüm', 14, 11);
    // Kod düzenleyici penceresi
    c.fillStyle = 'rgba(24, 22, 34, 0.94)'; c.beginPath(); c.roundRect(70, 44, 380, 250, 9); c.fill();
    [['#ff5f57', 84], ['#febc2e', 98], ['#28c840', 112]].forEach(([r, px]) => { c.fillStyle = r; c.beginPath(); c.arc(px, 58, 5, 0, 7); c.fill(); });
    const renk = ['#c792ea', '#82aaff', '#c3e88d', '#f78c6c', '#89ddff'];
    for (let i = 0; i < 12; i++) {
      c.fillStyle = renk[i % 5];
      c.fillRect(92 + (i % 3) * 16, 80 + i * 17, 60 + ((i * 53) % 190), 7);
    }
    // Dock
    c.fillStyle = 'rgba(255, 255, 255, 0.28)'; c.beginPath(); c.roundRect(170, H - 44, 280, 36, 12); c.fill();
    ['#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ef4444', '#14b8a6', '#e5e7eb'].forEach((r, i) => {
      c.fillStyle = r; c.beginPath(); c.roundRect(181 + i * 38, H - 39, 28, 26, 7); c.fill();
    });
  });
  K.atilacak.push(ekranDoku.doku);
  const ekranMal = new THREE.MeshBasicMaterial({ map: ekranDoku.doku, toneMapped: false });
  K.atilacak.push(ekranMal);
  K.blok(G - 0.012, 0.193, 0.0008, koyu, 0, 0.1025, 0.0004, kapak, { golge: false });         // siyah çerçeve
  const ekran = new THREE.Mesh(new THREE.PlaneGeometry(G - 0.024, 0.18), ekranMal);
  ekran.position.set(0, 0.104, 0.0012);
  kapak.add(ekran);
  g.add(kapak);
  ebeveyn.add(g);
  return g;
}


// Büyük evrak dolabı: ceviz gövde; üstte cam kapaklı arşiv bölmesi (renkli klasörler), altta pirinç kulplu ve
// etiketlikli dört dosya çekmecesi; kaide ve taç profili. Yerel +z yönüne bakar.
function evrakDolabi(K, grup, x, z, ry, ceviz, pirinc, kremLake) {
  const { THREE } = K;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  const G = 1.15, Y = 2.1, D = 0.5;
  K.yumusak(G, 0.08, D - 0.04, malzeme('kaide', () => new THREE.MeshStandardMaterial({ color: 0x2f2620, roughness: 0.6 })), 0, 0.04, -0.01, g, { r: 0.01 });
  K.yumusak(G, Y - 0.12, D, ceviz, 0, 0.08 + (Y - 0.12) / 2, 0, g, { r: 0.012 });            // gövde
  K.yumusak(G + 0.05, 0.05, D + 0.04, ceviz, 0, Y - 0.015, 0.01, g, { r: 0.012 });            // taç
  // Alt: dört dosya çekmecesi (2 x 2)
  const cY = [0.32, 0.72], cX = [-0.282, 0.282];
  for (const yy of cY) for (const xx of cX) {
    K.yumusak(0.54, 0.37, 0.025, kremLake, xx, yy, D / 2 + 0.008, g, { r: 0.008 });
    K.yumusak(0.2, 0.018, 0.03, pirinc, xx, yy + 0.07, D / 2 + 0.03, g, { r: 0.006, golge: false });   // kulp
    K.yumusak(0.1, 0.05, 0.004, pirinc, xx, yy - 0.06, D / 2 + 0.022, g, { r: 0.002, golge: false });  // etiketlik
    K.blok(0.085, 0.035, 0.002, K.mal.beyaz, xx, yy - 0.06, D / 2 + 0.025, g, { golge: false });
  }
  // Üst: arşiv bölmesi (iki raf, renkli klasörler) ve cam kapaklar
  const r = K.rastgele(91);
  const renkler = [0x8f78b8, 0xe7dccb, 0xc9b2e2, 0x6b7f73, 0xd8b98f, 0x9a8aa8, 0xf1ece4];
  for (const [yi, yy] of [[0, 1.0], [1, 1.47]]) {
    K.blok(G - 0.08, 0.025, D - 0.06, ceviz, 0, yy, 0, g);
    let xx = -G / 2 + 0.07;
    while (xx < G / 2 - 0.11) {
      const kal = 0.06 + r() * 0.03, boy = 0.32 + r() * 0.05;
      const renk = renkler[Math.floor(r() * renkler.length)];
      K.yumusak(kal, boy, 0.3, malzeme(`klasor${renk}`, () => new THREE.MeshStandardMaterial({ color: renk, roughness: 0.6 })), xx + kal / 2, yy + 0.0125 + boy / 2, 0.02, g, { r: 0.004 });
      xx += kal + 0.004;
    }
  }
  const cam = malzeme('dolapCam', () => new THREE.MeshPhysicalMaterial({ color: 0xf3efe8, transparent: true, opacity: 0.18, roughness: 0.15, transmission: 0, envMapIntensity: 0.6, depthWrite: false }));
  for (const s of [-1, 1]) {
    K.blok(G / 2 - 0.05, 0.98, 0.006, cam, s * G / 4, 1.42, D / 2 + 0.01, g, { golge: false });
    for (const [w, h, dx, dy] of [[G / 2 - 0.04, 0.025, 0, 0.49], [G / 2 - 0.04, 0.025, 0, -0.49], [0.025, 1.0, G / 4 - 0.02, 0], [0.025, 1.0, -G / 4 + 0.02, 0]]) {
      K.blok(w, h, 0.02, ceviz, s * G / 4 + dx, 1.42 + dy, D / 2 + 0.012, g);
    }
    K.yumusak(0.015, 0.18, 0.025, pirinc, s * 0.04, 1.42, D / 2 + 0.035, g, { r: 0.006, golge: false });   // dikey kulp
  }
  grup.add(g);
  return g;
}


export function yoneticiOdasiKur(K, grup, a, yonetici) {
  const { THREE, mal, blok, yumusak, model, noktaIsik } = K;
  const gen = a.x1 - a.x0, cx = (a.x0 + a.x1) / 2;
  const ceviz = malzeme('cevizKaplama', () => K.pbr('natural_walnut_veneer', 1.2, 0.6, { color: 0xc8a27f, roughness: 0.42, envMapIntensity: 0.6 }));
  const cevizCita = malzeme('cevizCita', () => K.pbr('natural_walnut_veneer', 0.15, 2.5, { color: 0xb88c66, roughness: 0.5, envMapIntensity: 0.5 }));
  const altinIsik = malzeme('altin', () => K.isikli(ALTIN, 2.4));
  const led = malzeme('sicakLed', () => K.isikli(SICAK_LED, 2.2));
  const pirinc = malzeme('pirinc', () => new THREE.MeshStandardMaterial({ color: 0xc9a05a, metalness: 1, roughness: 0.3, envMapIntensity: 0.8 }));

  zeminKapla(K, grup, mal.ahsapZemin, { x0: a.x0, x1: a.x1, z0: a.z0 - 0.2, z1: a.z1 });

  // --- Arka duvar: krem sıva; solda arkadan ışıklı ceviz çıta panel, ortada yazı, sağda tablo ve raf ---
  blok(gen, TAVAN, 0.16, mal.siva, cx, TAVAN / 2, a.z0, grup);
  const duvarOn = a.z0 + 0.08;
  const mx = a.x0 + 4.7, mz = a.z0 + 2.75;           // yönetici masasının merkezi
  const citaSon = mx - 1.75;
  const citalar = [];
  for (let x = a.x0 + 0.12; x < citaSon; x += 0.11) citalar.push(x);
  blok(citaSon - a.x0 - 0.06, TAVAN - 0.3, 0.02, mal.siyah, (a.x0 + 0.06 + citaSon) / 2, TAVAN / 2, duvarOn + 0.01, grup);   // koyu arka zemin
  const cita = new THREE.InstancedMesh(K.birimKutu, cevizCita, citalar.length);
  const m4 = new THREE.Matrix4(), olcek = new THREE.Vector3(0.06, TAVAN - 0.3, 0.035);
  citalar.forEach((x, i) => cita.setMatrixAt(i, m4.makeTranslation(x, TAVAN / 2, duvarOn + 0.04).scale(olcek)));
  cita.castShadow = cita.receiveShadow = true;
  grup.add(cita);
  blok(0.02, TAVAN - 0.3, 0.02, led, citaSon + 0.05, TAVAN / 2, duvarOn + 0.03, grup, { golge: false, al: false });   // dikey LED
  blok(gen - 0.2, 0.025, 0.025, led, cx, TAVAN - 0.08, duvarOn + 0.02, grup, { golge: false, al: false });           // tavan bandı

  // Sol yüzer raflar: kitaplar, bitkiler, fener mum; sarkan sarmaşıklar
  const rafX = (a.x0 + 0.2 + citaSon) / 2, rafL = citaSon - a.x0 - 0.5, rafZ = duvarOn + 0.075 + 0.12;
  const ust1 = yuzerRaf(K, grup, rafX, 1.5, rafZ, rafL, ceviz, led);
  const ust2 = yuzerRaf(K, grup, rafX, 2.12, rafZ, rafL, ceviz, led);
  K.kitapDizisi(grup, rafX - rafL / 2 + 0.08, ust2, rafZ, 51, 1, 0);
  K.kitapDizisi(grup, rafX + 0.15, ust1, rafZ, 52, 1, 0);
  model('potted_plant_04', rafX - rafL / 2 + 0.2, ust1, rafZ, grup, { yukseklik: 0.26 });
  mum(K, grup, rafX - rafL / 2 + 0.5, ust1, rafZ, 0.09);
  mum(K, grup, rafX - rafL / 2 + 0.58, ust1, rafZ + 0.03, 0.06);
  sarmasik(K, grup, rafX + rafL / 2 - 0.22, ust2, rafZ, 0.6, 1);
  sarmasik(K, grup, rafX - 0.25, ust1, rafZ, 0.45, 2);
  boya(model('ceramic_vase_03', rafX + 0.35, ust2, rafZ, grup, { yukseklik: 0.24 }), (m) => m.color.set(0xe9e1f0));

  // Ortada duvara yazılı isim
  const isim = tabela(K, grup, 3.2, 1.6, 2048, 1024, (c, G, Y, y = yonetici) => duvarYazisi(c, G, Y, y), 0.04);
  isim.malzeme.roughness = 0.85;
  isim.malzeme.polygonOffset = true;
  isim.malzeme.polygonOffsetFactor = -2;
  isim.nesne.position.set(mx, 2.25, duvarOn + 0.004);

  // Sağda çerçeveli dağ manzarası ve altında yüzer raf (kitaplar, piksel kedi lambası, sarmaşık)
  dagTablosu(K, grup, mx + 2.15, 2.32, duvarOn, 0.74, 0.95, ceviz);
  const sagRafX = mx + 2.15, sagRafL = 1.3;
  const sagUst = yuzerRaf(K, grup, sagRafX, 1.6, duvarOn + 0.12, sagRafL, ceviz, led);
  K.kitapDizisi(grup, sagRafX - 0.58, sagUst, duvarOn + 0.12, 53, 1, 0);
  pikselKedi(K, grup, sagRafX + 0.05, sagUst, duvarOn + 0.12);
  sarmasik(K, grup, sagRafX + 0.45, sagUst, duvarOn + 0.12, 0.6, 3);

  // --- Yönetici masası: L biçimli ceviz masa; koltuk köşede, beyaz monitör ana tablada, MacBook yan kanatta (ikisi de koltuğa bakar) ---
  const masa = new THREE.Group();
  masa.position.set(mx, 0, mz);
  const kremLake = malzeme('krem lake', () => new THREE.MeshStandardMaterial({ color: 0xeee6da, roughness: 0.45 }));
  const ANA_G = 2.2, ANA_D = 0.85, KANAT_G = 0.62, KANAT_X = -ANA_G / 2 - KANAT_G / 2 + 0.001;
  const KANAT_Z0 = ANA_D / 2, KANAT_Z1 = -1.4, kanatD = KANAT_Z0 - KANAT_Z1, kanatZ = (KANAT_Z0 + KANAT_Z1) / 2;
  yumusak(ANA_G, 0.055, ANA_D, ceviz, 0, 0.765, 0, masa, { r: 0.02 });                                   // ana tabla
  yumusak(KANAT_G, 0.055, kanatD, ceviz, KANAT_X, 0.765, kanatZ, masa, { r: 0.02 });                       // yan kanat
  yumusak(0.055, 0.74, ANA_D, ceviz, ANA_G / 2 - 0.0275, 0.37, 0, masa, { r: 0.015 });                    // sağ şelale yan
  yumusak(0.055, 0.74, kanatD, ceviz, KANAT_X - KANAT_G / 2 + 0.0275, 0.37, kanatZ, masa, { r: 0.015 });  // kanat dış yanı
  yumusak(ANA_G + KANAT_G - 0.1, 0.42, 0.025, ceviz, (KANAT_X - KANAT_G / 2 + ANA_G / 2) / 2, 0.53, ANA_D / 2 - 0.03, masa, { r: 0.008 });   // ön perde
  blok(ANA_G + KANAT_G - 0.15, 0.01, 0.012, led, (KANAT_X - KANAT_G / 2 + ANA_G / 2) / 2, 0.73, ANA_D / 2 + 0.005, masa, { golge: false, al: false });
  yumusak(0.5, 0.6, 0.62, kremLake, KANAT_X, 0.36, KANAT_Z1 + 0.36, masa, { r: 0.015 });                 // kanat altı çekmece bloğu
  for (const yy of [0.22, 0.42, 0.6]) yumusak(0.012, 0.012, 0.16, pirinc, KANAT_X + 0.255, yy, KANAT_Z1 + 0.36, masa, { r: 0.004, golge: false });
  const koltukX = -0.45, koltukZ = -1.0;
  const bak = (px, pz) => Math.atan2(koltukX - px, koltukZ - pz);
  beyazMonitor(K, masa, 0.02, 0.792, 0.08, bak(0.02, 0.08), K.canliEkran(1));
  macbook(K, masa, KANAT_X + 0.02, 0.792, -0.3, bak(KANAT_X + 0.02, -0.3));
  // Masa üstü: beyaz klavye ve fare, lamba, kupa, kalemlik, ortanca, mum
  K.ekle(K.yKutu(0.42, 0.012, 0.13, 0.005), mal.beyaz, -0.08, 0.8, -0.24, masa, { ry: bak(-0.08, -0.24) + Math.PI, golge: false });
  const fare = K.ekle(K.kureGeo(1, 16), mal.beyaz, 0.24, 0.803, -0.26, masa, { golge: false });
  fare.scale.set(0.028, 0.012, 0.05);
  model('desk_lamp_arm_01', KANAT_X - 0.05, 0.792, KANAT_Z1 + 0.25, masa, { yukseklik: 0.55, ry: 0.6 });
  kupa(K, masa, 0.45, 0.792, -0.25);
  K.silindir(0.035, 0.035, 0.1, malzeme('kalemlik', () => new THREE.MeshStandardMaterial({ color: 0xece4f2, roughness: 0.4 })), 0.7, 0.842, -0.3, masa, { seg: 16 });
  for (let k = 0; k < 4; k++) K.silindir(0.004, 0.004, 0.13, mal.siyah, 0.7 + (k - 1.5) * 0.012, 0.91, -0.3 + (k % 2) * 0.01, masa, { seg: 6, golge: false });
  ortanca(K, masa, 0.88, 0.792, 0.2, 0.75, 5);
  mum(K, masa, 0.65, 0.792, 0.3, 0.07);
  // Masa isimliği (misafir tarafında)
  const isimlik = tabela(K, masa, 0.46, 0.11, 512, 122, (c, G, Y, y = yonetici) => {
    c.fillStyle = '#f3ead8';
    c.fillRect(0, 0, G, Y);
    c.strokeStyle = '#b8945a';
    c.lineWidth = 6;
    c.strokeRect(5, 5, G - 10, Y - 10);
    c.fillStyle = '#3f3540';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '600 46px system-ui, "Segoe UI", sans-serif';
    c.letterSpacing = '4px';
    c.fillText(K.kisalt(c, String(y?.ad ?? 'PINAR TOPUZ').toLocaleUpperCase('tr-TR'), G - 40), G / 2, Y / 2 + 2);
  }, 0.35);
  isimlik.nesne.position.set(-0.45, 0.852, 0.33);
  isimlik.nesne.rotation.x = -0.35;
  yumusak(0.48, 0.03, 0.08, pirinc, -0.45, 0.802, 0.31, masa, { r: 0.008 });
  grup.add(masa);
  yoneticiKoltugu(K, grup, mx + koltukX, mz + koltukZ, 0.35);

  // Masanın önünde, masaya dönük iki lila kadife misafir koltuğu
  const kadife = malzeme('kadifeKoltuk', () => kumas(K, 'velour_velvet', 2, 2, 0xb99ad6, { roughness: 0.82, envMapIntensity: 0.3 }));
  const orgu = malzeme('orguYastik', () => kumas(K, 'wool_boucle', 1.4, 1.4, 0xf4ede2));
  for (const s of [-1, 1]) tubKoltuk(K, grup, mx - 0.45 + s * 0.62, mz + 1.3, Math.PI - s * 0.22, kadife, ceviz, orgu);

  // --- Koltuğun arkasında, duvar yazısının altında oluklu kapaklı ceviz konsol dolap ve üzerindekiler ---
  const dolap = model('modern_wooden_cabinet', mx + 0.35, 0, duvarOn + 0.3, grup, { genislik: 2.0 });
  if (dolap) {
    const ust = dolap.userData.boyut.y;
    pampasVazo(K, grup, mx - 0.4, ust, duvarOn + 0.3, 0.42, 4);
    kitapYigini(K, grup, mx + 0.25, ust, duvarOn + 0.3, 0.1, [0xefe6d8, 0x8f78b8, 0xd9cbb5]);
    boya(model('ceramic_vase_02', mx + 0.7, ust, duvarOn + 0.3, grup, { yukseklik: 0.18 }), (m) => m.color.set(0xd8c9e6));
    model('potted_plant_04', mx + 1.1, ust, duvarOn + 0.3, grup, { yukseklik: 0.3 });
  }

  // --- Sağ arka köşede büyük evrak dolabı ---
  evrakDolabi(K, grup, a.x1 - 0.8, duvarOn + 0.27, 0, ceviz, pirinc, kremLake);

  // --- Pencere önü oturma köşesi (odadaki tek halı): erik kadife modern kanepe, mermer sehpa, yan sehpa ve lamba ---
  const kx = a.x0 + 2.45, kz = a.z1 - 2.05;
  const erik = malzeme('erikKadife', () => kumas(K, 'velour_velvet', 3, 3, 0x6c4f6e, { roughness: 0.78, envMapIntensity: 0.35 }));
  const lilaKirlent = malzeme('lilaKirlent', () => kumas(K, 'velour_velvet', 1, 1, 0xd6c3ea, { roughness: 0.8 }));
  yunHali(K, grup, 3.0, 2.7, a.x0 + 1.95, kz, 0xd8cdbd, '#a995c0', 7);
  modernKanepe(K, grup, a.x0 + 0.98, kz, Math.PI / 2, erik, ceviz, [[orgu, -0.62, 0.1], [lilaKirlent, -0.3, -0.05], [orgu, 0.62, -0.1]]);
  const sehpaY = mermerSehpa(K, grup, a.x0 + 2.25, kz, pirinc);
  ortanca(K, grup, a.x0 + 2.25, sehpaY, kz - 0.03, 1.25, 9);
  yumusak(0.26, 0.012, 0.16, pirinc, a.x0 + 2.4, sehpaY + 0.006, kz + 0.2, grup, { r: 0.004 });     // tepsi
  mum(K, grup, a.x0 + 2.36, sehpaY + 0.012, kz + 0.2, 0.11);
  mum(K, grup, a.x0 + 2.45, sehpaY + 0.012, kz + 0.22, 0.07);
  kitapYigini(K, grup, a.x0 + 2.05, sehpaY, kz + 0.22, 0.3, [0x7d64a8, 0xefe6d8]);
  model('side_table_01', a.x0 + 0.95, 0, kz - 1.35, grup, { yukseklik: 0.5 });
  ortanca(K, grup, a.x0 + 0.95, 0.5, kz - 1.35, 0.7, 13);
  model('potted_plant_01', a.x0 + 0.75, 0, kz + 1.5, grup, { yukseklik: 1.75, ry: 2 });
  saksiliBitki(K, grup, 'calathea_orbifolia_01', a.x0 + 0.62, a.z0 + 3.05, 0.6, { r: 0.24, yuk: 0.46, ry: 1 });
  model('modern_ceiling_lamp_01', a.x0 + 2.25, TAVAN - 0.62, kz, grup, { yukseklik: 0.6 });
  noktaIsik(0xffd8a8, 6, 6, a.x0 + 2.25, TAVAN - 0.75, kz, grup);
  K.lambaKur(grup, a.x0 + 0.45, kz - 1.75);

  // Pencere cephesinde jaluzi panjur (çift yükseklikli panoramik pencere boyunca, yarıya kadar inik)
  panjur(K, grup, a.x0 + 0.12, a.z0 + 0.15, a.z1 - 0.1, KAT_Y + 2.6, 1.55);

  // Sol arka köşede saksılı büyük bitki
  saksiliBitki(K, grup, 'calathea_orbifolia_01', citaSon + 0.45, a.z0 + 0.5, 0.62, { r: 0.25, yuk: 0.5, renk: 0xd6c9e2, ry: 0.6 });

  // --- Kedinin köşesi (ön-sağ) ---
  const yatakX = a.x1 - 1.15, yatakZ = a.z1 - 1.0;
  kediKosesi(K, grup, yatakX, yatakZ);

  // --- Sağ duvar: cam bölme ve yöneticiye özel çift kanatlı giriş ---
  const kapiZ = a.z0 + 3.4;
  camDuvar(K, grup, 'z', a.z0 + 0.08, a.z1, a.x1, TAVAN - 0.2, { merkez: kapiZ, gen: 1.9, kanat: true, yon: 1, isik: led });
  for (const zz of [kapiZ - 1.0, kapiZ + 1.0]) blok(0.12, 2.3, 0.1, mal.metal, a.x1, 1.15, zz, grup);     // bronz kasa
  blok(0.14, 0.12, 2.1, mal.metal, a.x1, 2.3, kapiZ, grup);
  const kapiYazi = tabela(K, grup, 1.5, 0.2, 768, 100, (c, G, Y) => {
    c.fillStyle = '#f3e3c4';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '600 60px system-ui, "Segoe UI", sans-serif';
    c.letterSpacing = '12px';
    c.fillText('GENEL YÖNETİCİ', G / 2, Y / 2);
  }, 1.1);
  kapiYazi.nesne.position.set(a.x1 + 0.075, 2.56, kapiZ);
  kapiYazi.nesne.rotation.y = Math.PI / 2;
  blok(0.02, 0.26, 1.62, mal.siyah, a.x1 + 0.06, 2.56, kapiZ, grup, { golge: false });

  // --- Aydınlatma: sıcak masa ışığı, duvar yazısını yıkayan yumuşak ışık, sehpa üstü ve lavanta vurgu ---
  // (ışık bütçesi: oda tek ana ışık ve dinlenme köşesinin sarkıtıyla aydınlanır)
  noktaIsik(0xffe0b0, 16, 10, mx, 2.75, mz - 0.2, grup);

  return {
    alan: tiklamaAlani(K, grup, a, 2.6, 'yonetici'),
    // Yönetici karakterinin masa koltuğu (dünya koordinatı; ry koltuğun baktığı yön, yuk oturma yüksekliği)
    masaKoltugu: { x: mx + koltukX, z: mz + koltukZ, ry: 0.35, yuk: 0.57 },
    tabelaGuncelle(y) {
      isim.yenile(y);
      isimlik.yenile(y);
    },
    // Kedinin gezinme düğümleri (dünya koordinatı; y verilmezse zemin). Yönetici koltuğu düğüm değildir: orada yönetici oturur.
    dugumler: {
      masaOnu: { x: mx, z: mz + 3.05 },                   // sehpanın önü (sehpa ve misafir koltukları masa ile bu nokta arasında)
      masaYani: { x: mx + 2.0, z: mz + 0.2 },
      masaArkasi: { x: mx + 1.3, z: mz - 1.1 },
      masa: { x: mx + 0.75, y: 0.8, z: mz + 0.12, yer: 'masanın üstü', etkinlik: ['uyu', 'otur'] },
      orta: { x: mx + 1.9, z: mz + 1.9 },
      kose: { x: kx + 1.3, z: kz + 1.4 },
      kanepe: { x: a.x0 + 0.98, y: 0.42, z: kz - 0.35, yer: 'kanepe', etkinlik: ['uyu', 'otur'] },
      mama: { x: yatakX - 1.35, z: yatakZ - 0.12, yer: 'mama kabı', etkinlik: ['ye'], bak: { x: yatakX - 1.35, z: yatakZ + 0.25 } },
      yatak: { x: yatakX, y: 0.1, z: yatakZ, yer: 'yatağı', etkinlik: ['uyu'] },
      kapiIc: { x: a.x1 - 0.7, z: kapiZ },
      kapiDis: { x: a.x1 + 0.8, z: kapiZ },
    },
    kenarlar: [
      ['masaYani', 'masaArkasi'], ['masaOnu', 'orta'], ['masaYani', 'orta'], ['orta', 'kose'], ['orta', 'mama'], ['masaOnu', 'kose'],
      ['orta', 'kapiIc'], ['masaYani', 'kapiIc'], ['kapiIc', 'kapiDis'], ['mama', 'yatak'], ['kose', 'mama'], ['kose', 'kanepe'],
      ['masaYani', 'masa'],
    ],
  };
}
