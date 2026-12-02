from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic_core import PydanticCustomError

METIN_EN_COK_KARAKTER = 500
BOSLUK_KARAKTERLERI = frozenset(
    " \t\n\v\f\r\u0085\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007"
    "\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
)


class TeknikMetinModeli(BaseModel):
    model_config = ConfigDict(extra="forbid")

    @field_validator("*", mode="before")
    @classmethod
    def metni_dogrula(cls, deger: object) -> object:
        if not isinstance(deger, str):
            raise PydanticCustomError("gecersiz", "Geçersiz metin değeri.")
        if not deger:
            raise PydanticCustomError("gerekli", "Bu alan gereklidir.")
        if len(deger) > METIN_EN_COK_KARAKTER:
            raise PydanticCustomError("uzun", "Metin çok uzun.")
        if any(ord(karakter) < 32 or ord(karakter) == 127 for karakter in deger):
            raise PydanticCustomError("kontrol_karakteri", "Kontrol karakteri kullanılamaz.")
        if all(karakter in BOSLUK_KARAKTERLERI for karakter in deger):
            raise PydanticCustomError("bos", "Yalnızca boşluk içeren değer kullanılamaz.")
        return deger


class IsYeriTeslimVerisi(TeknikMetinModeli):
    basvuru_tarihi: str = Field(
        title="Başvuru tarihi", json_schema_extra={"grup": "başvuru", "sira": 1}
    )
    mahalle: str = Field(title="Mahalle", json_schema_extra={"grup": "taşınmaz", "sira": 2})
    cadde: str = Field(title="Cadde", json_schema_extra={"grup": "taşınmaz", "sira": 3})
    sokak: str = Field(title="Sokak", json_schema_extra={"grup": "taşınmaz", "sira": 4})
    pafta: str = Field(title="Pafta", json_schema_extra={"grup": "taşınmaz", "sira": 5})
    ada: str = Field(title="Ada", json_schema_extra={"grup": "taşınmaz", "sira": 6})
    parsel: str = Field(title="Parsel", json_schema_extra={"grup": "taşınmaz", "sira": 7})
    basvuran_tc_kimlik_no: str = Field(
        title="Başvuran T.C. kimlik no", json_schema_extra={"grup": "başvuran", "sira": 8}
    )
    belediye_sicil_no: str = Field(
        title="Belediye sicil no", json_schema_extra={"grup": "başvuran", "sira": 9}
    )
    basvuran_ad_soyad: str = Field(
        title="Başvuran ad soyad", json_schema_extra={"grup": "başvuran", "sira": 10}
    )
    gsm: str = Field(title="GSM", json_schema_extra={"grup": "iletişim", "sira": 11})
    iletisim_adresi: str = Field(
        title="İletişim adresi",
        json_schema_extra={"grup": "iletişim", "sira": 12, "gorunum": "cok_satir"},
    )
