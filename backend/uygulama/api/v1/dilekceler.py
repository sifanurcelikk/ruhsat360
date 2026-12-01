from fastapi import APIRouter
from fastapi.responses import Response

from uygulama.belge.model import IsYeriTeslimVerisi
from uygulama.belge.servis import belge_olustur

dilekce_yonlendiricisi = APIRouter(tags=["Dilekçeler"])
DOCX_TURU = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


@dilekce_yonlendiricisi.post("/dilekceler/{dilekce_id}/olustur")
def dilekce_olustur(dilekce_id: str, veri: IsYeriTeslimVerisi) -> Response:
    icerik = belge_olustur(dilekce_id, veri)
    return Response(
        content=icerik,
        media_type=DOCX_TURU,
        headers={
            "Content-Disposition": f'attachment; filename="dilekce-{dilekce_id}.docx"',
            "Cache-Control": "no-store, private",
            "Pragma": "no-cache",
        },
    )
