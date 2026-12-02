from fastapi import APIRouter, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import Response
from pydantic import ValidationError
from starlette.concurrency import run_in_threadpool

from uygulama.belge.katalog import (
    DilekceListesi,
    DilekceSemasi,
    dilekce_semasini_getir,
    dilekceleri_listele,
    katalog_kaydini_getir,
)
from uygulama.belge.servis import belge_olustur

dilekce_yonlendiricisi = APIRouter(tags=["Dilekçeler"])
DOCX_TURU = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


@dilekce_yonlendiricisi.get("/dilekceler", response_model=DilekceListesi)
def dilekce_listesi() -> DilekceListesi:
    return dilekceleri_listele()


@dilekce_yonlendiricisi.get("/dilekceler/{dilekce_id}", response_model=DilekceSemasi)
def dilekce_semasi(dilekce_id: str) -> DilekceSemasi:
    return dilekce_semasini_getir(dilekce_id)


@dilekce_yonlendiricisi.post("/dilekceler/{dilekce_id}/olustur")
async def dilekce_olustur(dilekce_id: str, istek: Request) -> Response:
    _, veri_modeli, _ = katalog_kaydini_getir(dilekce_id)
    istek.state.veri_modeli = veri_modeli
    tur = istek.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    if tur and tur != "application/json" and not tur.endswith("+json"):
        raise RequestValidationError(
            [{"type": "json_invalid", "loc": ("body",), "msg": "JSON gövdesi gerekli."}]
        )
    try:
        govde = await istek.json()
    except ValueError as hata:
        raise RequestValidationError(
            [{"type": "json_invalid", "loc": ("body",), "msg": "Geçersiz JSON."}]
        ) from hata
    try:
        veri = veri_modeli.model_validate(govde)
    except ValidationError as hata:
        ayrintilar = [
            {"type": ayrinti["type"], "loc": ("body", *ayrinti["loc"]), "msg": ayrinti["msg"]}
            for ayrinti in hata.errors(include_input=False)
        ]
        raise RequestValidationError(ayrintilar) from hata
    icerik = await run_in_threadpool(belge_olustur, dilekce_id, veri)
    return Response(
        content=icerik,
        media_type=DOCX_TURU,
        headers={
            "Content-Disposition": f'attachment; filename="dilekce-{dilekce_id}.docx"',
            "Cache-Control": "no-store, private",
            "Pragma": "no-cache",
        },
    )
