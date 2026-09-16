# Operasyon ve Sorun Giderme Kılavuzu (Runbook) — Veeam 12 Backup Dashboard

Bu doküman, Veeam 12 Backup Dashboard sisteminin kurulumu, yapılandırılması, konteynerleştirilmesi, sağlık kontrolleri, acil durum müdahale adımları (troubleshooting) ve güvenlik operasyonlarını içeren eksiksiz operasyon rehberidir.

---

## 1. Sistem Özeti ve Mimari İlkeler

- **Hedef Sistem:** Veeam Backup & Replication 12 (PostgreSQL 15/16 backend, `10.10.0.7:5432`).
- **Sıfır Yazma Garantisi (Zero-Write Policy):** Uygulama operasyonel Veeam veritabanı üzerinde kesinlikle hiçbir `INSERT`, `UPDATE`, `DELETE`, `ALTER` veya `DROP` komutu çalıştırmaz. Tüm veritabanı işlemleri `SET TRANSACTION READ ONLY` oturumlarında yürütülür.
- **Düşük Bağlantı Havuzu (Connection Throttling):** Veeam veritabanı sunucusuna aşırı yük bindirmemek için maksimum havuz boyutu 5 bağlantı ile sınırlandırılmıştır (`VEEAM_DB_POOL_MAX=5`).
- **In-Memory TTL Önbellek (30s):** Çoklu istemci ve NOC wallboard ekranlarından gelen eşzamanlı istekler 30 saniye süreyle RAM'de önbelleğe alınır.
- **Konteyner Mimarisi:** Multi-stage Node.js Alpine tabanlı, root olmayan kullanıcı (`nextjs:nodejs`, UID 1001) ile izole edilmiş Next.js Standalone mimarisi.

---

## 2. Kurulum ve Dağıtım Yöntemleri

### 2.1. Gereksinimler
- Node.js >= 20.x (Yerel geliştirme için)
- Docker >= 24.x ve Docker Compose v2 (Konteyner ortamı için)
- Veeam PostgreSQL sunucusuna (`10.10.0.7:5432`) ağ erişimi

### 2.2. Hızlı Kurulum (Docker Compose ile — Önerilen)

1. Ortam dosyasını şablondan oluşturun:
   ```bash
   cp .env.example .env
   ```
2. `.env` dosyasındaki veritabanı ve güvenlik parametrelerini düzenleyin.
3. Konteyneri derleyin ve arka planda başlatın:
   ```bash
   docker compose up -d --build
   ```
4. Konteyner durumunu ve sağlık kontrolünü doğrulayın:
   ```bash
   docker compose ps
   docker compose logs -f veeam-dashboard
   ```
5. Tarayıcıdan erişin: `http://localhost:3000` (veya sunucu IP'si).

### 2.3. Yerel Geliştirme Ortamı

```bash
# 1. Bağımlılıkları yükleyin
npm install

# 2. Tip denetimini çalıştırın
npm run type-check

# 3. Testleri çalıştırın
npm run test:run

# 4. Geliştirme sunucusunu başlatın
npm run dev
```

---

## 3. Ortam Değişkenleri ve Doğrulama

Uygulama ayağa kalkarken `src/lib/env.ts` dosyası Zod şeması ile tüm çevre değişkenlerini doğrular. Geçersiz bir parametre tespit edilirse sistem güvenli şekilde durur.

| Değişken | Tip | Varsayılan | Açıklama |
|---|---|---|---|
| `VEEAM_DB_HOST` | String | `10.10.0.7` | Veeam PostgreSQL sunucu IP adresi |
| `VEEAM_DB_PORT` | Number | `5432` | PostgreSQL port numarası |
| `VEEAM_DB_NAME` | String | `VeeamBackup` | Veeam veritabanı adı |
| `VEEAM_DB_USER` | String | `veeam_readonly` | Salt-okunur veritabanı kullanıcısı |
| `VEEAM_DB_PASSWORD` | String | - | Veritabanı kullanıcısı parolası |
| `VEEAM_DB_SSL` | Boolean | `false` | Veritabanı TLS/SSL bağlantı tercihi |
| `VEEAM_DB_POOL_MAX` | Number | `5` | Maksimum DB havuz boyutu (1-20) |
| `VEEAM_DB_TIMEOUT_MS` | Number | `5000` | DB sorgu zaman aşımı (ms) |
| `MOCK_DATA_FALLBACK` | Boolean | `false` | DB erişilemediğinde mock veri kullanımı |
| `CACHE_TTL_SECONDS` | Number | `30` | Önbellek geçerlilik süresi (sn) |
| `AUTO_REFRESH_DEFAULT_SECONDS` | Number | `30` | UI otomatik yenileme periyodu (sn) |
| `SLA_TARGET_PERCENT` | Number | `99.0` | Hedef SLA başarı yüzdesi (0-100) |
| `AUTH_ENABLED` | Boolean | `false` | Temel auth koruması aktif mi? |
| `AUTH_USER` | String | `admin` | Temel auth kullanıcı adı |
| `AUTH_PASSWORD` | String | - | Temel auth parolası |
| `DISPLAY_TOKEN` | String | - | Wallboard TV modu salt-okunur belirteci |
| `PORT` | Number | `3000` | Servis HTTP portu |
| `NODE_ENV` | Enum | `production` | `development` \| `production` \| `test` |

---

## 4. Sağlık Kontrolleri ve Gözlemlenebilirlik

### 4.1. Health & Readiness Endpoint (`/api/v1/health`)
Konteyner orchestrator'lar (Docker, Kubernetes) ve izleme sistemleri (Prometheus, Uptime Kuma) için sağlık kontrolü:

```bash
curl -s http://localhost:3000/api/v1/health | jq .
```

Örnek Başarılı Yanıt (HTTP 200):
```json
{
  "status": "UP",
  "timestamp": "2026-09-16T14:35:00.000Z",
  "database": {
    "connected": true,
    "latencyMs": 6,
    "pool": {
      "total": 5,
      "idle": 4,
      "waiting": 0
    }
  },
  "cache": {
    "hitRatio": 0.92,
    "keysCount": 18
  },
  "uptimeSeconds": 86400
}
```

Örnek Arıza Yanıtı (HTTP 503):
```json
{
  "status": "DEGRADED",
  "timestamp": "2026-09-16T14:35:00.000Z",
  "database": {
    "connected": false,
    "error": "DB_CONNECTION_TIMEOUT"
  },
  "uptimeSeconds": 86400
}
```

### 4.2. Loglama Standardı
Tüm loglar JSON formatında ve korelasyon ID ile standart çıktıya (`stdout`) basılır:
```json
{"timestamp":"2026-09-16T14:35:00.123Z","level":"info","correlationId":"c7f3b890","service":"veeam-dashboard","message":"GET /api/v1/overview 200 in 14ms (cache: HIT)"}
```

---

## 5. Güvenlik ve Ağ Yapılandırması

### 5.1. PostgreSQL Salt-Okunur Kullanıcı Tanımlama
Veeam PostgreSQL sunucusunda (`10.10.0.7`) aşağıdaki SQL betiğini çalıştırarak en az yetkili salt-okunur kullanıcıyı oluşturun:

```sql
-- 1. Kullanıcı oluşturma
CREATE USER veeam_readonly WITH PASSWORD 'GucluVeRastgeleSifre_2026!';

-- 2. Bağlantı ve şema kullanım izinleri
GRANT CONNECT ON DATABASE "VeeamBackup" TO veeam_readonly;
\c "VeeamBackup";
GRANT USAGE ON SCHEMA public TO veeam_readonly;

-- 3. Yalnızca SELECT izni verme (Tüm mevcut tablolar için)
GRANT SELECT ON ALL TABLES IN SCHEMA public TO veeam_readonly;

-- 4. Gelecekte eklenebilecek tablolar için salt-okunur varsayılan hak
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO veeam_readonly;

-- 5. Tablo veya şema oluşturma yetkisini açıkça kaldırma
REVOKE CREATE ON SCHEMA public FROM veeam_readonly;
```

### 5.2. Nginx Ters Proxy (Reverse Proxy) Yapılandırması
Dashboard'u TLS sertifikası, HSTS ve IP kısıtlaması arkasında sunmak için Nginx örneği:

```nginx
# /etc/nginx/sites-available/veeam-dashboard.conf
upstream veeam_dashboard_backend {
    server 127.0.0.1:3000 max_fails=3 fail_timeout=10s;
    keepalive 32;
}

server {
    listen 80;
    server_name veeam-dash.internal.corp;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name veeam-dash.internal.corp;

    ssl_certificate /etc/ssl/certs/veeam-dash.crt;
    ssl_certificate_key /etc/ssl/private/veeam-dash.key;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # Güvenlik Başlıkları
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:;" always;

    # Ağ / IP Kısıtlaması (Yalnızca Yönetim ve NOC Alt Ağları)
    allow 10.0.0.0/8;
    allow 192.168.0.0/16;
    deny all;

    # Rate Limiting
    limit_req_zone $binary_remote_addr zone=veeam_rate:10m rate=30r/s;
    limit_req zone=veeam_rate burst=50 nodelay;

    client_max_body_size 2M;
    client_body_timeout 10s;
    client_header_timeout 10s;

    location / {
        proxy_pass http://veeam_dashboard_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_connect_timeout 5s;
        proxy_read_timeout 30s;
    }
}
```

---

## 6. Acil Durum Müdahale Senaryoları (Troubleshooting)

### Senaryo 1: Servis Yanıt Vermiyor / Konteyner Çöktü (CrashLoopBackOff)
**Belirtiler:** HTTP 502 / 504 Bad Gateway, `docker ps` çıktısında konteynerin sürekli yeniden başlaması.

**Müdahale Adımları:**
1. Konteyner loglarını inceleyin:
   ```bash
   docker logs --tail 100 veeam-backup-dashboard
   ```
2. Çökme nedeni `Environment variable validation failed` ise `.env` dosyasındaki eksik veya hatalı parametreyi düzeltin.
3. Konteyneri yeniden başlatın:
   ```bash
   docker compose restart veeam-dashboard
   ```
4. Health endpoint'i test edin:
   ```bash
   curl -I http://localhost:3000/api/v1/health
   ```

---

### Senaryo 2: Veeam Veritabanı Bağlantı Hatası / Zaman Aşımı
**Belirtiler:** Arayüzde "Veritabanı bağlantısı kesildi" uyarısı, `/api/v1/health` çıktısında `database.connected: false`.

**Müdahale Adımları:**
1. Dashboard sunucusundan Veeam PostgreSQL portuna (`10.10.0.7:5432`) ağ erişimini test edin:
   ```bash
   nc -zvw3 10.10.0.7 5432
   # veya
   docker exec -it veeam-backup-dashboard wget --spider 10.10.0.7:5432
   ```
2. PostgreSQL servisine doğrudan bağlanmayı deneyin:
   ```bash
   psql -h 10.10.0.7 -p 5432 -U veeam_readonly -d VeeamBackup -c "SELECT NOW();"
   ```
3. Güvenlik duvarı (firewall) kurallarını kontrol edin:
   - Sunucuda `ufw status` veya `iptables -L -n`
   - Veeam sunucusunda `pg_hba.conf` dosyasında dashboard IP'sine izin verildiğinden emin olun:
     ```
     host  VeeamBackup  veeam_readonly  <DASHBOARD_IP>/32  scram-sha-256
     ```
4. Acil durumda arayüzün boş kalmaması için `.env` içinde `MOCK_DATA_FALLBACK=true` yapılarak servis degrade modda çalıştırılabilir.

---

### Senaryo 3: Disk Doluluğu (%85+ / %95+) ve Log Şişmesi
**Belirtiler:** Sunucu disk alanı alarmları, Docker konteynerinin yazma hatası alması.

**Müdahale Adımları:**
1. Disk kullanım durumunu kontrol edin:
   ```bash
   df -h /
   docker system df
   ```
2. Kullanılmayan Docker imajlarını ve derleme önbelleklerini temizleyin:
   ```bash
   docker system prune -af --volumes
   ```
3. Docker log dosyası boyutlarını inceleyin:
   ```bash
   du -sh /var/lib/docker/containers/*/*-json.log
   ```
4. `docker-compose.yml` dosyasında log rotasyonunun devrede olduğunu doğrulayın (`max-size: 20m`, `max-file: 5`).

---

### Senaryo 4: SSL/TLS Sertifikası Süre Sonu
**Belirtiler:** Tarayıcılarda `NET::ERR_CERT_DATE_INVALID` veya `SEC_ERROR_EXPIRED_CERTIFICATE` hatası.

**Müdahale Adımları:**
1. Sertifika geçerlilik süresini kontrol edin:
   ```bash
   echo | openssl s_client -servername veeam-dash.internal.corp -connect localhost:443 2>/dev/null | openssl x509 -noout -dates
   ```
2. Yeni sertifikayı `/etc/ssl/certs/veeam-dash.crt` konumuna yerleştirin.
3. Nginx yapılandırmasını test edip yeniden yükleyin:
   ```bash
   nginx -t && systemctl reload nginx
   ```

---

### Senaryo 5: Yüksek Bellek / CPU Kullanımı ve Rate Limit Aşımları
**Belirtiler:** İsteklerde gecikme (>1000ms), 429 Too Many Requests yanıtları.

**Müdahale Adımları:**
1. Konteyner kaynak kullanımını izleyin:
   ```bash
   docker stats veeam-backup-dashboard
   ```
2. In-memory cache süresini (`CACHE_TTL_SECONDS`) 30 saniyeden 60 saniyeye çıkararak DB sorgu yükünü azaltın.
3. NOC ekranlarının refresh süresini `AUTO_REFRESH_DEFAULT_SECONDS=60` olarak güncelleyin.
4. Gerekirse `docker-compose.yml` dosyasındaki bellek sınırını `512M`'den `1G`'ye yükseltin:
   ```bash
   docker compose up -d
   ```

---

### Senaryo 6: Hatalı Sürüm Dağıtımı ve Rollback (Sürüm Geri Alma)
**Belirtiler:** Yeni sürüm dağıtımı sonrası kritik hata veya UI çökmesi.

**Müdahale Adımları:**
1. Önceki stabil sürüm etiketini belirleyin (örn: `1.0.0`):
2. `docker-compose.yml` içindeki imaj etiketini önceki sürüme çekin veya git üzerinden bir önceki stabil commite dönün:
   ```bash
   git checkout <PREVIOUS_STABLE_COMMIT_HASH>
   docker compose up -d --build
   ```
3. Sağlık durumunu doğrulayın:
   ```bash
   curl -f http://localhost:3000/api/v1/health || echo "Rollback başarısız!"
   ```

---

## 7. Yedekleme ve Kurtarma Prosedürleri

Dashboard durumu veritabanında tutmadığından (State-less mimari), yedekleme kapsamı yalnızca yapılandırma dosyaları ve environment değişkenlerinden oluşur:

### 7.1. Yapılandırma Yedeği Alma
```bash
tar -czvf veeam-dashboard-config-backup-$(date +%F).tar.gz \
  .env \
  docker-compose.yml \
  /etc/nginx/sites-available/veeam-dashboard.conf
```

### 7.2. Yapılandırma Geri Yükleme
```bash
tar -xzvf veeam-dashboard-config-backup-<TARIH>.tar.gz -C /
docker compose up -d --build
```
