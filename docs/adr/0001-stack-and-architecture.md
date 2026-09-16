# ADR 0001 — Veeam 12 Backup Dashboard Teknoloji Yığını ve Mimari Yaklaşımı
Tarih: 2026-09-16   Durum: KABUL EDİLDİ

## Bağlam
10.10.0.7 sunucusunda koşan Veeam Backup & Replication 12, veritabanı backend'i olarak PostgreSQL kullanmaktadır. IT yöneticileri, yedekleme mühendisleri ve NOC izleme ekibi için gerçek zamanlı, modern, responsive ve yüksek performanslı bir izleme dashboard'u gerekmektedir. Veeam veritabanı operasyonel olarak kritik bir sistem olduğundan, dashboard'un Veeam veritabanına hiçbir yazma yapmaması (100% read-only), bağlantı havuzunu şişirmemesi ve sorguların sunucuya yük bindirmemesi esastır.

## Karar
Aşağıdaki teknoloji yığını ve mimari kararlar benimsenmiştir:
1. **Frontend & Backend Framework:** Next.js (App Router) + TypeScript (Strict Mode) + Tailwind CSS + Lucide Icons + Recharts / Chart.js.
2. **Veritabanı Katmanı (Veeam DB):** `pg` (node-postgres) kütüphanesi ile optimize edilmiş, sınırlandırılmış bağlantı havuzu (Max: 5 bağlantı, idle timeout: 10s, read-only transaction mode).
3. **Önbellek & Performans Katmanı:** In-Memory TTL Cache (30s) — Veeam DB'ye periyodik hafif polling ve API isteklerinde önbellekten hızlı yanıt vererek Veeam DB yükünü minimize etme.
4. **Validasyon & Tip Güvenliği:** Zod şemaları ile API girdi/çıktı doğrulaması.
5. **Arayüz Tasarımı:** Dark Mode odaklı modern NOC / Wallboard estetiği, KPI kartları, interaktif filtreler, session detay drawer'ları ve sesli/görsel alarm bildirimleri.
6. **Dağıtım (Deployment):** Docker container & Docker Compose ile taşınabilir dağıtım, ortam değişkenleri (.env) ile yapılandırma.

## Alternatifler
- **Grafana + PostgreSQL Data Source:** Hızlı kurulabilir ancak Veeam spesifik session detayları, log ayrıştırma, VM bazlı derin RPO analizi ve özel NOC wallboard görünümü için esneklik ve kullanıcı deneyimi yetersiz kalmaktadır.
- **Python (FastAPI) + React:** Ayrı iki servis yerine Next.js tekil fullstack yapısı daha az operasyonel yük ve kolay tek container dağıtımı sağlamaktadır.

## Sonuçlar
- Veeam operasyonel DB'si tamamen güvende kalır (%100 read-only).
- Next.js full-stack yapısı ile düşük gecikmeli, SEO/intranet uyumlu, hızlı derlenen ve çalıştırılan bir sistem elde edilir.
- Tek Docker konteyneri ile sunucuda veya IT yönetim sunucusunda hızla ayağa kaldırılabilir.
