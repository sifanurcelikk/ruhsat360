from fastapi import APIRouter

from uygulama.api.v1.dilekceler import dilekce_yonlendiricisi
from uygulama.api.v1.saglik import saglik_yonlendiricisi

api_yonlendiricisi = APIRouter(prefix="/api/v1")
api_yonlendiricisi.include_router(saglik_yonlendiricisi)
api_yonlendiricisi.include_router(dilekce_yonlendiricisi)
