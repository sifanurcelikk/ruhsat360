import { IstemciHatasi, jsonVerisiniGetir } from './istemci'

export type DogrulamaKurali = {
  en_cok_karakter: number
  bosluk_disi_karakter_gerekli: boolean
  ascii_kontrol_karakterleri_yasak: boolean
}

export type AlanSemasi = {
  anahtar: string
  etiket: string
  veri_turu: 'metin'
  gorunum: 'tek_satir' | 'cok_satir'
  grup: string
  sira: number
  teknik_zorunlu: boolean
  dogrulama: DogrulamaKurali
}

export type DilekceOzeti = {
  id: string
  kategori: string
  konu: string
  kullanilabilir: boolean
}

export type DilekceSemasi = DilekceOzeti & {
  sema_surumu: number
  alanlar: AlanSemasi[]
}

function nesneMi(deger: unknown): deger is Record<string, unknown> {
  return typeof deger === 'object' && deger !== null && !Array.isArray(deger)
}

function ozetMi(deger: unknown): deger is DilekceOzeti {
  return (
    nesneMi(deger) &&
    typeof deger.id === 'string' &&
    typeof deger.kategori === 'string' &&
    typeof deger.konu === 'string' &&
    typeof deger.kullanilabilir === 'boolean'
  )
}

function alanMi(deger: unknown): deger is AlanSemasi {
  if (!nesneMi(deger) || !nesneMi(deger.dogrulama)) return false
  const kural = deger.dogrulama
  return (
    typeof deger.anahtar === 'string' &&
    typeof deger.etiket === 'string' &&
    deger.veri_turu === 'metin' &&
    (deger.gorunum === 'tek_satir' || deger.gorunum === 'cok_satir') &&
    typeof deger.grup === 'string' &&
    Number.isSafeInteger(deger.sira) &&
    typeof deger.teknik_zorunlu === 'boolean' &&
    Number.isSafeInteger(kural.en_cok_karakter) &&
    typeof kural.bosluk_disi_karakter_gerekli === 'boolean' &&
    typeof kural.ascii_kontrol_karakterleri_yasak === 'boolean'
  )
}

export async function dilekceleriGetir(
  sinyal?: AbortSignal,
): Promise<DilekceOzeti[]> {
  const veri = await jsonVerisiniGetir('/api/v1/dilekceler', sinyal)
  if (
    !nesneMi(veri) ||
    !Array.isArray(veri.dilekceler) ||
    !veri.dilekceler.every(ozetMi)
  )
    throw new IstemciHatasi('beklenmeyen_yanit')
  return veri.dilekceler
}

export async function dilekceSemasiniGetir(
  dilekceId: string,
  sinyal?: AbortSignal,
): Promise<DilekceSemasi> {
  const veri = await jsonVerisiniGetir(
    `/api/v1/dilekceler/${encodeURIComponent(dilekceId)}`,
    sinyal,
  )
  if (
    !ozetMi(veri) ||
    !('sema_surumu' in veri) ||
    !Number.isSafeInteger(veri.sema_surumu) ||
    !('alanlar' in veri) ||
    !Array.isArray(veri.alanlar) ||
    !veri.alanlar.every(alanMi)
  )
    throw new IstemciHatasi('beklenmeyen_yanit')
  return veri as DilekceSemasi
}
