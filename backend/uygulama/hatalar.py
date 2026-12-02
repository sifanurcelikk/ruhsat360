import logging
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from uygulama.belge.model import TeknikMetinModeli

kayitci = logging.getLogger(__name__)
ALAN_HATA_KODLARI = {"gerekli", "bos", "uzun", "kontrol_karakteri", "gecersiz"}


def guvenli_alan_hatalari(
    hata: RequestValidationError, veri_modeli: type[TeknikMetinModeli] | None
) -> list[dict[str, str]]:
    alanlar: list[dict[str, str]] = []
    if veri_modeli is None:
        return alanlar
    izinli_anahtarlar = veri_modeli.model_fields
    for ayrinti in hata.errors():
        konum = ayrinti.get("loc", ())
        if len(konum) != 2 or konum[0] != "body" or konum[1] not in izinli_anahtarlar:
            continue
        tur = ayrinti.get("type")
        kod = "gerekli" if tur == "missing" else tur
        if kod in ALAN_HATA_KODLARI:
            alanlar.append({"anahtar": konum[1], "kod": kod})
    return alanlar


def hata_yakalayicilari_ekle(uygulama: FastAPI) -> None:
    @uygulama.exception_handler(HTTPException)
    async def http_hatasi(_istek: Request, hata: HTTPException) -> JSONResponse:
        return JSONResponse(
            status_code=hata.status_code,
            content={"kod": "http_hatasi", "mesaj": "İstek işlenemedi."},
            headers=hata.headers,
        )

    @uygulama.exception_handler(RequestValidationError)
    async def dogrulama_hatasi(istek: Request, hata: RequestValidationError) -> JSONResponse:
        icerik: dict[str, object] = {
            "kod": "dogrulama_hatasi",
            "mesaj": "İstek verileri geçersiz.",
        }
        alanlar = guvenli_alan_hatalari(hata, getattr(istek.state, "veri_modeli", None))
        if alanlar:
            icerik["alanlar"] = alanlar
        return JSONResponse(
            status_code=422,
            content=icerik,
        )

    @uygulama.exception_handler(Exception)
    async def sunucu_hatasi(_istek: Request, _hata: Exception) -> JSONResponse:
        istek_kimligi = str(uuid4())
        kayitci.error("Beklenmeyen sunucu hatası; istek kimliği: %s", istek_kimligi)
        return JSONResponse(
            status_code=500,
            content={
                "kod": "sunucu_hatasi",
                "mesaj": "İşlem tamamlanamadı. Lütfen daha sonra tekrar deneyin.",
                "istekKimligi": istek_kimligi,
            },
        )
