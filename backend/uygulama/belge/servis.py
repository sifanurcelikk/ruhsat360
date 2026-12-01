from io import BytesIO
from pathlib import Path
from zipfile import BadZipFile

from docx.opc.exceptions import PackageNotFoundError
from docxtpl import DocxTemplate
from fastapi import HTTPException
from jinja2 import TemplateError
from lxml.etree import XMLSyntaxError

from uygulama.belge.model import IsYeriTeslimVerisi

SABLON_DIZINI = Path(__file__).resolve().parents[2] / "sablonlar"
SABLONLAR = {"8": ("8.docx", "8-uzun.docx")}


def pilot_sablonunu_sec(veri: IsYeriTeslimVerisi) -> str:
    return SABLONLAR["8"][1 if len(veri.iletisim_adresi) > 70 else 0]


def belge_olustur(dilekce_id: str, veri: IsYeriTeslimVerisi) -> bytes:
    if dilekce_id not in SABLONLAR:
        raise HTTPException(404, "Bilinmeyen dilekçe.")
    sablon_adi = pilot_sablonunu_sec(veri)
    degerler = veri.model_dump()
    sablon_yolu = SABLON_DIZINI / sablon_adi
    if not sablon_yolu.is_file() or sablon_yolu.stat().st_size > 5_000_000:
        raise HTTPException(503, "Şablon kullanılamıyor.")
    try:
        sablon = DocxTemplate(str(sablon_yolu))
        if sablon.get_undeclared_template_variables() != degerler.keys():
            raise HTTPException(503, "Şablon alanları eşleşmiyor.")
        sablon.render(degerler, autoescape=True)
        cikti = BytesIO()
        sablon.save(cikti)
        return cikti.getvalue()
    except (
        BadZipFile,
        PackageNotFoundError,
        TemplateError,
        XMLSyntaxError,
        ValueError,
        KeyError,
    ) as hata:
        raise HTTPException(503, "Şablon kullanılamıyor.") from hata
