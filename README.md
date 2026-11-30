# PINAR HQ — Sanal Ofis MCP Sunucusu ve 3B Panel

Kişisel AI ajan ofisinin merkezi: mesai, ajan ve görev kayıtlarını tutar, dosya yedeği alır, proje/kod inceler ve dış işlemler (push, deploy, e-posta, paylaşım) için yönetici onayını zorunlu kılar.

![PINAR HQ genel görünüm: solda iki katlı loft ve çatı terası, sağda cam köprüyle bağlı üç katlı kampüs binası](site/medya/cozum.jpg)

<video src="site/medya/pinar-hq-tanitim.mp4" poster="site/medya/poster.jpg" controls width="100%"></video>

**Bağlantılar:** [3B ofisi tarayıcıda gezin (canlı demo)](https://claude.ai/artifact/1oJvUL9KMdVj68fdBn3J9B) · [Proje sitesi](https://codebypinar.github.io/agent-hq-3d/) · [Tanıtım videosu (103 sn)](site/medya/pinar-hq-tanitim.mp4)

## Ekran görüntüleri

| | |
|---|---|
| ![Görev verin: ajan odasında görev başlar](site/medya/gorev.jpg) **Görev verin** — iş ilgili ajanın odasına düşer | ![Takip edin: ajan paneli ve görev ayrıntısı](site/medya/takip.jpg) **Takip edin** — durum, öncelik ve geçmiş |
| ![Toplantı odasında ajanlar masada](site/medya/ekip.jpg) **Birlikte çalışırlar** — toplantı, arama, mesaj | ![Bekleyen push onayı](site/medya/onay.jpg) **Onay kapısı** — kritik işler size sorulur |
| ![Üç katlı kampüs binası kesitten](site/medya/kampus.jpg) **Kampüs** — 18 departman, üç kat | ![Backend Development odası](site/medya/departman.jpg) **Departman** — her ajan kendi ekibinde |
| ![Kontrol Merkezi konsolları ve video duvarı](site/medya/kontrol.jpg) **Kontrol Merkezi** — operasyon ekibi | ![Çatı terasında yemekhane ve kış bahçesi](site/medya/cati.jpg) **Çatı** — yemekhane ve kış bahçesi |

## Kurulum

Gereksinim: Git, Node.js 18 veya üstü ve Claude Code. Windows ve macOS için adım adım kurulum (Git, Node.js ve Claude Code kurulumu dahil) proje sitesinin Kurulum bölümündedir.

```bash
git clone https://github.com/CodeByPinar/agent-hq-3d.git
cd agent-hq-3d
npm install
npm run check     # node --check index.js
npm test          # uçtan uca testler (geçici dizinde çalışır, gerçek veriye dokunmaz)
```

İsteğe bağlı ayarlar için `.env.example` dosyasını `.env` adıyla kopyalayın. Sunucu `.env` olmadan da çalışır.

## Claude Code bağlantısı

Sunucu yerel kapsamda, mutlak yol ile eklenir. Komutu proje klasöründe çalıştırın; `$PWD` o anki klasörün yoluna dönüşür:

```powershell
# Windows (PowerShell)
claude mcp add sanal-ofis -- node "$PWD\index.js"
```

```bash
# macOS / Linux
claude mcp add sanal-ofis -- node "$PWD/index.js"
```

```bash
claude mcp list
```

Durumu Claude Code içinde `/mcp` komutuyla görebilirsiniz.

Onay kapısı `.claude/settings.json` içindeki hook ile çalışır. Hook'un etkin olduğunu `/hooks` komutuyla doğrulayın; ayar dosyası oturum açıkken eklendiyse Claude Code'u yeniden başlatın.

## PINAR HQ paneli (iki katlı 3B loft, çatı terası ve üç katlı kampüs)

```bash
npm run varliklar # 3B modelleri ve dokuları indirir (ilk kurulumda bir kez, ~92 MB)
npm run kampus    # depo 31 ajanla gelir; bu komut yalnızca eksik kampüs ajanlarını geri ekler
npm run panel     # http://localhost:3333
```

Three.js ile çizilen etkileşimli ofis. `panel/sunucu.js` MCP sunucusuyla aynı veri dosyalarını ve aynı `src/` modüllerini kullanır; ayrı ya da sahte veri yoktur. Ajanlar, sayaçlar, görevler ve onaylar backend'den gelir; hiçbiri HTML'e sabit yazılmaz.

### Yerleşim

Şehir manzaralı bir kulenin iki katlı loftu ve çatı terası. Arka ve sol cephe camdır; ön ve sağ taraf kesit olarak açıktır. İç mimari sıcak ve yaşanabilir bir teknoloji ofisi olarak tasarlanmıştır: krem sıva duvarlar, açık meşe parke, ceviz ahşap, şampanya ve pirinç metal, yün ve kadife kumaşlar, pastel lavanta vurgular ve sıcak LED aydınlatma. Malzemeler Poly Haven dokularıyla PBR olarak çizilir; ortam yansımaları sıcak tonlu bir stüdyo haritasından gelir.

| Kat | Mekânlar |
|-----|----------|
| Alt kat | Genel Yönetici odası, ortak yaşam alanı ve merdiven (çift yükseklikli galeri boşluğunda); toplantı odası, mola odası ve mutfak, kontrol merkezi, lobi (asma katın altında) |
| Üst kat | Ajan odaları (koridorun iki yanında karşılıklı iki sıra), gaming odası, galeri, cam korkuluklu balkon |
| Ek katlar | Bir kattaki sekiz oda dolunca aynı planla yeni çalışma katı eklenir; merdiven kolları üst üste dizilir |
| Çatı | En üst çalışma katının sağ bölümünün üstünde: cam seralı kış bahçesi ve pergolalı yemekhane terası; merdiven balkondan çıkar |

- **Genel Yönetici odası:** ajan odalarının yaklaşık üç katı büyüklüğündedir. Arka duvar krem sıvadır; ortasında duvara yazılı isim (ad, `</>` ayırıcı, *General Manager*, GitHub kullanıcı adı) durur. Solda arkadan ışıklı ceviz çıta panel ve LED'li yüzer raflar (kitaplar, mumlar, sarkan sarmaşıklar), sağda çerçeveli dağ manzarası ve piksel kedi lambalı raf bulunur. Önünde ceviz L masa (lavanta deri yönetici koltuğu, canlı ofis verisini gösteren üçlü monitör, ortanca, kupa, mum) vardır. Masanın önünde yün bukle halı üzerinde iki lila kadife misafir koltuğu ve mermer üstlü, pirinç ayaklı yuvarlak sehpa (ortanca, mumlar, kitaplar) yer alır. Pencere önündeki dinlenme köşesinde krem bukle kanepe, sarkıt lamba ve büyük bitkiler, ön sağda kedinin peluş yatağı vardır. Sağda çift kanatlı özel giriş bulunur.
- **Yönetici karakteri:** Genel Yönetici odada canlı bir karakter olarak yaşar. Çoğunlukla masasında çalışır. Arada kalkıp ofiste yürür: çalışan bir ajanın masasına uğrayıp konuşur, mutfaktan kahve alır, yaşam alanında oturur, sonra masasına döner. Yürüyüşte ajanlarla aynı yol ızgarasını ve merdiveni kullanır. Katılımcısı olduğu toplantı ve ziyaretlere gider. Yüz fotoğrafı isteğe bağlıdır: `panel/varliklar/yonetici/yuz.png` (yüz ortada, kenarları saydam PNG) varsa başına giydirilir. Bu dosya depoya girmez (`panel/varliklar/` gitignore'dadır) ve `scripts/demo-olustur.mjs` onu herkese açık 3B demoya kopyalamaz.
- **Kedi:** yönetici odasında yaşar. Yürür, koşar, oturur, uyur, esner, mama yer, masaya, koltuğa ve kanepeye zıplar; ara sıra yaşam alanına ve mola odasındaki minderine gider. Tıklayınca bilgi paneli açılır; sevilebilir ve çağrılabilir.
- **Ajan odaları:** masa, çift monitör, ergonomik koltuk, kitaplık, lamba ve sade bir isim panosu (kişi adı, resmî unvan, durum). Her oda ajanın işine göre döşenir (`moduller/odadekor.js`): yazılım geliştirmede mimari çizimli beyaz tahta, dikey üçüncü monitör ve lastik ördek; kod incelemede işaretli çıktıların iğnelendiği mantar pano ve okuma koltuğu; kalite güvencede kanban tahtası ve test cihazı dolabı; pazar araştırmada iğneli dünya haritası ve küre; raporlamada çerçeveli grafikler, evrak dolabı ve yazıcı; yönetici asistanlığında aylık takvim, duvar saati, misafir koltuğu ve çiçekler. Monitör içerikleri de role göredir.
- **Çalışanlar:** her ajanın kişi adı ve resmî unvanı vardır (ör. *Ekin Aydın — Kıdemli Yazılım Geliştirici*). Karakter modeli ajan kaydındaki `karakter` alanından gelir: `kadin` (Michelle), `erkek` (takım elbiseli readyplayer.me avatarı, kısa saçlı) ya da `android` (Xbot). Kıyafet renkleri (erkeklerde lacivert, antrasit, kamel gibi klasik takım tonları), ten tonu, saç rengi, boy ve aksesuar (gözlük ya da mikrofonlu kulaklık) ajana göre değişir.
- **Toplantı odası:** sekiz kişilik masa, canlı toplantı panosu, konferans kamerası, ses çubuğu, akustik paneller.
- **Gaming odası:** çalışma odalarından dolu bir duvarla ayrılır. Parke zemin, ceviz çıtalı TV duvarında büyük ekran ve ceviz medya dolabı, mürdüm kadife kanepe, bukle ve lila armut koltuklar, yün halı. Üç oyuncu istasyonunda kadife oyuncu koltukları vardır; ışıklar pastel mor ile pembe arasında yavaşça döner.
- **Mola odası ve mutfak:** mauve kadife kanepe, iki lila tub koltuk, mermer sehpa (ortanca, mumlar), yün halı, sarmaşıklı ceviz ayırıcı, kedinin bukle minderi. Mutfakta krem lake dolaplar, mermer tezgâh, pirinç kulplar, kavanozlu ceviz raf, retro krem buzdolabı, ceviz bar adası ve pirinç kubbe sarkıtlar bulunur.
- **Kış bahçesi (çatı):** siyah çelik çerçeveli, beşik cam çatılı sera. Terakota zemin, ortada iki kademeli travertin çeşme, köşelerde terakota saksılarda zeytin ağaçları, corten bitki tarhları, tavandan sarkan sarmaşıklar ve ışık zincirleri; adaçayı kadife okuma köşesi ve ceviz bank.
- **Yemekhane (çatı):** tik ahşap terasta ceviz pergola ve pirinç kubbe sarkıtlar. Ceviz çıtalı duvar önünde büfe (sıcak yemekler, meyve kâsesi, ekmek sepeti, tabaklar, kahve semaveri), 8 kişilik ortak masa, iki mermer bistro masası, manzaraya dönük teras barı. Molada yemek seçen ajan büfeden tabağını alıp burada yer; mesai dışında ajanlar kış bahçesinde de dinlenir.
### Kampüs (üç katlı kurumsal bina)

Loftun sağındaki ikiz kulenin tepesinde, loftla aynı kat seviyelerinde üç katlı teknoloji binası (`moduller/kampus.js`, kat planı `moduller/kampus-plan.js`). Zemin katta loftun lobisinden cam bir gökyüzü köprüsüyle girilir. Arka ve sağ cephe cam giydirme, ön kenar kesittir. Ofis ve laboratuvarların koridor duvarı cam, servis ve teknik odalarınki grafit sıvadır.

**İç mekân ("devre yolu"):** koridorlar grafit terrazzo; zeminde baskılı devre izi gibi bir yön grafiği vardır. Kat renginde iki ana hattan her odanın kapısına 45° kırılan bir dal uzanır, ucunda halka ve departmanın adı yazar. Köprü ve asansör girişinde büyük kat numarası bulunur. Her katın bir kimlik rengi (1. kat lavanta, 2. kat camgöbeği, 3. kat çivit), her departmanın bir aksan rengi vardır. Aksan; kapı portalının ışık çubuklarında, cam bölmenin alt ve üst şeridinde, halı karosunun tonunda, masa paravanlarında ve zemin dalının ucunda görünür. Yönetim katında ceviz parke, lamel akustik duvar ve mor kumaş koltuklar kullanılır. Resepsiyonda yosun kaplı logo duvarı, çift hale ışık ve zemine işlenmiş PINAR HQ logosu yer alır. Kafeteryada açık terrazzo ve küre sarkıtlar, asansör holünde yosun duvar, kolonlarda kat renginde ışık halkaları bulunur. Bir kattaki bütün ışık şeritleri tek örnekli ağda (tek çizim çağrısı) çizilir. Koridor grafiği tek tuval dokusudur, yol ızgarasına girmez.

| Kat | Odalar |
|-----|--------|
| 1. Kat | Resepsiyon ve bekleme salonu (ana giriş, kartlı turnikeler), CEO / Genel Müdür odası, yönetim kurulu odası, yönetici ofisleri, insan kaynakları, finans ve muhasebe, hukuk, 20 koltuklu konferans salonu, mutfak ve kafeterya, sosyal dinlenme alanı |
| 2. Kat | Backend, Frontend, Full Stack, Mobile, UI/UX Studio, QA & Test Lab, DevOps & Cloud, Cyber Security, Network & System Administration, IT Support, Project Management, iki küçük toplantı odası, sessiz çalışma kabinleri, telefon kabinleri |
| 3. Kat | Ana sunucu odası (iki sıra raf, soğuk koridor, hassas klima, gazlı söndürme), network odası (iki ISS sonlandırması), Security SOC, Penetration Testing Lab, Virtualization Lab, Network Lab, Hardware Lab, Ar-Ge, AI Laboratuvarı, Veri Analitiği, yedekleme odası, UPS ve elektrik odası, teknik depo, eğitim ve seminer salonu |
| Her katta | Yangın merdiveni (karakterler katlar arasında bunu kullanır), iki asansör, elektrik dağıtım panosu, kat network kabineti (IDF), kadın, erkek ve engelli WC, klima ve mekanik oda, temizlik ve malzeme odası, acil çıkış yönlendirmeleri, güvenlik kameraları, kartlı geçiş okuyucuları |
| Teknik avlu | Sağ cephenin dışında jeneratör konteyneri, soğutma grupları ve yakıt tankı |

- **Kampüs ajanları:** `calisma_alani: "kampus"` olan ajanlar departmanlarının odasındaki masada çalışır (`departman` alanı; ekip lideri önce oturur). Masa, ekranlar, durum ışığı ve isim panosu loft odalarıyla aynı şekilde çalışır. Molada kampüsün kafeteryasına, mesai dışında sosyal alana giderler; arada köprüden geçip loftun gaming odasına ya da çatısına çıkarlar. Katılımcıların hepsi kampüsteyse toplantı kampüsün konferans salonunda yapılır.
- **Canlı panolar:** SOC video duvarı ve sunucu odası panosu gerçek panel verisini (ajan durumları, aktif görevler, bekleyen onaylar) gösterir. Ölçülemeyen değerler uydurulmaz. Sıcaklık ve nem için "sensör bağlı değil" yazar; altyapı panosu ve raf ışıkları temsilî olarak işaretlidir.
- **Görünüm:** kat çubuğunda *Genel* (iki bina), *Loft* ve *Kampüs* seçilir. Kampüste *1. Kat*, *2. Kat*, *3. Kat* düğmeleri vardır. *Odalar* listesi kampüsün odalarını katlara göre gruplar; bir departman seçilince kamera o kata ve odaya yaklaşır, panelde departmanın ekibi görünür. Yazılımsal çizimde ve mobilde sahne loftla açılır.

- **Kontrol Merkezi:** alt katta, füme cam bölme ve kartlı sürgü kapıyla lobiden ayrılan kapalı operasyon odası. Akustik duvarda beş panelli video duvarı (canlı ofis verisi, sistem sağlığı, operasyon özeti: bekleyen onay, aktif görev, konsollardaki ajanlar), iki sıra halinde altı konsol istasyonu, sunucu dolapları. Çalışma yeri Kontrol Merkezi olan ajanlar (`calisma_alani: "kontrol-merkezi"`) oda almaz, buradaki konsollarda çalışır; durum ışığı, ekranlar ve holografik panoları odalardaki gibi çalışır.

### Kullanım

- **Kat görünümü:** alttaki çubuktan *Tümü*, *Alt Kat*, *Üst Kat*, *Çatı* seçilir. Seçilen kattan yukarısı gizlenir; sahne yeniden yüklenmez.
- **Odaya yaklaşma:** bir odaya (ya da *Odalar* listesinden bir ada) tıklayınca kamera o odaya yumuşakça yaklaşır ve sağda odanın paneli açılır. Alt kattaki bir odaya gidilince üst kat kendiliğinden gizlenir.
- **Kamera:** sürükleyerek döndürme, tekerlek ya da iki parmakla yakınlaştırma; gerçek izometrik (ortografik) kamera.
- **Ajan paneli:** durum, aktif görev, son tamamlanan işler, görev geçmişi, ajan bilgileri; görev başlatma, tamamlama, durdurma, beklemeye alma, boşta bırakma ve ajanı kaldırma.
- **Yeni ajan:** profil menüsü → *Ajanlar* → *Yeni ajan ekle* (ya da MCP'de `ajan_ekle`). Odası otomatik kurulur; formdaki *Çalışma yeri* "Kontrol Merkezi konsolu" seçilirse odası yerine Kontrol Merkezi'nde konsolu hazırlanır (en fazla 6). Ajan silinince düzen yeniden kurulur. Toplantı, gaming ve mola odaları kalıcıdır, çalışma odasına dönüştürülmez.
- **Profil menüsü:** Profilim, Yönetici Odası, Ajanlar, Görevler, Onaylar, Sistem Ayarları, Mesaiyi Başlat/Bitir.
- **Onaylar:** panel onay kayıtlarını yalnızca gösterir. Karar terminalden `node onay.js onayla <id>` ile verilir; panelde onaylama uç noktası bilerek yoktur.
- **Sistem Ayarları:** zemin yansımaları, neon ışıltısı ve animasyonlar açılıp kapatılır (tarayıcıda saklanır).
- **İletişim:** ajan panelindeki *İletişim* bölümünden ajana mesaj yazılır, süren arama ya da görüşme bitirilir. Profil menüsü → *İletişim* tüm mesaj, arama ve toplantı geçmişini gösterir. Toplantı Odası panelinden katılımcı seçilerek toplantı çağrılır ve bitirilir.

### Karakter yaşamı ve mesai

Ajanlar ofiste yürüyerek dolaşır; ışınlanma yoktur. Yaptıkları her şey gerçek sistem durumundan türetilir:

| Gerçek durum | Sahnede olan |
|--------------|--------------|
| Mesai açık, ajan boşta / çalışıyor / bekliyor / hata | Kendi odasında masasında oturur; çalışırken klavyede yazar |
| `molada` | Mutfakta kahve ya da su hazırlar, mola odasında oturup içer, yer ya da dinlenir; mola bitince odasına döner |
| Süren toplantı | Katılımcılar toplantı odasına yürür, masaya oturur, konuşana doğru döner |
| Süren ziyaret | Ziyaretçi ev sahibinin odasına yürür, masanın yanında ayakta konuşur |
| Süren arama | İki taraf da telefonu kulağına götürür; aranan önce birkaç saniye çalan telefonu görür |
| Yeni mesaj | Alıcının monitöründe ve telefonunda bildirim belirir |
| Mesai kapalı, ajan boşta | Serbest zaman: gaming odası, mola odası ya da ortak alan |
| `devre dışı` | Karakter görünmez, ekranlar kapalıdır |

- **Mesai saatleri:** mesai her gün 10:00'da kendiliğinden başlar ve 18:00'de biter (Türkiye saati, `Europe/Istanbul`). Saatler `MESAI_BASLANGIC` ve `MESAI_BITIS` ile değişir; `MESAI_OTOMATIK=0` takvimi kapatır. Takvim günde bir kez tetiklenir: yönetici mesaiyi erken bitirirse ya da 18:00'den sonra yeniden açarsa bu karar korunur. Takvimi çalışan MCP sunucusu ya da panel yürütür; ikisi de kapalıysa mesai kendiliğinden değişmez.
- **Monitörler role göre:** kod ajanlarında editör, terminal ve test çıktısı; araştırma ajanlarında tarayıcı, arama sonuçları ve tablo; rapor ajanlarında hesap tablosu, grafik ve rapor sayfası. Ekrandaki başlık ajanın gerçek aktif görevidir; ajan masasında değilken ekran kilitlenir.
- **Engeller:** karakterlerin yolu her katın engel ızgarasında (15 cm hücre) A* ile bulunur. Izgara, kurulmuş sahnedeki gerçek nesnelerin (duvar, cam, kapı kanadı, mobilya, bitki, merdiven) taban izlerinden çıkarılır; bu yüzden karakterler duvarların ve eşyaların içinden geçmez, bir eşya taşınınca yollar kendiliğinden ona uyar. Koltuklara önden, yandan ya da arkadan boş bir noktadan yaklaşılır.
- **Çakışma:** karşılaşan karakterler sağa çekilir, ayakta duranın çevresinden dolanılır, aynı yöne gidenler arka arkaya yürür; merdivende çıkış ve iniş şeritleri ayrıdır. Koltuklar ve duraklar tek kişiliktir. İki karakter dar bir kapıda karşı karşıya kalırsa biri birkaç saniye bekler.
- **Tabelalar:** her odanın girişinde, kapının üstünde çift yüzlü tek bir tabela vardır. Ajan odalarında birim adı, oda numarası ve kişi yazar (ör. *Yazılım Geliştirme — 101 · Kodcu*); ortak odalarda oda adı ve numarası (ör. *Toplantı Odası — Z-01 · 8 kişilik*). Duvarsız girişlerde (mutfak, operasyon merkezi) tabela tavandan sarkar.

### Gerçek zaman ve hava

- **Zaman:** gökyüzü, güneş ışığının yönü ve rengi, gölgeler ve şehir ışıkları o anki gerçek saate göre ayarlanır. Güneşin konumu tarih, saat ve ofisin konumundan (varsayılan İstanbul) hesaplanır; ağ gerektirmez. Gece şehir pencereleri yanar, gündüz söner. Başlıktaki selam Türkiye saatine göredir.
- **Hava:** panel sunucusu konumun anlık hava ölçümünü [Open-Meteo](https://open-meteo.com)'dan 10 dakikada bir alır (anahtar gerekmez). Bulutluluk gökyüzünü ve güneş ışığını, sis görüş mesafesini etkiler; yağmur, kar ve fırtına sahnede görünür. Sıcaklık ve durum başlıktaki çipte yazar.
- **Dışarı giden veri:** hava servisine yalnızca `HAVA_ENLEM` ve `HAVA_BOYLAM` gönderilir. `HAVA_CANLI=0` isteği tümüyle kapatır; o zaman yalnızca gece ve gündüz uygulanır. Servise ulaşılamazsa son ölçüm kullanılır, hiç ölçüm yoksa yağış gösterilmez (hava uydurulmaz).
- Karakter modellerinde yüz iskeleti yoktur; konuşma baş ve el hareketleriyle gösterilir. Ajanlar kendi kendine sohbet uydurmaz: görüşme, arama ve mesaj yalnızca gerçek kayıt varsa görünür.

Durum renkleri (holografik pano, masa altı ışığı, masa çevresindeki hale, kapı üstü ışığı):

| Durum | Renk | Not |
|-------|------|-----|
| boşta | yeşil | |
| çalışıyor | mor | monitörler canlı, pano parlar ve yapılan işi gösterir, oda ışığı artar |
| bekliyor | sarı | görev korunur (ör. onay beklerken) |
| hata | kırmızı | yanıp söner |
| molada | turuncu | |
| devre dışı | gri | karakter gizlenir, ekranlar kapanır |

### API

| Uç nokta | İşlev |
|----------|-------|
| `GET /api/durum` | Anlık durum: mesai, sayaçlar, ajanlar, bekleyen onay sayısı, yönetici ve kedi adı |
| `GET /api/olaylar` | SSE akışı; bağlantı koparsa sayfa kendiliğinden yeniden bağlanır |
| `GET /api/onaylar` | Son onay kayıtları (salt okunur) |
| `POST /api/mesai` | `{ "islem": "baslat" \| "bitir" }` |
| `POST /api/ajanlar` | `{ "id", "ad", "gorev", "yetenekler?" }` yeni ajan ekler |
| `DELETE /api/ajanlar/:id` | Ajanı kaldırır (aktif görevi varsa reddeder) |
| `POST /api/ajanlar/:id/gorev` | `{ "baslik", "aciklama?", "oncelik?" }` görev başlatır |
| `POST /api/ajanlar/:id/durdur` | `{ "tamamlandi?": bool, "sonuc?" }` görevi tamamlar ya da iptal eder |
| `POST /api/ajanlar/:id/durum` | `{ "durum": "boşta" \| "bekliyor" \| "molada" \| "hata" \| "devre dışı" }` |
| `GET /api/iletisim?ajan=` | Mesaj, arama ve toplantı geçmişi (salt okunur) |
| `POST /api/mesajlar` | `{ "alici", "metin" }` yöneticiden ajana mesaj |
| `POST /api/toplantilar` | `{ "konu", "katilimcilar": [...], "yer?" }` toplantı ya da ziyaret başlatır |
| `POST /api/toplantilar/:id/bitir` | `{ "sonuc?" }` |
| `POST /api/aramalar/:id/bitir` | Süren aramayı bitirir |

`GET /api/durum` ve SSE akışı ayrıca `iletisim` (süren görüşmeler), `hava` (ölçüm ya da neden yok olduğu) ve `mesai.takvim` alanlarını taşır.

### Modüller

Sahne `panel/index.html` içinde kurulur; loftun parçaları `panel/moduller/` altındaki modüllerdedir:

| Modül | İçerik |
|-------|--------|
| `mimari.js` | Yerleşim hesabı, katlar, döşemeler, cepheler, galeri boşluğu, balkon korkulukları, merdiven, kolonlar |
| `cati.js` | Çatı katı: kış bahçesi ve yemekhane |
| `odadekor.js` | Ajan odalarının role özgü donanımı |
| `kampus-plan.js` | Kampüsün kat planı ve departman listesi (sunucu da ajan kaydını bununla doğrular) |
| `kampus.js` | Kampüs binası: kabuk, çekirdek, köprü, teknik avlu, departman odaları, iç mekân dili (devre yolu koridoru, kat ve departman aksan renkleri, ışık şeritleri), canlı SOC ve sunucu panoları |
| `yonetici.js` | Genel Yönetici odası (yönetici karakteri `karakterler.js` içindedir) |
| `kedi.js` | Kedi modeli, animasyon klipleri (AnimationMixer) ve dolaşma davranışı |
| `toplanti.js`, `gaming.js`, `mola.js` | Toplantı odası, gaming odası, mola odası ve mutfak |
| `yasam.js` | Ortak yaşam alanı, lobi, galeri, ek kat salonu |
| `ortak.js` | Modüllerin paylaştığı yardımcılar (cam duvar, tabela, kapı tabelası, ekran, tıklama alanı) |
| `karakterler.js` | Karakter iskeletleri, klip aktarımı, pozlar, koltuk ayırma, çakışmadan yürüme ve ajanların yaşam döngüsü |
| `gezinme.js` | Engel ızgarası (sahne nesnelerinden), A* yol bulma, görüş hattıyla yol sadeleştirme |
| `gokyuzu.js` | Güneş konumu hesabı, gökyüzü ve ışık geçişleri, şehir ışıkları, yağmur ve kar |
| `ekranlar.js` | Role ve gerçek göreve göre monitör içerikleri, bildirimler |

Ajan odaları, halılar, kontrol merkezi, kamera ve kat görünümü `index.html` içindedir.

### Notlar

- Sunucu yalnızca `127.0.0.1` üzerinde dinler ve başka sitelerden gelen istekleri reddeder. Kimlik doğrulama yoktur; ağa açmayın.
- Three.js sürüm 0.160.0 jsDelivr CDN'inden yüklenir, bu yüzden ilk açılışta internet gerekir. Yüklenemezse sayaçlar ve canlı veri çalışmaya devam eder, 3B görünüm yerine bir uyarı gösterilir.
- Modeller ve dokular `panel/varliklar/` altında durur ve Git'e eklenmez; `npm run varliklar` ile yeniden indirilir. Eksik bir model sahneyi bozmaz, yalnızca o nesne görünmez.
- Sahne ağırdır: üç ajanla yaklaşık 1,6 milyon üçgen ve 1600 çizim çağrısı. Çok tekrar eden nesneler (bitkiler, kitaplar, şehir binaları, merdiven basamakları, tavan spotları, akustik paneller) kodla üretilir ve InstancedMesh ile çizilir; gölgeler yalnızca değişiklikte yenilenir. Dar ekranlarda ve dokunmatik cihazlarda zemin yansıması kapalıdır.
- Yönetici ve kedi adı `.env` ile değiştirilebilir (`YONETICI_ADI`, `YONETICI_UNVANI`, `YONETICI_GITHUB`, `KEDI_ADI`); port `PANEL_PORT` ile.
- `npm test` panel testlerini de çalıştırır; tarayıcı testleri için Chrome ya da Edge kurulu olmalıdır (yoksa atlanır). `EKRAN_DIR=<klasör>` verilirse masaüstü ve mobil ekran görüntüleri kaydedilir.

Varlık kaynakları:

| Varlık | Kaynak | Lisans |
|--------|--------|--------|
| Mobilya, bitki ve dekor modelleri; zemin ve duvar dokuları; ortam haritası | [Poly Haven](https://polyhaven.com) | CC0 |
| Ajan karakterleri (`Michelle.glb`, `Xbot.glb`) | three.js örnek modelleri (Mixamo karakterleri) | Mixamo kullanım koşulları; karakter dosyalarını tek başına yeniden dağıtmayın |
| Erkek karakter (`Erkek.glb`) | three.js deposundaki `readyplayer.me.glb` (commit 09f1c61, "Mixamo'dan readyplayer.me'ye animasyon aktarımı" örneği) | Ready Player Me avatar koşulları; tek başına yeniden dağıtmayın |

Kedi, masa, koltuk, monitör, kapı, bölme, merdiven, şehir ve holografik öğeler kod içinde üretilir.

### Ekip Merkezi

Profil menüsündeki **Ekip ve Etkinlik** ve **Beceri Haritası** ögeleri geniş bir cam panel açar:

- **Ekip:** Claude Code'daki lider ajan (ana oturum, Genel Yönetici) ve alt ajanları oturum oturum listelenir: rol etiketi, ad, şu an ne yaptığı ("Okuyor: panel/index.html", "Arıyor: …"), araç çağrısı sayısı, Çalışıyor / Bitti / Sessiz (15 dakikadır kayıt gelmeyen). Yanda son etkinlik akışı.
- **Sohbet:** Ajan panelindeki "Sohbet, etkinlik ve dosyalar" düğmesi ya da ekipteki ajan satırı açar. **Mesajlar** iletişim kayıtlarını ve görevleri, **Etkinlik** o ajanın Claude Code araç çağrılarını, **Dosyalar** okuduğu ve yazdığı dosyaları gösterir. Alttaki "Ajana bir iş verin…" kutusu görev atar (`ajan_gorevlendir` ile aynı `gorevAta` yolu) ya da mesaj gönderir.
- **Beceri haritası:** Lider → ekip → ajan → beceri → erişilen bilgi düğümleri (SVG, kütüphanesiz). Beceriler `data/agents.json` yeteneklerinden, ajan açıklaması ve araçları `.claude/agents/*.md` tanımından, bilgi düğümleri etkinlikteki dosya klasörlerinden gelir. Ekibe ve ajana göre süzülür; "Son kanıtlar" listesi hangi ajanın hangi dosyaya eriştiğini gösterir.
- **İş sonrası öğrenme:** Bir görev tamamlanınca sağ altta "Proje notları güncellensin mi?" kartı açılır. 30 saniyelik geri sayım bitince ya da "Şimdi çalıştır" ile boştaki raporcuya (yoksa asistan, proje-yonetimi) `raporlar/proje-notlari.md` dosyasını güncelleme görevi atanır; "10 dk ertele" kartı on dakika sonra yeniden açar. Sistem Ayarları › İş sonrası öğrenme ile kapatılır.

Ekip, etkinlik ve dosyalar yalnızca gerçek kayıtlardan gelir; kayıt yoksa "Henüz etkinlik yok" yazar. Kayıtları `scripts/etkinlik-kaydi.mjs` hook'u `data/etkinlik.jsonl` dosyasına (satır başına bir JSON, 2 MB'ı geçince son 4000 satır tutulur) yazar. Araç girdisinin tamamı yazılmaz: yalnızca kısa özet (dosya yolu, arama deseni, komutun açıklaması ya da program adı) tutulur; anahtar, token ve parola görünümlü değerler maskelenir; dosya içerikleri, komut çıktıları ve istem metinleri hiç yazılmaz. Hook hiçbir durumda Claude Code'u durdurmaz.

Kaydı açmak için `.claude/settings.json` içindeki `"hooks"` nesnesine şu olayları ekleyin (onay kapısı dosyası korumalı olduğu için bunu siz eklersiniz; yeni oturumda etkinleşir):

```json
"PostToolUse":        [{ "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/scripts/etkinlik-kaydi.mjs\"", "async": true }] }],
"PostToolUseFailure": [{ "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/scripts/etkinlik-kaydi.mjs\"", "async": true }] }],
"SubagentStart":      [{ "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/scripts/etkinlik-kaydi.mjs\"", "async": true }] }],
"SubagentStop":       [{ "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/scripts/etkinlik-kaydi.mjs\"", "async": true }] }],
"UserPromptSubmit":   [{ "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/scripts/etkinlik-kaydi.mjs\"", "async": true }] }],
"Stop":               [{ "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/scripts/etkinlik-kaydi.mjs\"", "async": true }] }]
```

Hook `.env` okumaz: `.env` içinde `SANAL_OFIS_DATA_DIR` ayarladıysanız aynı değeri Claude Code ortamına da verin (ör. `settings.json` › `"env"`), yoksa kayıtlar `data/` klasörüne yazılır ve panel göremez. Öğrenme kartı mesai kapalıyken ya da uygun ajan boşta değilken geri saymaz; başarısız bir deneme aynı koşulda kendiliğinden tekrarlanmaz. Panel iki sekmede açıksa kart iki sekmede de görünür; birinden çalıştırmak yeterlidir.

Alt ajan, hook girdisindeki `agent_id` ve `agent_type` alanlarından tanınır; `agent_type` bir PINAR HQ ajan kimliğiyse (ör. `kodcu`) etkinlik o ajanın sohbet panelinde de görünür. `UserPromptSubmit` ve `Stop` liderin işe başladığı ve yanıtı bitirdiği anı verir; eklenmezse lider durumu yalnızca araç çağrılarından çıkarılır.

| Modül | İçerik |
|-------|--------|
| `moduller/ekip-merkezi.js` | Geniş panel: ekip görünümü, sohbet sekmeleri, görev/mesaj kutusu |
| `moduller/beceri-haritasi.js` | Harita verisi (süzme, kanıtlar) ve SVG yerleşimi |
| `moduller/ogrenme.js` | İş sonrası öğrenme kartı ve geri sayım |
| `src/etkinlik.js` | `etkinlik.jsonl` okuma (dosya sonu, önbellekli), ekip özeti, ajan etkinliği ve dosyaları |
| `src/beceriler.js` | Ajan kayıtları ile `.claude/agents` tanımlarını birleştirir |

Uçlar (salt okunur): `GET /api/etkinlik?ajan=<kimlik>&limit=<n>`, `GET /api/beceriler`; ekip özeti `/api/olaylar` SSE akışındaki `etkinlik` alanıyla gelir.

## Araçlar

| Araç | Ne yapar | Girdi |
|------|----------|-------|
| `mesai_yonet` | Mesaiyi başlatır, bitirir, durumunu gösterir | `islem`: baslat / bitir / durum |
| `ajanlari_listele` | Ajanları ve durumlarını listeler | `durum?` |
| `ajan_gorevlendir` | Ajana görev atar, ajan `çalışıyor` olur | `ajan`, `baslik`, `aciklama?`, `oncelik?` |
| `ajan_durum_guncelle` | Ajan durumunu değiştirir; `boşta` yapılınca aktif görev `tamamlandı` olur | `ajan`, `durum`, `sonuc?` |
| `gorevleri_listele` | Aktif ve tamamlanan görevleri listeler | `durum?`, `ajan?`, `limit?` |
| `proje_analiz` | Proje klasörünü salt-okunur özetler | `klasor?` |
| `kod_incele` | Tek dosyada sözdizimi, güvenlik ve kalite bulguları | `dosya` |
| `yedek_al` | `yedek/<ad>.<YYYYMMDD-HHMM>` kopyası alır | `dosya` |
| `onay_iste` | Dış işlem için onay ister ya da onay durumunu sorgular | `islem?`, `tur`, `ozet`, `detay?`, `isteyen?`, `id?` |
| `ajan_ekle` | Ofise yeni ajan ekler | `id`, `ad` (kişi adı), `unvan?` (resmî unvan), `gorev`, `yetenekler?`, `calisma_alani?` (`oda` varsayılan, `kontrol-merkezi`), `karakter?` (`kadin`, `erkek`, `android`) |
| `ajan_sil` | Ajanı kaldırır (aktif görevi varsa reddeder; görev geçmişi kalır) | `ajan` |
| `mesaj_gonder` | Ajanlar arası (ya da yöneticiye) mesaj kaydı oluşturur | `gonderen`, `alici`, `metin`, `tur?` |
| `arama_yonet` | Telefon araması başlatır ya da bitirir; meşgul ajan aranamaz | `islem`: baslat / bitir, `arayan`, `aranan`, `konu?`, `id?` |
| `toplanti_yonet` | Toplantı (toplantı odası) ya da ziyaret (bir ajanın odası) başlatır, bitirir | `islem`, `konu`, `duzenleyen`, `katilimcilar`, `yer?`, `id?`, `sonuc?` |
| `iletisim_gecmisi` | Mesaj, arama ve toplantı kayıtlarını listeler | `ajan?`, `tur?`, `limit?` |

Tüm girdiler Zod ile doğrulanır; yanıtlar kısa ve Türkçedir. Görev kayıtları ajan bazında gizlenmez, her ajan diğerlerinin kayıtlarını görebilir.

Ajan durumları: `boşta`, `çalışıyor`, `bekliyor`, `hata`, `molada`, `devre dışı`. Mesai kapalıyken görev atanamaz.

## Veri

Dosyalar ilk çalıştırmada otomatik oluşur:

| Dosya | İçerik |
|-------|--------|
| `data/office_state.json` | Mesai durumu, mesai geçmişi ve ajanların güncel durum özeti |
| `data/agents.json` | Ajan tanımları ve durumları |
| `data/tasks.json` | Görev kayıtları |
| `data/approvals.json` | Onay istekleri ve kararları |
| `data/communications.json` | Mesajlar, aramalar, toplantılar ve ziyaretler |
| `data/etkinlik.jsonl` | Claude Code etkinlik kaydı (hook etkinse; bkz. Ekip Merkezi) |
| `yedek/` | Tarihli dosya yedekleri |

Ajan durumu yalnızca `src/ajan-durum.js` üzerinden değişir (`calismayaBasla`, `isiBitir`, `durumAyarla`, `ajanEkle`, `ajanSil`). Bu modül her değişikliği hem `agents.json` hem `office_state.json` dosyasına yazar.

## Onay mekanizması

İlk kurulumda bir kez, kendi terminalinizde imza anahtarını oluşturun. Parolanız sorulur; Ed25519 anahtarı kullanıcı klasörünüzdeki `.pinar-hq/` altına yazılır ve özel anahtar bu parolayla şifrelenir:

```bash
node onay.js kur
```

1. Ajan dış işlemden önce `onay_iste` çağırır: `tur` (`push`, `deploy`, `eposta`, `paylasim`), `ozet` ve push ile deploy için çalıştıracağı tam `komut`. Push komutu `git push [-u] <uzak> <dal>` biçimindedir; o anki hedef adres ve gönderilecek commit kayda yazılır.
2. Yönetici karar verir. `onayla` kaydın komutunu, hedefini ve commit'ini gösterir, parolanızı sorar ve kararı imzalar:

   ```bash
   node onay.js listele
   node onay.js onayla O-0001
   node onay.js reddet O-0001 "gerekçe"
   ```

3. `hooks/onay-kapisi.js` her kabuk komutundan, dosya yazımından ve kod çalıştıran MCP aracından önce devreye girer. Dış işlem için imzası geçerli, aynı komuta bağlı ve kullanılmamış bir onay yoksa işlem çalışmaz.

Kurallar:

- Onay yalnızca yöneticinin parolasıyla imzalanmışsa işler. Elle yazılmış ya da sonradan değiştirilmiş kayıt hiçbir işlemi açmaz; panel böyle kayıtları "imzasız (geçersiz)" gösterir.
- Onay tek kullanımlıktır ve imzalı bir süre için geçerlidir (`ONAY_GECERLILIK_DK`, varsayılan 30). Kullanılan onaylar `.pinar-hq/kullanilan/` defterine yazılır.
- Onay tam komuta bağlıdır. Push onayı ayrıca hedef adrese ve commit'e bağlıdır: onaydan sonra yeni commit eklenirse ya da uzak adres değişirse geçmez. Onaylı komut tek başına (zincir ya da boru olmadan) ve proje klasöründe çalıştırılır.
- git ve gh için izin listesi kullanılır. Listede olmayan, takma ad olabilecek ya da tırnak, kaçış veya değişkenle gizlenmiş alt komutlar onaya düşer.
- Yasak: git yapılandırmasını değiştirmek (alias, hooksPath, credential vb.), `GIT_*` ortam değişkenleri, kimlik bilgisi okumak (`git credential`, `gh auth token`), başka bir ajan CLI'ı başlatmak, kodlanmış PowerShell komutu, ajanın `node onay.js` ile karar vermesi ya da anahtar kurması.
- Çalıştırılan betikler (`node`, `python`, `bash`, `pwsh`, `npm run`, `npm test`, `npm install`) ve göreli içe aktarmaları taranır; push betik içinden yapılamaz.
- Kapının dosyaları ve ayarları ajanlara karşı korunur: `hooks/`, `onay.js`, `src/onaylar.js`, `src/dis-islem.js`, `src/araclar/onay-iste.js`, `.claude/settings*.json`, `.mcp.json`, `.git/`, `~/.gitconfig`, `~/.claude/settings*.json`, `.pinar-hq/` ve kabuk profilleri. Bunları yönetici Claude Code dışında düzenler.
- Hook çalışamazsa ya da girdisi okunamazsa işlem engellenir (ayar dosyasındaki `|| exit 2` dahil).
- `.env` dosyasının `git add` ile eklenmesi ya da ağ komutlarıyla gönderilmesi engellenir.

Sınırlar:

- Ajan ile yönetici aynı işletim sistemi hesabında çalışır. Kapı, kazara ya da talimatla yapılan dış işlemleri durdurur ve kasıtlı atlatmayı belirgin biçimde zorlaştırır; ama mutlak bir güvenlik sınırı değildir. Örneğin komutu dizge parçalarından kuran bir betik, betiklerin doğrudan attığı ağ istekleri ya da aynı hesabın Claude Code dışından dosya değiştirmesi yakalanmaz.
- Gerçek sınır için: GitHub'da dal koruması ya da ruleset açın (main'e doğrudan push, zorla push ve silme kapalı); ajanın oturumunda push yetkili kimlik bilgisi bırakmayın (ör. her push'ta onay isteyen bir anahtar); gerekirse kapı dosyalarını yönetici yetkisiyle yazılabilen bir klasöre ve Claude Code yönetilen ayarlarına taşıyın.
- Engelleme yalnızca hook'un yüklü olduğu Claude Code oturumlarında geçerlidir; kendi terminalinizdeki komutları kapsamaz. Ayar dosyasındaki değişiklikler yeni oturumda etkinleşir.

## Mimari

```
index.js               giriş: veri hazırlığı, araç kaydı, stdio bağlantısı
onay.js                yönetici onay CLI'ı
hooks/onay-kapisi.js   PreToolUse hook'u (giriş; hata olursa engeller)
hooks/kapi-*.mjs       komut sınıflandırıcı, imza doğrulama, korunan yollar (yalnızca node: modülleri)
src/yollar.js          klasör yolları, .env yükleme
src/depo.js            JSON okuma/yazma (atomik), varsayılan veriler
src/ajan-durum.js      ajan durumlarının tek değişim noktası
src/mesai.js           mesai başlatma/bitirme (MCP ve panel ortak)
src/gorevler.js        görev atama (MCP ve panel ortak)
src/onaylar.js         onay kayıt mantığı
panel/sunucu.js        3B panelin HTTP + SSE sunucusu
panel/index.html       3B ofis arayüzü: header, paneller, sahne çekirdeği
panel/moduller/        loft modülleri: mimari, yönetici odası, kedi, toplantı, gaming, mola, ortak alanlar
panel/varliklar/       indirilen modeller, dokular, ortam haritası
scripts/varliklari-indir.mjs   varlık indirme betiği
scripts/etkinlik-kaydi.mjs     Claude Code etkinlik kaydı hook'u (Ekip Merkezi)
src/etkinlik.js        etkinlik kayıtlarını okur, ekip özetini çıkarır
src/beceriler.js       beceri haritası verisi
src/dis-islem.js       komut sınıflandırma kuralları
src/araclar/           her araç grubu ayrı modül
test/test.js           uçtan uca testler
```

### Yeni ajan eklemek

`ajan_ekle` aracını çağırın ya da `data/agents.json` dosyasına kayıt ekleyin. Kod değişikliği gerekmez. Claude Code alt ajanı olarak da kullanılacaksa `.claude/agents/` altına tanım dosyası ekleyin.

### Yeni araç eklemek

`src/araclar/` altına `kaydet(server)` dışa aktaran bir modül yazın ve `src/araclar/index.js` içindeki listeye ekleyin.

## Güvenlik kuralları

- Anahtarlar yalnızca `.env` dosyasında tutulur; `.env` `.gitignore` içindedir ve `yedek_al` ile `kod_incele` bu dosyayı reddeder.
- Dosya değiştirmeden önce `yedek_al` ile yedek alınır.
- Yönetici onayı olmadan push, deploy, e-posta ve dış paylaşım yapılmaz.
