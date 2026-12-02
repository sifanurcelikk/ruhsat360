import pytest
from fastapi.testclient import TestClient
from pydantic import Field, ValidationError

from uygulama.ana import uygulamayi_olustur
from uygulama.ayarlar import Ayarlar
from uygulama.belge.katalog import KATALOG, DilekceOzeti
from uygulama.belge.model import METIN_EN_COK_KARAKTER, IsYeriTeslimVerisi, TeknikMetinModeli


@pytest.fixture
def istemci() -> TestClient:
    return TestClient(uygulamayi_olustur(Ayarlar(ortam="test")))


def test_yalniz_pilot_listelenir(istemci: TestClient) -> None:
    yanit = istemci.get("/api/v1/dilekceler")
    assert yanit.status_code == 200
    assert yanit.json() == {
        "dilekceler": [
            {
                "id": "8",
                "kategori": "Yapım ve denetim",
                "konu": "İş Yeri Teslim",
                "kullanilabilir": True,
            }
        ]
    }


def test_pilot_semasi_modelle_ve_dogrulamayla_tutarli(istemci: TestClient) -> None:
    yanit = istemci.get("/api/v1/dilekceler/8")
    assert yanit.status_code == 200
    sema = yanit.json()
    assert sema["sema_surumu"] == 1
    alanlar = sema["alanlar"]
    assert len(alanlar) == 12
    assert {alan["anahtar"] for alan in alanlar} == set(IsYeriTeslimVerisi.model_fields)
    assert [alan["sira"] for alan in alanlar] == list(range(1, 13))
    assert {alan["grup"] for alan in alanlar} == {"başvuru", "taşınmaz", "başvuran", "iletişim"}
    for alan in alanlar:
        model_alani = IsYeriTeslimVerisi.model_fields[alan["anahtar"]]
        assert alan["etiket"] == model_alani.title
        assert alan["veri_turu"] == "metin"
        beklenen_gorunum = "cok_satir" if alan["anahtar"] == "iletisim_adresi" else "tek_satir"
        assert alan["gorunum"] == beklenen_gorunum
        assert alan["teknik_zorunlu"] == model_alani.is_required()
        assert alan["dogrulama"] == {
            "en_cok_karakter": METIN_EN_COK_KARAKTER,
            "bosluk_disi_karakter_gerekli": True,
            "ascii_kontrol_karakterleri_yasak": True,
        }


@pytest.mark.parametrize("kimlik", ["9", "bilinmeyen", ".."])
def test_bilinmeyen_form_semasi_guvenle_reddedilir(istemci: TestClient, kimlik: str) -> None:
    yanit = istemci.get(f"/api/v1/dilekceler/{kimlik}")
    assert yanit.status_code == 404
    assert yanit.json() == {"kod": "http_hatasi", "mesaj": "İstek işlenemedi."}


def test_openapi_yeni_endpointleri_tanimlar(istemci: TestClient) -> None:
    yollar = istemci.get("/openapi.json").json()["paths"]
    assert "get" in yollar["/api/v1/dilekceler"]
    assert "get" in yollar["/api/v1/dilekceler/{dilekce_id}"]
    assert "post" in yollar["/api/v1/dilekceler/{dilekce_id}/olustur"]


class SentetikVeri(TeknikMetinModeli):
    kod: str = Field(title="Kod", json_schema_extra={"grup": "test", "sira": 1})
    aciklama: str = Field(title="Açıklama", json_schema_extra={"grup": "test", "sira": 2})


def test_post_katalog_modelini_kullanir_ve_openapi_ile_eslesir(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setitem(
        KATALOG,
        "99",
        (
            DilekceOzeti(id="99", kategori="Test", konu="Sentetik", kullanilabilir=True),
            SentetikVeri,
            1,
        ),
    )
    yakalanan: list[SentetikVeri] = []

    def sentetik_belge(_kimlik: str, veri: SentetikVeri) -> bytes:
        yakalanan.append(veri)
        return b"PK\x03\x04sentetik"

    monkeypatch.setattr("uygulama.api.v1.dilekceler.belge_olustur", sentetik_belge)
    istemci = TestClient(uygulamayi_olustur(Ayarlar(ortam="test")))
    sema = istemci.get("/api/v1/dilekceler/99").json()
    assert [alan["anahtar"] for alan in sema["alanlar"]] == ["kod", "aciklama"]
    eksik = istemci.post("/api/v1/dilekceler/99/olustur", json={"kod": "SENTETIK"})
    assert eksik.status_code == 422
    assert eksik.json()["alanlar"] == [{"anahtar": "aciklama", "kod": "gerekli"}]
    assert (
        istemci.post(
            "/api/v1/dilekceler/99/olustur", json={"kod": "S", "aciklama": "A"}
        ).status_code
        == 200
    )
    assert yakalanan[0].model_dump() == {"kod": "S", "aciklama": "A"}
    api = istemci.get("/openapi.json").json()
    istek_semasi = api["paths"]["/api/v1/dilekceler/{dilekce_id}/olustur"]["post"]["requestBody"]
    assert {"$ref": "#/components/schemas/SentetikVeri"} in istek_semasi["content"][
        "application/json"
    ]["schema"]["oneOf"]
    assert set(api["components"]["schemas"]["SentetikVeri"]["required"]) == {"kod", "aciklama"}
    assert api["components"]["schemas"]["SentetikVeri"]["properties"]["kod"]["maxLength"] == 500
    yanit_turleri = api["paths"]["/api/v1/dilekceler/{dilekce_id}/olustur"]["post"]["responses"][
        "200"
    ]["content"]
    assert (
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document" in yanit_turleri
    )


@pytest.mark.parametrize("govde", [{}, {"mahalle": "x"}, "{"])
def test_bilinmeyen_post_once_404_doner(istemci: TestClient, govde: object) -> None:
    yanit = (
        istemci.post("/api/v1/dilekceler/9/olustur", json=govde)
        if not isinstance(govde, str)
        else istemci.post("/api/v1/dilekceler/9/olustur", content=govde)
    )
    assert yanit.status_code == 404
    assert yanit.json() == {"kod": "http_hatasi", "mesaj": "İstek işlenemedi."}


def test_bilinen_post_json_olmayan_govdeyi_guvenle_reddeder(istemci: TestClient) -> None:
    yanit = istemci.post(
        "/api/v1/dilekceler/8/olustur",
        content='{"mahalle":"sentetik-gizli-deger"}',
        headers={"Content-Type": "text/plain"},
    )
    assert yanit.status_code == 422
    assert yanit.json() == {"kod": "dogrulama_hatasi", "mesaj": "İstek verileri geçersiz."}
    assert "sentetik-gizli-deger" not in yanit.text


def test_bilinen_post_bozuk_json_icin_guvenli_422_doner(istemci: TestClient) -> None:
    yanit = istemci.post(
        "/api/v1/dilekceler/8/olustur",
        content='{"mahalle":"sentetik-gizli-deger"',
        headers={"Content-Type": "application/json"},
    )
    assert yanit.status_code == 422
    assert yanit.json() == {"kod": "dogrulama_hatasi", "mesaj": "İstek verileri geçersiz."}
    assert "sentetik-gizli-deger" not in yanit.text


@pytest.mark.parametrize(
    ("deger", "kod"),
    [
        (" ", "bos"),
        ("\ufeff", "bos"),
        ("\u0085", "bos"),
        ("\u00a0", "bos"),
        ("\u2003\u3000", "bos"),
        ("\n", "kontrol_karakteri"),
        ("\t", "kontrol_karakteri"),
        ("\x7f", "kontrol_karakteri"),
        ("😀" * 501, "uzun"),
    ],
)
def test_ortak_unicode_kurali(deger: str, kod: str) -> None:
    with pytest.raises(ValidationError) as hata:
        SentetikVeri(kod=deger, aciklama="Örnek")
    assert hata.value.errors()[0]["type"] == kod
    assert SentetikVeri(kod="😀" * 500, aciklama="Örnek").kod == "😀" * 500
