# Faz 3 — Pilot belge motoru

## Pilot ve kaynak

Envanter kimliği `8`, kaynak belge `8 - İş Yeri Teslim Dilekçesi.docx` (dosya adının Unicode birleşimi depoda farklı görünebilir). Envanterdeki 12 alanın tamamı `dogrulandi` durumundadır; kayıtlı belirsizlik veya koşullu malik bloğu yoktur. Kaynak SHA-256 özeti `624f101290ec8b1243e28141553a6c47c10b5f99acb5a2d8f270651d1ed314f7` değeridir. Bu özet, dosya içeriğini yayımlamadan bütünlük karşılaştırması içindir.

Alanlar: `basvuru_tarihi`, `mahalle`, `cadde`, `sokak`, `basvuran_tc_kimlik_no`, `basvuran_ad_soyad`, `gsm`, `iletisim_adresi`, `pafta`, `ada`, `parsel`, `belediye_sicil_no`. Alan adları envanterle aynıdır. Tür, kimlik/telefon biçimi, takvim biçimi ve genel zorunluluk kuralları müşteri onayı bekler. API yalnız tam doldurulmuş çıktı üretir; eksik değerle değişken bırakmamak için 422 döner. Bu, form alanlarının müşteri açısından zorunlu olduğu kararı değildir.

## Şablon ve servis

Orijinal kaynak değiştirilmez. Proje kökünden `backend/.venv312/bin/python backend/araclar/pilot_sablon_hazirla.py` çalıştırılarak yerel `backend/sablonlar/8.docx` ve `8-uzun.docx` kopyaları hazırlanır; çıktılar Git dışında tutulur. Hazırlama aracı kaynak SHA-256 ve envanter anahtarlarını denetler. Doğrulanan boşluklar run düzeyinde `{{ alan_adi }}` değişkenine çevrilir; paragrafın tamamı yeniden kurulmaz. Başvuran bilgilerindeki ayırıcı sekmeler satır sonuna çevrilir ve ilk satırın ek girintisi sıfırlanır; paragrafın sol girintisi korunur. Kaynaktaki GSM ve adres satırı, yalnız şablon kopyalarında kenarlıksız iki hücreli tabloya çevrilir. Kaynaktaki 3,5 inçlik adres başlangıcı için sol hücre 3,5, kullanılabilir 6,3 inçin kalanı olan sağ hücre 2,8 inçtir. Hücre iç boşlukları sıfırdır; run biçimleri kopyalanır. Uzun adres kopyasında ekler ile iletişim başlığı arasındaki üç boş paragraf kaldırılır; imza ile ekler arasındaki boşluk korunur. Sabit metin, ekler ve imza etiketi kaynakta olduğu gibi bırakılır. Şablon değişiklikleri kaynak SHA-256, envanter anahtarları ve çıktı karşılaştırmasıyla denetlenir. Gerçek şablonun dağıtımı, erişimi ve güncellenmesi ayrı operasyonel süreç gerektirir; bu depoda gerçek şablon yoktur.

`uygulama.belge.model` girdi yapısını doğrular. Tam doldurulmuş çıktı için 12 alan API isteğinde bulunmalıdır; bu müşteri tarafından onaylanmış iş zorunluluğu değildir. Teknik güvenlik için boş metin, 500 karakteri aşan değer ve XML açısından sorunlu kontrol karakterleri reddedilir; alanlara iş anlamında biçim kuralı atanmaz. `uygulama.belge.servis` yalnız kayıtlı kimlikten şablon seçer, değişken kümesini doğrular ve her istek için yeni Docxtpl nesnesi kullanır. Çıktı `BytesIO` ile üretilir; kalıcı sunucu kaydı yoktur. Kullanıcı yolu işlenmez. Değerler XML için otomatik kaçışla işlenir; değer içindeki şablon komutu ikinci kez yorumlanmaz. Bozuk şablon XML'i güvenli 503 yanıtı üretir.

İstek gövdesi JSON ayrıştırılmadan önce sınırlandırılır. Varsayılan 32768 bayt, 12 alanın her birinin teknik 500 karakter üst sınırda dört baytlık UTF-8 içerik taşıması halinde yaklaşık 24000 bayta ve JSON yapısına yer bırakır. `RUHSAT_EN_COK_ISTEK_BAYTI` ile 1–1048576 bayt arasında ayarlanabilir. Bildirilen uzunluk, bildirilmeyen ve parçalı gelen gövde denetlenir; sınır aşımı 413, hatalı `Content-Length` 400 döner. Gövde loglanmaz.

## API kullanımı

`POST /api/v1/dilekceler/8/olustur` JSON kabul eder ve DOCX MIME türüyle indirme yanıtı döner. Önbellek başlığı `no-store, private` değerindedir. Yanıt dosya adı `dilekce-8.docx` olur. Bilinmeyen kimlik 404, eksik/geçersiz veri 422, eksik/bozuk şablon 503 döner. Hatalar merkezi güvenli Türkçe sözleşmeye uyar.

Swagger `/docs` üzerinden tamamen sentetik örnek:

```json
{
  "basvuru_tarihi": "Örnek tarih",
  "mahalle": "Örnek Mahalle",
  "cadde": "Örnek Cadde",
  "sokak": "Örnek Sokak",
  "basvuran_tc_kimlik_no": "Sentetik kimlik",
  "basvuran_ad_soyad": "Örnek Kişi",
  "gsm": "Sentetik iletişim",
  "iletisim_adresi": "Örnek adres",
  "pafta": "Örnek pafta",
  "ada": "Örnek ada",
  "parsel": "Örnek parsel",
  "belediye_sicil_no": "Örnek sicil"
}
```

Swagger yanıtındaki DOCX indirilebilir. Yerel sentetik inceleme çıktısı `yerel-ciktilar/pilot-8-sentetik.docx` yolundadır; Git dışındadır.

## Yeni dilekçe ekleme sınırı ve kalite

Yeni belge için önce envanter konumları ve belirsizlikleri gözden geçirilir; yalnız doğrulanmış boşluklardan Git dışı kopya hazırlanır. Şablon anahtarları belgeye özel modelle eşlenir, kayıtlı kimliğe bağlanır, sentetik veriyle çıktı ve görsel Word incelemesi yapılır. Diğer 47 belge bu fazda eklenmez.

Kaynakta 16 paragraf ve 0 tablo, normal çıktıda 15 paragraf ve 1 tablo, uzun çıktıda 12 paragraf ve 1 tablo vardır; bölüm ve sayfa ayarları aynıdır. `pilot-8-kabul-normal.docx` ve `pilot-8-kabul-uzun.docx` Microsoft Word'de görsel olarak onaylandı: ikisi de tek sayfa, adres kendi sütununda, imza alanı boş ve alt bilgiyle çakışma yok. OOXML tablo yapısı da doğrulandı. OOXML eşleşmesi tek başına sayfa düzeni kanıtı değildir. Kaynak metindeki tarih kalıbı değiştirilmez; otomatik tarih veya değer üretilmez. Testlerde yalnız sentetik DOCX şablonu ve sentetik kişi bilgileri kullanılır. Starlette/httpx deprecation ve bağımlılık hash uyarıları takip edilir.

Adres 70 karakteri aştığında servis pilotun dar yerleşim kopyasını seçer. Bu eşik değer reddetmez veya kesmez; yalnız şablon seçimine yarayan teknik bir kestirimdir. Normal ve 149 karakter adresli gerçekçi uzun örnekler birer sayfa olarak kabul edildi; uzun adreste sağ hücre alt bilgiyle çakışmaz. Aşırı uzun girdilerde sayfa taşması mümkündür. OOXML sayfa sayısını kesinleştirmez. Kabul edilen alan uzunlukları ve aşırı uzun veri için tek sayfa şartı [S-22](acik-sorular.md) kapsamında müşteri onayı bekler.
