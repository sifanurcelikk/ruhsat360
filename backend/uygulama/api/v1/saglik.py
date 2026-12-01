from fastapi import APIRouter
from pydantic import BaseModel

saglik_yonlendiricisi = APIRouter(tags=["Sağlık"])


class SaglikYaniti(BaseModel):
    durum: str


@saglik_yonlendiricisi.get("/saglik", response_model=SaglikYaniti)
def saglik_durumu() -> SaglikYaniti:
    return SaglikYaniti(durum="calisiyor")
