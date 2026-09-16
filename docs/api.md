# Veeam 12 Backup Dashboard — REST API Referansı (v1)

Bu doküman, Veeam 12 Backup Dashboard sisteminin sunduğu tüm RESTful API uç noktalarını, kimlik doğrulama yöntemlerini, hız kısıtlama (rate limiting) politikalarını, önbellek mekanizmasını ve hata yönetimi standartlarını içerir.

---

## 1. Genel Bilgiler ve Mimarî Standartlar

- **Temel URL (Base URL):** `http://<HOST>:<PORT>/api/v1`
- **Veri Formatı:** Tüm istek ve yanıtlar `application/json; charset=utf-8` formatındadır.
- **Sıfır Yazma Garantisi (Zero-Write):** Tüm uç noktalar salt-okunur (`GET`) çalışır. Operasyonel Veeam PostgreSQL veritabanı üzerinde hiçbir yazma işlemi gerçekleştirilmez.
- **In-Memory TTL Önbellek:** Veritabanı sorgu yükünü minimize etmek için tüm veri uç noktaları 30 saniye boyunca bellek içinde önbelleğe alınır (`X-Cache: HIT` / `X-Cache: MISS`).

---

## 2. Kimlik Doğrulama ve Güvenlik (Authentication)

Uygulamada `.env` içinde `AUTH_ENABLED=true` olarak ayarlandığında aşağıdaki kimlik doğrulama modelleri desteklenir:

### 2.1. NOC Wallboard / Display Token (Önerilen - TV Ekranları İçin)
Aşağıdaki üç yöntemden biriyle gönderilebilir:
1. **HTTP Başlığı:** `X-Display-Token: <DISPLAY_TOKEN>`
2. **Bearer Token:** `Authorization: Bearer <DISPLAY_TOKEN>`
3. **URL Parametresi:** `?token=<DISPLAY_TOKEN>` veya `?display_token=<DISPLAY_TOKEN>`

### 2.2. HTTP Basic Authentication (Yönetici ve Kullanıcılar İçin)
`Authorization: Basic <base64(AUTH_USER:AUTH_PASSWORD)>` başlığı ile gönderilir.

### 2.3. Yetkisiz İstek Yanıtı (HTTP 401)
```json
{
  "error": "Unauthorized",
  "code": "UNAUTHORIZED",
  "message": "Valid authentication credentials (Basic Auth or Display Token) are required."
}
```

> **Not:** `/api/v1/health` uç noktası ve statik web varlıkları (`/_next/`, `favicon.ico`) kimlik doğrulamasından muaftır.

---

## 3. Hız Kısıtlama (Rate Limiting)

Dahili ağ DoS saldırılarını ve istemci döngü hatalarını önlemek amacıyla IP bazlı hız sınırlaması uygulanır:
- **Pencere:** 60 saniye (Kayan Pencere / Sliding Window)
- **Maksimum İstek:** 100 istek / dakika / IP

### Hız Kısıtlama Başlıkları:
- `X-RateLimit-Limit: 100`
- `X-RateLimit-Remaining: <kalan_istek>`
- `X-RateLimit-Reset: <kalan_saniye>`

### Hız Sınırı Aşıldığında Yanıt (HTTP 429):
```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/json
Retry-After: 42
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 42

{
  "error": "Too Many Requests",
  "code": "RATE_LIMIT_EXCEEDED",
  "message": "Rate limit exceeded. Maximum 100 requests per minute allowed.",
  "retryAfterSeconds": 42
}
```

---

## 4. API Uç Noktaları

### 4.1. Genel Bakış ve KPI Özeti (`GET /api/v1/overview`)
Son 24 saatlik yedekleme performansı, SLA uyumluluğu, 24 saatlik saatlik başarı trendi ve son alarmları döndürür.

- **Method:** `GET`
- **URL:** `/api/v1/overview`
- **Önbellek:** 30 Saniye TTL (`X-Cache`)

#### Örnek Başarılı Yanıt (`HTTP 200 OK`):
```json
{
  "summary": {
    "totalJobs": 24,
    "successful": 22,
    "warning": 1,
    "failed": 1,
    "running": 0,
    "successRate": 91.67,
    "slaTarget": 99.0,
    "slaStatus": "BREACHED",
    "totalDataTransferredBytes": 1428571428571,
    "totalBackupSizeBytes": 3848291048576,
    "avgDurationSeconds": 1845
  },
  "hourlyTrend": [
    {
      "hour": "2026-09-16T00:00:00.000Z",
      "successCount": 4,
      "warningCount": 0,
      "failedCount": 0
    }
  ],
  "recentAlerts": [
    {
      "id": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      "jobName": "SQL-Prod-Cluster-Backup",
      "sessionName": "SQL-Prod-Cluster-Backup @ 2026-09-16 02:00",
      "status": "Failed",
      "endTime": "2026-09-16T02:45:12.000Z",
      "failureMessage": "Error: Guest processing failed: VSS snapshot error"
    }
  ]
}
```

---

### 4.2. Yedekleme İşleri Listesi (`GET /api/v1/jobs`)
Sayfalanmış, filtrelenebilir ve aranabilir son iş oturumu listesini döndürür.

- **Method:** `GET`
- **URL:** `/api/v1/jobs`
- **Sorgu Parametreleri (Query Parameters):**
  - `page` *(number, varsayılan: 1)*: Sayfa numarası.
  - `limit` *(number, varsayılan: 20, maks: 100)*: Sayfa başına kayıt sayısı.
  - `status` *(string, opsiyonel)*: `success` | `warning` | `failed` | `running`
  - `search` *(string, opsiyonel)*: İş adı veya oturum adı içinde arama.

#### Örnek İstek:
```bash
curl -s "http://localhost:3000/api/v1/jobs?status=failed&page=1&limit=10" \
  -H "X-Display-Token: secret_token_123"
```

#### Örnek Başarılı Yanıt (`HTTP 200 OK`):
```json
{
  "items": [
    {
      "id": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      "jobId": "b1eebc99-9c0b-4ef8-bb6d-6bb9bd380b22",
      "jobName": "Daily-VM-Core-Backup",
      "sessionName": "Daily-VM-Core-Backup @ 2026-09-16 01:00",
      "jobType": "Backup",
      "status": "Failed",
      "startTime": "2026-09-16T01:00:00.000Z",
      "endTime": "2026-09-16T01:25:30.000Z",
      "durationSeconds": 1530,
      "dataTransferredBytes": 21474836480,
      "backupSizeBytes": 53687091200,
      "bottleneck": "Source",
      "objectsCount": 12,
      "failureMessage": "Network connectivity timeout to proxy 10.10.0.12"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1,
    "hasMore": false
  }
}
```

---

### 4.3. İş Oturumu ve Log Detayı (`GET /api/v1/sessions/:id`)
Belirli bir yedekleme oturumunun ayrıntılarını, nesne/task bazlı durumunu ve maskelenmiş işlem loglarını döndürür.

- **Method:** `GET`
- **URL:** `/api/v1/sessions/:id` (Burada `:id` geçerli bir UUIDv4 olmalıdır)
- **Doğrulama:** UUID format hatasında `400 Bad Request` döner.

#### Örnek Başarılı Yanıt (`HTTP 200 OK`):
```json
{
  "id": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
  "jobId": "b1eebc99-9c0b-4ef8-bb6d-6bb9bd380b22",
  "jobName": "Daily-VM-Core-Backup",
  "sessionName": "Daily-VM-Core-Backup @ 2026-09-16 01:00",
  "jobType": "Backup",
  "status": "Warning",
  "startTime": "2026-09-16T01:00:00.000Z",
  "endTime": "2026-09-16T01:45:00.000Z",
  "durationSeconds": 2700,
  "dataTransferredBytes": 107374182400,
  "backupSizeBytes": 322122547200,
  "bottleneck": "Network",
  "failureMessage": "Guest processing warning on SRV-APP-01",
  "tasks": [
    {
      "id": "c2eebc99-9c0b-4ef8-bb6d-6bb9bd380c33",
      "objectName": "SRV-APP-01",
      "objectType": "VM",
      "status": "Warning",
      "startTime": "2026-09-16T01:02:00.000Z",
      "endTime": "2026-09-16T01:20:00.000Z",
      "durationSeconds": 1080,
      "dataTransferredBytes": 42949672960,
      "backupSizeBytes": 128849018880,
      "failureMessage": "Truncation of transaction logs skipped",
      "log": "Host connection ***.***.***.*** authenticated with DOMAIN\\***MASKED_USER***"
    }
  ]
}
```

---

### 4.4. Korunan İş Yükleri ve RPO Takibi (`GET /api/v1/workloads`)
Tüm korunan sanal makineler, fiziksel sunucular ve bunların RPO (Recovery Point Objective) durumlarını döndürür.

- **Method:** `GET`
- **URL:** `/api/v1/workloads`
- **Sorgu Parametreleri:**
  - `status` *(string, opsiyonel)*: `OK` | `WARNING` | `CRITICAL`
  - `platform` *(string, opsiyonel)*: `VMware` | `Hyper-V` | `Physical` | `Cloud`

#### RPO Durum Eşikleri:
- **`OK`:** Son yedekleme `< 24 saat` önce alınmış.
- **`WARNING`:** Son yedekleme `24 - 48 saat` arasında.
- **`CRITICAL`:** Son yedekleme `> 48 saat` önce alınmış veya hiç yedek yok.

#### Örnek Başarılı Yanıt (`HTTP 200 OK`):
```json
{
  "summary": {
    "totalWorkloads": 128,
    "rpoOkCount": 124,
    "rpoWarningCount": 3,
    "rpoCriticalCount": 1,
    "compliancePercent": 96.88
  },
  "workloads": [
    {
      "id": "d3eebc99-9c0b-4ef8-bb6d-6bb9bd380d44",
      "name": "PRD-DB-SRV-01",
      "platform": "VMware",
      "ipAddress": "***.***.***.***",
      "lastBackupTime": "2026-09-16T03:15:00.000Z",
      "hoursSinceLastBackup": 5.2,
      "rpoStatus": "OK",
      "lastJobName": "Daily-DB-Backup",
      "lastSessionStatus": "Success"
    }
  ]
}
```

---

### 4.5. Yedekleme Depoları ve Depolama Alanı (`GET /api/v1/repositories`)
Yedekleme havuzları (Repository / SOBR), toplam kapasite, boş alan ve doluluk uyarı durumlarını döndürür.

- **Method:** `GET`
- **URL:** `/api/v1/repositories`

#### Kapasite Uyarı Eşikleri:
- **`OK`:** Doluluk `< %85`
- **`WARNING`:** Doluluk `%85 - %95`
- **`CRITICAL`:** Doluluk `> %95`

#### Örnek Başarılı Yanıt (`HTTP 200 OK`):
```json
{
  "summary": {
    "totalRepositories": 4,
    "totalCapacityBytes": 109951162777600,
    "totalFreeSpaceBytes": 27487790694400,
    "totalUsedSpaceBytes": 82463372083200,
    "overallUsagePercent": 75.0,
    "warningCount": 1,
    "criticalCount": 0
  },
  "repositories": [
    {
      "id": "e4eebc99-9c0b-4ef8-bb6d-6bb9bd380e55",
      "name": "QNAP-SOBR-Tier1",
      "path": "/mnt/veeam/sobr1",
      "type": "ScaleOut",
      "capacityBytes": 43980465111040,
      "freeSpaceBytes": 4398046511104,
      "usedSpaceBytes": 39582418599936,
      "usagePercent": 90.0,
      "health": "WARNING"
    }
  ]
}
```

---

### 4.6. Sistem Sağlık ve Liveness Kontrolü (`GET /api/v1/health`)
Docker/Kubernetes liveness ve readiness probları için sistem sağlık durumunu döndürür.

- **Method:** `GET`
- **URL:** `/api/v1/health`
- **Yetkilendirme:** Kimlik doğrulamasından muaftır.
- **Güvenlik Notu:** Dahili veritabanı IP adresi, portu veya bağlantı dizesi ifşa edilmez.

#### Başarılı Durum (`HTTP 200 OK`):
```json
{
  "status": "UP",
  "timestamp": "2026-09-16T14:35:00.000Z",
  "version": "1.0.0",
  "environment": "production",
  "uptimeSeconds": 86400,
  "dbConnected": true,
  "dbLatencyMs": 8,
  "cacheHitRatio": 0.94,
  "database": {
    "connected": true,
    "poolMax": 5
  },
  "cache": {
    "ttlSeconds": 30,
    "size": 18,
    "hits": 450,
    "misses": 28
  },
  "sla": {
    "targetPercent": 99.0
  }
}
```

#### Arıza / Veritabanı Kesintisi Durumu (`HTTP 503 Service Unavailable`):
*(Not: Eğer `MOCK_DATA_FALLBACK=true` ise HTTP 200 ile `status: "DEGRADED"` döner.)*
```json
{
  "status": "DOWN",
  "timestamp": "2026-09-16T14:35:00.000Z",
  "version": "1.0.0",
  "environment": "production",
  "uptimeSeconds": 86400,
  "dbConnected": false,
  "dbLatencyMs": null,
  "cacheHitRatio": 0.5,
  "database": {
    "connected": false,
    "poolMax": 5
  },
  "cache": {
    "ttlSeconds": 30,
    "size": 5,
    "hits": 10,
    "misses": 10
  },
  "sla": {
    "targetPercent": 99.0
  }
}
```

---

## 5. Hata Kodları ve Formatı

Tüm hata yanıtları standartlaştırılmış bir JSON yapısında döner:

```json
{
  "error": "<Kısa Hata Başlığı>",
  "code": "<STANDART_HATA_KODU>",
  "message": "<Açıklayıcı Hata Mesajı>",
  "details": [ /* Opsiyonel Zod doğrulama veya parametre hataları */ ]
}
```

| HTTP Kodu | Hata Kodu | Anlamı ve Çözüm |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Geçersiz sorgu veya URL parametresi (Örn: Geçersiz UUID). |
| `401` | `UNAUTHORIZED` | Eksik veya geçersiz kimlik doğrulama başlığı/belirteci. |
| `404` | `NOT_FOUND` | İstenen oturum, iş veya kayıt bulunamadı. |
| `429` | `RATE_LIMIT_EXCEEDED` | İstemci dakikada 100 istek sınırını aştı (`Retry-After` başlığına bakın). |
| `500` | `INTERNAL_SERVER_ERROR` | Beklenmeyen sunucu içi hata (PII maskelenmiş loglara kaydedilir). |
| `503` | `SERVICE_UNAVAILABLE` | Veeam veritabanına erişilemiyor ve mock fallback kapalı. |
