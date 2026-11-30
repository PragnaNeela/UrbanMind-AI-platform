from __future__ import annotations

from collections.abc import Generator
from typing import Any

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


class Base(DeclarativeBase):
    pass


def _engine_kwargs() -> dict[str, Any]:
    kwargs: dict[str, Any] = {
        "pool_pre_ping": True,
        "future": True,
    }
    if settings.database_url.startswith("sqlite"):
        kwargs["connect_args"] = {"check_same_thread": False}
    return kwargs


engine = create_engine(settings.database_url, **_engine_kwargs())
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


if settings.database_url.startswith("sqlite"):

    @event.listens_for(engine, "connect")
    def _sqlite_pragmas(dbapi_connection: Any, _connection: Any) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def ensure_postgis_extensions() -> None:
    """Enable PostGIS and keep a geography column in sync with lat/lng.

    The application itself never requires PostGIS to run (SQLite is supported for
    local development/tests), but on PostgreSQL we use a real GiST-indexed
    geography column for nearby-report queries.
    """
    if not settings.is_postgres:
        return
    with engine.begin() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis"))
        conn.execute(text("ALTER TABLE locations ADD COLUMN IF NOT EXISTS geom geography(Point, 4326)"))
        conn.execute(
            text(
                """
                CREATE OR REPLACE FUNCTION sync_location_geom() RETURNS trigger AS $$
                BEGIN
                    IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
                        NEW.geom := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
                    ELSE
                        NEW.geom := NULL;
                    END IF;
                    RETURN NEW;
                END;
                $$ LANGUAGE plpgsql;
                """
            )
        )
        conn.execute(
            text(
                """
                DO $$
                BEGIN
                    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_locations_geom') THEN
                        CREATE TRIGGER trg_locations_geom
                        BEFORE INSERT OR UPDATE OF latitude, longitude ON locations
                        FOR EACH ROW EXECUTE FUNCTION sync_location_geom();
                    END IF;
                END $$;
                """
            )
        )
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_locations_geom ON locations USING GIST (geom)"
            )
        )
        conn.execute(text("UPDATE locations SET latitude = latitude WHERE geom IS NULL"))


def init_db() -> None:
    """Create tables. Production migrations are handled by Alembic."""
    Base.metadata.create_all(bind=engine)
    ensure_postgis_extensions()
