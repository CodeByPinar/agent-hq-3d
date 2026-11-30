// PINAR HQ Kampüsü: üç katlı kurumsal teknoloji binasının kat planı (yalnızca veri).
// Hem panel (3B sahne) hem sunucu (ajan kaydı doğrulaması) bu dosyayı kullanır; tek kaynak budur.
//
// Ölçüler metre; x binanın sol kenarından (loft tarafı, köprü girişi), z arka cepheden ölçülür.
//   arka sıra : z 0 – 6.5   (arka cephe camdır)
//   koridor   : z 6.5 – 9.5 (köprü girişi koridorun sol ucundadır)
//   ön sıra   : z 9.5 – 16  (ön kenar kesittir: kamera bu yönden içeri bakar)
// Çekirdek her katta aynı yerdedir: solda yangın merdiveni (arka), iki asansör ve teknik dolaplar (ön), WC'ler (ön).

export const KAMPUS = { G: 44, D: 16, ARKA: 6.5, KORIDOR: 3.0, KAT_SAYISI: 3, KOPRU: 6 };
export const KAMPUS_KAT_ADLARI = ['1. Kat', '2. Kat', '3. Kat'];

// Merdiven: arka sıranın sol ucunda, koridora bitişik. Basamaklar xAlt'tan xUst'e (sola) doğru yükselir.
export const KAMPUS_MERDIVEN = { xUst: 1.75, xAlt: 7.35, z0: 5.1, z1: 6.3 };

// tur: oda donanımını seçer. ajan: departmana ajan masası yerleştirilir. duvar: 'cam' ya da 'siva'.
// guvenli: kartlı geçişli teknik alan. cekirdek: her katta tekrarlanan servis alanı.
const ODA = (id, ad, sira, x0, x1, tur, ek = {}) => ({ id, ad, sira, x0, x1, tur, ajan: false, duvar: 'cam', guvenli: false, cekirdek: false, ...ek });
const CEKIRDEK = [
  ODA('merdiven', 'Yangın Merdiveni', 'arka', 0, 9, 'merdiven', { cekirdek: true, duvar: 'siva' }),
  ODA('asansor', 'Asansörler ve Teknik Dolaplar', 'on', 0, 5.6, 'asansor', { cekirdek: true, duvar: 'siva' }),
  ODA('wc', 'WC', 'on', 5.6, 11.6, 'wc', { cekirdek: true, duvar: 'siva' }),
];

export const KAMPUS_KATLARI = [
  {
    ad: '1. Kat', baslik: 'Yönetim, karşılama ve sosyal alanlar',
    odalar: [
      ...CEKIRDEK,
      ODA('ceo', 'CEO / Genel Müdür Odası', 'arka', 9, 18, 'ceo'),
      ODA('yonetim-kurulu', 'Yönetim Kurulu Odası', 'arka', 18, 25, 'kurul'),
      ODA('yonetici-ofisleri', 'Yönetici Ofisleri', 'arka', 25, 31, 'yoneticiOfis'),
      ODA('ik', 'İnsan Kaynakları', 'arka', 31, 35.6, 'ik'),
      ODA('finans', 'Finans ve Muhasebe', 'arka', 35.6, 40, 'finans'),
      ODA('hukuk', 'Hukuk ve Sözleşme', 'arka', 40, 44, 'hukuk'),
      ODA('resepsiyon', 'Resepsiyon ve Bekleme Salonu', 'on', 11.6, 21, 'resepsiyon'),
      ODA('konferans', 'Konferans Salonu', 'on', 21, 30, 'konferans'),
      ODA('kafeterya', 'Mutfak ve Kafeterya', 'on', 30, 38, 'kafeterya'),
      ODA('sosyal', 'Sosyal Dinlenme Alanı', 'on', 38, 44, 'sosyal'),
    ],
  },
  {
    ad: '2. Kat', baslik: 'Yazılım geliştirme ve teknik departmanlar',
    odalar: [
      ...CEKIRDEK,
      ODA('backend', 'Backend Development', 'arka', 9, 17, 'yazilim', { ajan: true }),
      ODA('frontend', 'Frontend Development', 'arka', 17, 23, 'yazilim', { ajan: true }),
      ODA('fullstack', 'Full Stack Development', 'arka', 23, 27.4, 'yazilim', { ajan: true }),
      ODA('mobil', 'Mobile Development', 'arka', 27.4, 31.8, 'mobil', { ajan: true }),
      ODA('uiux', 'UI/UX Design Studio', 'arka', 31.8, 37.4, 'tasarim', { ajan: true }),
      ODA('qa', 'QA & Test Laboratory', 'arka', 37.4, 44, 'qa', { ajan: true }),
      ODA('devops', 'DevOps & Cloud', 'on', 11.6, 18, 'devops', { ajan: true }),
      ODA('siber', 'Cyber Security', 'on', 18, 22.6, 'siber', { ajan: true, guvenli: true }),
      ODA('ag-sistem', 'Network & System Administration', 'on', 22.6, 27.2, 'agSistem', { ajan: true }),
      ODA('it-destek', 'IT Support', 'on', 27.2, 30.8, 'itDestek', { ajan: true }),
      ODA('proje', 'Project Management', 'on', 30.8, 34.8, 'proje', { ajan: true }),
      ODA('toplanti-odalari', 'Toplantı Odaları', 'on', 34.8, 39.4, 'kucukToplanti'),
      ODA('sessiz', 'Sessiz Çalışma Odaları', 'on', 39.4, 42.2, 'sessiz'),
      ODA('telefon', 'Telefon Kabinleri', 'on', 42.2, 44, 'telefon'),
    ],
  },
  {
    ad: '3. Kat', baslik: 'Sunucu, Ar-Ge ve laboratuvarlar',
    odalar: [
      ...CEKIRDEK,
      ODA('sunucu', 'Ana Sunucu Odası', 'arka', 9, 17.5, 'sunucu', { duvar: 'siva', guvenli: true }),
      ODA('network-odasi', 'Network Odası', 'arka', 17.5, 22, 'networkOda', { duvar: 'siva', guvenli: true }),
      ODA('soc', 'Security SOC', 'arka', 22, 28.5, 'soc', { ajan: true, guvenli: true }),
      ODA('pentest', 'Penetration Testing Lab', 'arka', 28.5, 33.5, 'pentest', { ajan: true, guvenli: true }),
      ODA('sanallastirma', 'Virtualization Lab', 'arka', 33.5, 39, 'sanal', { ajan: true }),
      ODA('network-lab', 'Network Lab', 'arka', 39, 44, 'netLab'),
      ODA('ups', 'UPS ve Elektrik Odası', 'on', 11.6, 15.2, 'ups', { duvar: 'siva', guvenli: true }),
      ODA('yedekleme', 'Yedekleme Odası', 'on', 15.2, 18.4, 'yedekleme', { duvar: 'siva', guvenli: true }),
      ODA('depo', 'Teknik Depo', 'on', 18.4, 21.2, 'depo', { duvar: 'siva' }),
      ODA('donanim', 'Hardware Lab', 'on', 21.2, 25.4, 'donanim', { ajan: true }),
      ODA('arge', 'Ar-Ge Departmanı', 'on', 25.4, 29.8, 'arge', { ajan: true }),
      ODA('ai-lab', 'AI Laboratuvarı', 'on', 29.8, 35, 'ai', { ajan: true }),
      ODA('veri', 'Veri Analitiği Odası', 'on', 35, 39.2, 'veri', { ajan: true }),
      ODA('egitim', 'Eğitim ve Seminer Salonu', 'on', 39.2, 44, 'egitim'),
    ],
  },
];

// Ajan yerleştirilebilen departmanlar (ajan kaydındaki "departman" alanı bunlardan biri olur)
// Departman kapasitesi: tek sıra masa. Birden çok masa 2,3 m aralıkla kapıdan uzak duvara yaslanır (0,3 m pay); kapı
// tarafında en az 0,9 m geçit kalır, böylece masaların arkasındaki koltuk ve ziyaretçi alanı kapıya bağlıdır.
// İkinci sıra koltuğa yürünerek ulaşılamaz hâle getirir. Sunucu bu sınırın üstünde ajan eklemez.
export const MASA_ARALIK = 2.3;
export const masaSutunu = (o) => Math.max(1, Math.floor((o.x1 - o.x0 - 0.8) / MASA_ARALIK));
export const odaKapasitesi = (o) => masaSutunu(o);
export const DEPARTMANLAR = KAMPUS_KATLARI.flatMap((k, kat) => k.odalar.filter((o) => o.ajan).map((o) => ({ id: o.id, ad: o.ad, kat, kapasite: odaKapasitesi(o) })));
export const DEPARTMAN_IDLERI = DEPARTMANLAR.map((d) => d.id);
export const EKIP_ROLLERI = ['lider', 'uzman'];

// Panelde oda kartlarında görünen açıklamalar
export const ODA_ACIKLAMALARI = {
  merdiven: ['Her katta aynı yerde, korunumlu yangın merdiveni. Arkasında klima/mekanik tesisat ile temizlik ve malzeme odası.', ['Basınçlandırılmış merdiven kovası, yangın kapısı', 'Acil çıkış yönlendirmesi ve acil aydınlatma', 'Klima ve mekanik tesisat odası', 'Temizlik ve malzeme odası']],
  asansor: ['İki asansör, kat elektrik dağıtım panosu ve kat network kabineti (IDF).', ['İki kabinli asansör, kat göstergeleri', 'Elektrik dağıtım panosu', 'Kat network kabineti (IDF): patch panel ve erişim anahtarı', 'Yangın dolabı ve söndürücü']],
  wc: ['Kadın, erkek ve engelli erişimine uygun WC.', ['Kadın WC', 'Erkek WC', 'Engelli erişimine uygun WC (geniş kabin, tutunma barları)']],
  ceo: ['Pınar Topuz\'un kampüsteki yönetim merkezi; binanın en büyük ve en prestijli yönetici odası.', ['Ceviz yönetici masası ve deri koltuk', 'Misafir oturma grubu ve kitaplık', 'PINAR TOPUZ · CEO / GENEL MÜDÜR tabelası', 'Panoramik arka cephe']],
  'yonetim-kurulu': ['Stratejik toplantılar için yönetim kurulu odası.', ['12 kişilik kurul masası', 'Büyük sunum ekranı', 'Akustik duvar ve sıcak aydınlatma']],
  'yonetici-ofisleri': ['Departman yöneticileri için iki cam bölmeli ofis.', ['İki yönetici masası', 'Misafir koltukları', 'Dosya dolapları']],
  ik: ['İşe alım ve personel görüşmeleri.', ['Görüşme masası', 'Personel dosya dolapları', 'Bekleme koltukları']],
  finans: ['Mali işlemler, bütçe ve muhasebe.', ['İki çalışma masası', 'Kilitli evrak dolabı ve kasa', 'Bütçe grafikleri panosu']],
  hukuk: ['Sözleşmeler ve hukuki işler.', ['Çalışma masası', 'Hukuk kitaplığı', 'Sözleşme arşivi']],
  resepsiyon: ['Köprüden giren ziyaretçinin ilk durağı: resepsiyon bankosu ve bekleme salonu.', ['Logolu resepsiyon bankosu', 'Ziyaretçi bekleme koltukları', 'Kartlı geçiş turnikeleri']],
  konferans: ['15–25 kişilik konferans salonu.', ['Kademeli oturma sıraları (20 koltuk)', 'Kürsü ve büyük projeksiyon ekranı', 'Akustik paneller']],
  kafeterya: ['Kampüs çalışanlarının yemek ve içecek alanı.', ['Self servis tezgâh ve kahve makinesi', 'Yemek masaları', 'Buzdolabı ve su sebili']],
  sosyal: ['Personel molası için yumuşak oturma alanı.', ['Kanepeler ve armut koltuklar', 'Kitaplık ve bitkiler', 'Masa oyunları köşesi']],
  backend: ['PHP, .NET, Go ve Node.js ile API ve servis geliştirme.', ['Geliştirici masaları, çift monitör', 'Mimari çizim beyaz tahtası', 'Servis durum panosu']],
  frontend: ['React, Next.js ve TypeScript ile arayüz geliştirme.', ['Geliştirici masaları', 'Cihaz önizleme ekranı', 'Bileşen kitaplığı panosu']],
  fullstack: ['Uçtan uca uygulama geliştirme.', ['Geliştirici masası', 'Beyaz tahta']],
  mobil: ['Android ve iOS uygulamaları.', ['Geliştirici masası', 'Test cihazı duvarı (telefon ve tabletler)']],
  uiux: ['Arayüz ve deneyim tasarımı stüdyosu.', ['Tasarım masası ve çizim tableti', 'Ruh hali panosu ve renk örnekleri', 'Kullanıcı testi köşesi']],
  qa: ['Yazılım testleri ve test otomasyonu laboratuvarı.', ['Test masası', 'Cihaz rafı ve test sonuç panosu', 'Kanban tahtası']],
  devops: ['CI/CD, Docker, Kubernetes ve bulut altyapısı.', ['Mühendis masaları', 'Boru hattı (pipeline) panosu', 'Küçük test rafı']],
  siber: ['Güvenlik operasyonları ve güvenlik analizi. Kartlı geçiş.', ['Analist masası', 'Tehdit panosu', 'Kartlı kapı']],
  'ag-sistem': ['Ağ ve sistem altyapısı yönetimi.', ['Yönetici masası', 'Ağ topoloji panosu', 'Test kabineti']],
  'it-destek': ['Personel teknik desteği.', ['Destek masası', 'Yedek dizüstü ve çevre birimi rafı']],
  proje: ['Sprint ve proje planlaması.', ['Proje yöneticisi masası', 'Sprint kanban tahtası', 'Yol haritası panosu']],
  'toplanti-odalari': ['Küçük ekip toplantıları için iki cam oda.', ['İki adet 4 kişilik toplantı masası', 'Duvar ekranları']],
  sessiz: ['Odaklanmış, sessiz çalışma.', ['İki akustik çalışma kabini', 'Yumuşak aydınlatma']],
  telefon: ['Bireysel telefon görüşmeleri.', ['Üç ses yalıtımlı telefon kabini']],
  sunucu: ['Fiziksel sunucuların bulunduğu ana sunucu odası. Kartlı geçiş, yükseltilmiş döşeme.', ['İki sıra sunucu rafı: durum ışıkları, kablo kanalları', 'Sıcak/soğuk koridor ve hassas klima üniteleri', 'Sıcaklık göstergesi, gazlı söndürme ve erken algılama']],
  'network-odasi': ['Core switch, router ve firewall.', ['Omurga anahtarı ve yönlendiriciler', 'Güvenlik duvarı kümesi', 'Fiber dağıtım ve iki ISS sonlandırma paneli']],
  soc: ['Güvenlik izleme ve olay müdahale merkezi.', ['Video duvarı (canlı ofis verisi)', 'Analist konsolu', 'Kartlı kapı']],
  pentest: ['Yetkili güvenlik testleri laboratuvarı.', ['İzole test ağı', 'Test masası', 'Kartlı kapı']],
  sanallastirma: ['Proxmox, VMware ve Hyper-V laboratuvarı.', ['Sanallaştırma kümesi rafı', 'Mühendis masası']],
  'network-lab': ['Cisco, MikroTik ve OPNsense deneme ağı.', ['Laboratuvar rafı', 'Çalışma tezgâhı', 'Kablo ve konsol kabloları']],
  ups: ['Kesintisiz güç kaynakları ve elektrik dağıtımı.', ['UPS kabinleri ve akü rafları', 'Ana elektrik panosu', 'Jeneratör transfer panosu']],
  yedekleme: ['Yedekleme sistemleri.', ['Disk tabanlı yedekleme sunucuları', 'Teyp kütüphanesi', 'Harici yedekleme bağlantısı']],
  depo: ['Yedek parça ve ekipman deposu.', ['Raflar ve etiketli kutular', 'Kablo makaraları']],
  donanim: ['Bilgisayar ve cihaz testleri.', ['Antistatik çalışma tezgâhı', 'Test cihazları ve parça rafı', 'Mühendis masası']],
  arge: ['Yeni teknolojiler ve ürünler.', ['Ar-Ge masası', 'Prototip tezgâhı', 'Fikir panosu']],
  'ai-lab': ['Yapay zekâ ve makine öğrenmesi laboratuvarı.', ['GPU sunucu rafı', 'Araştırmacı masası', 'Model eğitim panosu']],
  veri: ['Veri işleme ve raporlama.', ['Analist masası', 'Büyük gösterge panosu']],
  egitim: ['Teknik eğitimler ve seminerler.', ['Sıralı eğitim masaları', 'Eğitmen kürsüsü ve ekran']],
};
