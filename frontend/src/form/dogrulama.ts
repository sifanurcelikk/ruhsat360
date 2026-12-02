import type { AlanSemasi } from '../api/dilekceler'

export type AlanHatalari = Record<string, string>

const BOSLUK_KARAKTERLERI = new Set([
  ...' \t\n\v\f\r\u0085\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff',
])

export function alanHatasiniGetir(
  alan: AlanSemasi,
  deger: string,
): string | null {
  if (!deger)
    return alan.teknik_zorunlu
      ? 'Bu alan belge oluşturmak için gereklidir.'
      : null
  if ([...deger].length > alan.dogrulama.en_cok_karakter)
    return `En fazla ${alan.dogrulama.en_cok_karakter} karakter girilebilir.`
  if (
    alan.dogrulama.ascii_kontrol_karakterleri_yasak &&
    (deger.includes('\n') || deger.includes('\r'))
  )
    return 'Elle girilen satır sonları kullanılamaz. Adresi tek paragraf olarak yazın; metin kutuda kendiliğinden alt satıra geçer.'
  if (
    alan.dogrulama.ascii_kontrol_karakterleri_yasak &&
    [...deger].some((karakter) => {
      const kod = karakter.codePointAt(0) ?? 0
      return kod < 32 || kod === 127
    })
  )
    return 'Kontrol karakterleri kullanılamaz.'
  if (
    alan.dogrulama.bosluk_disi_karakter_gerekli &&
    [...deger].every((karakter) => BOSLUK_KARAKTERLERI.has(karakter))
  )
    return 'Yalnızca boşluk içeren bir değer kullanılamaz.'
  return null
}

export function formHatalariniGetir(
  alanlar: AlanSemasi[],
  degerler: Record<string, string>,
): AlanHatalari {
  const hatalar: AlanHatalari = {}
  for (const alan of alanlar) {
    const hata = alanHatasiniGetir(alan, degerler[alan.anahtar] ?? '')
    if (hata) hatalar[alan.anahtar] = hata
  }
  return hatalar
}

const sunucuHataMesajlari: Record<string, string> = {
  gerekli: 'Bu alan belge oluşturmak için gereklidir.',
  bos: 'Yalnızca boşluk içeren bir değer kullanılamaz.',
  uzun: 'Girilen değer izin verilen teknik karakter sınırını aşıyor.',
  kontrol_karakteri: 'Kontrol karakterleri kullanılamaz.',
  gecersiz: 'Geçerli bir metin değeri girin.',
}

export function sunucuAlanHatalariniEsle(
  yanit: unknown,
  alanlar: AlanSemasi[],
): AlanHatalari {
  const hatalar: AlanHatalari = {}
  if (
    typeof yanit !== 'object' ||
    yanit === null ||
    !('kod' in yanit) ||
    yanit.kod !== 'dogrulama_hatasi' ||
    !('alanlar' in yanit) ||
    !Array.isArray(yanit.alanlar)
  )
    return hatalar
  const anahtarlar = new Set(alanlar.map((alan) => alan.anahtar))
  for (const kayit of yanit.alanlar) {
    if (
      typeof kayit !== 'object' ||
      kayit === null ||
      !('anahtar' in kayit) ||
      !('kod' in kayit) ||
      typeof kayit.anahtar !== 'string' ||
      typeof kayit.kod !== 'string'
    )
      continue
    if (
      anahtarlar.has(kayit.anahtar) &&
      Object.hasOwn(sunucuHataMesajlari, kayit.kod)
    )
      hatalar[kayit.anahtar] = sunucuHataMesajlari[kayit.kod]
  }
  return hatalar
}

export function ilkHataliAlanaOdaklan(
  alanlar: AlanSemasi[],
  hatalar: AlanHatalari,
  kok: ParentNode,
): void {
  const ilkAlan = [...alanlar]
    .sort((a, b) => a.sira - b.sira)
    .find((alan) => hatalar[alan.anahtar])
  if (!ilkAlan) return
  const hedef = [
    ...kok.querySelectorAll<HTMLElement>('[data-alan-anahtari]'),
  ].find((eleman) => eleman.dataset.alanAnahtari === ilkAlan.anahtar)
  hedef?.focus()
}
