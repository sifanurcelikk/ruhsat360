from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send


class IstekGovdesiSiniri:
    def __init__(self, app: ASGIApp, en_cok_bayt: int) -> None:
        self.app = app
        self.en_cok_bayt = en_cok_bayt

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        uzunluklar = [deger for ad, deger in scope["headers"] if ad.lower() == b"content-length"]
        uzunluk = int(uzunluklar[0]) if len(uzunluklar) == 1 and uzunluklar[0].isdigit() else None
        if uzunluk is not None and uzunluk > self.en_cok_bayt:
            await self._buyuk_yanit(scope, receive, send)
            return
        if uzunluklar and uzunluk is None:
            await JSONResponse(
                {"kod": "gecersiz_istek", "mesaj": "İstek başlığı geçersiz."}, status_code=400
            )(scope, receive, send)
            return

        govde = bytearray()
        while True:
            mesaj = await receive()
            if mesaj["type"] == "http.disconnect":
                return
            govde.extend(mesaj.get("body", b""))
            if len(govde) > self.en_cok_bayt:
                await self._buyuk_yanit(scope, receive, send)
                return
            if not mesaj.get("more_body", False):
                break

        iletildi = False

        async def sinirli_receive() -> Message:
            nonlocal iletildi
            if not iletildi:
                iletildi = True
                return {"type": "http.request", "body": bytes(govde), "more_body": False}
            return await receive()

        await self.app(scope, sinirli_receive, send)

    @staticmethod
    async def _buyuk_yanit(scope: Scope, receive: Receive, send: Send) -> None:
        await JSONResponse(
            {"kod": "istek_cok_buyuk", "mesaj": "İstek gövdesi çok büyük."}, status_code=413
        )(scope, receive, send)
