import os
import subprocess
import sys
from pathlib import Path

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import ValidationError

from uygulama.ana import uygulamayi_olustur
from uygulama.ayarlar import Ayarlar


def test_saglik_ve_openapi() -> None:
    istemci = TestClient(uygulamayi_olustur(Ayarlar(ortam="test")))
    yanit = istemci.get("/api/v1/saglik")
    assert yanit.status_code == 200
    assert yanit.json() == {"durum": "calisiyor"}
    assert istemci.get("/openapi.json").status_code == 200
    assert istemci.get("/docs").status_code == 200


def test_cors_izin_listesi() -> None:
    ayarlar = Ayarlar(ortam="test", cors_kokenleri=["http://localhost:5173"])
    istemci = TestClient(uygulamayi_olustur(ayarlar))
    izinli = istemci.get("/api/v1/saglik", headers={"Origin": "http://localhost:5173"})
    izinsiz = istemci.get("/api/v1/saglik", headers={"Origin": "https://ornek.test"})
    assert izinli.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert "access-control-allow-origin" not in izinsiz.headers


def test_uretim_cors_guvenligi() -> None:
    with pytest.raises(ValidationError):
        Ayarlar(ortam="uretim", cors_kokenleri=["http://localhost:5173"])
    assert Ayarlar(ortam="uretim", cors_kokenleri=["https://ornek.test"]).cors_kokenleri == [
        "https://ornek.test"
    ]


@pytest.mark.parametrize(
    "koken",
    [
        "*",
        "https://*.ornek.test",
        "https://ornek.test/yol",
        "https://ornek.test?x=1",
        "https://kisi@ornek.test",
        "https://ornek.test:0",
        "https://ornek.test:",
        "https://ornek.test#",
        "https://",
    ],
)
def test_gecersiz_cors_kokeni_reddedilir(koken: str) -> None:
    with pytest.raises(ValidationError):
        Ayarlar(ortam="gelistirme", cors_kokenleri=[koken])


def test_uretimde_yerel_koken_reddedilir() -> None:
    with pytest.raises(ValidationError):
        Ayarlar(ortam="uretim", cors_kokenleri=["https://localhost:5173"])


def test_http_hatasi_durum_ve_basliklari_korur() -> None:
    uygulama = uygulamayi_olustur(Ayarlar(ortam="test"))

    @uygulama.get("/deneme-http")
    def deneme_http() -> None:
        raise HTTPException(401, detail="hassas ayrinti", headers={"WWW-Authenticate": "Bearer"})

    yanit = TestClient(uygulama).get("/deneme-http")
    assert yanit.status_code == 401
    assert yanit.headers["www-authenticate"] == "Bearer"
    assert yanit.json() == {"kod": "http_hatasi", "mesaj": "İstek işlenemedi."}
    assert "hassas ayrinti" not in yanit.text


def test_bilinmeyen_yol_merkezi_hata_sozlesmesi_kullanir() -> None:
    yanit = TestClient(uygulamayi_olustur(Ayarlar(ortam="test"))).get("/olmayan-yol")
    assert yanit.status_code == 404
    assert yanit.json() == {"kod": "http_hatasi", "mesaj": "İstek işlenemedi."}


def test_dogrulama_hatasi_girdiyi_sizdirmaz() -> None:
    uygulama = uygulamayi_olustur(Ayarlar(ortam="test"))

    @uygulama.get("/deneme-dogrulama")
    def deneme_dogrulama(sayi: int) -> dict[str, int]:
        return {"sayi": sayi}

    yanit = TestClient(uygulama).get("/deneme-dogrulama?sayi=sentetik-gizli-deger")
    assert yanit.status_code == 422
    assert yanit.json() == {"kod": "dogrulama_hatasi", "mesaj": "İstek verileri geçersiz."}
    assert "sentetik-gizli-deger" not in yanit.text


def test_beklenmeyen_hata_guvenli_yanit_ve_log(caplog: pytest.LogCaptureFixture) -> None:
    uygulama = uygulamayi_olustur(Ayarlar(ortam="test"))

    @uygulama.get("/deneme-sunucu")
    def deneme_sunucu() -> None:
        raise RuntimeError("sentetik-gizli-deger")

    yanit = TestClient(uygulama, raise_server_exceptions=False).get("/deneme-sunucu")
    assert yanit.status_code == 500
    assert yanit.json()["kod"] == "sunucu_hatasi"
    assert yanit.json()["istekKimligi"]
    assert "sentetik-gizli-deger" not in yanit.text
    assert "sentetik-gizli-deger" not in caplog.text


def test_env_yolu_calisma_dizininden_bagimsiz_ve_ortam_oncelikli(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    env_yolu = Ayarlar.model_config["env_file"]
    assert env_yolu == Path(__file__).resolve().parents[1] / ".env"
    ornek_env = tmp_path / ".env"
    ornek_env.write_text("RUHSAT_ORTAM=uretim\n", encoding="utf-8")
    monkeypatch.setenv("RUHSAT_ORTAM", "test")
    ayarlar = Ayarlar(_env_file=ornek_env)
    assert ayarlar.ortam == "test"


@pytest.mark.parametrize("dizin", ["kok", "backend"])
def test_farkli_dizinlerden_ayarlar_yuklenir(dizin: str) -> None:
    backend = Path(__file__).resolve().parents[1]
    calisma_dizini = backend.parent if dizin == "kok" else backend
    ortam = os.environ.copy()
    ortam["RUHSAT_ORTAM"] = "test"
    sonuc = subprocess.run(
        [
            sys.executable,
            "-c",
            "from uygulama.ayarlar import Ayarlar; print(Ayarlar().ortam)",
        ],
        cwd=calisma_dizini,
        env={**ortam, "PYTHONPATH": str(backend)},
        capture_output=True,
        text=True,
        check=True,
    )
    assert sonuc.stdout.strip() == "test"
