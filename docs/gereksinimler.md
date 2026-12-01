# Faz 1 — Gereksinimler

## Kapsam

Mimarlık ofisi çalışanı, belediyeye sunulacak dilekçe türünü seçip kaynak şablondaki boşlukları formda doldurur ve Word çıktısını indirir. 50 DOCX incelendi; iki birebir tekrar çifti nedeniyle 48 benzersiz dilekçe vardır. İncelenemeyen belge yoktur. Belge bazında kategori, kaynak dosya özeti ve konumlu alan eşleştirmesi [envanterdedir](dilekce-envanteri.json).

## İşlevsel gereksinimler

| Kimlik | Gereksinim | Durum |
|---|---|---|
| İG-01 | Dilekçeleri kategori ve konuya göre listeleme | Analizden türetildi |
| İG-02 | Seçilen dilekçenin yalnız kaynakta görülen ortak ve özel alanlarını formda gösterme | Analizden türetildi |
| İG-03 | Sabit metin, ek listesi, belge numarası ve imza yerlerini koruyarak DOCX üretme | Analizden türetildi |
| İG-04 | Çıktıyı indirme | Analizden türetildi |
| İG-05 | Zorunluluk, veri tipi, alan biçimi ve koşullu görünürlük kuralları | Onay bekliyor |
| İG-06 | Ekleri dosya olarak yükleme | Onay bekliyor |
| İG-07 | Kullanıcı girişi, rol ve oturum | Onay bekliyor |
| İG-08 | Taslak kaydetme, veritabanı, geçmiş ve arşiv | Onay bekliyor |

## Alanlar ve metin sınırı

Çoğu şablonda `basvuru_tarihi`, `mahalle`, `cadde`, `sokak`, `basvuran_tc_kimlik_no`, `basvuran_ad_soyad`, `gsm`, `iletisim_adresi` vardır. `pafta`, `ada`, `parsel`, `kapi_no`, `belediye_sicil_no` yalnız mevcut şablonlarda gösterilir. Bayrampaşa ilçesi ve belediye muhatabı sabittir. Ek belge adları ve uyarı sabit metindir; 2, 11 ve 33 numaralı dilekçelerde ek bölümündeki doldurulabilir satırlar ayrı modellenmiştir. Ek dosyası yükleme çıkarımı yapılamaz. İmza yerleşimi veri alanından ayrıdır; elektronik imza gereksinimi çıkarılamaz. 39 numaralı belge iki ayrı imza bloğu içerir.

Özel alanlar envanterde belge bazında eşlenmiştir. 2 numarada hizmet/harç satırları, 11'de validasyon kodu, 23'te seviye, 33'te yapı kayıt numaraları, 35'te bağımsız bölüm numaraları, 36 ve 41'de serbest açıklama, 37'de neden, 40'ta YİBF numarası vardır. 31A–E için `degisen_*` anahtarları envanterde yoktur; değişen taraf yalnız kaynak başlıklarında yer alır. Ayrı bir form alanı eklenmesi onay bekler. 2 numaradaki `talep_edilen_belgeler` de kaynakta seçim boşluğu bulunmadığı için yalnız onay bekleyen alan önerisidir.

## İşlevsel olmayan gereksinimler

| Kimlik | Gereksinim | Durum |
|---|---|---|
| NİG-01 | Türkçe karakter, paragraf, tablo ve imza konumları korunmalı | Hedef; görsel kabul ölçütü onay bekliyor |
| NİG-02 | Kaynak şablonlar değişmez ve SHA-256 ile izlenir | Kesin |
| NİG-03 | Kişisel veriler loglara, hata yanıtlarına ve Git'e yazılmaz | Kesin |
| NİG-04 | Erişilebilir arayüz ve anlaşılır Türkçe hata mesajları | Hedef; seviye onay bekliyor |
| NİG-05 | Performans, eşzamanlılık, tarayıcı ve barındırma ölçütleri | Onay bekliyor |
| NİG-06 | Modüler yapı, birim, entegrasyon ve çıktı testleri | Tasarım ilkesi |

Kesinleşmeyen kararlar [açık sorularda](acik-sorular.md) listelenir. Ek listelerinin belediyedeki güncelliği ayrıca doğrulanmalıdır.

## Alan durumu ve kaynak konumu

Envanterde her alan için sıfır tabanlı paragraf indeksi, varsa tablo/satır/hücre indeksi, kısa kişisel veri içermeyen dayanak ve durum bulunur. `dogrulandi` kaynak konumunun saptandığını gösterir; alanın zorunlu olduğunu göstermez. `onay_bekliyor` ve `dogrulanamadi` alanları müşteri kararı olmadan otomatik form alanına dönüştürülmez. 33 numaradaki bazı etiketlerin doldurma sınırı ile 39 numaradaki firma sütununun kişi etiketleri onay bekler. 36 numaradaki şikâyet gövdesi, kaynakta bulunmayan konu/açıklama ayrımı yapılmadan tek serbest metin alanıdır.
