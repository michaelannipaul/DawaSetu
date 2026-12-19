from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.pool import NullPool
from .config import DATABASE_URL


def _normalize_async_url(url: str) -> str:
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+asyncpg://", 1)
    return url


ASYNC_DB_URL = _normalize_async_url(DATABASE_URL)
IS_SQLITE = ASYNC_DB_URL.startswith("sqlite")

engine = create_async_engine(
    ASYNC_DB_URL,
    echo=False,
    future=True,
    poolclass=NullPool if IS_SQLITE else None,
    connect_args={"check_same_thread": False} if IS_SQLITE else {},
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session
