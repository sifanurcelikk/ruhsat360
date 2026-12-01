# Geliştirme kuralları

## Kaynak ve veri güvenliği

- `kaynak-belgeler/` yalnız okunur kaynak kabul edilir; orijinaller düzenlenmez. Şablon dönüştürme ayrı kopyalarda yapılır ve her kopya için kaynak SHA-256 kaydı tutulur.
- Kaynak dosyalar, üretilmiş dilekçeler, gerçek kimlik/iletişim değerleri ve gerçek örnek başvurular Git'e eklenmez. `.gitignore` kuralı ve `git ls-files` her teslimde denetlenir.
- Testler gerçek kişi bilgisi yerine yalnız sentetik örnekler kullanır. Hata ve loglarda alan adı bulunabilir, alan değeri bulunmaz.

## Tasarım ve kod

- SOLID: katalog, doğrulama ve üretim ayrı sorumluluklardır; yüksek seviyeli akış somut depolama veya şablon motoruna doğrudan bağlanmaz.
- DRY: ortak alan tanımları tek yerde tutulur; belgeye özel farklar açıkça kaydedilir. Tekrarlanan metin karşılaştırılmadan birleştirilmez.
- KISS ve YAGNI: giriş, veritabanı, arşiv ve dağıtım altyapısı onaylanmadan eklenmez.
- Clean Code: Türkçe iş terimlerinin sabit anahtar karşılıkları, küçük işlevler, anlaşılır hata kodları ve kaynak belge kimliği kullanılır. Sessiz varsayım yerine belirsizlik kaydı tutulur.
- Word yer tutucuları Docxtpl açısından geçerli biçimde hazırlanır; paragraf/run bölünmesi ve tablolar üretim testinde kontrol edilir. Kaynak biçimi ve imza yerleri görsel olarak doğrulanır.

## Değişiklik ve inceleme

- Her şablon değişikliğinde kaynak SHA, alan şeması ve envanter karşılaştırılır; tarih, ek ve konu metninde sessiz düzeltme yapılmaz.
- Zorunlu alan, veri tipi ve koşullu kural müşteri onayı olmadan kesinleştirilmez.
- API sözleşmesi ve alan anahtarları sürümlenir. Belgeye ait alan başka belgeye otomatik taşınmaz.
- Faz 1 yalnız analiz ve dokümantasyondur; uygulama kodu, frontend/backend kurulumu ve commit/push/merge bu teslimde yoktur.

## Proje talimatları

Güncel teknoloji seçimi ve işlem yetkileri için kökteki [AGENTS.md](../AGENTS.md) esas alınır. Faz değişikliği, commit, push, PR ve merge için açık kullanıcı onayı gerekir.
