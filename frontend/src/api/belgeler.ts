import { belgeYanitiGetir, IstemciHatasi } from './istemci'

const DOCX_TURU =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

function dosyaAdiniGetir(baslik: string | null): string {
  const eslesme = /^attachment;\s*filename="([A-Za-z0-9_-]+\.docx)"$/i.exec(
    baslik ?? '',
  )
  if (!eslesme) throw new IstemciHatasi('beklenmeyen_yanit')
  return eslesme[1]
}

function iptaliDenetle(sinyal?: AbortSignal): void {
  if (sinyal?.aborted)
    throw new DOMException('İstek iptal edildi.', 'AbortError')
}

export async function belgeOlusturVeIndir(
  dilekceId: string,
  degerler: Record<string, string>,
  sinyal?: AbortSignal,
): Promise<string> {
  const { basliklar, icerik } = await belgeYanitiGetir(
    `/api/v1/dilekceler/${encodeURIComponent(dilekceId)}/olustur`,
    degerler,
    sinyal,
  )
  iptaliDenetle(sinyal)
  if (
    basliklar.get('Content-Type')?.split(';')[0].trim().toLowerCase() !==
      DOCX_TURU ||
    icerik.size < 4
  )
    throw new IstemciHatasi('beklenmeyen_yanit')
  const dosyaAdi = dosyaAdiniGetir(basliklar.get('Content-Disposition'))
  let imza: Uint8Array
  try {
    imza = new Uint8Array(await icerik.slice(0, 4).arrayBuffer())
  } catch {
    throw new IstemciHatasi('beklenmeyen_yanit')
  }
  iptaliDenetle(sinyal)
  if (
    imza[0] !== 0x50 ||
    imza[1] !== 0x4b ||
    imza[2] !== 0x03 ||
    imza[3] !== 0x04
  )
    throw new IstemciHatasi('beklenmeyen_yanit')

  const adres = URL.createObjectURL(icerik)
  const baglanti = document.createElement('a')
  baglanti.href = adres
  baglanti.download = dosyaAdi
  baglanti.hidden = true
  document.body.append(baglanti)
  try {
    baglanti.click()
  } finally {
    baglanti.remove()
    window.setTimeout(() => URL.revokeObjectURL(adres), 1000)
  }
  return dosyaAdi
}
