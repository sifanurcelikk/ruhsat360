import hashlib
import json
from pathlib import Path

from docx import Document
from docx.shared import Inches

from uygulama.belge.sablon import (
    bos_paragraflari_azalt,
    iki_hucreye_ayir,
    ilk_satiri_digerleriyle_hizala,
    satir_ayiricisini_koru,
)

KOK = Path(__file__).resolve().parents[2]
KAYNAK_DIZINI = KOK / "kaynak-belgeler"
CIKTI = KOK / "backend" / "sablonlar" / "8.docx"
CIKTI_UZUN = KOK / "backend" / "sablonlar" / "8-uzun.docx"


def alani_yerlestir(
    belge: Document, paragraf: int, anahtar: str, ilk: int, son: int, on: str = ""
) -> None:
    runlar = belge.paragraphs[paragraf].runs
    runlar[ilk].text = on + "{{ " + anahtar + " }}"
    for sira in range(ilk + 1, son + 1):
        runlar[sira].text = ""


def pilot_sablonu_hazirla() -> None:
    envanter = json.loads((KOK / "docs" / "dilekce-envanteri.json").read_text(encoding="utf-8"))
    pilot = next(kayit for kayit in envanter["dilekceler"] if kayit["id"] == "8")
    bilgi = pilot["kaynak_dosyalar"][0]
    kaynak = (KAYNAK_DIZINI / bilgi["ad"]).resolve()
    if kaynak.parent != KAYNAK_DIZINI.resolve():
        raise ValueError("Kaynak yolu geçersiz.")
    ozet = hashlib.sha256(kaynak.read_bytes()).hexdigest()
    if ozet != bilgi["sha256"]:
        raise ValueError("Kaynak özeti envanterle eşleşmiyor.")
    belge = Document(kaynak)
    donusumler = [
        (1, "basvuru_tarihi", 0, 4, ""),
        (3, "mahalle", 3, 4, ""),
        (3, "cadde", 7, 8, ""),
        (3, "sokak", 12, 13, ""),
        (3, "pafta", 17, 19, ""),
        (3, "ada", 22, 23, ""),
        (3, "parsel", 26, 27, ""),
        (5, "basvuran_tc_kimlik_no", 2, 4, ": "),
        (5, "belediye_sicil_no", 8, 9, ": "),
        (5, "basvuran_ad_soyad", 14, 14, ""),
        (15, "gsm", 2, 8, ""),
        (15, "iletisim_adresi", 10, 17, ""),
    ]
    if {alan["anahtar"] for alan in pilot["alan_eslestirmeleri"]} != {
        satir[1] for satir in donusumler
    }:
        raise ValueError("Pilot alanları envanterle eşleşmiyor.")
    for paragraf, anahtar, ilk, son, on in donusumler:
        alani_yerlestir(belge, paragraf, anahtar, ilk, son, on)
    for run_sirasi in (5, 10, 15):
        satir_ayiricisini_koru(belge, 5, run_sirasi)
    ilk_satiri_digerleriyle_hizala(belge, 5)
    belge.paragraphs[15].runs[10].text = " {{ iletisim_adresi }}"
    iki_hucreye_ayir(belge, 15, (0, 1, 2), (9, 10), Inches(3.5))
    CIKTI.parent.mkdir(parents=True, exist_ok=True)
    belge.save(CIKTI)
    uzun_belge = Document(CIKTI)
    bos_paragraflari_azalt(uzun_belge, (11, 12, 13))
    uzun_belge.save(CIKTI_UZUN)
    if hashlib.sha256(kaynak.read_bytes()).hexdigest() != ozet:
        raise RuntimeError("Kaynak özeti değişti.")
    print(f"Pilot şablon hazır: {CIKTI}")


if __name__ == "__main__":
    pilot_sablonu_hazirla()
