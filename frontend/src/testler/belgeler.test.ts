import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { belgeOlusturVeIndir } from '../api/belgeler'

const tur =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const belge = new Blob([new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2])], {
  type: tur,
})
Object.defineProperty(belge, 'slice', {
  value: () => ({
    arrayBuffer: async () => new Uint8Array([0x50, 0x4b, 0x03, 0x04]).buffer,
  }),
})

function yanit(
  durum = 200,
  icerik: Blob = belge,
  mime = tur,
  dosyaAdi = 'dilekce-8.docx',
): Response {
  return {
    ok: durum >= 200 && durum < 300,
    status: durum,
    headers: new Headers({
      'Content-Type': mime,
      'Content-Disposition': `attachment; filename="${dosyaAdi}"`,
    }),
    blob: async () => icerik,
    json: async () => ({
      kod: 'dogrulama_hatasi',
      alanlar: [{ anahtar: 'mahalle', kod: 'bos' }],
    }),
  } as Response
}

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', 'http://localhost:8000')
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: vi.fn().mockReturnValue('blob:yerel'),
      revokeObjectURL: vi.fn(),
    }),
  )
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

test('geçerli DOCX güvenli adla indirilir ve geçici URL temizlenir', async () => {
  vi.useFakeTimers()
  const istek = vi.fn().mockResolvedValue(yanit())
  vi.stubGlobal('fetch', istek)
  const sonuc = belgeOlusturVeIndir('8', { mahalle: 'Kurgusal Mahalle' })
  await expect(sonuc).resolves.toBe('dilekce-8.docx')
  expect(istek).toHaveBeenCalledWith(
    'http://localhost:8000/api/v1/dilekceler/8/olustur',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ mahalle: 'Kurgusal Mahalle' }),
    }),
  )
  expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledOnce()
  expect(document.querySelector('a[download]')).toBeNull()
  await vi.advanceTimersByTimeAsync(1000)
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:yerel')
})

test.each([
  [yanit(200, belge, 'text/html'), 'yanlış MIME'],
  [yanit(200, belge, tur, '../kotu.docx'), 'güvensiz ad'],
  [yanit(200, new Blob(['hata']), tur), 'bozuk DOCX'],
])('%s yanıtı indirmeden reddedilir: %s', async (cevap) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(cevap))
  await expect(belgeOlusturVeIndir('8', {})).rejects.toMatchObject({
    kod: 'beklenmeyen_yanit',
  })
  expect(URL.createObjectURL).not.toHaveBeenCalled()
})

test.each([
  [404, 'http_404'],
  [413, 'http_413'],
  [503, 'http_503'],
] as const)('HTTP %i güvenli %s hatası olur', async (durum, kod) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(yanit(durum)))
  await expect(belgeOlusturVeIndir('8', {})).rejects.toMatchObject({ kod })
})

test('422 alan kodları ham sunucu mesajı taşımadan alınır', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(yanit(422)))
  await expect(belgeOlusturVeIndir('8', {})).rejects.toMatchObject({
    kod: 'http_422',
    alanlar: [{ anahtar: 'mahalle', kod: 'bos' }],
  })
})

test('ağ hatası ve zaman aşımı güvenli şekilde yönetilir', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockRejectedValueOnce(new Error('gizli'))
      .mockImplementation(() => new Promise(() => {})),
  )
  await expect(belgeOlusturVeIndir('8', {})).rejects.toMatchObject({
    kod: 'ag',
  })
  vi.useFakeTimers()
  const sonuc = expect(belgeOlusturVeIndir('8', {})).rejects.toMatchObject({
    kod: 'zaman_asimi',
  })
  await vi.advanceTimersByTimeAsync(10_000)
  await sonuc
})

test('iptal edilen yanıt indirilmez', async () => {
  const denetleyici = new AbortController()
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => {})),
  )
  const sonuc = expect(
    belgeOlusturVeIndir('8', {}, denetleyici.signal),
  ).rejects.toMatchObject({ name: 'AbortError' })
  denetleyici.abort()
  await sonuc
  expect(URL.createObjectURL).not.toHaveBeenCalled()
})
