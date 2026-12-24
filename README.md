# Silvia Akıllı Ekran & Yönetim Paneli

**Dörtyol Fen Lisesi** için **S?lv?a Stud?o** tarafından geliştirilen, yerel ağ (Wi-Fi / LAN) öncelikli, düşük kaynak tüketimli, çevrimdışı destekli ve masaüstü **Electron (`.exe`)** kurulumuna hazır akıllı tahta bilgilendirme (digital signage) sistemi.

## İçerik ve Mimari

```
silvia-akilli-ekran/
├── packages/shared/   # Ortak TypeScript tipleri, 4 tema, 12x8 varsayılan düzen, zil hesaplayıcı ve örnek veriler
├── apps/server/       # Node.js + Express + Socket.IO yerel sunucu, UDP otomatik keşif, atomik JSON DB & ZIP yedek
├── apps/display/      # Silvia Akıllı Ekran (kiosk Electron .exe, açılış sahnesi, QR/6 haneli kod eşleme)
└── apps/admin/        # Yönetim Paneli (gömülü sunuculu Electron .exe, Sistem Tepsisi, sürükle-bırak editör)
```

### Özellik Özeti
- **Açılış Sahnesi:** Şeffaf arka planlı *S?lv?a Stud?o* logosu ve *"CREATED BY SILVIA STUDIO"* atfı ile 2.8 saniyelik sinematik açılış, ardından Dörtyol Fen Lisesi ana ekranına yumuşak geçiş.
- **11 Modül:** Duyurular, Resimler (sürükle-bırak sıralama & başlık/açıklama düzenleme & slayt süresi), Videolar (MP4/WebM), Okul Haberleri, Anlık Ders Programı (zil saatine göre otomatik), Nöbetçi Öğretmenler, Öğretmenler / Kadro, Akademik ve Etkinlik Takvimi, Pansiyon Yemek Listesi, Pansiyon Nöbetçileri ve Üst/Alt Bilgi Çubuğu (saat, tarih, ders/teneffüs geri sayımı ve kayan yazı).
- **4 Özgün Tema:** *Klasik Akademik*, *Modern Aydınlık*, *Koyu Kurumsal*, *Sıcak Kampüs* + Türkçe karakter tam destekli 6 yazı tipi seçeneği.
- **Taslak → Yayınla & Geri Alma:** Tüm değişiklikler önce taslağa kaydedilir, canlı önizlemede kontrol edilir ve **"Ekranlara Yayınla"** butonuyla anında tüm bağlı akıllı tahtalara iletilir.
- **UDP Otomatik Sunucu Bulma:** Modem yeniden başlayıp IP değişse bile akıllı tahta yerel ağda (`UDP 41819`) sunucuyu otomatik keşfeder; manuel IP girişi de her zaman kullanılabilir.
- **Tam Yedekleme (ZIP / JSON):** Yönetim Paneli → **Yayın Geçmişi** üzerinden tüm veritabanı ve `uploads/` medya dosyaları tek bir `.zip` olarak yedeklenip geri yüklenebilir.

---

## 1. Hızlı Geliştirme / Web Modu

Gereksinim: **Node.js 20+**.

```bash
npm install
npm run build
npm run start:server
```

- **Yönetim Paneli:** `http://localhost:4180/admin`
- **Silvia Akıllı Ekran:** `http://<LAN-IP>:4180/display`

Ayrı Vite geliştirme sunucularıyla:
```bash
npm run dev:server   # API + Socket.IO + UDP Discovery (4180 / UDP 41819)
npm run dev:display  # Silvia Akıllı Ekran (5173)
npm run dev:admin    # Yönetim Paneli (5174)
```

---

## 2. Masaüstü Uygulaması (Electron & Windows `.exe`)

Önce tüm paketleri derleyin:
```bash
npm run build
```

### Masaüstü Modunda Doğrudan Çalıştırma
```bash
# 1. Silvia Yönetim Paneli (terminal açmadan gömülü sunucuyu başlatır, Sistem Tepsisine küçülür)
npm run desktop:admin

# 2. Silvia Akıllı Ekran (tam ekran kiosk, uyku engelleyici, fare gizleme, UDP otomatik keşif)
npm run desktop:display
```

### Windows Kurulum `.exe` Dosyası Üretme (`electron-builder`)
```bash
# Silvia Yönetim Paneli kurulum dosyası → apps/admin/release/
npm run pack:admin

# Silvia Akıllı Ekran kurulum dosyası → apps/display/release/
npm run pack:display
```

> **Windows Güvenlik Duvarı:** Yönetim Paneli bilgisayarında **TCP `4180`** (web/Socket.IO) ve **UDP `41819`** (otomatik sunucu keşfi) portlarına Özel Ağ (Private) için izin verilmelidir.

### Masaüstü Kısayol ve Özellikler
- **Silvia Yönetim Paneli:**
  - Pencereyi kapattığınızda (**X**) arka planda **Sistem Tepsisi (System Tray)** içinde çalışmaya ve akıllı tahtalara yayın yapmaya devam eder.
  - Tamamen kapatmak için tepsi simgesine sağ tıklayıp **"Sunucuyu ve Uygulamayı Kapat"** seçeneğini kullanın.
  - Kalıcı veriler ve medya dosyaları Windows kullanıcı veri klasöründe (`%APPDATA%\Silvia Yönetim Paneli\silvia-data`) güvenle saklanır.
- **Silvia Akıllı Ekran:**
  - Tam ekran çerçevesiz **kiosk modunda** açılır.
  - **`powerSaveBlocker`** ile bilgisayarın uyku moduna / ekran koruyucuya geçmesini engeller.
  - Fare imleci **3 saniye** hareketsiz kalınca otomatik gizlenir.
  - **`Ctrl+Shift+A`** (veya `F2`, ya da **sağ üst köşeye 3 kez hızlı tıklama/dokunma**) ile ayar menüsünü açabilirsiniz:
    - Sunucu IP değiştirme & **Ağda Sunucu Otomatik Bul (UDP)**
    - **Windows açılışında başlat**
    - Eşlemeyi kaldırma / açılış sahnesini tekrar oynatma / uygulamadan çıkış (`Ctrl+Shift+Q`)

---

## 3. Aynı Wi-Fi / LAN Üzerinde Cihaz Eşleme

1. **Silvia Yönetim Paneli**'ni ana bilgisayarda açın.
2. Akıllı tahtada **Silvia Akıllı Ekran**'ı açın; UDP keşfiyle sunucuyu otomatik bulup **6 haneli eşleme kodu ve QR kod** gösterecektir.
3. Yönetim Paneli → **Cihazlar & Eşleme** ekranından kodu seçip bir isim verin ve **Cihazı Eşle** butonuna tıklayın.

---

## 4. Logolar ve CSV Şablonları

- **Gerçek Logolar:** `apps/display/public/branding/` ve `apps/admin/public/branding/` içinde `dortyol-fen-lisesi-logo.jpg` ve şeffaf `silvia-studio-logo.png` dosyaları yer alır. Masaüstü uygulama simgeleri `apps/*/build/icon.ico` dosyasındadır.
- **CSV İçe/Dışa Aktarma** (Türkçe Excel uyumlu `;` ayırıcılı UTF-8 BOM):
  - Ders Programı: `gun;ders_no;sinif;ders;ogretmen;derslik`
  - Nöbetçi Öğretmenler: `gun;alan;ogretmen;saat;not`
  - Pansiyon Yemek Listesi: `gun;kahvalti;kahvalti_kcal;ogle;ogle_kcal;aksam;aksam_kcal`

---

*Dörtyol Fen Lisesi için **S?lv?a Stud?o** tarafından geliştirilmiştir.*


## Devralma ve paketleme notları

Windows x64 kurulumları için `npm run pack:admin` ve `npm run pack:display` kullanılır. Çıktılar ilgili uygulamanın `release/` klasöründedir. Electron sürümü iki `electron-builder.json` dosyasında kilit dosyasıyla uyumlu tutulmalıdır.

Yayın Geçmişi bölümündeki tam ZIP yedeği medya dosyalarını, taslağı, yayınlanan sürümü ve yayın geçmişini içerir. JSON yedeği medya dosyalarının kendisini içermez. Geri yükleme mevcut kayıtları değiştirebilir. Önce mevcut verilerin yedeğini alın. Geri yükleme sonrasında ekranlara göndermek için Yayınla düğmesini kullanın.

Geliştirmede `npm run typecheck` ve `npm run build` ile tüm paketleri doğrulayın. Masaüstü çalıştırmadan önce derleme yapılmalıdır.


## Faz 3 özellikleri

Tema ve Görünüm bölümünde Liquid Air, Liquid Obsidian, Soft Paper ve Gece Yarısı Bordo dahil hazır temalar bulunur. Yüzey, köşe, yoğunluk ve şeffaflık ayarları taslağa kaydedilir. Özel Temalarım ile mevcut görünümü kaydedip yeniden uygulayabilirsiniz.

İçerik sayfalarındaki Aylık tablo ve Akıllı Excel İçe Aktar alanında .xlsx, .xls ve .csv dosyalarını açın. Sütunları eşleştirin, önizlemede düzeltin ve birleştirme veya değiştirme seçeneğini belirleyin. Yerel AI önerisi için sunucu bilgisayarda Ollama çalışmalıdır. Ollama kapalıyken elle eşleştirme kullanılabilir.

Milli Bayramlar & Özel Günler bölümünde şablonu düzenleyin. Otomatik günleri işaretleyip tarih modunu kaydedin ve ekranlara yayınlayın. Tarih denetimi ekranın yerel saatine göre yapılır. Şimdi yayınla ve Normal moda dön düğmeleri taslağı yayınlar.

Kontroller için npm run build, npm run typecheck ve npm test komutlarını çalıştırın. Masaüstü kurulumları npm run pack:admin ve npm run pack:display ile oluşturulur.

## Silvia Mobil — yerel taslak arayüzü

`apps/mobile` Capacitor Android projesi, cihazda duyuru ve tema taslakları düzenlemek için hazırlanmıştır. Canlı sunucu bağlantısı, uzaktan komutlar ve GitHub senkronizasyonu bu sürümde etkin değildir.

```sh
npm install
npm run build:shared
npm --workspace=@silvia/mobile run android:sync
```

Android Studio'da `apps/mobile/android` klasörünü açın veya bu klasörde Java 21 ve Android SDK ile `gradlew.bat assembleDebug` çalıştırın. Çıktı `app/build/outputs/apk/debug/app-debug.apk` yolunda oluşur.
