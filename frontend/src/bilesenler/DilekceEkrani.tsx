import { useEffect, useMemo, useState } from 'react'
import { dilekceleriGetir, type DilekceOzeti } from '../api/dilekceler'
import { IstemciHatasi } from '../api/istemci'
import { DinamikForm } from './DinamikForm'

type ListeDurumu = 'yukleniyor' | 'hazir' | 'hata'

function aramaMetni(deger: string): string {
  return deger.toLocaleLowerCase('tr-TR').trim()
}

export function DilekceEkrani() {
  const [dilekceler, dilekceleriAyarla] = useState<DilekceOzeti[]>([])
  const [durum, durumuAyarla] = useState<ListeDurumu>('yukleniyor')
  const [hata, hatayiAyarla] = useState('')
  const [istekSirasi, istekSirasiniArtir] = useState(0)
  const [arama, aramayiAyarla] = useState('')
  const [kategori, kategoriyiAyarla] = useState('')
  const [secilenKimlik, secilenKimligiAyarla] = useState<string | null>(null)

  useEffect(() => {
    const denetleyici = new AbortController()
    dilekceleriGetir(denetleyici.signal)
      .then((veri) => {
        if (denetleyici.signal.aborted) return
        dilekceleriAyarla(veri)
        durumuAyarla('hazir')
      })
      .catch((neden: unknown) => {
        if (denetleyici.signal.aborted) return
        hatayiAyarla(
          neden instanceof IstemciHatasi
            ? neden.message
            : 'Dilekçeler yüklenemedi. Lütfen yeniden deneyin.',
        )
        durumuAyarla('hata')
      })
    return () => denetleyici.abort()
  }, [istekSirasi])

  const kategoriler = useMemo(
    () =>
      [...new Set(dilekceler.map((dilekce) => dilekce.kategori))].sort((a, b) =>
        a.localeCompare(b, 'tr-TR'),
      ),
    [dilekceler],
  )
  const gorunenDilekceler = useMemo(() => {
    const aranan = aramaMetni(arama)
    return dilekceler.filter(
      (dilekce) =>
        (!kategori || dilekce.kategori === kategori) &&
        (!aranan ||
          aramaMetni(
            `${dilekce.id} ${dilekce.konu} ${dilekce.kategori}`,
          ).includes(aranan)),
    )
  }, [arama, kategori, dilekceler])
  return (
    <div className="min-h-screen bg-[var(--renk-arka)] text-[var(--renk-ana)] lg:flex">
      <aside className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:fixed lg:inset-y-0 lg:left-0 lg:block lg:w-64 lg:border-b-0 lg:border-r lg:px-0 lg:py-0">
        <div className="flex min-w-0 items-center gap-3 lg:h-20 lg:px-7">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--renk-ana)] text-lg font-bold text-white"
          >
            R
          </span>
          <span className="truncate text-lg font-semibold tracking-tight sm:text-xl">
            Ruhsat<span className="text-[var(--renk-ikincil)]">360</span>
          </span>
        </div>
        <nav aria-label="Ana menü" className="shrink-0 lg:px-4 lg:pt-6">
          <span
            aria-current="page"
            className="flex min-h-11 items-center gap-2 rounded-xl bg-[#EAF0F6] px-3 py-2 text-sm font-semibold text-[var(--renk-ana)] lg:gap-3 lg:px-4 lg:py-3"
          >
            <span aria-hidden="true" className="text-lg">
              ▤
            </span>
            Dilekçeler
          </span>
        </nav>
      </aside>

      <main className="mx-auto min-w-0 w-full max-w-7xl px-5 py-8 sm:px-8 sm:py-12 lg:ml-64 lg:w-[calc(100%-16rem)] lg:px-12">
        {secilenKimlik ? (
          <DinamikForm
            key={secilenKimlik}
            dilekceId={secilenKimlik}
            geriDon={() => secilenKimligiAyarla(null)}
          />
        ) : (
          <>
            <div className="mb-8 border-b border-slate-200 pb-7">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--renk-ikincil)]">
                Çalışma alanı / Dilekçeler
              </p>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Dilekçeler
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--renk-metin-arka)] sm:text-base">
                Belediye dilekçelerinizi seçin ve hazırlama sürecine başlayın.
              </p>
            </div>

            <section aria-labelledby="liste-basligi" className="space-y-6">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                  <h2 id="liste-basligi" className="text-xl font-semibold">
                    Dilekçe seçimi
                  </h2>
                  <p className="mt-1 text-sm text-[var(--renk-metin-arka)]">
                    Kullanılabilir dilekçeleri inceleyin.
                  </p>
                </div>
                {durum === 'hazir' && (
                  <p className="text-sm text-[var(--renk-metin-arka)]">
                    {gorunenDilekceler.length} dilekçe gösteriliyor
                  </p>
                )}
              </div>

              {durum === 'hazir' && dilekceler.length > 0 && (
                <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_240px] sm:p-5">
                  <div className="min-w-0">
                    <label
                      htmlFor="dilekce-arama"
                      className="mb-2 block text-sm font-medium"
                    >
                      Dilekçe ara
                    </label>
                    <input
                      id="dilekce-arama"
                      type="search"
                      value={arama}
                      onChange={(olay) => aramayiAyarla(olay.target.value)}
                      placeholder="Numara, konu veya kategori ara"
                      className="form-kontrolu placeholder:text-slate-500"
                    />
                  </div>
                  <div className="min-w-0">
                    <label
                      htmlFor="kategori-secimi"
                      className="mb-2 block text-sm font-medium"
                    >
                      Kategori
                    </label>
                    <select
                      id="kategori-secimi"
                      value={kategori}
                      onChange={(olay) => kategoriyiAyarla(olay.target.value)}
                      className="form-kontrolu"
                    >
                      <option value="">Tüm kategoriler</option>
                      {kategoriler.map((deger) => (
                        <option key={deger} value={deger}>
                          {deger}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div aria-live="polite">
                {durum === 'yukleniyor' && (
                  <div role="status" className="durum-karti">
                    Dilekçeler yükleniyor…
                  </div>
                )}
                {durum === 'hata' && (
                  <div role="alert" className="durum-karti">
                    <p className="font-medium">Dilekçeler alınamadı</p>
                    <p className="mt-2 text-sm text-[var(--renk-metin-ikincil)]">
                      {hata}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        durumuAyarla('yukleniyor')
                        istekSirasiniArtir((sira) => sira + 1)
                      }}
                      className="eylem-dugmesi mt-5"
                    >
                      Tekrar dene
                    </button>
                  </div>
                )}
                {durum === 'hazir' && dilekceler.length === 0 && (
                  <div className="durum-karti">
                    <p className="font-medium">Henüz dilekçe bulunmuyor</p>
                    <p className="mt-2 text-sm text-[var(--renk-metin-ikincil)]">
                      Listeye dilekçe eklendiğinde burada görünecek.
                    </p>
                  </div>
                )}
                {durum === 'hazir' &&
                  dilekceler.length > 0 &&
                  gorunenDilekceler.length === 0 && (
                    <div className="durum-karti">
                      <p className="font-medium">Sonuç bulunamadı</p>
                      <p className="mt-2 text-sm text-[var(--renk-metin-ikincil)]">
                        Arama sözcüğünü veya kategoriyi değiştirebilirsiniz.
                      </p>
                    </div>
                  )}
                {durum === 'hazir' && gorunenDilekceler.length > 0 && (
                  <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {gorunenDilekceler.map((dilekce) => (
                      <li
                        key={dilekce.id}
                        className="flex min-w-0 min-h-56 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <span className="rounded-lg bg-[#EAF0F6] px-3 py-1.5 text-xs font-semibold text-[var(--renk-ikincil)]">
                            Dilekçe No. {dilekce.id}
                          </span>
                          <span
                            className={
                              dilekce.kullanilabilir
                                ? 'rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800'
                                : 'rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600'
                            }
                          >
                            {dilekce.kullanilabilir
                              ? 'Kullanılabilir'
                              : 'Henüz kullanılamıyor'}
                          </span>
                        </div>
                        <div
                          aria-hidden="true"
                          className="mt-6 flex size-11 items-center justify-center rounded-xl bg-[#EAF0F6] text-[var(--renk-ikincil)]"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            className="size-6"
                          >
                            <path
                              d="M6 3.75h8l4 4V20.25H6z"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M14 3.75v4h4M9 12h6M9 15.5h6"
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>
                        <h3 className="mt-4 text-lg font-semibold leading-snug">
                          {dilekce.konu} Dilekçesi
                        </h3>
                        <p className="mt-2 text-sm text-[var(--renk-metin-ikincil)]">
                          {dilekce.kategori}
                        </p>
                        <div className="mt-auto pt-6">
                          <button
                            type="button"
                            disabled={!dilekce.kullanilabilir}
                            onClick={() => secilenKimligiAyarla(dilekce.id)}
                            className="eylem-dugmesi w-full disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600"
                          >
                            {secilenKimlik === dilekce.id
                              ? 'Seçildi'
                              : 'Dilekçeyi seç'}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  )
}
