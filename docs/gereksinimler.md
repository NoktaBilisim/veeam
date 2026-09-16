# Gereksinimler — Veeam 12 Backup Dashboard
Tarih: 2026-09-16   Durum: TASLAK

## 1. Amaç ve iş değeri
10.10.0.7 sunucusundaki Veeam v12 PostgreSQL veritabanından salt-okunur (read-only) sorgularla yedekleme durumlarını, job başarı oranlarını, korunan sanal makineleri/fiziksel sunucuları, session geçmişini, repository doluluk oranlarını ve hata alarmlarını tek bir modern web arayüzünden izlemek. Kritik sistemlerin yedekleme SLA uyumluluğunu şeffaflaştırarak veri kaybı riskini ve operasyonel takip maliyetini en aza indirmek.

## 2. Kullanıcılar / roller
- IT Yöneticisi: Tüm yedekleme altyapısının genel sağlık skoru, SLA hedefleri ve trend takibini yapan yönetici rolü.
- Sistem / Backup Mühendisi: Detaylı job logları, hata analizi, session süreleri ve repository kapasite takibini gerçekleştiren teknik uzman rolü.
- İzleme / NOC Ekibi: Büyük ekran / wallboard modunda son 24 saatlik hata/uyarı listesini ve canlı yedekleme durumlarını sürekli izleyen operasyon rolü.

## 3. Kapsam
### Kapsamda
- Veeam v12 PostgreSQL veritabanına güvenli salt-okunur (read-only) bağlantı (bağlantı havuzu, SSL/TLS desteği).
- Son 24 saat / 7 gün / 30 günlük yedekleme başarı, başarısızlık, uyarı istatistikleri ve SLA oranları hesaplaması.
- Aktif ve tamamlanan Job'ların listesi, durumları, son çalışma süreleri, transfer edilen veri boyutu gösterimi.
- Korunan iş yükleri (VM / Agent / Backup copy) listesi ve en son restore point zamanlarının takibi (RPO ihlali vurgulaması).
- Backup Repository (Storage) kapasiteleri, doluluk yüzdeleri ve boş alan uyarı göstergeleri.
- Son oturum (session) detayları ve hata/warning log dökümlerinin modal/drawer üzerinde incelenmesi.
- Filtreleme, arama (Job adına, VM adına, duruma göre) ve otomatik sayfa yenileme (canlı izleme modları).
- Wallboard / TV ekranı için kompakt ve yüksek kontrastlı tam ekran modu.
- Veritabanı sorgu performansını korumak için önbellek (in-memory / Redis veya periyodik senkronizasyon).

### Kapsam DIŞI (açıkça)
- Veeam üzerinde yedekleme başlatma, durdurma veya düzenleme (Yazma/tetikleme işlemi yapılmayacak, %100 Read-Only).
- Veeam v12 dışındaki eski MSSQL tabanlı Veeam sürümleri desteği (yalnızca v12+ PostgreSQL desteklenir).
- Geri yükleme (Restore) tetikleme, dosya çıkarma veya veri kurtarma operasyonları.
- Çoklu Veeam sunucusu yönetimi ve merkezi konsolidasyonu (ilk fazda yalnızca 10.10.0.7 sunucusu).
- Kullanıcı hesabı/yetki oluşturma paneli (ilk fazda harici kimlik sağlayıcı veya yerel ağ tabanlı erişim kullanılacaktır).

## 4. Kullanıcı hikâyeleri
- US-1: IT Yöneticisi olarak son 24 saatin yedekleme başarı oranını ve genel sağlık durumunu tek bakışta görmek istiyorum ki SLA hedeflerini izleyebileyim.
- US-2: Sistem Yöneticisi olarak başarısız olan veya uyarı veren job'ları ve nedenlerini filtreleyip incelemek istiyorum ki arızalara hızla müdahale edebileyim.
- US-3: Sistem Yöneticisi olarak hangi VM'in en son ne zaman yedeklendiğini (RPO takibi) aratıp bulabilmek istiyorum ki yedeklenmeyen kritik iş yükü kalmasın.
- US-4: Sistem Mühendisi olarak Backup Repository'lerin doluluk oranlarını ve kalan kapasitelerini grafiklerle izlemek istiyorum ki disk dolmadan önce kapasite artırımı planlayabileyim.
- US-5: NOC Ekibi olarak dashboard'u TV ekranında tam ekran açık bırakıp otomatik güncellenen canlı durumu izlemek istiyorum ki kritik yedekleme hatalarını anında fark edebileyim.
- US-6: Sistem Yöneticisi olarak son session'ların transfer hızlarını, veri boyutlarını ve sürelerini analiz etmek istiyorum ki yedekleme penceresi darboğazlarını tespit edebileyim.

## 5. Kabul kriterleri
- AC-1: Dashboard ana sayfasındaki KPI kartları son 24 saatteki toplam job, başarılı, uyarı ve hata sayılarını doğru hesaplayarak göstermelidir.
- AC-2: Başarı oranı yüzdesi (Success Rate %) formülü (Başarılı / Toplam * 100) doğru hesaplanmalı ve SLA hedefiyle karşılaştırmalı gösterilmelidir.
- AC-3: Job listesi tablosunda Job Adı, Türü, Durumu, Son Başlangıç/Bitiş, Süre, Boyut ve Sonuç sütunları yer almalı ve duruma göre filtrelenebilmelidir.
- AC-4: Hatalı veya uyarılı biten session'ların log detayları tıklandığında modal veya detay drawer'ında tam metin olarak görüntülenebilmelidir.
- AC-5: Korunan nesneler (VMs/Hosts) sekmesinde nesne adı, ait olduğu job, son başarılı yedek tarihi ve restore point sayısı listelenmeli; 24 saatten eski yedekler kırmızı ile vurgulanmalıdır.
- AC-6: Repository listesinde her repo için Toplam Alan, Kullanılan Alan, Boş Alan ve Doluluk Yüzdesi (%) progress bar ile gösterilmeli; %85 üzeri turuncu, %95 üzeri kırmızı renk kodlamasıyla belirtilmelidir.
- AC-7: Dashboard verileri 30 veya 60 saniyelik aralıklarla otomatik yenilenebilmeli (toggle ile) ve manuel yenileme butonu bulunmalıdır.
- AC-8: Veeam PostgreSQL veritabanına yapılan tüm sorgular yalnızca SELECT komutları içermeli, hiçbir şart altında INSERT/UPDATE/DELETE/ALTER/DROP çalıştırılmamalıdır.
- AC-9: Veritabanı bağlantı hatası veya zaman aşımı durumunda kullanıcıya anlaşılır hata ekranı ve "Yeniden Dene" butonu sunulmalıdır.
- AC-10: Arayüz dark ve light tema desteğine sahip olmalı ve tema tercihi yerel depolamada saklanmalıdır.
- AC-11: Sayfalama (pagination) ve arama kutusu 500+ VM veya job listelerinde debounce (<300ms) ile akıcı çalışmalıdır.
- AC-12: Tüm API yanıtları 1000 kayıtlık veri setinde < 500ms içinde dönmelidir.
- AC-13: Veritabanı kimlik bilgileri ortam değişkenlerinde (.env) güvenli saklanmalı ve kod tabanına gömülmemelidir.
- AC-14: Wallboard modu tek tıkla başlık ve yan menüleri gizleyerek tam ekran, yüksek kontrastlı görünüm sağlamalıdır.

## 6. Fonksiyonel olmayan gereksinimler
- Güvenlik: Salt-okunur (read-only) PostgreSQL kullanıcısı, SQL Injection koruması (parametrik sorgular/ORM), SSL/TLS bağlantı desteği.
- Performans: Veeam operasyonel DB'sini yormamak için akıllı sorgu optimizasyonu, indeks uyumlu filtreler ve hafif önbellekleme (TTL: 30-60sn).
- Kullanılabilirlik ve A11y: Responsive tasarım (masaüstü, tablet, geniş TV ekranları), klavye navigasyonu, ARIA etiketleri ve yüksek kontrastlı wallboard modu.
- Güvenilirlik ve Hata Toleransı: DB kesintilerinde otomatik reconnection döngüsü ve kullanıcıya graceful degradation sunumu.
- Veri Saklama ve Gizlilik: Dashboard üzerinde hassas veri (şifre, sanal makine içi veri vb.) tutulmayacak; yalnızca meta veriler ve metrikler okunacaktır.

## 7. Varsayımlar
- Veeam v12 PostgreSQL servisi 10.10.0.7:5432 adresinde çalışmaktadır ve dashboard sunucusundan ağ erişimi (routing/firewall kuralları) tanımlıdır.
- Veeam PostgreSQL veritabanı adı standart 'VeeamBackup' veya eşdeğer bir isimdedir.
- Veritabanına bağlanacak kullanıcıya ilgili şemalarda (public / veeam tabloları/view'ları) SELECT yetkisi verilmiştir veya verilecektir.
- İlk fazda kullanıcılar yerel ağ üzerinden IP tabanlı veya temel kimlik doğrulama ile sisteme erişecektir.

## 8. Riskler ve açık sorular
- Risk-1: Veeam veritabanı şemasının doğrudan sorgulanması sırasında Veeam Backup servisinin lock alması veya performans etkisi (Önlem: Read Committed / dirty read isolation level veya optimize view sorguları).
- Soru-1: Veeam PostgreSQL veritabanı kullanıcı adı ve şifresi hazır mı, erişim test edildi mi? (Sahibi: Sistem Yöneticisi)
- Soru-2: Dashboard sadece yerel ağdan mı yoksa yetkili kullanıcı girişi (NextAuth vb.) ile mi açılacak? (Sahibi: IT Yöneticisi / Ürün Sahibi)

## 9. Kontrol listesi kararları
Tasarım kontrol listesinden bu işi ilgilendiren maddeler:
- 1. Kimlik ve Erişim: İlk fazda yerel ağ içi hafif dashboard veya temel auth (Kapsamda); MFA/SSO (Sonra - Faz 2).
- 2. Veri Modeli: Veeam DB salt-okunur kaynak (Kapsamda); Dashboard ayarları/önbellek için SQLite/Postgres veya in-memory state (Kapsamda).
- 3. API ve Entegrasyon: Next.js API Routes / REST API mimarisi, standart JSON hata formatı (Kapsamda).
- 4. Güvenlik: Read-only DB connection, .env gizli bilgi yönetimi, Zod şema doğrulaması, SQL injection koruması (Kapsamda).
- 5. UI/UX: 5 durum yönetimi (loading, empty, error, partial, success), dark/light mode, wallboard modu (Kapsamda).
- 6. Performans: In-memory cache katmanı, limitli ve sayfalı sorgular, debounce arama (Kapsamda).
- 7. Operasyon: Docker compose, healthcheck endpoint (/api/health), yapılandırılmış loglama (Kapsamda).
- 8. Uyumluluk: Read-only erişim, Veeam desteğini ve veritabanı bütünlüğünü bozmayacak sıfır yazma garantisi (Kapsamda).
- 9. Proje Yönetimi: AC-1..AC-14 tanımlı, kapsam dışı 5 madde netleştirildi (Kapsamda).
