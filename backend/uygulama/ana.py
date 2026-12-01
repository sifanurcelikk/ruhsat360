from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from uygulama.api.yonlendirici import api_yonlendiricisi
from uygulama.ayarlar import Ayarlar, ayarlari_getir
from uygulama.gunluk import gunlugu_hazirla
from uygulama.hatalar import hata_yakalayicilari_ekle
from uygulama.istek_siniri import IstekGovdesiSiniri


def uygulamayi_olustur(ayarlar: Ayarlar | None = None) -> FastAPI:
    secilen_ayarlar = ayarlar or ayarlari_getir()
    gunlugu_hazirla()
    uygulama = FastAPI(title="Ruhsat360 API", version="0.1.0")
    uygulama.add_middleware(IstekGovdesiSiniri, en_cok_bayt=secilen_ayarlar.en_cok_istek_bayti)
    uygulama.add_middleware(
        CORSMiddleware,
        allow_origins=secilen_ayarlar.cors_kokenleri,
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )
    hata_yakalayicilari_ekle(uygulama)
    uygulama.include_router(api_yonlendiricisi)
    return uygulama


uygulama = uygulamayi_olustur()
