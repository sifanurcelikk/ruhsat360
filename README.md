# Ruhsat360

Mimarlık ofislerinin belediyeye sunduğu Word dilekçelerini form verileriyle üretmeyi hedefleyen modüler uygulama. **Faz 4 pilot arayüzü geliştirilmiştir; Faz 4.7 teslim kontrolleri sürüyor.** 8 numaralı İş Yeri Teslim dilekçesi için DOCX üretimi, dilekçe listesi ve form şeması API'leri vardır. Arayüz, API listesinden gelen dilekçeleri arama ve kategori filtresiyle gösterir; yalnız kullanılabilir dilekçeler seçilebilir. Seçilen dilekçenin formu API şemasındaki grup, sıra ve görünüm bilgisine göre üretilir. Teknik doğrulama sonrası Word belgesi oluşturulup indirilir.

## Teknolojiler ve gerekli yazılımlar

- Python 3.12.16; FastAPI 0.142.4, Starlette 1.10.0, AnyIO 4.16.0, Pydantic 2.14.4, pydantic-settings 2.16.3, python-dotenv 1.2.4, Uvicorn 0.55.0 ve Docxtpl 0.20.2. Eski Python 3.9 ortamı kullanılmaz.
- Node.js 26.13.0 (LTS) ve npm 11.20.0 ile doğrulandı. Vite 8 için Node.js 20.19+ veya 22.12+ gerekir. 26 LTS önerilir.
- React 19.3.1, TypeScript 5.9.3, Vite 8.4.0, Tailwind CSS 4.3.5.
- Test ve kalite: Pytest 9.2.0, Ruff 0.17.6, Vitest 4.1.12, React Testing Library 16.3.3, ESLint 9.39.5, Prettier 3.10.1.
- Backend ve frontend bağımsız terminallerde çalışır. Paket indirme için internet bağlantısı gerekir.

## Backend kurulumu ve çalıştırma

```sh
cd backend
python3.12 -m venv .venv312
.venv312/bin/python -m pip install -r requirements-dev.lock
.venv312/bin/python -m pip install --no-deps --no-build-isolation -e .
cp .env.example .env
.venv312/bin/uvicorn uygulama.ana:uygulama --reload --no-access-log --host 127.0.0.1 --port 8000
```

API sağlık yanıtı: `http://127.0.0.1:8000/api/v1/saglik`. Swagger: `http://127.0.0.1:8000/docs`. OpenAPI şeması: `http://127.0.0.1:8000/openapi.json`.

Pilot listeleme `GET /api/v1/dilekceler`, form şeması `GET /api/v1/dilekceler/8` ile alınır. Yalnız pilot 8 kullanılabilir; alanlar teknik olarak metin ve tam çıktı için gereklidir. Yanıt örnekleri ile onay bekleyen kurallar [dinamik form sözleşmesinde](docs/dinamik-form-sozlesmesi.md) açıklanır.

Pilot şablonlar, proje kökünden `backend/.venv312/bin/python backend/araclar/pilot_sablon_hazirla.py` komutuyla yerel `backend/sablonlar/8.docx` ve `backend/sablonlar/8-uzun.docx` konumlarında hazırlanır; bu dizin Git dışındadır. Uzun adresli çıktıda ekler ile iletişim başlığı arasındaki boşlukları azaltan ikinci kopya kullanılır. Gerekli şablon bulunmazsa üretim endpoint'i 503 döner. Swagger'da `POST /api/v1/dilekceler/8/olustur` ile sentetik veri gönderilebilir. Şablon hazırlama ve örnek istek [belge motoru dokümanında](docs/belge-motoru.md) açıklanır.

`requirements.lock` çalışma, `requirements-dev.lock` geliştirme bağımlılıklarını ve geçişli paketleri sabitler. Yalnız çalıştırma için `requirements.lock` kurulur ve komutlar `backend` dizininden çalıştırılır; editable paket kurulumuna gerek yoktur. Geliştirme kilidinde derleme araçları da sabittir. Kilitler Python 3.12 üzerinde oluşturulmuştur. Güncelleme gerektiğinde bağımlılık uyumluluğu ve güvenlik denetimi yeniden yapılır; ardından temiz ortamdan `pip freeze --exclude-editable` çıktısı ilgili kilide aktarılır. Var olan Python 3.9 `.venv` dizini ayrı ve Git dışındadır.

## Frontend kurulumu ve çalıştırma

```sh
cd frontend
npm ci
cp .env.example .env
npm run dev
```

Dilekçe seçim ekranı varsayılan olarak `http://127.0.0.1:5173` adresindedir. Frontend, `VITE_API_URL` ile belirtilen backend adresinden dilekçe listesini ve seçilen dilekçenin form şemasını alır. İstek 10 saniyede zaman aşımına uğrar; süre ortam değişkeninden ayarlanabilir. Ağ, HTTP, zaman aşımı, JSON ve yanıt yapısı hataları güvenli Türkçe mesajlara çevrilir. Bileşen kaldırıldığında istek iptal edilir. Kategori seçenekleri API listesinden türetilir. Form değerleri yalnız geçici React durumunda tutulur; doldurulmuş formdan geri dönüş ve sayfadan ayrılma öncesinde veri kaybı uyarısı gösterilir. Teknik doğrulama hataları ilgili alanın altında gösterilir; geçersiz form sunucuya gönderilmez. Başarılı DOCX yanıtında MIME, indirme başlığı ve ZIP imzası denetlenir; geçici Blob URL temizlenir.

## Ortam değişkenleri

| Dosya | Değişken | Açıklama |
|---|---|---|
| `backend/.env` | `RUHSAT_ORTAM` | `gelistirme`, `test` veya `uretim`; varsayılan `gelistirme` |
| `backend/.env` | `RUHSAT_CORS_KOKENLERI` | JSON dizi biçiminde izinli frontend kökenleri; varsayılan boş. Üretimde HTTPS gerekir, `*` kabul edilmez. |
| `backend/.env` | `RUHSAT_EN_COK_ISTEK_BAYTI` | JSON ayrıştırılmadan önce uygulanan gövde sınırı; varsayılan 32768 bayt. |
| `frontend/.env` | `VITE_API_URL` | Backend temel adresi; değer yoksa istek yapılmaz ve yapılandırma hatası gösterilir. |
| `frontend/.env` | `VITE_API_ZAMAN_ASIMI_MS` | Pozitif tam sayı milisaniye; varsayılan `10000`. |

`.env` dosyaları Git dışındadır. Yerel geliştirme için örnek dosyalarda `http://127.0.0.1:5173` ve `http://127.0.0.1:8000` bulunur. Farklı port veya adres kullanıldığında iki ayarı birlikte güncelleyin. Üretim dağıtımı bu fazın kapsamı dışındadır.

Backend `.env` yolunu kendi klasörüne göre bulur; terminalin çalışma dizini bunu değiştirmez. Gerçek ortam değişkenleri `.env` değerlerinden önce gelir. CORS kökenleri tam HTTP(S) origin olmalıdır; yıldız, yol, sorgu ve kullanıcı bilgisi kabul edilmez. Üretimde HTTPS ve genel erişimli köken gerekir. Hata yanıtları `kod` ve güvenli `mesaj` taşır; beklenmeyen hatalarda ayrıca `istekKimligi` döner. Uvicorn erişim günlüğü kapalı çalıştırılır.

## Test, lint ve derleme

```sh
backend/.venv312/bin/python -m pytest -q backend/testler
backend/.venv312/bin/ruff check backend
backend/.venv312/bin/ruff format --check backend
backend/.venv312/bin/python -m pip check
pip-audit --no-deps --disable-pip -r backend/requirements-dev.lock
cd frontend
npm test
npm run lint
npm run format:check
npm run build
npm audit
```

`npm run build` TypeScript strict tip kontrolünü ve Vite üretim derlemesini birlikte çalıştırır. Üretilen `frontend/dist/`, `node_modules/`, Python `.venv/`, geçici ve gizli dosyalar Git dışında tutulur.

`pip-audit` ayrı bir denetim ortamına kurulmalıdır; uygulamanın çalışma ve geliştirme bağımlılıklarına eklenmez. Örnek: `python3.12 -m venv /tmp/ruhsat-denetim` ve `/tmp/ruhsat-denetim/bin/python -m pip install pip-audit`. `--no-deps --disable-pip` yalnız tam sürüm listesi içeren kilit dosyası için kullanılır; denetimin güvenlik verisine erişimi gereklidir.

## Analiz dokümanları ve açık kararlar

- [Gereksinimler](docs/gereksinimler.md)
- [Mimari ve API taslağı](docs/mimari.md)
- [Dilekçe envanteri](docs/dilekce-envanteri.json): 50 kaynak dosya, 48 benzersiz dilekçe, 582 konumlu alan.
- [Geliştirme kuralları](docs/gelistirme-kurallari.md)
- [Açık sorular](docs/acik-sorular.md)

Kullanıcı girişi, veritabanı, arşivleme, sunucu ve zorunlu alan kuralları müşteri onayı bekler. `kaynak-belgeler/` ve gerçek şablon kopyaları Git takibi dışındadır; orijinal Word belgeleri değiştirilmez. Pilot dışında belge üretimi ve frontend formları henüz geliştirilmedi.
