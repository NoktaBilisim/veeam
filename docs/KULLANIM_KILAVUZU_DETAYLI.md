# 📘 VEEAM 12 Backup Dashboard - Kapsamlı Kullanım Kılavuzu

## 📑 İçindekiler
1. [Giriş](#giriş)
2. [Sistem Mimarisi ve Güvenlik](#sistem-mimarisi-ve-güvenlik)
3. [Kullanıcı Rolleri ve Erişim](#kullanıcı-rolleri-ve-erişim)
4. [Dashboard Ana Sayfa ve KPI Analizi](#dashboard-ana-sayfa-ve-kpi-analizi)
5. [Job (Yedekleme Görevleri) Yönetimi](#job-yedekleme-görevleri-yönetimi)
6. [İş Yükleri (Workloads) ve RPO Takibi](#iş-yükleri-workloads-ve-rpo-takibi)
7. [Repository (Depolama) Kapasite Yönetimi](#repository-depolama-kapasite-yönetimi)
8. [Wallboard ve Canlı İzleme Modu](#wallboard-ve-canlı-izleme-modu)
9. [Sıkça Karşılaşılan Sorunlar ve Çözümleri](#sıkça-karşılaşılan-sorunlar-ve-çözümleri)
10. [Yönetici ve Bakım Rehberi](#yönetici-ve-bakım-rehberi)

---

## 1. Giriş
Veeam 12 Backup Dashboard, kurumun veri koruma stratejisinin görünürlüğünü artırmak için geliştirilmiş bir izleme panelidir. Sistem, Veeam v12 PostgreSQL veritabanı ile entegre çalışarak, yedekleme operasyonlarının başarısını, riskli alanları ve kapasite durumlarını anlık olarak raporlar.

**Temel Amacı:** Karmaşık Veeam loglarını sadeleştirerek, IT yönetiminin "Yedeklerim güvende mi?" sorusuna saniyeler içinde cevap verebilmesini sağlamaktır.

## 2. Sistem Mimarisi ve Güvenlik
Sistem, yüksek güvenlik standartları gözetilerek tasarlanmıştır:
- **Sıfır Yazma Garantisi:** Veritabanına sadece `SELECT` sorguları gönderilir. Veritabanı üzerinde herhangi bir `INSERT`, `UPDATE` veya `DELETE` işlemi yapılması teknik olarak engellenmiştir.
- **Salt-Okunur Erişim:** Dashboard, özel olarak tanımlanmış bir `read-only` PostgreSQL kullanıcısı ile bağlanır.
- **Veri Gizliliği:** Sanal makinelerin içeriği veya hassas konfigürasyonlar okunmaz; yalnızca metadata (boyut, tarih, durum) izlenir.

## 3. Kullanıcı Rolleri ve Erişim
Sistem üç farklı kullanım senaryosuna göre optimize edilmiştir:

| Rol | Odak Noktası | Temel Kullanım Alanı |
| :--- | :--- | :--- |
| **IT Yöneticisi** | Genel Sağlık ve SLA | KPI Kartları, Başarı Oranları, Trendler |
| **Sistem Mühendisi** | Hata Analizi ve Çözüm | Job Logları, RPO İhlalleri, Repository Doluluğu |
| **NOC / İzleme Ekibi** | Anlık Durum ve Alarm | Wallboard Modu, Canlı Hata Listesi |

## 4. Dashboard Ana Sayfa ve KPI Analizi
Sisteme giriş yapıldığında karşılaşılan ana ekranda şu metrikler yer alır:

- **Toplam Job Sayısı:** Sistemde tanımlı olan tüm yedekleme görevlerinin sayısı.
- **Başarı Oranı (%):** $\frac{\text{Başarılı Job Sayısı}}{\text{Toplam Job Sayısı}} \times 100$ formülü ile hesaplanır.
- **SLA Uyumluluğu:** Belirlenen kritik eşiklerin (örn. %98 başarı) altında kalındığında renk kodlaması (Kırmızı/Sarı) ile uyarı verir.
- **Zaman Filtreleri:** Son 24 saat, 7 gün veya 30 günlük periyotlar seçilerek yedekleme trendleri analiz edilebilir.

## 5. Job (Yedekleme Görevleri) Yönetimi
Bu ekran, tüm yedekleme operasyonlarının kalbidir.

### Tablo Sütunları ve Anlamları:
- **Durum:** `Success` (Yeşil), `Warning` (Sarı), `Failed` (Kırmızı).
- **Süre:** Job'ın başlangıç ve bitiş zamanı arasındaki toplam süre.
- **Boyut:** O oturumda aktarılan toplam veri miktarı.

### Hata Analiz Süreci:
1. Hatalı bir Job'a tıklayın.
2. Sağ tarafta açılan **Detay Paneli (Drawer)** üzerinden Veeam tarafından üretilen ham hata mesajını okuyun.
3. Hata mesajındaki anahtar kelimelere göre (örn: "Network error", "Snapshot failed") müdahale planı oluşturun.

## 6. İş Yükleri (Workloads) ve RPO Takibi
Bu bölüm, "Korumayan yedek var mı?" sorusuna yanıt verir.

- **RPO (Recovery Point Objective):** Bir verinin en son ne zaman yedeklendiği bilgisidir.
- **Kırmızı Vurgu:** Eğer bir VM veya Agent'ın son başarılı yedeği 24 saati geçmişse, sistem bunu otomatik olarak **kırmızı** ile işaretler. Bu, kritik bir veri kaybı riski olduğu anlamına gelir.
- **Sorgulama:** Üstteki arama kutusu ile binlerce VM arasından sadece belirli bir sunucunun yedekleme durumunu saniyeler içinde bulabilirsiniz.

## 7. Repository (Depolama) Kapasite Yönetimi
Yedeklerin saklandığı disklerin fiziksel doluluk oranları izlenir.

- **Progress Bar:** Her disk için doluluk yüzdesi görsel olarak sunulur.
- **Renk Kodları:**
    - **%0 - %85:** Normal (Yeşil)
    - **%85 - %95:** Kritik Yaklaşıyor (Turuncu)
    - **%95+:** Kritik Doluluk (Kırmızı) $\rightarrow$ Acil kapasite artırımı veya eski yedeklerin temizlenmesi gerekir.

## 8. Wallboard ve Canlı İzleme Modu
NOC ekranları için tasarlanmış yüksek kontrastlı moddur.
- **Aktivasyon:** Sağ üst köşedeki "Wallboard" butonu ile aktif edilir.
- **Kapsam:** Menüler ve başlıklar gizlenir; sadece kritik KPI'lar ve hata listesi ekranda kalır.
- **Otomatik Yenileme:** 30 veya 60 saniyelik periyotlarla veriler otomatik güncellenir.

## 9. Sıkça Karşılaşılan Sorunlar ve Çözümleri
| Sorun | Olası Neden | Çözüm |
| :--- | :--- | :--- |
| **Veriler Güncellenmiyor** | DB bağlantı kopması | Sayfayı yenileyin veya "Yeniden Dene" butonuna basın. |
| **VM Listesi Boş** | Yetki eksikliği | DB kullanıcısının SELECT yetkilerini kontrol edin. |
| **Yavaş Yükleme** | Çok büyük veri seti | Filtreleri kullanarak arama alanını daraltın. |
| **RPO Kırmızı Yanıyor** | Yedekleme başarısız | İlgili Job'ın loglarını inceleyerek hatayı giderin. |

## 10. Yönetici ve Bakım Rehberi
### Kurulum ve Yapılandırma:
Sistem `.env` dosyası üzerinden yönetilir. Kritik ayarlar:
- `DB_HOST`: Veeam PostgreSQL sunucu IP'si (Varsayılan: 10.10.0.7).
- `DB_USER`: Salt-okunur PostgreSQL kullanıcısı.
- `DB_PASS`: Şifrelenmiş kullanıcı şifresi.

### Bakım:
Sistemin performansını korumak için periyodik olarak `bot.log` dosyaları incelenmeli ve veritabanı sorgu süreleri takip edilmelidir.
