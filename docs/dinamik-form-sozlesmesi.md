# Faz 4 — Dinamik form ve belge indirme sözleşmesi

## Kapsam ve karar

Yalnız 8 numaralı İş Yeri Teslim dilekçesi kullanılabilir. Liste ve şema, veritabanı veya kaynak Word dosyasını çalışma anında okumaz. Pilotun alan anahtarları, etiketleri, grupları ve sıraları `IsYeriTeslimVerisi` Pydantic alanlarında tek yerde tanımlanır. Teknik zorunluluk, alanın Pydantic modelinde gerekli olmasıdır: API yalnız tüm alanları doldurulmuş DOCX üretir. Bu, müşterinin form alanlarını iş kuralı olarak zorunlu ilan ettiği anlamına gelmez.

Tarih, T.C. kimlik no ve GSM dâhil tüm değerler `metin` türündedir. Takvim, kimlik numarası veya telefon biçimi doğrulaması eklenmedi. Teknik doğrulama boş metni, 500 Unicode kod noktasını aşan değeri, ASCII 0–31 ile 127 kontrol karakterlerini ve yalnızca aşağıdaki boşluk karakterlerinden oluşan metni reddeder. Kontrol karakteri denetimi boşluk denetiminden önce gelir. Python ve JavaScript aynı açık kümeyi kullanır: U+0020, U+0009–000D, U+0085, U+00A0, U+1680, U+2000–200A, U+2028–2029, U+202F, U+205F, U+3000 ve U+FEFF. U+0009–000D ayrıca yasak kontrol karakteridir. Uzunluk Unicode kod noktası sayısıdır; örneğin bir emoji tek karakter sayılır. Değerler otomatik düzeltilmez. Aşırı uzun girdilerin görsel kabulü ve alan uzunlukları [S-22](acik-sorular.md) kapsamında açık kalır.

## Endpoint'ler

| Yöntem | Yol | Sonuç |
|---|---|---|
| GET | `/api/v1/dilekceler` | Yalnız kullanılabilir pilotun özeti |
| GET | `/api/v1/dilekceler/8` | Pilot form şeması, sürüm 1 ve 12 alan |
| POST | `/api/v1/dilekceler/8/olustur` | Mevcut DOCX indirme davranışı |

Desteklenmeyen veya bilinmeyen kimlikler GET ve POST için güvenli 404 alır. Hatalar merkezi `kod` ve Türkçe `mesaj` sözleşmesini kullanır; kişisel alan değerleri yanıtlara ve uygulama günlüklerine yazılmaz.

POST, geçerli boyuttaki gövdeyi ayrıştırmadan önce dilekçe kimliğini katalogda doğrular. Sonra o kimliğe kayıtlı `TeknikMetinModeli` alt sınıfıyla doğrular ve aynı kimliği belge motoruna iletir. OpenAPI POST gövdesi, katalogdaki kullanılabilir model şemalarını ve kimlik eşleşmesini gösterir. Şu anda yalnız pilot 8 kayıtlıdır; testte kullanılan sentetik ikinci model uygulama kataloğuna eklenmez.

Liste yanıtı:

```json
{
  "dilekceler": [
    {"id": "8", "kategori": "Yapım ve denetim", "konu": "İş Yeri Teslim", "kullanilabilir": true}
  ]
}
```

Şema yanıtında her alanın `anahtar`, Türkçe `etiket`, `veri_turu`, `gorunum`, `grup`, `sira`, `teknik_zorunlu` ve `dogrulama` bilgisi bulunur. `gorunum` tek satır veya çok satır metin kontrolünü seçer; pilot 8'de yalnız iletişim adresi `cok_satir` kullanır. Örnek alan:

```json
{
  "anahtar": "mahalle",
  "etiket": "Mahalle",
  "veri_turu": "metin",
  "gorunum": "tek_satir",
  "grup": "taşınmaz",
  "sira": 2,
  "teknik_zorunlu": true,
  "dogrulama": {
    "en_cok_karakter": 500,
    "bosluk_disi_karakter_gerekli": true,
    "ascii_kontrol_karakterleri_yasak": true
  }
}
```

Şema üst düzeyinde `id`, `kategori`, `konu`, `kullanilabilir`, `sema_surumu` ve `alanlar` vardır. Alanların sırası 1–12'dir: başvuru tarihi; mahalle, cadde, sokak, pafta, ada, parsel; başvuran T.C. kimlik no, belediye sicil no, ad soyad; GSM ve iletişim adresi. Gruplar sırasıyla `başvuru`, `taşınmaz`, `başvuran` ve `iletişim`dir.

## İstemci ve genişleme

Frontend `dilekceleriGetir` ve `dilekceSemasiniGetir` işlevleriyle veriyi alır, yanıt yapısını çalışma anında denetler ve mevcut zaman aşımı, iptal ve güvenli hata davranışını paylaşır. Alanlar şemadan üretilir; teknik doğrulama aynı şema kurallarından türetilir. Hatalar alan ilk kez kullanıldıktan sonra gösterilir. Adres çok satırlı kontrolde görsel olarak sarılır; açık satır sonu mevcut backend XML güvenlik kuralı gereği reddedilir. Değerler kalıcı saklanmaz.

Backend 422 yanıtı güvenli genel `kod` ve `mesaj` alanlarını korur. Tanınan pilot alanlarında ayrıca yalnız `anahtar` ve `kod` çiftlerinden oluşan `alanlar` dizisi döner. Kodlar `gerekli`, `bos`, `uzun`, `kontrol_karakteri` ve `gecersiz` değerleridir; Pydantic ayrıntısı ve kullanıcı girdisi döndürülmez. Genel istek hatalarında `alanlar` bulunmaz. Örnek: `{"kod":"dogrulama_hatasi","mesaj":"İstek verileri geçersiz.","alanlar":[{"anahtar":"mahalle","kod":"bos"}]}`.

Frontend gönderim öncesi tüm alanları şemaya göre doğrular ve ilk hatalı alanı odaklar. 422 alan kodları güvenli Türkçe mesajlara eşlenir; bilinmeyen alan ve kodlar ile ham sunucu mesajları gösterilmez. `POST /api/v1/dilekceler/{id}/olustur` başarılı olduğunda DOCX MIME türü, `Content-Disposition` dosya adı ve ZIP başlangıcı denetlenir. İzinli CORS kökenlerine yalnız `Content-Disposition` yanıt başlığı açılır. Form verisi başarı ve hatada React durumunda kalır; indirme için geçici Blob URL temizlenir. Teknik 500 karakter sınırı belge yerleşimi için müşteri onaylı uzunluk sınırı değildir; [S-22](acik-sorular.md) açıktır.

Yeni bir dilekçe eklenirken envanterde doğrulanmış alanlar için belgeye özel Pydantic model, katalog kaydı, şablon eşlemesi ve sentetik doğrulama gerekir. Pilotun alanları diğer 47 dilekçeye otomatik taşınmaz. Bu genişleme Faz 4 kapsamı dışındadır.

## Faz 4.6 arayüz kabulü

Liste ve form 375, 768, 1024 ve 1440 piksel tarayıcı genişliklerinde yatay taşma olmadan görüntülenir. Mobilde navigasyon üst satıra, form alanları tek sütuna geçer. Klavye odağı görünür; alan hataları ilgili kontrolle ilişkilendirilir, yüklenme ve indirme bildirimleri ekran okuyucuya duyurulur. Başarılı indirme yeşil onay simgesi ve açık metinle gösterilir. Formdaki değerler yalnız geçici React durumunda tutulur.

Pilot 8 kaynak Word belgesinin OOXML metninde `Belediye Sicil No: :` çift iki noktası zaten bulunur. Sabit kaynak metin ve üretilen belge metni bu aşamada değiştirilmemiştir. Tarih, T.C. kimlik numarası, GSM ve belediye sicil numarası için müşteri onayı olmayan biçim kuralı eklenmez. Aşırı uzun alan değerlerine ilişkin [S-22](acik-sorular.md) açık kalır.
