// Toplantı odası: alt katta, cam duvarlı. Büyük masa, sekiz koltuk, canlı duvar ekranı, video konferans
// donanımı, akustik paneller ve PINAR HQ logosu. Ajanların ve Genel Yöneticinin ortak çalışma alanı.
import { TAVAN } from './mimari.js';
import { zeminKapla, tiklamaAlani, camDuvar, tabela, duvarEkrani, ekranMalzemesi, kapiTabelasi, malzeme } from './ortak.js';

export function toplantiOdasiKur(K, grup, a) {
  const { THREE, mal, blok, yumusak, silindir, ekle, model, noktaIsik, MARKA } = K;
  const cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2, yuk = TAVAN - 0.2;

  zeminKapla(K, grup, mal.ahsapZemin, a);
  camDuvar(K, grup, 'z', a.z0 + 0.1, a.z1, a.x1, yuk);                                            // sağ cam duvar
  camDuvar(K, grup, 'x', a.x0 + 0.1, a.x1, a.z1, yuk, { merkez: a.x1 - 1.5, gen: 1.3, kanat: true, yon: -1 });   // ön cam duvar ve kapı

  // --- Medya duvarı: ekran, kamera, ses çubuğu ve logo ---
  const dx = cx + 0.5, dz = a.z0 + 0.34;
  blok(4.8, TAVAN - 0.1, 0.16, mal.siva, dx, (TAVAN - 0.1) / 2, dz, grup);
  blok(4.8, 0.03, 0.03, mal.markaMor, dx, 0.08, dz + 0.1, grup, { golge: false, al: false });
  const ekran = ekranMalzemesi(K, 1024, 576);
  duvarEkrani(K, grup, dx, 1.5, dz + 0.11, 0, 3.0, 1.69, ekran.mal);
  yumusak(0.46, 0.07, 0.07, mal.siyah, dx, 2.43, dz + 0.14, grup, { r: 0.03 });                    // konferans kamerası
  ekle(K.kureGeo(0.022, 12), malzeme('lens', () => K.isikli(0x60a5fa, 1.5)), dx, 2.43, dz + 0.178, grup, { golge: false });
  yumusak(1.7, 0.09, 0.09, mal.plastik, dx, 0.56, dz + 0.14, grup, { r: 0.03 });                   // ses çubuğu
  const logo = tabela(K, grup, 2.0, 0.42, 1024, 216, (c, G, Y) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '800 150px system-ui, "Segoe UI", sans-serif';
    c.letterSpacing = '20px';
    const gr = c.createLinearGradient(160, 0, G - 160, 0);
    gr.addColorStop(0, '#7dd3fc');
    gr.addColorStop(1, '#c4a1ff');
    c.fillStyle = gr;
    c.fillText('PINAR HQ', G / 2, Y / 2 + 6);
  }, 1.5);
  logo.nesne.position.set(dx, 2.82, dz + 0.085);

  // --- Akustik duvar: renkli keçe paneller (tek InstancedMesh) ---
  const ax = a.x0 + 0.3, az0 = a.z0 + 1.3, az1 = a.z1 - 0.5;
  blok(0.12, TAVAN - 0.3, az1 - az0, mal.siva, ax, (TAVAN - 0.3) / 2, (az0 + az1) / 2, grup);
  const sutun = Math.floor((az1 - az0 - 0.2) / 0.62), renkler = [0x2c3566, 0x5b46c8, 0x2d6fb0, 0x3a2f7a, 0x1f8a9c];
  const kece = new THREE.InstancedMesh(K.yKutu(0.05, 0.56, 0.56, 0.03), malzeme('kece', () => new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.1 })), sutun * 4);
  const m4 = new THREE.Matrix4(), r = K.rastgele(9);
  for (let i = 0; i < sutun * 4; i++) {
    const s = i % sutun, satir = Math.floor(i / sutun);
    kece.setMatrixAt(i, m4.makeTranslation(ax + 0.075 + (r() < 0.4 ? 0.02 : 0), 0.45 + satir * 0.62, az0 + 0.42 + s * 0.62));
    kece.setColorAt(i, new THREE.Color(renkler[Math.floor(r() * renkler.length)]));
  }
  kece.castShadow = true;
  grup.add(kece);

  // --- Masa ve koltuklar ---
  const tx = cx + 0.45, tz = cz + 0.55;
  K.haliKur(grup, 6.0, 3.6, '#8b5cf6', tx, tz);
  const tabla = K.onbellek('toplantiTabla', () => new THREE.ExtrudeGeometry(K.yuvarlakSekil(4.4, 1.5, 0.5), { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 3, curveSegments: 16 }));
  ekle(tabla, malzeme('toplantiMasa', () => new THREE.MeshPhysicalMaterial({ color: 0x1a1d30, roughness: 0.12, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.9 })), tx, 0.77, tz, grup, { rx: Math.PI / 2 });
  for (const d of [-1.3, 1.3]) {
    silindir(0.07, 0.09, 0.7, mal.alu, tx + d, 0.36, tz, grup);
    silindir(0.3, 0.32, 0.025, mal.metal, tx + d, 0.0125, tz, grup, { seg: 40 });
  }
  blok(3.2, 0.006, 0.02, mal.markaMavi, tx, 0.774, tz, grup, { golge: false, al: false });
  for (const d of [-1.5, -0.5, 0.5, 1.5]) {
    model('modern_arm_chair_01', tx + d, 0, tz - 1.2, grup, { yukseklik: 0.92 });
    model('modern_arm_chair_01', tx + d, 0, tz + 1.2, grup, { yukseklik: 0.92, ry: Math.PI });
  }
  model('classic_laptop', tx - 1.0, 0.775, tz + 0.3, grup, { genislik: 0.34, ry: Math.PI });
  model('classic_laptop', tx + 1.1, 0.775, tz - 0.3, grup, { genislik: 0.34 });
  // Konferans hoparlörü ve masa ortasındaki holografik küre
  silindir(0.09, 0.1, 0.035, mal.siyah, tx - 0.55, 0.795, tz, grup);
  silindir(0.07, 0.07, 0.006, malzeme('hoparlorIsik', () => K.isikli(0x34d399, 1.6)), tx - 0.55, 0.815, tz, grup, { golge: false, al: false });
  silindir(0.16, 0.18, 0.03, mal.siyah, tx + 0.35, 0.79, tz, grup);
  silindir(0.12, 0.12, 0.008, mal.markaMor, tx + 0.35, 0.808, tz, grup, { golge: false, al: false });
  const kure = new THREE.Group();
  kure.position.set(tx + 0.35, 1.32, tz);
  kure.userData.dinamik = true;                          // döner: çizim birleştirmesine katılmaz
  kure.add(new THREE.Mesh(K.onbellek('kureTel', () => new THREE.IcosahedronGeometry(0.28, 2)), malzeme('kureTel', () => new THREE.MeshBasicMaterial({ color: MARKA.mavi, wireframe: true, transparent: true, opacity: 0.55 }))));
  kure.add(new THREE.Mesh(K.kureGeo(0.11, 16), malzeme('kureIc', () => K.isikli(MARKA.mor, 2.5))));
  const halkalar = [[0.4, 0.4], [0.47, -0.7]].map(([yaricap, e]) => {
    const h = new THREE.Mesh(new THREE.TorusGeometry(yaricap, 0.006, 6, 64), malzeme('kureHalka', () => new THREE.MeshBasicMaterial({ color: 0xc4b5fd })));
    h.rotation.x = Math.PI / 2 + e;
    kure.add(h);
    return h;
  });
  grup.add(kure);

  // Masa üstü doğrusal sarkıt ve bitkiler
  blok(3.4, 0.05, 0.12, mal.siyah, tx, 2.42, tz, grup, { golge: false });
  blok(3.3, 0.012, 0.09, mal.sicak, tx, 2.39, tz, grup, { golge: false, al: false });
  for (const d of [-1.4, 1.4]) silindir(0.006, 0.006, TAVAN - 2.44, mal.alu, tx + d, (TAVAN + 2.44) / 2, tz, grup, { seg: 6, golge: false });
  K.bitkiKur(grup, a.x1 - 0.75, a.z0 + 0.9, 1.25, 71);
  K.bitkiKur(grup, a.x0 + 0.95, a.z1 - 0.65, 1.05, 72);
  kapiTabelasi(K, grup, { x: a.x1 - 1.5, y: 2.34, z: a.z1, baslik: 'Toplantı Odası', alt: 'Z-01 · 8 kişilik', renk: '#8b5cf6', gen: 1.3 });
  noktaIsik(0xdfe6ff, 15, 9, tx, 2.3, tz, grup);

  // Duvar ekranı: toplantı panosu (gerçek ofis verisi)
  function ekranCiz(durum) {
    const c = ekran.ctx, G = 1024, Y = 576;
    const gr = c.createLinearGradient(0, 0, G, Y);
    gr.addColorStop(0, '#080c26');
    gr.addColorStop(1, '#170f38');
    c.fillStyle = gr;
    c.fillRect(0, 0, G, Y);
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillStyle = '#ffffff';
    c.font = '700 38px system-ui, "Segoe UI", sans-serif';
    c.fillText('PINAR HQ · Toplantı Panosu', 36, 48);
    c.textAlign = 'right';
    c.fillStyle = durum?.mesai.durum === 'açık' ? '#6ee7b7' : '#94a3b8';
    c.font = '600 24px system-ui, sans-serif';
    c.fillText(`${durum?.mesai.durum === 'açık' ? '● Mesai açık' : '○ Mesai kapalı'}  ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`, G - 36, 48);
    c.fillStyle = 'rgba(255,255,255,0.14)';
    c.fillRect(36, 84, G - 72, 2);
    c.textAlign = 'left';
    c.fillStyle = '#9aa3d4';
    c.font = '600 22px system-ui, sans-serif';
    // Sürmekte olan toplantı varsa pano onu gösterir
    const toplanti = durum?.iletisim?.toplantilar.find((x) => x.tur === 'toplantı');
    if (toplanti) {
      const ad = (id) => (id === 'yonetici' ? durum.ofis?.yonetici?.ad ?? 'Yönetici' : durum.ajanlar.find((x) => x.id === id)?.ad ?? id);
      const dk = Math.max(0, Math.floor((Date.now() - new Date(toplanti.baslangic).getTime()) / 60000));
      c.fillStyle = '#fca5a5';
      c.font = '700 22px system-ui, sans-serif';
      c.fillText(`● TOPLANTI SÜRÜYOR · ${toplanti.id} · ${dk} dk`, 36, 124);
      c.fillStyle = '#ffffff';
      c.font = '700 44px system-ui, "Segoe UI", sans-serif';
      c.fillText(K.kisalt(c, toplanti.konu, G - 72), 36, 190);
      c.fillStyle = '#9aa3d4';
      c.font = '600 22px system-ui, sans-serif';
      c.fillText(`DÜZENLEYEN: ${ad(toplanti.duzenleyen).toLocaleUpperCase('tr-TR')}`, 36, 250);
      c.fillText('KATILIMCILAR', 36, 300);
      toplanti.katilimcilar.slice(0, 8).forEach((id, i) => {
        const x = 36 + (i % 4) * 240, y = 346 + Math.floor(i / 4) * 56;
        c.fillStyle = 'rgba(255,255,255,0.07)';
        c.beginPath();
        c.roundRect(x, y - 22, 224, 44, 10);
        c.fill();
        c.fillStyle = '#c4a1ff';
        c.beginPath();
        c.arc(x + 20, y, 8, 0, 7);
        c.fill();
        c.fillStyle = '#ffffff';
        c.font = '600 24px system-ui, sans-serif';
        c.fillText(K.kisalt(c, ad(id), 170), x + 38, y);
      });
      ekran.doku.needsUpdate = true;
      return;
    }
    c.fillText('KATILIMCILAR', 36, 122);
    c.fillText('GÜNDEM · AKTİF GÖREVLER', 520, 122);
    const ajanlar = durum?.ajanlar ?? [];
    ajanlar.slice(0, 8).forEach((aj, i) => {
      const y = 166 + i * 48, d = K.durumBilgisi(aj.durum);
      c.fillStyle = d.renk;
      c.beginPath();
      c.arc(50, y, 8, 0, 7);
      c.fill();
      c.fillStyle = '#ffffff';
      c.font = '600 26px system-ui, sans-serif';
      c.fillText(K.kisalt(c, aj.ad, 240), 72, y);
      c.fillStyle = d.renk;
      c.font = '600 19px system-ui, sans-serif';
      c.fillText(d.ad.toLocaleUpperCase('tr-TR'), 330, y);
    });
    const aktif = ajanlar.filter((aj) => aj.aktif_gorev);
    if (!aktif.length) {
      c.fillStyle = '#64748b';
      c.font = '500 24px system-ui, sans-serif';
      c.fillText('Aktif görev yok', 520, 168);
    }
    aktif.slice(0, 6).forEach((aj, i) => {
      const y = 166 + i * 64;
      c.fillStyle = '#c4a1ff';
      c.font = '600 19px system-ui, sans-serif';
      c.fillText(`${aj.aktif_gorev.id} · ${aj.ad}`, 520, y - 12);
      c.fillStyle = '#ffffff';
      c.font = '500 25px system-ui, sans-serif';
      c.fillText(K.kisalt(c, aj.aktif_gorev.baslik, 460), 520, y + 16);
    });
    ekran.doku.needsUpdate = true;
  }
  ekranCiz(null);

  return {
    alan: tiklamaAlani(K, grup, a, 2.6, 'toplanti'),
    ekranCiz,
    // Karakterler için: koltuklar (önce kapıya yakın sıra)
    oturma: [1.5, 0.5, -0.5, -1.5].flatMap((d) => [
      { x: tx + d, z: tz + 1.12, ry: Math.PI, yuk: 0.58 },
      { x: tx + d, z: tz - 1.12, ry: 0, yuk: 0.58 },
    ]),
    bak: [tx, 1.0, tz],
    guncelle(t) {
      kure.rotation.y = t * 0.35;
      halkalar[0].rotation.z = t * 0.5;
      halkalar[1].rotation.z = -t * 0.4;
    },
  };
}
