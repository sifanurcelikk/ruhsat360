export type SaglikYaniti = { durum: 'calisiyor' }

type HataKodu =
  | 'yapilandirma'
  | 'ag'
  | 'zaman_asimi'
  | 'http_401'
  | 'http_403'
  | 'http_404'
  | 'http_429'
  | 'http_500'
  | 'http_503'
  | 'http_diger'
  | 'gecersiz_json'
  | 'beklenmeyen_yanit'

const hataMesajlari: Record<HataKodu, string> = {
  yapilandirma: 'API adresi veya zaman aşımı yapılandırması geçersiz.',
  ag: 'Backend bağlantısı kurulamadı. Lütfen adresi ve sunucuyu kontrol edin.',
  zaman_asimi: 'Bağlantı zaman aşımına uğradı. Lütfen yeniden deneyin.',
  http_401: 'İstek için kimlik doğrulaması gerekiyor.',
  http_403: 'Bu isteğe erişim izni verilmedi.',
  http_404: 'İstenen API adresi bulunamadı.',
  http_429: 'Çok fazla istek gönderildi. Lütfen daha sonra deneyin.',
  http_500: 'Sunucuda bir hata oluştu. Lütfen daha sonra deneyin.',
  http_503: 'Sunucu şu anda kullanılamıyor. Lütfen daha sonra deneyin.',
  http_diger: 'Sunucu isteği tamamlayamadı.',
  gecersiz_json: 'Sunucudan geçerli bir JSON yanıtı alınamadı.',
  beklenmeyen_yanit: 'Sunucu beklenmeyen bir yanıt verdi.',
}

export class IstemciHatasi extends Error {
  constructor(readonly kod: HataKodu) {
    super(hataMesajlari[kod])
    this.name = 'IstemciHatasi'
  }
}

function apiAdresiniGetir(): string {
  const adres = import.meta.env.VITE_API_URL
  if (!adres) throw new IstemciHatasi('yapilandirma')
  return adres.replace(/\/$/, '')
}

function zamanAsiminiGetir(): number {
  const ayar = import.meta.env.VITE_API_ZAMAN_ASIMI_MS
  if (!ayar) return 10_000
  const sure = Number(ayar)
  if (!Number.isSafeInteger(sure) || sure <= 0)
    throw new IstemciHatasi('yapilandirma')
  return sure
}

function httpHatasiniGetir(durum: number): IstemciHatasi {
  const kodlar: Record<number, HataKodu> = {
    401: 'http_401',
    403: 'http_403',
    404: 'http_404',
    429: 'http_429',
    500: 'http_500',
    503: 'http_503',
  }
  return new IstemciHatasi(kodlar[durum] ?? 'http_diger')
}

export async function saglikDurumunuGetir(
  sinyal?: AbortSignal,
): Promise<SaglikYaniti> {
  if (sinyal?.aborted)
    throw new DOMException('İstek iptal edildi.', 'AbortError')
  const adres = apiAdresiniGetir()
  const sure = zamanAsiminiGetir()
  const denetleyici = new AbortController()
  let zamanAsiminaUgradi = false
  let zamanlayici: ReturnType<typeof setTimeout> | undefined
  let iptaliBildir: (() => void) | undefined

  const iptalSozu = new Promise<never>((_tamamla, reddet) => {
    iptaliBildir = () => {
      denetleyici.abort()
      reddet(new DOMException('İstek iptal edildi.', 'AbortError'))
    }
    sinyal?.addEventListener('abort', iptaliBildir, { once: true })
  })
  const zamanAsimiSozu = new Promise<never>((_tamamla, reddet) => {
    zamanlayici = setTimeout(() => {
      zamanAsiminaUgradi = true
      denetleyici.abort()
      reddet(new IstemciHatasi('zaman_asimi'))
    }, sure)
  })

  const islem = async (): Promise<SaglikYaniti> => {
    let yanit: Response
    try {
      yanit = await fetch(`${adres}/api/v1/saglik`, {
        signal: denetleyici.signal,
      })
    } catch {
      if (zamanAsiminaUgradi) throw new IstemciHatasi('zaman_asimi')
      if (sinyal?.aborted)
        throw new DOMException('İstek iptal edildi.', 'AbortError')
      throw new IstemciHatasi('ag')
    }
    if (!yanit.ok) throw httpHatasiniGetir(yanit.status)
    let veri: unknown
    try {
      veri = await yanit.json()
    } catch {
      if (zamanAsiminaUgradi) throw new IstemciHatasi('zaman_asimi')
      if (sinyal?.aborted)
        throw new DOMException('İstek iptal edildi.', 'AbortError')
      throw new IstemciHatasi('gecersiz_json')
    }
    if (
      typeof veri !== 'object' ||
      veri === null ||
      Array.isArray(veri) ||
      !('durum' in veri) ||
      veri.durum !== 'calisiyor'
    ) {
      throw new IstemciHatasi('beklenmeyen_yanit')
    }
    return { durum: 'calisiyor' }
  }

  try {
    return await Promise.race([islem(), iptalSozu, zamanAsimiSozu])
  } finally {
    if (zamanlayici) clearTimeout(zamanlayici)
    if (iptaliBildir) sinyal?.removeEventListener('abort', iptaliBildir)
  }
}
