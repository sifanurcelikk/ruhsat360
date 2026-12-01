# Açık sorular ve onay bekleyen kararlar

| Kimlik | Konu | Gerekçe / karar ihtiyacı | Durum |
|---|---|---|---|
| S-01 | Zorunlu alanlar ve biçimler | Şablon boşlukları zorunluluk, TCKN/telefon biçimi veya tarih doğrulaması tanımlamıyor. | Onay bekliyor |
| S-02 | Kullanıcı girişi ve roller | Giriş yöntemi, rol ve oturum modeli belirlenmedi. | Onay bekliyor |
| S-03 | Veritabanı ve taslak | Kayıt, tekrar kullanım ve saklama ihtiyacı belirlenmedi. | Onay bekliyor |
| S-04 | Arşiv ve silme | Üretilen DOCX'in sunucuda tutulup tutulmayacağı ve süreler bilinmiyor. | Onay bekliyor |
| S-05 | Sunucu ve dağıtım | Barındırma ortamı, alan adı ve çalışma ölçeği belirlenmedi. | Onay bekliyor |
| S-06 | Ekler | Listelenen ekler yalnız çıktıda metin mi, ayrıca yüklenip denetlenecek mi? | Onay bekliyor |
| S-07 | Güncel şablonlar | 2022, 2024, 2025 sabit yıl örnekleri ve `20..`, `20` gibi eksik tarih kalıpları var. Hangi şablon sürümü geçerli? | Onay bekliyor |
| S-08 | 2, 3, 7, 23, 32 | Birden çok hizmet/seçenek veya Form-18/20/21 için seçim ve koşul kuralları belirtilmemiş. | Onay bekliyor |
| S-09 | 26 ve 27 | Aynı konu başlığı altında terkinin olup olmadığını/olmadığını bildirme talepleri var. Fark ve kullanım sırası nedir? | Onay bekliyor |
| S-10 | 37A ve 37B | Aynı belge numarası 37 kullanılıyor; 37B konusu değişiklik, gövdesi düzeltme diyor. Ayrı şablon mu? | Onay bekliyor |
| S-11 | 39 | Dosya adı yapı denetim değişikliği, konu ruhsat reddi ve gövde YİBF havuz işlemidir. Doğru amaç nedir? | Onay bekliyor |
| S-12 | 38 | YDS proje yükleme talebinde yalnız zemin etüt CD'si ek olarak geçiyor. Güncel ek listesi nedir? | Onay bekliyor |
| S-13 | 17 | Ek listesinde 6 numara eksik; eksik ek var mı? | Onay bekliyor |
| S-14 | 22 | Başlık %100 hakediş, iş bitirme ve iskânı; gövde iş bitirme ve iskânı ister. Tek işlem mi? | Onay bekliyor |
| S-15 | 36 ve 41 | Şikâyet ve genel talep serbest metin sınırı, konu/ek biçimi nedir? | Onay bekliyor |
| S-16 | 31A–E | Değişen taraf başlıkta var, ayrı değer boşluğu yok. Formda taraf ayrıntısı istenecek mi? | Onay bekliyor |
| S-17 | İmza | Islak imza yeri korunacak mı, elektronik imza istenecek mi? | Onay bekliyor |
| S-18 | Çıktı kabulü | Görsel karşılaştırma örnekleri, tarayıcı desteği ve performans hedefleri nedir? | Onay bekliyor |
| S-19 | Belediye ve mevzuat | Bayrampaşa muhatabı, belge numaraları, ekler ve İmar Barışı metinleri bugün geçerli mi? | Onay bekliyor |
| S-20 | 33 | Yapı kayıt numaraları ve bağımsız bölüm açıklaması etiketlerinin doldurulacak sınırı nedir? | Onay bekliyor |
| S-21 | 39 | Yapı Denetim Firması sütunundaki T.C. kimlik ve ad soyad bilgileri kime aittir? | Onay bekliyor |
| S-22 | Pilot 8 uzun alanlar | Mahalle, cadde, ad soyad ve adres için kabul edilen azami uzunluklar nelerdir? Aşırı uzun veride tek sayfa zorunlu mudur? Teknik 500 karakter sınırı görsel kabul anlamına gelmiyor. Adresin sağ hücrede devam etmesi normal ve gerçekçi uzun veride görsel olarak onaylandı. | Kısmi görsel kabul; uzunluk ve tek sayfa kararı onay bekliyor |

Bu sorular çözülmeden ilgili alanlara zorunluluk veya iş kuralı atanmaz.

## Kaynak metinde gözlenen diğer tutarsızlıklar

- 10 numarada tarih konu satırına bitişik ve yıl 2024'tür; birçok başka şablonda tarih ayrı satırdadır.
- 4 numaranın tarih kalıbı `/20` ile biter; 26–28'de `/20..`, 33'te yalnız eksik yıl işareti vardır. Bunlar otomatik yıl kuralı olarak yorumlanmaz.
- 14 numaranın ek listesinde `4Temel...` yazımı, 17 numaranın ek listesinde 6 sıra numarasının atlanması vardır.
- 11, 14 ve diğer bazı şablonlarda `Belediye Sicil No: :` iki nokta tekrar eder. Biçim düzeltmesi kaynak onayı gerektirir.
- 24'ün dosya adı `CinsTahsisi`, konusu `Cins Tashihi`dir; 18 ve 20 hakediş eklerinde laboratuvar faturası 12 ve 15'ten farklı olarak yer almaz. Bu farkların bilinçli olup olmadığı doğrulanmalıdır.
- 36'da ada/parsel yoktur ve ek listesi olmamasına rağmen genel eksik evrak uyarısı vardır.

Envanter metin odaklı OOXML incelemesidir. Sayfa düzeni, görünmeyen Word nesneleri ve belediye mevzuatının güncelliği bu aşamada doğrulanmamıştır; üretim şablonları hazırlanırken görsel örnek karşılaştırması gerekir.
