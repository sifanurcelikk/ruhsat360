import { StrictMode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { BaslangicEkrani } from '../bilesenler/BaslangicEkrani'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

test('başlık, yükleniyor ve başarılı bağlantı durumları görünür', async () => {
  vi.stubEnv('VITE_API_URL', 'http://localhost:8000')
  let yanitiTamamla!: (yanit: Response) => void
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise<Response>((tamamla) => {
          yanitiTamamla = tamamla
        }),
    ),
  )
  render(<BaslangicEkrani />)
  expect(screen.getByRole('heading', { name: 'Ruhsat360' })).toBeInTheDocument()
  expect(screen.getByText('Bağlantı kontrol ediliyor…')).toBeInTheDocument()
  yanitiTamamla({
    ok: true,
    json: async () => ({ durum: 'calisiyor' }),
  } as Response)
  expect(await screen.findByText('Bağlantı başarılı.')).toBeInTheDocument()
  expect(fetch).toHaveBeenCalledWith(
    'http://localhost:8000/api/v1/saglik',
    expect.any(Object),
  )
})

test('erişilemeyen backend için Türkçe hata gösterilir', async () => {
  vi.stubEnv('VITE_API_URL', 'http://localhost:8000')
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Load failed')))
  render(<BaslangicEkrani />)
  expect(
    await screen.findByText(
      'Backend bağlantısı kurulamadı. Lütfen adresi ve sunucuyu kontrol edin.',
    ),
  ).toBeInTheDocument()
})

test('API adresi yoksa yapılandırma hatası gösterilir ve istek yapılmaz', async () => {
  vi.stubEnv('VITE_API_URL', '')
  const istek = vi.fn()
  vi.stubGlobal('fetch', istek)
  render(<BaslangicEkrani />)
  expect(
    await screen.findByText(
      'API adresi veya zaman aşımı yapılandırması geçersiz.',
    ),
  ).toBeInTheDocument()
  expect(istek).not.toHaveBeenCalled()
})

test('bileşen kaldırılınca devam eden istek iptal edilir', async () => {
  vi.stubEnv('VITE_API_URL', 'http://localhost:8000')
  let sinyal: AbortSignal | undefined
  vi.stubGlobal(
    'fetch',
    vi.fn((_adres: string, secenekler: RequestInit) => {
      sinyal = secenekler.signal as AbortSignal
      return new Promise(() => {})
    }),
  )
  const gorunum = render(<BaslangicEkrani />)
  expect(sinyal?.aborted).toBe(false)
  gorunum.unmount()
  expect(sinyal?.aborted).toBe(true)
})

test('StrictMode eski isteğin geç gelen sonucunu göstermez', async () => {
  vi.stubEnv('VITE_API_URL', 'http://localhost:8000')
  const tamamlayicilar: Array<(yanit: Response) => void> = []
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise<Response>((tamamla) => {
          tamamlayicilar.push(tamamla)
        }),
    ),
  )
  render(
    <StrictMode>
      <BaslangicEkrani />
    </StrictMode>,
  )
  expect(tamamlayicilar).toHaveLength(2)
  tamamlayicilar[1]({
    ok: true,
    json: async () => ({ durum: 'calisiyor' }),
  } as Response)
  expect(await screen.findByText('Bağlantı başarılı.')).toBeInTheDocument()
  tamamlayicilar[0]({
    ok: false,
    status: 500,
    json: async () => ({ ayrinti: 'gizli' }),
  } as Response)
  expect(screen.getByText('Bağlantı başarılı.')).toBeInTheDocument()
})
