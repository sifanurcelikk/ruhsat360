import type { AlanSemasi } from '../api/dilekceler'

type Ozellikler = {
  alan: AlanSemasi
  deger: string
  hata?: string
  saltOkunur?: boolean
  degistir: (anahtar: string, deger: string) => void
  dokunuldu: (anahtar: string) => void
}

export function DinamikAlan({
  alan,
  deger,
  hata,
  saltOkunur = false,
  degistir,
  dokunuldu,
}: Ozellikler) {
  const ortakOzellikler = {
    id: `alan-${alan.anahtar}`,
    name: alan.anahtar,
    value: deger,
    onChange: (
      olay: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => degistir(alan.anahtar, olay.target.value),
    onBlur: () => dokunuldu(alan.anahtar),
    'aria-invalid': Boolean(hata) as boolean,
    'aria-describedby': hata ? `hata-${alan.anahtar}` : undefined,
    'aria-required': alan.teknik_zorunlu,
    'data-alan-anahtari': alan.anahtar,
    autoComplete: 'off',
    readOnly: saltOkunur,
    className: `form-kontrolu ${hata ? 'border-red-700' : ''}`,
  }
  return (
    <div>
      <label
        htmlFor={`alan-${alan.anahtar}`}
        className="mb-2 block text-sm font-medium"
      >
        {alan.etiket}
        {alan.teknik_zorunlu && (
          <span className="ml-1 text-red-700" aria-hidden="true">
            *
          </span>
        )}
        {alan.teknik_zorunlu && (
          <span className="sr-only"> teknik olarak gerekli</span>
        )}
      </label>
      {alan.gorunum === 'cok_satir' ? (
        <textarea {...ortakOzellikler} rows={3} />
      ) : (
        <input {...ortakOzellikler} type="text" />
      )}
      {hata && (
        <p id={`hata-${alan.anahtar}`} className="mt-1.5 text-sm text-red-700">
          {hata}
        </p>
      )}
    </div>
  )
}
