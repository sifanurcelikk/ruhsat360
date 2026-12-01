from functools import lru_cache
from ipaddress import ip_address
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Ayarlar(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[1] / ".env",
        env_prefix="RUHSAT_",
        extra="ignore",
    )

    ortam: Literal["gelistirme", "test", "uretim"] = "gelistirme"
    cors_kokenleri: list[str] = Field(default_factory=list)
    en_cok_istek_bayti: int = Field(default=32768, ge=1, le=1048576)

    @model_validator(mode="after")
    def cors_kokenlerini_dogrula(self) -> "Ayarlar":
        for koken in self.cors_kokenleri:
            try:
                adres = urlsplit(koken)
                gecersiz = (
                    adres.scheme not in {"http", "https"}
                    or not adres.hostname
                    or adres.username is not None
                    or adres.password is not None
                    or adres.path != ""
                    or adres.query != ""
                    or adres.fragment != ""
                    or "*" in koken
                    or any(karakter.isspace() for karakter in koken)
                    or adres.port is not None
                    and not 1 <= adres.port <= 65535
                    or adres.netloc != adres.netloc.lower()
                    or adres.geturl() != koken
                    or adres.netloc.endswith(":")
                )
            except ValueError as hata:
                raise ValueError("Geçersiz CORS kökeni.") from hata
            if gecersiz:
                raise ValueError("Geçersiz CORS kökeni.")
            if self.ortam == "uretim" and adres.scheme != "https":
                raise ValueError("Üretim ortamında CORS kökenleri HTTPS olmalıdır.")
            if self.ortam == "uretim":
                try:
                    yerel_adres = not ip_address(adres.hostname).is_global
                except ValueError:
                    yerel_adres = adres.hostname == "localhost" or adres.hostname.endswith(
                        ".localhost"
                    )
                if yerel_adres:
                    raise ValueError("Üretimde yerel CORS kökeni kullanılamaz.")
        return self


@lru_cache
def ayarlari_getir() -> Ayarlar:
    return Ayarlar()
