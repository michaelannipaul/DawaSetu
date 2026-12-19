from dataclasses import dataclass
import os
from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class WeightPreset:
    w_coverage: float
    w_distance: float
    w_discount: float
    w_rating: float
    w_stock_risk: float


DAY_RADIUS_KM: float = 4.0
NIGHT_RADIUS_KM: float = 14.0
LATE_NIGHT_FEE_INR: float = 35.0
QR_LOCK_MINUTES: int = 30
ROAD_ESTIMATE_FACTOR: float = 1.25
OSRM_BASE_URL: str = os.getenv("OSRM_BASE_URL", "https://router.project-osrm.org")
OSRM_TIMEOUT_SECONDS: float = float(os.getenv("OSRM_TIMEOUT_SECONDS", "2.0"))

# Rider hub near Chinsurah Clock Tower, Hooghly
DEFAULT_RIDER_LAT: float = 22.8948
DEFAULT_RIDER_LNG: float = 88.3982

DAY_WEIGHTS = WeightPreset(
    w_coverage=0.50,
    w_distance=0.22,
    w_discount=0.12,
    w_rating=0.12,
    w_stock_risk=0.14,
)

NIGHT_WEIGHTS = WeightPreset(
    w_coverage=0.68,
    w_distance=0.12,
    w_discount=0.0,
    w_rating=0.15,
    w_stock_risk=0.15,
)

DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./dawasetu_backend.db")
CORS_ORIGINS: list[str] = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]
