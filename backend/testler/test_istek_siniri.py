import json

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from uygulama.ana import uygulamayi_olustur
from uygulama.ayarlar import Ayarlar
from uygulama.belge.model import IsYeriTeslimVerisi


def ornek_govde() -> bytes:
    veri = {alan: "Örnek" for alan in IsYeriTeslimVerisi.model_fields}
    return json.dumps(veri, ensure_ascii=False).encode("utf-8")


def test_yapilandirilabilir_sinir_ve_uzunluk_basligi(
    caplog: pytest.LogCaptureFixture,
) -> None:
    istemci = TestClient(
        uygulamayi_olustur(
            Ayarlar(
                ortam="test",
                en_cok_istek_bayti=128,
                cors_kokenleri=["http://localhost:5173"],
            )
        )
    )
    yanit = istemci.post(
        "/api/v1/dilekceler/8/olustur",
        content=ornek_govde(),
        headers={"Origin": "http://localhost:5173"},
    )
    assert yanit.status_code == 413
    assert yanit.json() == {"kod": "istek_cok_buyuk", "mesaj": "İstek gövdesi çok büyük."}
    assert yanit.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert "Örnek" not in caplog.text


@pytest.mark.parametrize("uzunluk", [None, "5", "gecersiz", "-1", "+5"])
def test_baslik_yok_hatalı_veya_kucuk_bildirilse_de_govde_denetlenir(
    uzunluk: str | None,
) -> None:
    istemci = TestClient(uygulamayi_olustur(Ayarlar(ortam="test", en_cok_istek_bayti=400)))
    parcalar = [ornek_govde(), b"x" * 300, b"y" * 300]
    basliklar = {"Content-Type": "application/json"}
    if uzunluk is not None:
        basliklar["Content-Length"] = uzunluk
    yanit = istemci.post("/api/v1/dilekceler/8/olustur", content=iter(parcalar), headers=basliklar)
    if uzunluk in {"gecersiz", "-1", "+5"}:
        assert yanit.status_code == 400
        assert yanit.json() == {"kod": "gecersiz_istek", "mesaj": "İstek başlığı geçersiz."}
    else:
        assert yanit.status_code == 413


def test_sinir_ayari_gecersiz_degerleri_reddeder() -> None:
    with pytest.raises(ValidationError):
        Ayarlar(ortam="test", en_cok_istek_bayti=0)
