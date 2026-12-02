from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel

from uygulama.belge.model import METIN_EN_COK_KARAKTER, IsYeriTeslimVerisi, TeknikMetinModeli


class DogrulamaKurali(BaseModel):
    en_cok_karakter: int
    bosluk_disi_karakter_gerekli: bool
    ascii_kontrol_karakterleri_yasak: bool


class AlanSemasi(BaseModel):
    anahtar: str
    etiket: str
    veri_turu: Literal["metin"]
    gorunum: Literal["tek_satir", "cok_satir"]
    grup: str
    sira: int
    teknik_zorunlu: bool
    dogrulama: DogrulamaKurali


class DilekceOzeti(BaseModel):
    id: str
    kategori: str
    konu: str
    kullanilabilir: bool


class DilekceListesi(BaseModel):
    dilekceler: list[DilekceOzeti]


class DilekceSemasi(DilekceOzeti):
    sema_surumu: int
    alanlar: list[AlanSemasi]


KATALOG: dict[str, tuple[DilekceOzeti, type[TeknikMetinModeli], int]] = {
    "8": (
        DilekceOzeti(
            id="8", kategori="Yapım ve denetim", konu="İş Yeri Teslim", kullanilabilir=True
        ),
        IsYeriTeslimVerisi,
        1,
    )
}


def dilekceleri_listele() -> DilekceListesi:
    return DilekceListesi(dilekceler=[kayit[0] for kayit in KATALOG.values()])


def katalog_kaydini_getir(dilekce_id: str) -> tuple[DilekceOzeti, type[TeknikMetinModeli], int]:
    kayit = KATALOG.get(dilekce_id)
    if kayit is None or not kayit[0].kullanilabilir:
        raise HTTPException(404, "Bilinmeyen dilekçe.")
    return kayit


def dilekce_semasini_getir(dilekce_id: str) -> DilekceSemasi:
    ozet, veri_modeli, sema_surumu = katalog_kaydini_getir(dilekce_id)
    alanlar = []
    for anahtar, alan in veri_modeli.model_fields.items():
        bilgi = alan.json_schema_extra
        if not isinstance(bilgi, dict) or not isinstance(alan.title, str):
            raise RuntimeError("Form alanı tanımı eksik.")
        alanlar.append(
            AlanSemasi(
                anahtar=anahtar,
                etiket=alan.title,
                veri_turu="metin",
                gorunum=bilgi.get("gorunum", "tek_satir"),
                grup=bilgi["grup"],
                sira=bilgi["sira"],
                teknik_zorunlu=alan.is_required(),
                dogrulama=DogrulamaKurali(
                    en_cok_karakter=METIN_EN_COK_KARAKTER,
                    bosluk_disi_karakter_gerekli=True,
                    ascii_kontrol_karakterleri_yasak=True,
                ),
            )
        )
    return DilekceSemasi(
        **ozet.model_dump(), sema_surumu=sema_surumu, alanlar=sorted(alanlar, key=lambda x: x.sira)
    )
