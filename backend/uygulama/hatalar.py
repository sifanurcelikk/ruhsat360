import logging
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

kayitci = logging.getLogger(__name__)


def hata_yakalayicilari_ekle(uygulama: FastAPI) -> None:
    @uygulama.exception_handler(HTTPException)
    async def http_hatasi(_istek: Request, hata: HTTPException) -> JSONResponse:
        return JSONResponse(
            status_code=hata.status_code,
            content={"kod": "http_hatasi", "mesaj": "İstek işlenemedi."},
            headers=hata.headers,
        )

    @uygulama.exception_handler(RequestValidationError)
    async def dogrulama_hatasi(_istek: Request, _hata: RequestValidationError) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={"kod": "dogrulama_hatasi", "mesaj": "İstek verileri geçersiz."},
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
