import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { dilekceSemasiniGetir, dilekceleriGetir } from '../api/dilekceler'

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', 'http://localhost:8000')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function yanit(veri: unknown, durum = 200): Response {
  return {
    ok: durum >= 200 && durum < 300,
    status: durum,
    json: async () => veri,
  } as Response
}

const ozet = {
  id: '8',
  kategori: 'Yapım ve denetim',
  konu: 'İş Yeri Teslim',
  kullanilabilir: true,
}

const alan = {
  anahtar: 'mahalle',
  etiket: 'Mahalle',
  veri_turu: 'metin',
  gorunum: 'tek_satir',
  grup: 'taşınmaz',
  sira: 2,
  teknik_zorunlu: true,
  dogrulama: {
    en_cok_karakter: 500,
    bosluk_disi_karakter_gerekli: true,
    ascii_kontrol_karakterleri_yasak: true,
  },
}

test('dilekçe listesi güvenli şekilde alınır', async () => {
  const istek = vi.fn().mockResolvedValue(yanit({ dilekceler: [ozet] }))
  vi.stubGlobal('fetch', istek)
  await expect(dilekceleriGetir()).resolves.toEqual([ozet])
  expect(istek).toHaveBeenCalledWith(
    'http://localhost:8000/api/v1/dilekceler',
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  )
})

test('pilot form şeması tipli olarak alınır', async () => {
  const istek = vi
    .fn()
    .mockResolvedValue(yanit({ ...ozet, sema_surumu: 1, alanlar: [alan] }))
  vi.stubGlobal('fetch', istek)
  await expect(dilekceSemasiniGetir('8')).resolves.toEqual({
    ...ozet,
    sema_surumu: 1,
    alanlar: [alan],
  })
  expect(istek.mock.calls[0][0]).toBe(
    'http://localhost:8000/api/v1/dilekceler/8',
  )
})

test('bilinmeyen dilekçe güvenli HTTP hatasına çevrilir', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(yanit({}, 404)))
  await expect(dilekceSemasiniGetir('9')).rejects.toMatchObject({
    kod: 'http_404',
  })
})

test.each([{}, { dilekceler: [{}] }, { dilekceler: 'yanlış' }])(
  'geçersiz liste yanıtı reddedilir',
  async (veri) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(yanit(veri)))
    await expect(dilekceleriGetir()).rejects.toMatchObject({
      kod: 'beklenmeyen_yanit',
    })
  },
)

test.each([
  { ...ozet, alanlar: [alan] },
  { ...ozet, sema_surumu: 1, alanlar: [{ ...alan, veri_turu: 'sayı' }] },
  { ...ozet, sema_surumu: 1, alanlar: [{ ...alan, dogrulama: {} }] },
])('geçersiz form şeması reddedilir', async (veri) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(yanit(veri)))
  await expect(dilekceSemasiniGetir('8')).rejects.toMatchObject({
    kod: 'beklenmeyen_yanit',
  })
})
