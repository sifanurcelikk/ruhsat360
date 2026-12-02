# Faz 1 — Sistem mimarisi taslağı

## Bileşenler

```mermaid
flowchart LR
  U[Kullanıcı] --> F[React + TypeScript + Vite + Tailwind CSS]
  F --> A[FastAPI]
  A --> K[Şablon kataloğu ve alan şeması]
  A --> R[Docxtpl üretim servisi]
  R --> T[Onaylı DOCX şablon kopyaları]
  R --> C[İndirilebilir DOCX]
```

Arayüz kategori/dilekçe seçimi, form ve indirmeyi yönetir. Python/FastAPI ve Pydantic katalog, alan şeması, doğrulama ve üretimi ayrı modüller halinde sunar. Docxtpl yalnız katalogda kayıtlı şablon ve izinli alan anahtarlarını kullanır. Orijinal Word dosyaları değişmez; üretim için şablon kopyalarının hazırlanması sonraki fazın işidir. Veritabanı, kullanıcı girişi, arşiv ve sunucu seçimi **onay bekliyor**; çekirdek tasarım kalıcı depolama varsaymaz.

## Veri sözleşmesi taslağı

`DilekceTuru`: `id`, `kategori`, `konu`, `sablonSurumu`, `alanlar`, `imzaBloklari`, `ekMetinleri`. `AlanTanimi`: `anahtar`, `etiket`, `kaynakYeri`, `degerTuru?`, `zorunluMu?`, `kosul?`, `belirsizlik?`. Soru işaretli nitelikler onay bekler. `BasvuruVerisi`: `dilekceId`, `ortakAlanlar`, `ozelAlanlar`. İmza bir elektronik imza işlemi olarak varsayılmaz; çıktı yerleşimidir. Alan eşleştirmesi [envanterdedir](dilekce-envanteri.json). Her `AlanTanimi`, kaynak konumunu ve `dogrulandi`, `onay_bekliyor` veya `dogrulanamadi` durumunu taşır. Yalnız `dogrulandi` durumundaki alanlar otomatik form adayıdır; bu durum zorunluluk kararı değildir. Ek belge adları, ek bölümündeki dinamik satırlar ve bu satırları çevreleyen sabit metin ayrı tutulur.

## API taslağı

| Yöntem | Yol | İşlev |
|---|---|---|
| GET | `/api/v1/dilekceler` | Kategori ve konuyla katalog; kategori filtresi taslak |
| GET | `/api/v1/dilekceler/{id}` | Alan şeması, şablon sürümü ve belirsizlikler |
| POST | `/api/v1/dilekceler/{id}/olustur` | Alan değerlerinden DOCX üretip indirir |

Başarılı üretim MIME türü `application/vnd.openxmlformats-officedocument.wordprocessingml.document` olur. Hata gövdesi `kod`, `mesaj`, `alanlar?`, `istekKimligi` taşır; kişisel değer taşımaz. `404` bilinmeyen dilekçe, `422` onaylanmış alan sözleşmesine aykırı istek, `500` üretim hatasıdır. Zorunluluk/biçim kararı alınmadan `422` kuralları genişletilmez. Kimlik doğrulaması ve oran sınırı giriş modeliyle birlikte kararlaştırılır.

## Güvenlik

HTTPS, güvenli başlıklar, CORS izin listesi, istek boyutu ve alan uzunluğu sınırı, yalnız izinli Docxtpl anahtarları, şablon yolunun kullanıcı girdisinden türetilmemesi, veri sızdırmayan hata ve loglar gerekir. Şablon ZIP içeriği ve makro durumu kontrol edilmelidir. İndirilen dosyanın tutulması onay bekler; kalıcı saklama seçilirse erişim, silme ve yedekleme politikası ayrıca tasarlanır.

## Test stratejisi

1. Katalog: 48 benzersiz kimlik, SHA-256 eşleşmesi, alan anahtarları.
2. Üretim: her şablona sentetik değerlerle DOCX üretimi, açılabilirlik, eksik/yanlış anahtar hatası. Onay bekleyen alanların otomatik etkinleşmemesi.
3. Çıktı: sabit metin, ek listesi, belge numarası, header/footer, tablo ve imza konumlarının metinsel ve örnek görsel karşılaştırması.
4. API: listeleme, bilinmeyen id, üretim, beklenmeyen alan, güvenli hata, eşzamanlı istek.
5. Mahremiyet: kişisel verinin log/Git'e düşmemesi, geçici dosya yaşam döngüsü.

Görsel kabul örnekleri ve sayısal performans hedefleri müşteri onayından sonra belirlenir.

## Faz 2 altyapı uygulaması

Backend `backend/uygulama` altında ayarlar, yönlendirici, hata yönetimi ve sağlık endpoint'i olarak ayrılmıştır. Pydantic Settings `.env` dosyasını backend klasöründen okur; gerçek ortam değişkenleri önceliklidir. CORS izin listesi varsayılan olarak boştur; tam HTTP(S) origin doğrulanır, yıldız ve URL'nin origin dışı bölümleri reddedilir. Üretimde yalnız HTTPS ve genel erişimli köken kabul edilir. Hata yanıtları güvenli `kod` ve `mesaj` taşır; beklenmeyen hatalarda `istekKimligi` eklenir. HTTP durumu ve protokol başlıkları korunur, doğrulama ayrıntısı ve kullanıcı girdileri aktarılmaz. Uvicorn erişim günlüğü kapalı çalıştırılır; hata günlüğü yalnız istek kimliği içerir. Frontend `frontend/src/api` üzerinden `VITE_API_URL` ile backend'e bağlanır; 10 saniyelik yapılandırılabilir zaman aşımı, iptal ve güvenli HTTP/JSON hata ayrımı uygular. Faz 2 tesliminde yalnız sağlık denetimi bulunuyordu; Docxtpl motoru, veritabanı, giriş ve dilekçe formları kurulmamıştı. Python 3.12 üzerinde çalışma ve geliştirme bağımlılıkları ayrı sabit sürüm listeleriyle kurulur.

## Faz 3 pilot belge motoru

Yalnız 8 numaralı İş Yeri Teslim dilekçesi desteklenir. API, Pydantic veri modelini doğrular; servis yalnız kayıtlı kimliği yerel şablon dosyasına eşler, şablon değişkenlerini denetler ve Docxtpl ile bellek içinde DOCX üretir. Gerçek şablon ve sentetik çıktı Git dışındadır. Yanıt indirme ve önbellek engelleme başlıkları taşır. Şablon hazırlama, kaynak özeti, alanlar ve sınırlamalar [belge motoru dokümanında](belge-motoru.md) açıklanır. Diğer 47 dilekçe, frontend formu ve kalıcı kayıt bu fazda yoktur.

## Faz 4 dinamik form ve arayüz

`GET /api/v1/dilekceler` ve `GET /api/v1/dilekceler/{id}` pilot katalog ve form şemasını sunar. Pydantic alanı, API doğrulaması ile form etiket/grup/sıra bilgisinin ortak kaynağıdır; yanıt modelleri ayrı katalog modülündedir. POST önce kimliği katalogda doğrular, ardından kayıtlı modelle gövdeyi ayrıştırır. Alan hata kodları seçilen modelin alanlarına göre üretilir. OpenAPI gövde modellerini katalogdan listeler; yol kimliği ile model eşleşmesini açıklamada belirtir. Docxtpl üretimi thread havuzunda kalır.

Frontend tipli okuma işlevleri mevcut istemcinin zaman aşımı, iptal ve hata sözleşmesini paylaşır. Liste, arama, filtreleme, şema tabanlı form, teknik doğrulama ve güvenli DOCX indirme pilot 8 için çalışır. Değerler yalnız geçici React durumunda tutulur. Veritabanı ve diğer 47 dilekçenin entegrasyonu yapılmadı. Ayrıntılı sözleşme [dinamik form dokümanındadır](dinamik-form-sozlesmesi.md).
