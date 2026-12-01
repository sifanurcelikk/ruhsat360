from copy import deepcopy

from docx.document import Document
from docx.enum.text import WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt


def satir_ayiricisini_koru(belge: Document, paragraf: int, run_sirasi: int) -> None:
    run = belge.paragraphs[paragraf].runs[run_sirasi]
    if run.text != "\t":
        raise ValueError("Beklenen satır ayırıcı sekme bulunamadı.")
    run.text = ""
    run.add_break(WD_BREAK.LINE)


def ilk_satiri_digerleriyle_hizala(belge: Document, paragraf: int) -> None:
    belge.paragraphs[paragraf].paragraph_format.first_line_indent = Pt(0)


def iki_hucreye_ayir(
    belge: Document,
    paragraf: int,
    sol_runlar: tuple[int, ...],
    sag_runlar: tuple[int, ...],
    sol_genislik: int,
) -> None:
    kaynak = belge.paragraphs[paragraf]
    bolum = belge.sections[0]
    toplam_genislik = bolum.page_width - bolum.left_margin - bolum.right_margin
    if not 0 < sol_genislik < toplam_genislik:
        raise ValueError("Hücre genişlikleri sayfa alanına sığmıyor.")
    tablo = belge.add_table(rows=1, cols=2)
    tablo.autofit = False
    for sira, (genislik, run_siralari) in enumerate(
        ((sol_genislik, sol_runlar), (toplam_genislik - sol_genislik, sag_runlar))
    ):
        hucre = tablo.cell(0, sira)
        hucre.width = genislik
        tablo.columns[sira].width = genislik
        hucre_paragrafi = hucre.paragraphs[0]
        if kaynak._p.pPr is not None:
            hucre_paragrafi._p.insert(0, deepcopy(kaynak._p.pPr))
        for run_sirasi in run_siralari:
            hucre_paragrafi._p.append(deepcopy(kaynak.runs[run_sirasi]._r))
        kenar_bosluklari = OxmlElement("w:tcMar")
        for kenar in ("top", "left", "bottom", "right"):
            ayar = OxmlElement(f"w:{kenar}")
            ayar.set(qn("w:w"), "0")
            ayar.set(qn("w:type"), "dxa")
            kenar_bosluklari.append(ayar)
        hucre._tc.get_or_add_tcPr().append(kenar_bosluklari)
    kenarliklar = OxmlElement("w:tblBorders")
    for kenar in ("top", "left", "bottom", "right", "insideH", "insideV"):
        ayar = OxmlElement(f"w:{kenar}")
        ayar.set(qn("w:val"), "nil")
        kenarliklar.append(ayar)
    tablo._tbl.tblPr.append(kenarliklar)
    kaynak._p.addnext(tablo._tbl)
    kaynak._element.getparent().remove(kaynak._element)


def bos_paragraflari_azalt(belge: Document, paragraf_siralari: tuple[int, ...]) -> None:
    for sira in sorted(paragraf_siralari, reverse=True):
        paragraf = belge.paragraphs[sira]
        if paragraf.text or any(oge.tag != qn("w:pPr") for oge in paragraf._p):
            raise ValueError("Yalnız boş paragraflar kaldırılabilir.")
        paragraf._element.getparent().remove(paragraf._element)
