import { expect, test } from 'vitest'
import type { AlanSemasi } from '../api/dilekceler'
import {
  alanHatasiniGetir,
  formHatalariniGetir,
  ilkHataliAlanaOdaklan,
  sunucuAlanHatalariniEsle,
} from '../form/dogrulama'

const alan: AlanSemasi = {
  anahtar: 'deneme',
  etiket: 'Deneme',
  veri_turu: 'metin',
  gorunum: 'tek_satir',
  grup: 'başvuru',
  sira: 1,
  teknik_zorunlu: true,
  dogrulama: {
    en_cok_karakter: 3,
    bosluk_disi_karakter_gerekli: true,
    ascii_kontrol_karakterleri_yasak: true,
  },
}

test('boş, boşluk, karakter sınırı ve kontrol karakterleri şema kuralıyla denetlenir', () => {
  expect(alanHatasiniGetir(alan, '')).toMatch(/gereklidir/)
  expect(alanHatasiniGetir(alan, '   ')).toMatch(/boşluk/)
  expect(alanHatasiniGetir(alan, 'abcd')).toMatch(/3 karakter/)
  expect(alanHatasiniGetir(alan, 'a\nb')).toMatch(/satır sonları/)
  expect(alanHatasiniGetir(alan, 'a\u007fb')).toMatch(/Kontrol karakterleri/)
  expect(alanHatasiniGetir(alan, 'ğüş')).toBeNull()
  expect(alanHatasiniGetir(alan, '😀😀😀')).toBeNull()
  expect(alanHatasiniGetir(alan, '😀😀😀😀')).toMatch(/3 karakter/)
})

test.each([
  [' ', /boşluk/],
  ['\ufeff', /boşluk/],
  ['\u0085', /boşluk/],
  ['\u00a0', /boşluk/],
  ['\u2003\u3000', /boşluk/],
  ['\n', /satır sonları/],
  ['\t', /Kontrol karakterleri/],
  ['\x7f', /Kontrol karakterleri/],
])('ortak Unicode kuralı %j için uygulanır', (deger, mesaj) => {
  expect(alanHatasiniGetir(alan, deger)).toMatch(mesaj)
})

test('Unicode kod noktası uzunluğu backend ile eşleşir', () => {
  const uzunAlan = {
    ...alan,
    dogrulama: { ...alan.dogrulama, en_cok_karakter: 500 },
  }
  expect(alanHatasiniGetir(uzunAlan, '😀'.repeat(500))).toBeNull()
  expect(alanHatasiniGetir(uzunAlan, '😀'.repeat(501))).toMatch(/500 karakter/)
})

test('genel geçerlilik tüm alanlardan hesaplanır', () => {
  expect(formHatalariniGetir([alan], {})).toHaveProperty('deneme')
  expect(formHatalariniGetir([alan], { deneme: 'abc' })).toEqual({})
})

test('sunucu hata anahtarları ve kodları güvenli mesajlara eşlenir; ham ayrıntılar yansıtılmaz', () => {
  expect(
    sunucuAlanHatalariniEsle(
      {
        kod: 'dogrulama_hatasi',
        alanlar: [
          { anahtar: 'deneme', kod: 'uzun', mesaj: 'gizli yol /tmp/secret' },
          { anahtar: 'bilinmeyen', kod: 'gerekli' },
          { anahtar: 'deneme', kod: 'bilinmeyen', mesaj: 'stack trace' },
        ],
      },
      [alan],
    ),
  ).toEqual({
    deneme: 'Girilen değer izin verilen teknik karakter sınırını aşıyor.',
  })
  expect(
    sunucuAlanHatalariniEsle({ kod: 'dogrulama_hatasi', mesaj: 'Genel hata' }, [
      alan,
    ]),
  ).toEqual({})
})

test('ilk hatalı alan şema sırasıyla odaklanır', () => {
  const kok = document.createElement('div')
  const ilk = document.createElement('input')
  ilk.dataset.alanAnahtari = 'deneme'
  kok.append(ilk)
  document.body.append(kok)
  ilkHataliAlanaOdaklan([alan], { deneme: 'Hata' }, kok)
  expect(document.activeElement).toBe(ilk)
  kok.remove()
})
