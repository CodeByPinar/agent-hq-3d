// Gerçek zaman ve hava: gökyüzü, güneş ışığı, şehir ışıkları ve yağış, o anki gerçek saate ve ofisin konumundaki
// gerçek hava ölçümüne göre ayarlanır.
//   - Güneşin yüksekliği ve yönü tarih, saat ve konumdan hesaplanır (ağ gerekmez).
//   - Bulutluluk, yağmur, kar, sis ve fırtına sunucunun aldığı ölçümden gelir; ölçüm yoksa hava açık sayılmaz,
//     yalnızca gece ve gündüz uygulanır (yağış uydurulmaz).
// Yön kabulü: -z kuzey, +x doğu.

const RAD = Math.PI / 180;
const sinirla = (v, a, b) => Math.min(b, Math.max(a, v));
const yumusak = (a, b, v) => { const k = sinirla((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

// Güneşin konumu (NOAA yaklaşık formülleri). Dönüş: yükseklik ve kuzeyden saat yönünde azimut, derece.
export function gunesKonumu(tarih, enlem, boylam) {
  const yilBasi = Date.UTC(tarih.getUTCFullYear(), 0, 1);
  const gun = Math.floor((tarih.getTime() - yilBasi) / 864e5);
  const saat = tarih.getUTCHours() + tarih.getUTCMinutes() / 60 + tarih.getUTCSeconds() / 3600;
  const g = ((2 * Math.PI) / 365) * (gun + (saat - 12) / 24);
  const denklem = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const egim = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
    - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const gercekGunes = saat * 60 + denklem + 4 * boylam;            // dakika
  const saatAcisi = (gercekGunes / 4 - 180) * RAD;
  const fi = enlem * RAD;
  const cosZ = sinirla(Math.sin(fi) * Math.sin(egim) + Math.cos(fi) * Math.cos(egim) * Math.cos(saatAcisi), -1, 1);
  const yukseklik = 90 - Math.acos(cosZ) / RAD;
  const azimut = (Math.atan2(Math.sin(saatAcisi), Math.cos(saatAcisi) * Math.sin(fi) - Math.tan(egim) * Math.cos(fi)) / RAD + 180 + 360) % 360;
  return { yukseklik, azimut };
}

export function gokyuzuKur(K, s) {
  const { THREE, V3 } = K;
  const { sahne, renderer, anaIsik, yarimKure, isilti } = s;
  const R = (h) => new THREE.Color(h);

  // --- Gökyüzü dokusu: dikey geçiş, açık gecelerde yıldızlar ---
  const gok = K.tuvalDoku(256, 512);
  sahne.background = gok.doku;
  const yildizlar = (() => { const r = K.rastgele(41); return Array.from({ length: 90 }, () => [r() * 256, r() * 300, 0.4 + r() * 0.9, 0.3 + r() * 0.7]); })();
  const PALET = {
    gece: [R(0x05060f), R(0x10143a), R(0x141a40)],
    gunduz: [R(0x2f6fd0), R(0x86b6ee), R(0xcfe2f6)],
    batim: [R(0x1b2a60), R(0xb86a6a), R(0xf2a868)],
    gri: [R(0x5d6676), R(0x8a93a3), R(0xaab1bd)],
    griGece: [R(0x07080f), R(0x12141f), R(0x1b1e2b)],
  };
  const ust = R(0), orta = R(0), alt = R(0), gecici = R(0);
  const sis0 = sahne.fog ? { yakin: sahne.fog.near, uzak: sahne.fog.far } : null;
  const isiltiGucu = isilti?.strength ?? 0.42;

  let hava = null, zorlanan = null, sonHesap = -1e9, gunesYonu = new V3(0.3, 0.75, 0.6).normalize();
  const sehir = { binalar: [], cati: null, kule: null };
  let yagis = null;                 // { grup, yagmur: [Line, Line], kar: [Points, Points], H }
  let simsek = { sonraki: 0, bitis: 0 }, yarimGuc = 0.85;
  let d = { evre: 'gece', yukseklik: -30, azimut: 0, gunduz: 0, tur: null, yagis: null, zaman: null };

  const simdi = () => (zorlanan?.zaman ? new Date(zorlanan.zaman) : new Date());
  const gecerliHava = () => (zorlanan && 'hava' in zorlanan ? zorlanan.hava : hava);

  function hesapla() {
    const h = gecerliHava(), var_ = h?.durum === 'var';
    const konum = h?.konum ?? hava?.konum ?? { enlem: 41.0082, boylam: 28.9784 };
    const zaman = simdi();
    const g = gunesKonumu(zaman, konum.enlem, konum.boylam);
    const gunduz = yumusak(-6, 9, g.yukseklik);                    // 0: gece, 1: tam gündüz
    const batim = sinirla(1 - Math.abs(g.yukseklik - 1) / 9, 0, 1);   // ufka yakınken sıcak tonlar
    const bulut = var_ && typeof h.bulut === 'number' ? h.bulut / 100 : var_ && ['kapalı', 'yağmur', 'kar', 'fırtına', 'sis'].includes(h.tur) ? 0.9 : 0;
    const tur = var_ ? h.tur : null;
    const kapali = sinirla(bulut * (tur === 'yağmur' || tur === 'fırtına' || tur === 'kar' ? 1 : 0.85), 0, 1);

    // Gökyüzü renkleri
    const renk = (hedef, i) => {
      hedef.copy(PALET.gece[i]).lerp(PALET.gunduz[i], gunduz).lerp(PALET.batim[i], batim * (1 - kapali) * 0.85);
      gecici.copy(PALET.griGece[i]).lerp(PALET.gri[i], gunduz);
      return hedef.lerp(gecici, kapali * 0.85);
    };
    renk(ust, 0); renk(orta, 1); renk(alt, 2);
    const c = gok.ctx, gr = c.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, `#${ust.getHexString()}`);
    gr.addColorStop(0.5, `#${orta.getHexString()}`);
    gr.addColorStop(1, `#${alt.getHexString()}`);
    c.fillStyle = gr;
    c.fillRect(0, 0, 256, 512);
    const yildiz = (1 - gunduz) * (1 - kapali);
    if (yildiz > 0.15) for (const [x, y, r, a] of yildizlar) {
      c.fillStyle = `rgba(225, 232, 255, ${(a * yildiz * 0.8).toFixed(3)})`;
      c.fillRect(x, y, r, r);
    }
    gok.doku.needsUpdate = true;

    // Sis: ufuk rengi; sisli havada yaklaşır
    if (sahne.fog && sis0) {
      sahne.fog.color.copy(alt);
      const yogun = tur === 'sis' ? 1 : tur === 'yağmur' || tur === 'fırtına' || tur === 'kar' ? 0.45 * (h.siddet || 0.5) : 0;
      sahne.fog.near = sis0.yakin - (sis0.yakin - 70) * yogun;
      sahne.fog.far = sis0.uzak - (sis0.uzak - 230) * yogun;
    }

    // Güneş (gündüz) ya da ay ışığı (gece)
    const yuk = Math.max(g.yukseklik, 16) * RAD, az = g.azimut * RAD;       // çok alçak güneşte gölgeler sahneden taşmasın
    if (gunduz > 0.02) gunesYonu.set(Math.cos(yuk) * Math.sin(az), Math.sin(yuk), -Math.cos(yuk) * Math.cos(az)).normalize();
    else gunesYonu.set(0.22, 0.72, 0.66).normalize();
    // Ofisin içi gece de sıcak aydınlatılır: ay ışığı hafif lavanta, ortam ışığı krem; gündüz doğal güneş
    anaIsik.color.copy(R(0xd9d0f0)).lerp(R(0xfff1dc), gunduz).lerp(R(0xffb070), batim * gunduz * (1 - kapali));
    anaIsik.intensity = 1.1 + (2.2 * (1 - kapali * 0.7) - 1.1) * gunduz;
    yarimKure.color.copy(R(0xf3e2d4)).lerp(R(0xfff4e6), gunduz).lerp(R(0xd8d4cc), kapali * gunduz);
    yarimKure.groundColor.copy(R(0x4a3a30)).lerp(R(0x9c8a74), gunduz);
    yarimGuc = 1.05 + 0.4 * gunduz;
    yarimKure.intensity = yarimGuc;
    renderer.toneMappingExposure = 1.1 - 0.14 * gunduz;
    if (isilti) isilti.strength = isiltiGucu * (1 - 0.6 * gunduz);

    // Şehir: gündüz cepheler aydınlanır, pencere ışıkları söner
    const cephe = gecici.copy(R(0x0a0d1a)).lerp(R(0x64708a), gunduz * (1 - kapali * 0.45));
    for (const m of sehir.binalar) { m.color.copy(cephe); m.emissiveIntensity = 0.04 + 0.38 * (1 - gunduz); }
    if (sehir.kule) { sehir.kule.color.copy(R(0x0c1022)).lerp(R(0x58647e), gunduz * (1 - kapali * 0.45)); sehir.kule.emissiveIntensity = 0.05 + 0.5 * (1 - gunduz); }
    if (sehir.cati) sehir.cati.color.copy(R(0x0b0e1c)).lerp(R(0x4a5264), gunduz);

    // Yağış
    const yagar = tur === 'yağmur' || tur === 'fırtına' ? 'yağmur' : tur === 'kar' ? 'kar' : null;
    if (yagis) {
      const siddet = sinirla(h?.siddet || 0.5, 0.2, 1);
      for (const n of yagis.yagmur) { n.visible = yagar === 'yağmur'; n.geometry.setDrawRange(0, Math.floor(yagis.adet * siddet) * 2); n.material.opacity = 0.16 + 0.2 * siddet; }
      for (const n of yagis.kar) { n.visible = yagar === 'kar'; n.geometry.setDrawRange(0, Math.floor(yagis.adet * siddet)); }
    }
    d = {
      evre: g.yukseklik > 6 ? 'gündüz' : g.yukseklik > -6 ? 'alacakaranlık' : 'gece', yukseklik: +g.yukseklik.toFixed(2), azimut: +g.azimut.toFixed(1),
      gunduz: +gunduz.toFixed(3), tur, yagis: yagar, bulut: +bulut.toFixed(2), zaman: zaman.toISOString(), isik: +anaIsik.intensity.toFixed(2),
    };
    s.isikDegisti?.();
  }

  return {
    // Sunucudan gelen hava ölçümü
    havaUygula(yeni) {
      const imza = JSON.stringify(yeni ?? null);
      if (imza === JSON.stringify(hava)) return;
      hava = yeni ?? null;
      sonHesap = -1e9;
    },
    // Ofis yeniden kurulduğunda şehir malzemeleri ve yağış bölgesi bağlanır
    // G, D: binaların kapladığı alan; (cx, cz): merkezi (loft ve kampüs birlikte)
    sehirBagla(yeni, G, D, cx = 0, cz = 0) {
      Object.assign(sehir, yeni);
      if (yagis) { sahne.remove(yagis.grup); yagis.geo.dispose(); yagis.karGeo.dispose(); }
      const r = K.rastgele(53), adet = s.hafif ? 700 : 1500, H = 80, yari = Math.max(G, D) / 2 + 3;
      const cizgi = [], nokta = [];
      while (nokta.length < adet * 3) {
        const x = cx + (r() - 0.5) * 190, z = cz + (r() - 0.5) * 190, y = r() * H;
        // Kamera ile ofis arasına yağış konmaz: kesit görünümde ofisin içine yağıyormuş gibi durmasın
        if ((x - cx + z - cz) / Math.SQRT2 > -yari && Math.abs(x - cx - (z - cz)) / Math.SQRT2 < yari + 4) continue;
        nokta.push(x, y, z);
        cizgi.push(x, y, z, x + 0.05, y - 0.9, z);
      }
      const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(cizgi, 3));
      const karGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(nokta, 3));
      const yagmurMal = new THREE.LineBasicMaterial({ color: 0xa9c2ff, transparent: true, opacity: 0.3, depthWrite: false });
      const karMal = new THREE.PointsMaterial({ color: 0xffffff, size: 3, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false });
      const grup = new THREE.Group();
      const kopya = (uret) => [0, H].map((dy) => { const n = uret(); n.position.y = dy - 30; n.frustumCulled = false; n.visible = false; grup.add(n); return n; });
      yagis = { grup, geo, karGeo, adet, H, yagmur: kopya(() => new THREE.LineSegments(geo, yagmurMal)), kar: kopya(() => new THREE.Points(karGeo, karMal)) };
      sahne.add(grup);
      sonHesap = -1e9;
    },
    // Güneş (ya da ay) ışığının geldiği yön; ana ışık bu yöne yerleştirilir
    isikYonu: () => gunesYonu,
    guncelle(t, hareket) {
      if (t - sonHesap > 20) { sonHesap = t; hesapla(); }
      if (yagis && d.yagis) {
        const hiz = d.yagis === 'kar' ? 1.8 : 24;
        yagis.grup.position.y = hareket ? -((t * hiz) % yagis.H) : 0;
        yagis.grup.position.x = d.yagis === 'kar' && hareket ? Math.sin(t * 0.4) * 1.2 : 0;
      }
      // Şimşek: fırtınada ara sıra kısa parlamalar
      if (d.tur === 'fırtına' && hareket) {
        if (t > simsek.sonraki) { simsek = { sonraki: t + 5 + Math.random() * 12, bitis: t + 0.32 }; }
        const kalan = simsek.bitis - t;
        yarimKure.intensity = yarimGuc + (kalan > 0 && (kalan > 0.22 || kalan < 0.1) ? 2.2 : 0);
      }
    },
    durum: () => d,
    // Sınama ve önizleme: belirli bir an ve hava ile göster (null: gerçek zamana dön)
    zorla(z) {
      zorlanan = z;
      sonHesap = -1e9;
      hesapla();
      return d;
    },
  };
}
