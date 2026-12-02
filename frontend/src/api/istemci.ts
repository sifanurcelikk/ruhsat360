export type SaglikYaniti = { durum: 'calisiyor' }

type HataKodu =
  | 'yapilandirma'
  | 'ag'
  | 'zaman_asimi'
  | 'http_401'
  | 'http_403'
  | 'http_404'
  | 'http_413'
  | 'http_422'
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
  http_413: 'Gönderilen veri izin verilen boyutu aşıyor.',
  http_422: 'Form verileri sunucu tarafından kabul edilmedi.',
  http_429: 'Çok fazla istek gönderildi. Lütfen daha sonra deneyin.',
  http_500: 'Sunucuda bir hata oluştu. Lütfen daha sonra deneyin.',
  http_503: 'Sunucu şu anda kullanılamıyor. Lütfen daha sonra deneyin.',
  http_diger: 'Sunucu isteği tamamlayamadı.',
  gecersiz_json: 'Sunucudan geçerli bir JSON yanıtı alınamadı.',
  beklenmeyen_yanit: 'Sunucu beklenmeyen bir yanıt verdi.',
}

export class IstemciHatasi extends Error {
  constructor(
    readonly kod: HataKodu,
    readonly alanlar: Array<{ anahtar: string; kod: string }> = [],
  ) {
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
    413: 'http_413',
    422: 'http_422',
    429: 'http_429',
    500: 'http_500',
    503: 'http_503',
  }
  return new IstemciHatasi(kodlar[durum] ?? 'http_diger')
}

async function istekYap<T>(
  yol: string,
  secenekler: RequestInit,
  yanitiIsle: (yanit: Response) => Promise<T>,
  sinyal?: AbortSignal,
): Promise<T> {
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

  const islem = async (): Promise<T> => {
    let yanit: Response
    try {
      yanit = await fetch(`${adres}${yol}`, {
        ...secenekler,
        signal: denetleyici.signal,
      })
    } catch {
      if (zamanAsiminaUgradi) throw new IstemciHatasi('zaman_asimi')
      if (sinyal?.aborted)
        throw new DOMException('İstek iptal edildi.', 'AbortError')
      throw new IstemciHatasi('ag')
    }
    if (!yanit.ok) {
      if (yanit.status === 422) {
        let veri: unknown
        try {
          veri = await yanit.json()
        } catch {
          throw httpHatasiniGetir(422)
        }
        const alanlar: Array<{ anahtar: string; kod: string }> = []
        if (
          typeof veri === 'object' &&
          veri !== null &&
          'kod' in veri &&
          veri.kod === 'dogrulama_hatasi' &&
          'alanlar' in veri &&
          Array.isArray(veri.alanlar)
        ) {
          for (const kayit of veri.alanlar.slice(0, 100)) {
            if (
              typeof kayit === 'object' &&
              kayit !== null &&
              'anahtar' in kayit &&
              'kod' in kayit &&
              typeof kayit.anahtar === 'string' &&
              typeof kayit.kod === 'string'
            )
              alanlar.push({ anahtar: kayit.anahtar, kod: kayit.kod })
          }
        }
        throw new IstemciHatasi('http_422', alanlar)
      }
      throw httpHatasiniGetir(yanit.status)
    }
    return yanitiIsle(yanit)
  }

  try {
    return await Promise.race([islem(), iptalSozu, zamanAsimiSozu])
  } finally {
    if (zamanlayici) clearTimeout(zamanlayici)
    if (iptaliBildir) sinyal?.removeEventListener('abort', iptaliBildir)
  }
}

export async function jsonVerisiniGetir(
  yol: string,
  sinyal?: AbortSignal,
): Promise<unknown> {
  return istekYap(
    yol,
    {},
    async (yanit) => {
      try {
        return (await yanit.json()) as unknown
      } catch {
        throw new IstemciHatasi('gecersiz_json')
      }
    },
    sinyal,
  )
}

export async function belgeYanitiGetir(
  yol: string,
  degerler: Record<string, string>,
  sinyal?: AbortSignal,
): Promise<{ basliklar: Headers; icerik: Blob }> {
  return istekYap(
    yol,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(degerler),
    },
    async (yanit) => {
      try {
        return { basliklar: yanit.headers, icerik: await yanit.blob() }
      } catch {
        throw new IstemciHatasi('beklenmeyen_yanit')
      }
    },
    sinyal,
  )
}

export async function saglikDurumunuGetir(
  sinyal?: AbortSignal,
): Promise<SaglikYaniti> {
  const veri = await jsonVerisiniGetir('/api/v1/saglik', sinyal)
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
