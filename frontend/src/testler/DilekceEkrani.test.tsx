import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DilekceEkrani } from '../bilesenler/DilekceEkrani'

const dilekceler = [
  {
    id: '8',
    kategori: 'Yapım ve denetim',
    konu: 'İş Yeri Teslim',
    kullanilabilir: true,
  },
  { id: '12', kategori: 'Ruhsat', konu: 'Yapı Ruhsatı', kullanilabilir: false },
]

function yanitHazirla(veri: unknown): void {
  vi.stubEnv('VITE_API_URL', 'http://localhost:8000')
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ ok: true, json: async () => veri }),
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

test('yükleniyor durumu ve API listesi gösterilir', async () => {
  yanitHazirla({ dilekceler })
  render(<DilekceEkrani />)
  expect(screen.getByText('Dilekçeler yükleniyor…')).toBeInTheDocument()
  expect(
    await screen.findByText('İş Yeri Teslim Dilekçesi'),
  ).toBeInTheDocument()
  expect(screen.getByText('Yapı Ruhsatı Dilekçesi')).toBeInTheDocument()
  expect(fetch).toHaveBeenCalledWith(
    'http://localhost:8000/api/v1/dilekceler',
    expect.any(Object),
  )
})

test('Türkçe arama ve API kategorileriyle filtreleme çalışır', async () => {
  yanitHazirla({ dilekceler })
  render(<DilekceEkrani />)
  await screen.findByText('İş Yeri Teslim Dilekçesi')
  fireEvent.change(screen.getByRole('searchbox', { name: 'Dilekçe ara' }), {
    target: { value: 'İŞ YERİ' },
  })
  expect(screen.getByText('İş Yeri Teslim Dilekçesi')).toBeInTheDocument()
  expect(screen.queryByText('Yapı Ruhsatı Dilekçesi')).not.toBeInTheDocument()
  fireEvent.change(screen.getByRole('searchbox', { name: 'Dilekçe ara' }), {
    target: { value: '' },
  })
  fireEvent.change(screen.getByRole('combobox', { name: 'Kategori' }), {
    target: { value: 'Ruhsat' },
  })
  expect(screen.getByText('Yapı Ruhsatı Dilekçesi')).toBeInTheDocument()
  expect(screen.queryByText('İş Yeri Teslim Dilekçesi')).not.toBeInTheDocument()
  fireEvent.change(screen.getByRole('searchbox', { name: 'Dilekçe ara' }), {
    target: { value: 'bulunmayan' },
  })
  expect(screen.getByText('Sonuç bulunamadı')).toBeInTheDocument()
})

test('yalnız kullanılabilir dilekçe seçilir ve kimliği saklanır', async () => {
  vi.stubEnv('VITE_API_URL', 'http://localhost:8000')
  vi.stubGlobal(
    'fetch',
    vi.fn((adres: string) =>
      Promise.resolve({
        ok: true,
        json: async () =>
          adres.endsWith('/8')
            ? { ...dilekceler[0], sema_surumu: 1, alanlar: [] }
            : { dilekceler },
      }),
    ),
  )
  render(<DilekceEkrani />)
  await screen.findByText('İş Yeri Teslim Dilekçesi')
  const dugmeler = screen.getAllByRole('button', { name: 'Dilekçeyi seç' })
  expect(dugmeler[1]).toBeDisabled()
  fireEvent.click(dugmeler[0])
  expect(
    await screen.findByRole('heading', { name: 'İş Yeri Teslim Dilekçesi' }),
  ).toBeInTheDocument()
  expect(fetch).toHaveBeenCalledWith(
    'http://localhost:8000/api/v1/dilekceler/8',
    expect.any(Object),
  )
})

test('boş liste ve yeniden denenebilir hata gösterilir', async () => {
  yanitHazirla({ dilekceler: [] })
  const gorunum = render(<DilekceEkrani />)
  expect(
    await screen.findByText('Henüz dilekçe bulunmuyor'),
  ).toBeInTheDocument()
  gorunum.unmount()
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockRejectedValueOnce(new Error('Ağ hatası'))
      .mockResolvedValue({ ok: true, json: async () => ({ dilekceler }) }),
  )
  render(<DilekceEkrani />)
  expect(await screen.findByText('Dilekçeler alınamadı')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Tekrar dene' }))
  expect(
    await screen.findByText('İş Yeri Teslim Dilekçesi'),
  ).toBeInTheDocument()
})
