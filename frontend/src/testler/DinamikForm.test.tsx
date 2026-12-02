import { afterEach, expect, test, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { DinamikForm } from '../bilesenler/DinamikForm'
import { belgeOlusturVeIndir } from '../api/belgeler'
import { IstemciHatasi } from '../api/istemci'

vi.mock('../api/belgeler', () => ({ belgeOlusturVeIndir: vi.fn() }))

const alanlar = [
  {
    anahtar: 'adres',
    etiket: 'Adres',
    veri_turu: 'metin',
    gorunum: 'cok_satir',
    grup: 'iletişim',
    sira: 3,
    teknik_zorunlu: true,
    dogrulama: {
      en_cok_karakter: 500,
      bosluk_disi_karakter_gerekli: true,
      ascii_kontrol_karakterleri_yasak: true,
    },
  },
  {
    anahtar: 'tarih',
    etiket: 'Tarih',
    veri_turu: 'metin',
    gorunum: 'tek_satir',
    grup: 'başvuru',
    sira: 1,
    teknik_zorunlu: true,
    dogrulama: {
      en_cok_karakter: 500,
      bosluk_disi_karakter_gerekli: true,
      ascii_kontrol_karakterleri_yasak: true,
    },
  },
  {
    anahtar: 'ad',
    etiket: 'Ad soyad',
    veri_turu: 'metin',
    gorunum: 'tek_satir',
    grup: 'başvuru',
    sira: 2,
    teknik_zorunlu: false,
    dogrulama: {
      en_cok_karakter: 500,
      bosluk_disi_karakter_gerekli: true,
      ascii_kontrol_karakterleri_yasak: true,
    },
  },
]

function sema(id = '8') {
  return {
    id,
    kategori: 'Yapım ve denetim',
    konu: 'İş Yeri Teslim',
    kullanilabilir: true,
    sema_surumu: 1,
    alanlar,
  }
}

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
  vi.mocked(belgeOlusturVeIndir).mockReset()
})

test('şema alanlarını grup ve sıraya göre üretir, etiketi inputa bağlar', async () => {
  yanitHazirla(sema())
  render(<DinamikForm dilekceId="8" geriDon={vi.fn()} />)
  expect(screen.getByText('Form şeması yükleniyor…')).toBeInTheDocument()
  const tarih = await screen.findByRole('textbox', { name: /Tarih/ })
  expect(tarih).toHaveAttribute('name', 'tarih')
  expect(
    screen
      .getAllByRole('group')
      .map((grup) => grup.querySelector('h2')?.textContent),
  ).toEqual(['başvuru', 'iletişim'])
  expect(
    screen.getAllByRole('textbox').map((alan) => alan.getAttribute('name')),
  ).toEqual(['tarih', 'ad', 'adres'])
  expect(screen.getAllByText('*')).toHaveLength(3)
  expect(screen.getByRole('textbox', { name: /Adres/ }).tagName).toBe(
    'TEXTAREA',
  )
})

test('pilot şemasındaki 12 alanın tamamı gösterilir', async () => {
  const anahtarlar = [
    'basvuru_tarihi',
    'mahalle',
    'cadde',
    'sokak',
    'pafta',
    'ada',
    'parsel',
    'basvuran_tc_kimlik_no',
    'belediye_sicil_no',
    'basvuran_ad_soyad',
    'gsm',
    'iletisim_adresi',
  ]
  yanitHazirla({
    ...sema(),
    alanlar: anahtarlar.map((anahtar, sira) => ({
      ...alanlar[0],
      anahtar,
      etiket: anahtar,
      sira: sira + 1,
    })),
  })
  render(<DinamikForm dilekceId="8" geriDon={vi.fn()} />)
  await screen.findByRole('textbox', { name: /basvuru_tarihi/ })
  expect(screen.getAllByRole('textbox')).toHaveLength(12)
  expect(
    screen.getAllByRole('textbox').map((alan) => alan.getAttribute('name')),
  ).toEqual(anahtarlar)
})

test('dolu formdan dönüş uyarılır; reddedilirse veri kalır', async () => {
  yanitHazirla(sema())
  const geriDon = vi.fn()
  const onay = vi
    .spyOn(window, 'confirm')
    .mockReturnValueOnce(false)
    .mockReturnValueOnce(true)
  render(<DinamikForm dilekceId="8" geriDon={geriDon} />)
  const tarih = await screen.findByRole('textbox', { name: /Tarih/ })
  fireEvent.change(tarih, { target: { value: '12.12.2026' } })
  fireEvent.click(screen.getByRole('button', { name: /Dilekçe listesine dön/ }))
  expect(geriDon).not.toHaveBeenCalled()
  expect(tarih).toHaveValue('12.12.2026')
  fireEvent.click(screen.getByRole('button', { name: /Dilekçe listesine dön/ }))
  expect(geriDon).toHaveBeenCalledOnce()
  expect(onay).toHaveBeenCalledTimes(2)
})

test('şema hatasında tekrar deneme yapılır', async () => {
  vi.stubEnv('VITE_API_URL', 'http://localhost:8000')
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockRejectedValueOnce(new Error('Ağ'))
      .mockResolvedValue({ ok: true, json: async () => sema() }),
  )
  render(<DinamikForm dilekceId="8" geriDon={vi.fn()} />)
  expect(await screen.findByText('Form şeması alınamadı')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Tekrar dene' }))
  expect(
    await screen.findByRole('textbox', { name: /Tarih/ }),
  ).toBeInTheDocument()
})

test('dilekçe kimliği değişince eski alan değeri yeni forma taşınmaz', async () => {
  vi.stubEnv('VITE_API_URL', 'http://localhost:8000')
  vi.stubGlobal(
    'fetch',
    vi.fn((adres: string) =>
      Promise.resolve({
        ok: true,
        json: async () => sema(adres.endsWith('/9') ? '9' : '8'),
      }),
    ),
  )
  const gorunum = render(<DinamikForm dilekceId="8" geriDon={vi.fn()} />)
  fireEvent.change(await screen.findByRole('textbox', { name: /Tarih/ }), {
    target: { value: '12.12.2026' },
  })
  gorunum.rerender(<DinamikForm dilekceId="9" geriDon={vi.fn()} />)
  await waitFor(() =>
    expect(screen.getByRole('textbox', { name: /Tarih/ })).toHaveValue(''),
  )
})

test('alan hatası ilk etkileşimden sonra görünür ve düzeltildiğinde kaybolur', async () => {
  yanitHazirla(sema())
  render(<DinamikForm dilekceId="8" geriDon={vi.fn()} />)
  const tarih = await screen.findByRole('textbox', { name: /Tarih/ })
  expect(tarih).not.toHaveAttribute('aria-invalid', 'true')
  expect(
    screen.queryByText('Bu alan belge oluşturmak için gereklidir.'),
  ).not.toBeInTheDocument()
  fireEvent.blur(tarih)
  expect(tarih).toHaveAttribute('aria-invalid', 'true')
  expect(tarih).toHaveAttribute('aria-describedby', 'hata-tarih')
  expect(
    screen.getByText('Bu alan belge oluşturmak için gereklidir.'),
  ).toBeInTheDocument()
  fireEvent.change(tarih, { target: { value: '  ' } })
  expect(
    screen.getByText('Yalnızca boşluk içeren bir değer kullanılamaz.'),
  ).toBeInTheDocument()
  fireEvent.change(tarih, { target: { value: '12.12.2026' } })
  expect(tarih).toHaveAttribute('aria-invalid', 'false')
  expect(
    screen.queryByText('Yalnızca boşluk içeren bir değer kullanılamaz.'),
  ).not.toBeInTheDocument()
})

async function gecerliFormuDoldur(): Promise<void> {
  fireEvent.change(await screen.findByRole('textbox', { name: /Tarih/ }), {
    target: { value: '12.12.2026' },
  })
  fireEvent.change(screen.getByRole('textbox', { name: /Adres/ }), {
    target: { value: 'Kurgusal Sokak 1' },
  })
}

test('geçersiz formda istek engellenir ve ilk hatalı alan odaklanır', async () => {
  yanitHazirla(sema())
  render(<DinamikForm dilekceId="8" geriDon={vi.fn()} />)
  await screen.findByRole('textbox', { name: /Tarih/ })
  fireEvent.click(
    screen.getByRole('button', { name: 'Word Belgesi Oluştur ve İndir' }),
  )
  expect(belgeOlusturVeIndir).not.toHaveBeenCalled()
  expect(
    await screen.findAllByText('Bu alan belge oluşturmak için gereklidir.'),
  ).toHaveLength(2)
  await waitFor(() =>
    expect(screen.getByRole('textbox', { name: /Tarih/ })).toHaveFocus(),
  )
})

test('geçerli form bir kez gönderilir, başarıda değerler korunur', async () => {
  yanitHazirla(sema())
  let tamamla!: (ad: string) => void
  vi.mocked(belgeOlusturVeIndir).mockImplementation(
    () =>
      new Promise((coz) => {
        tamamla = coz
      }),
  )
  render(<DinamikForm dilekceId="8" geriDon={vi.fn()} />)
  await gecerliFormuDoldur()
  const dugme = screen.getByRole('button', {
    name: 'Word Belgesi Oluştur ve İndir',
  })
  fireEvent.click(dugme)
  fireEvent.click(dugme)
  expect(belgeOlusturVeIndir).toHaveBeenCalledTimes(1)
  expect(
    screen.getByRole('button', { name: 'Word belgesi hazırlanıyor…' }),
  ).toBeDisabled()
  tamamla('dilekce-8.docx')
  expect(
    await screen.findByText('Word belgesi hazır. dilekce-8.docx indirildi.'),
  ).toBeInTheDocument()
  const bildirim = screen
    .getByText('Word belgesi hazır. dilekce-8.docx indirildi.')
    .closest('[role="status"]')
  expect(bildirim).not.toBeNull()
  expect(bildirim).toHaveTextContent('Word belgesi hazır.')
  expect(bildirim?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expect(screen.getByRole('textbox', { name: /Tarih/ })).toHaveValue(
    '12.12.2026',
  )
})

test('422 sunucu alan kodu güvenli mesaja eşlenir ve değer korunur', async () => {
  yanitHazirla(sema())
  vi.mocked(belgeOlusturVeIndir).mockRejectedValue(
    new IstemciHatasi('http_422', [
      { anahtar: 'adres', kod: 'kontrol_karakteri' },
    ]),
  )
  render(<DinamikForm dilekceId="8" geriDon={vi.fn()} />)
  await gecerliFormuDoldur()
  fireEvent.click(
    screen.getByRole('button', { name: 'Word Belgesi Oluştur ve İndir' }),
  )
  expect(
    await screen.findByText('Kontrol karakterleri kullanılamaz.'),
  ).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: /Adres/ })).toHaveValue(
    'Kurgusal Sokak 1',
  )
  await waitFor(() =>
    expect(screen.getByRole('textbox', { name: /Adres/ })).toHaveFocus(),
  )
})

test('ağ hatasından sonra aynı değerlerle yeniden denenebilir', async () => {
  yanitHazirla(sema())
  vi.mocked(belgeOlusturVeIndir)
    .mockRejectedValueOnce(new IstemciHatasi('ag'))
    .mockResolvedValueOnce('dilekce-8.docx')
  render(<DinamikForm dilekceId="8" geriDon={vi.fn()} />)
  await gecerliFormuDoldur()
  fireEvent.click(
    screen.getByRole('button', { name: 'Word Belgesi Oluştur ve İndir' }),
  )
  expect(
    await screen.findByText(/Backend bağlantısı kurulamadı/),
  ).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: /Tarih/ })).toHaveValue(
    '12.12.2026',
  )
  fireEvent.click(
    screen.getByRole('button', { name: 'Word Belgesi Oluştur ve İndir' }),
  )
  expect(
    await screen.findByText('Word belgesi hazır. dilekce-8.docx indirildi.'),
  ).toBeInTheDocument()
})

test('geri dönüş bekleyen isteği iptal eder; geç yanıt arayüzü değiştirmez', async () => {
  yanitHazirla(sema())
  let tamamla!: (ad: string) => void
  let sinyal: AbortSignal | undefined
  vi.mocked(belgeOlusturVeIndir).mockImplementation(
    (_id, _veri, gonderimSinyali) => {
      sinyal = gonderimSinyali
      return new Promise((coz) => {
        tamamla = coz
      })
    },
  )
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  const geriDon = vi.fn()
  render(<DinamikForm dilekceId="8" geriDon={geriDon} />)
  await gecerliFormuDoldur()
  fireEvent.click(
    screen.getByRole('button', { name: 'Word Belgesi Oluştur ve İndir' }),
  )
  fireEvent.click(screen.getByRole('button', { name: /Dilekçe listesine dön/ }))
  expect(sinyal?.aborted).toBe(true)
  expect(geriDon).toHaveBeenCalledOnce()
  tamamla('eski.docx')
  expect(screen.queryByText('eski.docx indirildi.')).not.toBeInTheDocument()
})
