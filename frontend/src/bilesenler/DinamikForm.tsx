import { useEffect, useMemo, useRef, useState } from 'react'
import { dilekceSemasiniGetir, type DilekceSemasi } from '../api/dilekceler'
import { belgeOlusturVeIndir } from '../api/belgeler'
import { IstemciHatasi } from '../api/istemci'
import { DinamikAlan } from './DinamikAlan'
import {
  formHatalariniGetir,
  ilkHataliAlanaOdaklan,
  sunucuAlanHatalariniEsle,
  type AlanHatalari,
} from '../form/dogrulama'

type Ozellikler = { dilekceId: string; geriDon: () => void }
type Durum = 'yukleniyor' | 'hazir' | 'hata'
type GonderimDurumu = 'bekliyor' | 'gonderiliyor' | 'basarili' | 'hata'

export function DinamikForm({ dilekceId, geriDon }: Ozellikler) {
  const [sema, semayiAyarla] = useState<DilekceSemasi | null>(null)
  const [degerler, degerleriAyarla] = useState<Record<string, string>>({})
  const [dokunulanlar, dokunulanlariAyarla] = useState<Record<string, boolean>>(
    {},
  )
  const [durum, durumuAyarla] = useState<Durum>('yukleniyor')
  const [hata, hatayiAyarla] = useState('')
  const [istekSirasi, istekSirasiniArtir] = useState(0)
  const [gonderimDurumu, gonderimDurumunuAyarla] =
    useState<GonderimDurumu>('bekliyor')
  const [gonderimMesaji, gonderimMesajiniAyarla] = useState('')
  const [sunucuHatalari, sunucuHatalariniAyarla] = useState<AlanHatalari>({})
  const [odakBekliyor, odakBeklemeyiAyarla] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const denetleyiciRef = useRef<AbortController | null>(null)
  const gonderiliyorRef = useRef(false)
  const doluMu = Object.values(degerler).some((deger) => deger.length > 0)

  useEffect(() => {
    const denetleyici = new AbortController()
    dilekceSemasiniGetir(dilekceId, denetleyici.signal)
      .then((yanit) => {
        if (denetleyici.signal.aborted) return
        if (yanit.id !== dilekceId || !yanit.kullanilabilir) {
          throw new IstemciHatasi('beklenmeyen_yanit')
        }
        semayiAyarla(yanit)
        degerleriAyarla({})
        dokunulanlariAyarla({})
        sunucuHatalariniAyarla({})
        gonderimDurumunuAyarla('bekliyor')
        durumuAyarla('hazir')
      })
      .catch((neden: unknown) => {
        if (denetleyici.signal.aborted) return
        hatayiAyarla(
          neden instanceof IstemciHatasi
            ? neden.message
            : 'Form şeması yüklenemedi. Lütfen yeniden deneyin.',
        )
        durumuAyarla('hata')
      })
    return () => denetleyici.abort()
  }, [dilekceId, istekSirasi])

  useEffect(() => () => denetleyiciRef.current?.abort(), [])

  useEffect(() => {
    if (!doluMu) return
    const ayrilmadanOnce = (olay: BeforeUnloadEvent) => {
      olay.preventDefault()
      olay.returnValue = ''
    }
    window.addEventListener('beforeunload', ayrilmadanOnce)
    return () => window.removeEventListener('beforeunload', ayrilmadanOnce)
  }, [doluMu])

  const gruplar = useMemo(() => {
    const siraliAlanlar = [...(sema?.alanlar ?? [])].sort(
      (a, b) => a.sira - b.sira,
    )
    const sonuc = new Map<string, typeof siraliAlanlar>()
    for (const alan of siraliAlanlar) {
      const grupAlanlari = sonuc.get(alan.grup) ?? []
      grupAlanlari.push(alan)
      sonuc.set(alan.grup, grupAlanlari)
    }
    return [...sonuc.entries()]
  }, [sema])
  const tumHatalar = useMemo(
    () => formHatalariniGetir(sema?.alanlar ?? [], degerler),
    [sema, degerler],
  )
  const formGecerliMi =
    sema !== null &&
    Object.keys(tumHatalar).length === 0 &&
    Object.keys(sunucuHatalari).length === 0
  const gorunenHatalar = useMemo(() => {
    const hatalar: AlanHatalari = { ...sunucuHatalari }
    for (const [anahtar, mesaj] of Object.entries(tumHatalar)) {
      if (dokunulanlar[anahtar] && !hatalar[anahtar]) hatalar[anahtar] = mesaj
    }
    return hatalar
  }, [sunucuHatalari, tumHatalar, dokunulanlar])
  const etkilesimVarMi =
    Object.keys(dokunulanlar).length > 0 ||
    Object.values(degerler).some(Boolean)

  useEffect(() => {
    if (!odakBekliyor || !sema || !formRef.current) return
    ilkHataliAlanaOdaklan(sema.alanlar, gorunenHatalar, formRef.current)
    odakBeklemeyiAyarla(false)
  }, [odakBekliyor, sema, gorunenHatalar])

  async function belgeyiGonder() {
    if (!sema || gonderiliyorRef.current) return
    const hatalar = formHatalariniGetir(sema.alanlar, degerler)
    if (Object.keys(hatalar).length > 0) {
      dokunulanlariAyarla(
        Object.fromEntries(sema.alanlar.map((alan) => [alan.anahtar, true])),
      )
      gonderimDurumunuAyarla('hata')
      gonderimMesajiniAyarla('Lütfen işaretli alanları düzeltin.')
      odakBeklemeyiAyarla(true)
      return
    }
    gonderiliyorRef.current = true
    const denetleyici = new AbortController()
    denetleyiciRef.current = denetleyici
    sunucuHatalariniAyarla({})
    gonderimDurumunuAyarla('gonderiliyor')
    gonderimMesajiniAyarla('Word belgesi hazırlanıyor…')
    try {
      const dosyaAdi = await belgeOlusturVeIndir(
        dilekceId,
        degerler,
        denetleyici.signal,
      )
      if (!denetleyici.signal.aborted) {
        gonderimDurumunuAyarla('basarili')
        gonderimMesajiniAyarla(`${dosyaAdi} indirildi.`)
      }
    } catch (neden) {
      if (denetleyici.signal.aborted) return
      if (neden instanceof IstemciHatasi && neden.kod === 'http_422') {
        const alanHatalari = sunucuAlanHatalariniEsle(
          { kod: 'dogrulama_hatasi', alanlar: neden.alanlar },
          sema.alanlar,
        )
        sunucuHatalariniAyarla(alanHatalari)
        dokunulanlariAyarla((onceki) => ({
          ...onceki,
          ...Object.fromEntries(
            Object.keys(alanHatalari).map((anahtar) => [anahtar, true]),
          ),
        }))
        if (Object.keys(alanHatalari).length > 0) odakBeklemeyiAyarla(true)
      }
      gonderimDurumunuAyarla('hata')
      gonderimMesajiniAyarla(
        neden instanceof IstemciHatasi
          ? neden.message
          : 'Belge oluşturulamadı. Lütfen yeniden deneyin.',
      )
    } finally {
      if (denetleyiciRef.current === denetleyici) denetleyiciRef.current = null
      gonderiliyorRef.current = false
    }
  }

  function listeyeDon() {
    if (
      doluMu &&
      !window.confirm(
        'Girdiğiniz bilgiler kaybolacak. Dilekçe listesine dönmek istiyor musunuz?',
      )
    )
      return
    denetleyiciRef.current?.abort()
    geriDon()
  }

  return (
    <section aria-labelledby="form-basligi" className="space-y-4">
      <button
        type="button"
        onClick={listeyeDon}
        className="rounded-lg px-1 py-2 text-sm font-semibold text-[var(--renk-ikincil)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--renk-ikincil)]"
      >
        ← Dilekçe listesine dön
      </button>
      <div className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--renk-ikincil)]">
          Dilekçe No. {dilekceId}
        </p>
        <h1
          id="form-basligi"
          className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl"
        >
          {sema ? `${sema.konu} Dilekçesi` : 'Dilekçe formu'}
        </h1>
        {sema && (
          <p className="mt-2 text-sm text-[var(--renk-metin-arka)]">
            {sema.kategori}
          </p>
        )}
      </div>
      <div aria-live="polite">
        {durum === 'yukleniyor' && (
          <div role="status" className="durum-karti">
            Form şeması yükleniyor…
          </div>
        )}
        {durum === 'hata' && (
          <div role="alert" className="durum-karti">
            <p className="font-medium">Form şeması alınamadı</p>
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
        {durum === 'hazir' && sema && (
          <form
            ref={formRef}
            onSubmit={(olay) => {
              olay.preventDefault()
              void belgeyiGonder()
            }}
            autoComplete="off"
            noValidate
            className="space-y-4"
          >
            <p className="text-sm text-[var(--renk-metin-arka)]">
              <span className="font-semibold text-red-700" aria-hidden="true">
                *
              </span>{' '}
              işaretli alanlar, belgenin oluşturulabilmesi için teknik olarak
              gereklidir. Bu işaret müşteri onaylı iş kuralı anlamına gelmez.
            </p>
            {etkilesimVarMi && (
              <p
                role="status"
                className="text-sm text-[var(--renk-metin-arka)]"
              >
                {formGecerliMi
                  ? 'Teknik alanlar tamamlandı.'
                  : 'Teknik alanlar henüz tamamlanmadı.'}
              </p>
            )}
            {gruplar.map(([grup, alanlar]) => (
              <fieldset
                key={grup}
                className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
              >
                <legend className="sr-only">{grup}</legend>
                <h2 className="mb-4 text-lg font-semibold capitalize">
                  {grup}
                </h2>
                <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                  {alanlar.map((alan) => (
                    <DinamikAlan
                      key={alan.anahtar}
                      alan={alan}
                      deger={degerler[alan.anahtar] ?? ''}
                      hata={gorunenHatalar[alan.anahtar]}
                      saltOkunur={gonderimDurumu === 'gonderiliyor'}
                      degistir={(anahtar, deger) => {
                        degerleriAyarla((onceki) => ({
                          ...onceki,
                          [anahtar]: deger,
                        }))
                        sunucuHatalariniAyarla((onceki) => {
                          const yeni = { ...onceki }
                          delete yeni[anahtar]
                          return yeni
                        })
                      }}
                      dokunuldu={(anahtar) =>
                        dokunulanlariAyarla((onceki) => ({
                          ...onceki,
                          [anahtar]: true,
                        }))
                      }
                    />
                  ))}
                </div>
              </fieldset>
            ))}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <button
                type="submit"
                disabled={gonderimDurumu === 'gonderiliyor'}
                className="eylem-dugmesi w-full sm:w-auto disabled:cursor-wait disabled:opacity-60"
              >
                {gonderimDurumu === 'gonderiliyor'
                  ? 'Word belgesi hazırlanıyor…'
                  : 'Word Belgesi Oluştur ve İndir'}
              </button>
              {gonderimDurumu === 'basarili' && (
                <div
                  role="status"
                  className="mt-4 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-800"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="mt-0.5 size-5 shrink-0"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <path
                      d="m8 12 2.5 2.5L16 9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>Word belgesi hazır. {gonderimMesaji}</span>
                </div>
              )}
              {gonderimDurumu !== 'bekliyor' &&
                gonderimDurumu !== 'basarili' && (
                  <p
                    role={gonderimDurumu === 'hata' ? 'alert' : 'status'}
                    className={`mt-3 text-sm ${gonderimDurumu === 'hata' ? 'text-red-700' : 'text-[var(--renk-metin-ikincil)]'}`}
                  >
                    {gonderimMesaji}
                  </p>
                )}
            </div>
          </form>
        )}
      </div>
    </section>
  )
}
