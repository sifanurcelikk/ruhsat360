import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { IstemciHatasi, saglikDurumunuGetir } from '../api/istemci'

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', 'http://localhost:8000')
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function yanit(
  durum: number,
  veri: unknown = { durum: 'calisiyor' },
): Response {
  return {
    ok: durum >= 200 && durum < 300,
    status: durum,
    json: async () => veri,
  } as Response
}

test.each([
  [401, 'http_401'],
  [403, 'http_403'],
  [404, 'http_404'],
  [429, 'http_429'],
  [500, 'http_500'],
  [503, 'http_503'],
  [418, 'http_diger'],
] as const)('HTTP %i güvenli %s hatasına çevrilir', async (durum, kod) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(yanit(durum)))
  await expect(saglikDurumunuGetir()).rejects.toMatchObject({ kod })
})

test.each([null, {}, [], { durum: 'kapali' }, { durum: 1 }])(
  'beklenmeyen yanıt yapısı reddedilir: %j',
  async (veri) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(yanit(200, veri)))
    await expect(saglikDurumunuGetir()).rejects.toMatchObject({
      kod: 'beklenmeyen_yanit',
    })
  },
)

test.each(['bozuk JSON', 'boş yanıt'])(
  '%s güvenli şekilde reddedilir',
  async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => {
          throw new SyntaxError('sunucunun gizli hata ayrıntısı')
        },
      }),
    )
    await expect(saglikDurumunuGetir()).rejects.toMatchObject({
      kod: 'gecersiz_json',
    })
  },
)

test('ağ hatası ham ayrıntı sızdırmaz', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('gizli ayrıntı')))
  await expect(saglikDurumunuGetir()).rejects.toMatchObject({
    kod: 'ag',
    message:
      'Backend bağlantısı kurulamadı. Lütfen adresi ve sunucuyu kontrol edin.',
  })
})

test('askıda kalan istek 10 saniyede zaman aşımına uğrar', async () => {
  vi.useFakeTimers()
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => {})),
  )
  const istek = saglikDurumunuGetir()
  const sonuc = expect(istek).rejects.toMatchObject({ kod: 'zaman_asimi' })
  await vi.advanceTimersByTimeAsync(10_000)
  await sonuc
  expect(vi.getTimerCount()).toBe(0)
})

test('dış iptal zaman aşımı olarak raporlanmaz', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => {})),
  )
  const denetleyici = new AbortController()
  const istek = saglikDurumunuGetir(denetleyici.signal)
  const sonuc = expect(istek).rejects.toMatchObject({ name: 'AbortError' })
  denetleyici.abort()
  await sonuc
})

test('zaman aşımı ortam değişkeninden okunur', async () => {
  vi.useFakeTimers()
  vi.stubEnv('VITE_API_ZAMAN_ASIMI_MS', '25')
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => {})),
  )
  const istek = saglikDurumunuGetir()
  const sonuc = expect(istek).rejects.toMatchObject({ kod: 'zaman_asimi' })
  await vi.advanceTimersByTimeAsync(25)
  await sonuc
})

test('geçersiz ortam ayarı istek yapılmadan reddedilir', async () => {
  vi.stubEnv('VITE_API_ZAMAN_ASIMI_MS', '0')
  const istek = vi.fn()
  vi.stubGlobal('fetch', istek)
  await expect(saglikDurumunuGetir()).rejects.toBeInstanceOf(IstemciHatasi)
  expect(istek).not.toHaveBeenCalled()
})
