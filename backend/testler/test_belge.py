import json
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

import pytest
from docx import Document
from docx.enum.text import WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt
from fastapi.testclient import TestClient

from uygulama.ana import uygulamayi_olustur
from uygulama.ayarlar import Ayarlar
from uygulama.belge.model import IsYeriTeslimVerisi
from uygulama.belge.sablon import (
    bos_paragraflari_azalt,
    iki_hucreye_ayir,
    ilk_satiri_digerleriyle_hizala,
)
from uygulama.belge.servis import belge_olustur, pilot_sablonunu_sec


@pytest.fixture
def sablon(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    belge = Document()
    paragraf = belge.add_paragraph("Sabit metin ")
    paragraf.alignment = 1
    paragraf.add_run("{{ mahalle }}").bold = True
    tablo = belge.add_table(rows=1, cols=1)
    tablo.cell(0, 0).text = "Sabit hücre {{ ada }}"
    belge.sections[0].header.paragraphs[0].text = "Üstbilgi"
    belge.sections[0].footer.paragraphs[0].text = "Altbilgi"
    belge.add_paragraph("İmza :")
    for anahtar in IsYeriTeslimVerisi.model_fields:
        if anahtar not in {"mahalle", "ada"}:
            belge.add_paragraph("{{ " + anahtar + " }}")
    yol = tmp_path / "8.docx"
    belge.save(yol)
    (tmp_path / "8-uzun.docx").write_bytes(yol.read_bytes())
    monkeypatch.setattr("uygulama.belge.servis.SABLON_DIZINI", tmp_path)
    return yol


@pytest.fixture
def veri() -> dict[str, str]:
    return {alan: "Örnek Türkçe & <güvenli>" for alan in IsYeriTeslimVerisi.model_fields}


def test_belge_icerigi_ve_yapisi(sablon: Path, veri: dict[str, str]) -> None:
    kaynak = sablon.read_bytes()
    cikti = belge_olustur("8", IsYeriTeslimVerisi(**veri))
    with ZipFile(BytesIO(cikti)) as paket:
        assert paket.testzip() is None
    belge = Document(BytesIO(cikti))
    assert belge.paragraphs[0].text == "Sabit metin " + veri["mahalle"]
    assert belge.paragraphs[0].alignment == 1
    assert belge.paragraphs[0].runs[1].bold
    assert belge.tables[0].cell(0, 0).text == "Sabit hücre " + veri["ada"]
    assert belge.sections[0].header.paragraphs[0].text == "Üstbilgi"
    assert belge.sections[0].footer.paragraphs[0].text == "Altbilgi"
    assert belge.paragraphs[1].text == "İmza :"
    assert "{{" not in " ".join(paragraf.text for paragraf in belge.paragraphs)
    assert sablon.read_bytes() == kaynak


def test_veri_icerigindeki_sablon_komutu_calistirilmaz(sablon: Path, veri: dict[str, str]) -> None:
    veri["mahalle"] = "{{ 7 * 7 }}"
    cikti = Document(BytesIO(belge_olustur("8", IsYeriTeslimVerisi(**veri))))
    assert "{{ 7 * 7 }}" in cikti.paragraphs[0].text
    assert "49" not in cikti.paragraphs[0].text


def test_birbirinden_bagimsiz_uretimler(sablon: Path, veri: dict[str, str]) -> None:
    ilk = Document(BytesIO(belge_olustur("8", IsYeriTeslimVerisi(**veri))))
    veri["mahalle"] = "İkinci örnek"
    ikinci = Document(BytesIO(belge_olustur("8", IsYeriTeslimVerisi(**veri))))
    assert "İkinci örnek" not in ilk.paragraphs[0].text
    assert "İkinci örnek" in ikinci.paragraphs[0].text


def test_api_durum_baslik_ve_gizlilik(sablon: Path, veri: dict[str, str]) -> None:
    istemci = TestClient(uygulamayi_olustur(Ayarlar(ortam="test")))
    yanit = istemci.post("/api/v1/dilekceler/8/olustur", json=veri)
    assert yanit.status_code == 200
    assert yanit.headers["content-type"].startswith(
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )
    assert yanit.headers["content-disposition"] == 'attachment; filename="dilekce-8.docx"'
    assert "no-store" in yanit.headers["cache-control"]
    assert Document(BytesIO(yanit.content)).paragraphs[0].text.endswith(veri["mahalle"])


@pytest.mark.parametrize("yol", ["olmayan", "..", "%2e%2e%2f8"])
def test_bilinmeyen_kimlik_reddedilir(sablon: Path, veri: dict[str, str], yol: str) -> None:
    yanit = TestClient(uygulamayi_olustur(Ayarlar(ortam="test"))).post(
        f"/api/v1/dilekceler/{yol}/olustur", json=veri
    )
    assert yanit.status_code in {404, 405}


def test_eksik_ve_gecersiz_veri_reddedilir(sablon: Path, veri: dict[str, str]) -> None:
    istemci = TestClient(uygulamayi_olustur(Ayarlar(ortam="test")))
    veri.pop("ada")
    yanit = istemci.post("/api/v1/dilekceler/8/olustur", json=veri)
    assert yanit.status_code == 422
    assert yanit.json()["alanlar"] == [{"anahtar": "ada", "kod": "gerekli"}]
    veri["ada"] = 123
    yanit = istemci.post("/api/v1/dilekceler/8/olustur", json=veri)
    assert yanit.status_code == 422
    assert "123" not in yanit.text
    veri["ada"] = "örnek"
    veri["bilinmeyen"] = "örnek"
    yanit = istemci.post("/api/v1/dilekceler/8/olustur", json=veri)
    assert yanit.status_code == 422
    assert "alanlar" not in yanit.json()


def test_cors_yalniz_izinli_kokene_indirme_basligini_acar(
    sablon: Path, veri: dict[str, str]
) -> None:
    istemci = TestClient(
        uygulamayi_olustur(Ayarlar(ortam="test", cors_kokenleri=["http://127.0.0.1:5173"]))
    )
    yanit = istemci.post(
        "/api/v1/dilekceler/8/olustur",
        json=veri,
        headers={"Origin": "http://127.0.0.1:5173"},
    )
    assert yanit.status_code == 200
    assert yanit.headers["access-control-expose-headers"] == "Content-Disposition"
    assert yanit.headers["access-control-allow-origin"] == "http://127.0.0.1:5173"


@pytest.mark.parametrize(
    ("deger", "kod"),
    [
        ("", "gerekli"),
        ("   ", "bos"),
        (None, "gecersiz"),
        (123, "gecersiz"),
        ("a" * 501, "uzun"),
        ("satir\nsonu", "kontrol_karakteri"),
    ],
)
def test_bos_ve_gecersiz_alan_guvenle_reddedilir(
    sablon: Path, veri: dict[str, str], deger: object, kod: str
) -> None:
    veri["mahalle"] = deger  # type: ignore[assignment]
    yanit = TestClient(uygulamayi_olustur(Ayarlar(ortam="test"))).post(
        "/api/v1/dilekceler/8/olustur", json=veri
    )
    assert yanit.status_code == 422
    assert yanit.json() == {
        "kod": "dogrulama_hatasi",
        "mesaj": "İstek verileri geçersiz.",
        "alanlar": [{"anahtar": "mahalle", "kod": kod}],
    }


def test_openapi_tam_veri_ister() -> None:
    sema = uygulamayi_olustur(Ayarlar(ortam="test")).openapi()["components"]["schemas"][
        "IsYeriTeslimVerisi"
    ]
    assert set(sema["required"]) == set(IsYeriTeslimVerisi.model_fields)


def test_uzun_kurgusal_degerler_kesilmez(sablon: Path, veri: dict[str, str]) -> None:
    for alan in ("mahalle", "cadde", "basvuran_ad_soyad", "iletisim_adresi"):
        veri[alan] = "Uzun Örnek " * 35
    cikti = Document(BytesIO(belge_olustur("8", IsYeriTeslimVerisi(**veri))))
    metin = " ".join(paragraf.text for paragraf in cikti.paragraphs)
    for alan in ("mahalle", "cadde", "basvuran_ad_soyad", "iletisim_adresi"):
        assert veri[alan] in metin


def test_eksik_ve_bozuk_sablon(sablon: Path, veri: dict[str, str]) -> None:
    sablon.unlink()
    istemci = TestClient(uygulamayi_olustur(Ayarlar(ortam="test")))
    assert istemci.post("/api/v1/dilekceler/8/olustur", json=veri).status_code == 503
    sablon.write_bytes(b"bozuk")
    assert istemci.post("/api/v1/dilekceler/8/olustur", json=veri).status_code == 503


def test_bozuk_xml_sablon_503_ve_guvenli_yanit(sablon: Path, veri: dict[str, str]) -> None:
    bozuk = sablon.with_suffix(".bozuk.docx")
    with ZipFile(sablon) as kaynak, ZipFile(bozuk, "w") as hedef:
        for bilgi in kaynak.infolist():
            icerik = b"<bozuk" if bilgi.filename == "word/document.xml" else kaynak.read(bilgi)
            hedef.writestr(bilgi, icerik)
    bozuk.replace(sablon)
    yanit = TestClient(uygulamayi_olustur(Ayarlar(ortam="test"))).post(
        "/api/v1/dilekceler/8/olustur", json=veri
    )
    assert yanit.status_code == 503
    assert yanit.json() == {"kod": "http_hatasi", "mesaj": "İstek işlenemedi."}
    assert str(sablon) not in yanit.text


def test_sablon_alanlari_eslesmelidir(sablon: Path, veri: dict[str, str]) -> None:
    belge = Document(sablon)
    belge.add_paragraph("{{ tanimsiz_alan }}")
    belge.save(sablon)
    yanit = TestClient(uygulamayi_olustur(Ayarlar(ortam="test"))).post(
        "/api/v1/dilekceler/8/olustur", json=veri
    )
    assert yanit.status_code == 503


def test_girdi_uygulama_loguna_yazilmaz(
    sablon: Path, veri: dict[str, str], caplog: pytest.LogCaptureFixture
) -> None:
    veri["mahalle"] = "sentetik-gizli-deger"
    TestClient(uygulamayi_olustur(Ayarlar(ortam="test"))).post(
        "/api/v1/dilekceler/8/olustur", json=veri
    )
    assert "sentetik-gizli-deger" not in caplog.text


def test_pilot_alanlari_envanterle_eslesir() -> None:
    envanter_yolu = Path(__file__).resolve().parents[2] / "docs" / "dilekce-envanteri.json"
    envanter = json.loads(envanter_yolu.read_text(encoding="utf-8"))
    pilot = next(kayit for kayit in envanter["dilekceler"] if kayit["id"] == "8")
    assert all(alan["durum"] == "dogrulandi" for alan in pilot["alan_eslestirmeleri"])
    assert {alan["anahtar"] for alan in pilot["alan_eslestirmeleri"]} == set(
        IsYeriTeslimVerisi.model_fields
    )


@pytest.mark.parametrize("uzun", [False, True])
def test_basvuran_ve_iletisim_yerlesimi(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, veri: dict[str, str], uzun: bool
) -> None:
    belge = Document()
    basvuran = belge.add_paragraph()
    basvuran.paragraph_format.left_indent = Inches(2.95)
    basvuran.paragraph_format.first_line_indent = Inches(0.49)
    for etiket, anahtar in (
        ("T.C Kimlik No : ", "basvuran_tc_kimlik_no"),
        ("Belediye Sicil No: : ", "belediye_sicil_no"),
        ("Adı Soyadı : ", "basvuran_ad_soyad"),
    ):
        basvuran.add_run(etiket)
        basvuran.add_run("{{ " + anahtar + " }}")
        basvuran.add_run().add_break(WD_BREAK.LINE)
    basvuran.add_run("İmza :")
    ilk_satiri_digerleriyle_hizala(belge, 0)
    iletisim = belge.add_paragraph()
    iletisim.add_run("Gsm").underline = True
    iletisim.add_run(" : ").underline = True
    iletisim.add_run("{{ gsm }}").underline = True
    iletisim.add_run("Adres:").underline = True
    iletisim.add_run(" {{ iletisim_adresi }}")
    for run in iletisim.runs:
        run.font.name = "Times New Roman"
        run.font.size = Pt(12)
        run.bold = True
    belge.add_paragraph("Sabit son metin")
    iki_hucreye_ayir(belge, 1, (0, 1, 2), (3, 4), Inches(3.5))
    for anahtar in IsYeriTeslimVerisi.model_fields:
        if anahtar not in {
            "basvuran_tc_kimlik_no",
            "belediye_sicil_no",
            "basvuran_ad_soyad",
            "gsm",
            "iletisim_adresi",
        }:
            belge.add_paragraph("{{ " + anahtar + " }}")
    sablon = tmp_path / "8.docx"
    belge.save(sablon)
    (tmp_path / "8-uzun.docx").write_bytes(sablon.read_bytes())
    monkeypatch.setattr("uygulama.belge.servis.SABLON_DIZINI", tmp_path)
    veri.update(
        basvuran_tc_kimlik_no="00000000000",
        belediye_sicil_no="000123",
        basvuran_ad_soyad="Deniz Örnek" + (" Uzunsoyadı" * 4 if uzun else ""),
        gsm="0500 000 00 00",
        iletisim_adresi="Örnek Mah. Gül Sok. No: 4" + (" Daire: 12" * 5 if uzun else ""),
    )
    cikti = Document(BytesIO(belge_olustur("8", IsYeriTeslimVerisi(**veri))))
    basvuran = cikti.paragraphs[0]
    assert basvuran.paragraph_format.first_line_indent == 0
    assert basvuran.paragraph_format.left_indent == Inches(2.95)
    assert basvuran.text.count("\n") == 3
    assert basvuran.text.split("\n") == [
        "T.C Kimlik No : " + veri["basvuran_tc_kimlik_no"],
        "Belediye Sicil No: : " + veri["belediye_sicil_no"],
        "Adı Soyadı : " + veri["basvuran_ad_soyad"],
        "İmza :",
    ]
    assert len(cikti.tables) == 1
    sol, sag = cikti.tables[0].rows[0].cells
    assert sol.text == "Gsm : " + veri["gsm"]
    assert sag.text == "Adres: " + veri["iletisim_adresi"]
    assert sol.paragraphs[0].runs[0].underline
    assert sag.paragraphs[0].runs[0].underline
    for hucre in (sol, sag):
        for run in hucre.paragraphs[0].runs:
            assert run.font.name == "Times New Roman"
            assert run.font.size == Pt(12)
            assert run.bold
    assert cikti.paragraphs[1].text == "Sabit son metin"
    assert sol.width == Inches(3.5)
    bolum = cikti.sections[0]
    assert sag.width == bolum.page_width - bolum.left_margin - bolum.right_margin - Inches(3.5)
    xml = cikti.tables[0]._tbl.xml
    assert xml.count('w:val="nil"') == 6
    assert "w:tcMar" in xml
    assert "w:tab" not in xml


def test_pilot_uzun_yerlesim_secimi_ve_bosluk_azaltma() -> None:
    veri = {alan: "Örnek" for alan in IsYeriTeslimVerisi.model_fields}
    normal = IsYeriTeslimVerisi(**veri)
    assert pilot_sablonunu_sec(normal) == "8.docx"
    veri["iletisim_adresi"] = "Örnek adres " * 7
    assert pilot_sablonunu_sec(IsYeriTeslimVerisi(**veri)) == "8-uzun.docx"

    belge = Document()
    belge.add_paragraph("Ekler")
    belge.add_paragraph()
    belge.add_paragraph()
    belge.add_paragraph()
    belge.add_paragraph("İletişim Bilgileri")
    bos_paragraflari_azalt(belge, (1, 2, 3))
    assert [paragraf.text for paragraf in belge.paragraphs] == [
        "Ekler",
        "İletişim Bilgileri",
    ]


def test_gorunmeyen_word_ogesi_olan_paragraf_kaldirilmaz() -> None:
    belge = Document()
    paragraf = belge.add_paragraph()
    im = OxmlElement("w:bookmarkStart")
    im.set(qn("w:id"), "1")
    im.set(qn("w:name"), "ornek")
    paragraf._p.append(im)
    with pytest.raises(ValueError, match="Yalnız boş"):
        bos_paragraflari_azalt(belge, (0,))
    assert belge.paragraphs[0]._p.xpath(".//w:bookmarkStart")
