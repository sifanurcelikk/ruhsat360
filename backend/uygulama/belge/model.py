from pydantic import BaseModel, ConfigDict, field_validator


class IsYeriTeslimVerisi(BaseModel):
    model_config = ConfigDict(extra="forbid")

    basvuru_tarihi: str
    mahalle: str
    cadde: str
    sokak: str
    basvuran_tc_kimlik_no: str
    basvuran_ad_soyad: str
    gsm: str
    iletisim_adresi: str
    pafta: str
    ada: str
    parsel: str
    belediye_sicil_no: str

    @field_validator("*", mode="before")
    @classmethod
    def metni_dogrula(cls, deger: object) -> object:
        if (
            not isinstance(deger, str)
            or not deger.strip()
            or len(deger) > 500
            or any(ord(karakter) < 32 or ord(karakter) == 127 for karakter in deger)
        ):
            raise ValueError("Geçersiz metin değeri.")
        return deger
