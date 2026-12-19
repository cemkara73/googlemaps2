# HaritaYanıt

Türkiye'deki yerel işletmeler için Google Maps asistanı: müşteri yorumlarına işletmenin üslubuna uygun yanıtlar hazırlar, haritadaki rakipleri analiz eder ve web sitesi için SEO / AEO / GEO denetimi yapar. Yapay zeka tarafında Gemini kullanır.

## Özellikler

| Sekme | Ne yapar |
|---|---|
| **Yorum Yanıtlayıcı** | Google Maps yorumuna seçilen üslupta (samimi, kurumsal, çözüm odaklı, kısa) yayınlanmaya hazır bir yanıt yazar; duygu durumunu ve öne çıkan konuları çıkarır, gerekirse bir aksiyon görevi önerir. |
| **İşletme Profili (.md)** | İşletme bilgilerini (hizmetler, ekip, iletişim, marka tonu) Markdown olarak tutar ve doluluk puanı verir. Bu profil tüm yapay zeka isteklerine bağlam olarak eklenir. |
| **Rakip & Harita** | Haritada yakındaki rakipleri bulur; Gemini'nin Google Maps aramasıyla karşılaştırma ve büyüme raporu hazırlar. |
| **SEO / AEO / GEO** | Web sitesini Google arama ve sayfa okuma araçlarıyla inceler; arama motoru, yanıt motoru ve üretken yapay zeka görünürlüğü için rapor çıkarır. |
| **Google Tasks** | Raporlardaki aksiyon maddelerini, Google hesabıyla giriş yapıp Google Tasks listelerine ekler. |

İşletme profili ve yanıt geçmişi yalnızca tarayıcının `localStorage`'ında tutulur; sunucuda veritabanı yoktur.

## Mimari

- **Ön yüz:** React 19, Vite, Tailwind CSS 4, `@vis.gl/react-google-maps` (Maps JavaScript API + Places API (New)), Firebase Authentication (Google girişi, yalnızca Google Tasks için).
- **Sunucu:** Express (`server.ts`). Gemini çağrıları yalnızca sunucuda yapılır, böylece Gemini anahtarı tarayıcıya gitmez.
  - `POST /api/reviews/reply` — yorum yanıtı
  - `POST /api/analyze/competitors` — rakip analizi (Google Maps grounding)
  - `POST /api/analyze/seo` — SEO / AEO / GEO denetimi (Google Search + URL context)
  - `GET /api/health`
- **Yapay zeka talimatı:** model adı ve Türkçe sistem talimatı `lib/talimat.ts` içinde.
- **Geliştirmede** Express, Vite'ı ara katman olarak çalıştırır (tek port). **Üretimde** derlenmiş `dist/` klasörünü sunar.

## Gereksinimler

- Node.js 22 veya üstü (Firebase paketleri Node 24.12+ önerdiği için kurulumda uyarı görebilirsiniz; uygulama çalışır).
- npm (proje npm ve `package-lock.json` kullanır).
- Google anahtarları:
  - **Gemini API anahtarı** — [Google AI Studio](https://aistudio.google.com/apikey).
  - **Google Maps anahtarı** — Google Cloud Console'da **Maps JavaScript API** ve **Places API (New)** etkin olmalı.
  - **Firebase projesi** (yalnızca Google Tasks entegrasyonu için) — Authentication'da Google girişi açık, ilgili Google Cloud projesinde **Google Tasks API** etkin olmalı.

## Kurulum

```bash
npm ci
cp .env.example .env    # Windows PowerShell: Copy-Item .env.example .env
```

`.env` dosyasını doldurun:

| Değişken | Zorunlu | Açıklama |
|---|---|---|
| `GEMINI_API_KEY` | Evet | Sunucu tarafındaki Gemini çağrıları için. |
| `VITE_GOOGLE_MAPS_API_KEY` | Evet | Harita ve yer araması için. Ön yüze derleme sırasında gömülür. |
| `APP_URL` | Hayır | Uygulamanın yayınlandığı adres. |
| `DAILY_AI_REQUEST_LIMIT` | Hayır | Tüm ziyaretçiler için günlük toplam Gemini çağrısı sınırı (varsayılan 300). |
| `TRUST_PROXY` | Hayır | Sunucunun önündeki ters proxy sayısı (Cloud Run'da `1`). Doğrudan erişimde boş bırakın. |
| `PORT` | Hayır | Varsayılan `3000`. |

Firebase ayarları `firebase-applet-config.json` dosyasındadır. Kendi Firebase projenizi kullanacaksanız bu dosyadaki değerleri kendi projenizinkilerle değiştirin.

## Çalıştırma

**Geliştirme:**

```bash
npm run dev
```

Uygulama http://localhost:3000 adresinde açılır.

**Üretim:**

```bash
npm run build   # ön yüzü dist/ klasörüne, sunucuyu server.js dosyasına derler
npm start       # node server.js
```

`VITE_GOOGLE_MAPS_API_KEY` derleme anında koda gömüldüğü için `.env` dosyası `npm run build` sırasında hazır olmalıdır.

## Testler ve kontroller

```bash
npm test        # birim testleri (node:test + tsx)
npm run lint    # TypeScript tip kontrolü
```

## Güvenlik notları

- **İstek sınırı:** API uçları ziyaretçi (IP) başına sınırlıdır — yorum yanıtı dakikada 10, rakip ve SEO analizleri birlikte 10 dakikada 5 — ve tüm ziyaretçiler için günlük bir üst sınır (`DAILY_AI_REQUEST_LIMIT`) vardır. Sınır aşılınca sunucu `429` ve `Retry-After` döner. Sayaçlar bellekte tutulur; sunucu yeniden başlayınca sıfırlanır.
- **Tarayıcıdaki anahtarlar:** Maps ve Firebase anahtarları tasarım gereği tarayıcıda görünür. Google Cloud Console'da bu anahtarları kendi alan adınıza (HTTP referrer) ve yalnızca gereken API'lere kısıtlayın.
- **Google erişim belirteci:** Google Tasks için alınan erişim belirteci yalnızca bellekte tutulur; `localStorage`'a yazılmaz.

## Proje yapısı

```
server.ts                 Express sunucusu ve API uçları
lib/
  gemini.ts               Gemini çağrıları (yanıt, rakip analizi, SEO denetimi)
  talimat.ts              Model adı ve sistem talimatı
  rateLimit.ts            İstek sınırlayıcı
  apiErrors.ts            Gemini hatalarını kullanıcı mesajına çevirme
scripts/build-server.mjs  server.ts → server.js derlemesi
src/
  App.tsx                 Sekmeler ve uygulama durumu
  components/             Sekme panelleri
  hooks/                  Google Places otomatik tamamlama
  utils/                  Profil Markdown'ı, rapor ayrıştırma, Google giriş ve Tasks API
```
