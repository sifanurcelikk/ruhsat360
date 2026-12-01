import { useEffect, useState } from 'react'
import { IstemciHatasi, saglikDurumunuGetir } from '../api/istemci'

type BaglantiDurumu = 'yukleniyor' | 'bagli' | 'hata'

export function BaslangicEkrani() {
  const [durum, durumuAyarla] = useState<BaglantiDurumu>('yukleniyor')
  const [hata, hatayiAyarla] = useState('')

  useEffect(() => {
    const denetleyici = new AbortController()
    saglikDurumunuGetir(denetleyici.signal)
      .then(() => {
        if (!denetleyici.signal.aborted) durumuAyarla('bagli')
      })
      .catch((neden: unknown) => {
        if (denetleyici.signal.aborted) return
        hatayiAyarla(
          neden instanceof IstemciHatasi
            ? neden.message
            : 'Backend bağlantısı kurulamadı.',
        )
        durumuAyarla('hata')
      })
    return () => denetleyici.abort()
  }, [])

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6">
      <h1 className="text-4xl font-semibold tracking-tight text-slate-900">
        Ruhsat360
      </h1>
      <p className="mt-3 text-slate-600">
        Belediye dilekçeleri için proje altyapısı
      </p>
      <section
        aria-live="polite"
        className="mt-8 rounded-lg border border-slate-200 p-5"
      >
        <h2 className="font-medium text-slate-900">Backend bağlantısı</h2>
        {durum === 'yukleniyor' && (
          <p className="mt-2 text-slate-600">Bağlantı kontrol ediliyor…</p>
        )}
        {durum === 'bagli' && (
          <p className="mt-2 text-green-700">Bağlantı başarılı.</p>
        )}
        {durum === 'hata' && <p className="mt-2 text-red-700">{hata}</p>}
      </section>
    </main>
  )
}
