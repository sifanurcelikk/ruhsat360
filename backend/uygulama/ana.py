from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi

from uygulama.api.yonlendirici import api_yonlendiricisi
from uygulama.ayarlar import Ayarlar, ayarlari_getir
from uygulama.belge.katalog import KATALOG
from uygulama.belge.model import METIN_EN_COK_KARAKTER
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
        expose_headers=["Content-Disposition"],
    )
    hata_yakalayicilari_ekle(uygulama)
    uygulama.include_router(api_yonlendiricisi)

    def openapi_semasini_getir() -> dict:
        if uygulama.openapi_schema is None:
            sema = get_openapi(
                title=uygulama.title, version=uygulama.version, routes=uygulama.routes
            )
            modeller = {
                kimlik: kayit[1] for kimlik, kayit in KATALOG.items() if kayit[0].kullanilabilir
            }
            bilesenler = sema.setdefault("components", {}).setdefault("schemas", {})
            for model in modeller.values():
                model_semasi = model.model_json_schema(ref_template="#/components/schemas/{model}")
                for ozellik in model_semasi.get("properties", {}).values():
                    if ozellik.get("type") == "string":
                        ozellik["minLength"] = 1
                        ozellik["maxLength"] = METIN_EN_COK_KARAKTER
                        teknik_aciklama = (
                            "Teknik metin: yalnız boşluk ve ASCII kontrol karakterleri yasak; "
                            "Unicode kod noktası uzunluğu kullanılır."
                        )
                        ozellik["description"] = (
                            f"{ozellik['description']} {teknik_aciklama}"
                            if ozellik.get("description")
                            else teknik_aciklama
                        )
                bilesenler[model.__name__] = model_semasi
            islem = sema["paths"]["/api/v1/dilekceler/{dilekce_id}/olustur"]["post"]
            islem["requestBody"] = {
                "required": True,
                "description": "Gövde modeli dilekçe kimliğine göre seçilir: "
                + ", ".join(f"{kimlik}: {model.__name__}" for kimlik, model in modeller.items()),
                "content": {
                    "application/json": {
                        "schema": {
                            "oneOf": [
                                {"$ref": f"#/components/schemas/{model.__name__}"}
                                for model in modeller.values()
                            ]
                        }
                    }
                },
            }
            islem["responses"]["200"]["content"] = {
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
                    "schema": {"type": "string", "format": "binary"}
                }
            }
            for durum, aciklama in (
                ("404", "Bilinmeyen veya desteklenmeyen dilekçe."),
                ("413", "İstek gövdesi çok büyük."),
                ("422", "İstek verileri geçersiz."),
                ("503", "Şablon kullanılamıyor."),
            ):
                islem["responses"][durum] = {"description": aciklama}
            uygulama.openapi_schema = sema
        return uygulama.openapi_schema

    uygulama.openapi = openapi_semasini_getir
    return uygulama


uygulama = uygulamayi_olustur()
