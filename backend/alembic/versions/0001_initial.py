"""Create initial UrbanMind AI schema with PostGIS geography support.

Revision ID: 0001_initial
Revises:
Create Date: 2026-11-30
"""

from __future__ import annotations

from alembic import op
from sqlalchemy import text

from app.config import settings
from app.database import Base
from app import models  # noqa: F401

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None

TABLES = [
    "users",
    "locations",
    "reports",
    "report_images",
    "ai_analysis",
    "report_status_history",
    "notifications",
    "admin_actions",
    "prediction_results",
]


def upgrade() -> None:
    bind = op.get_bind()
    for name in TABLES:
        Base.metadata.tables[name].create(bind=bind, checkfirst=True)

    if settings.is_postgres:
        op.execute(text("CREATE EXTENSION IF NOT EXISTS postgis"))
        op.execute(text("ALTER TABLE locations ADD COLUMN IF NOT EXISTS geom geography(Point, 4326)"))
        op.execute(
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
        op.execute(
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
        op.execute(text("CREATE INDEX IF NOT EXISTS ix_locations_geom ON locations USING GIST (geom)"))


def downgrade() -> None:
    bind = op.get_bind()
    if settings.is_postgres:
        op.execute(text("DROP TRIGGER IF EXISTS trg_locations_geom ON locations"))
        op.execute(text("DROP INDEX IF EXISTS ix_locations_geom"))
    for name in reversed(TABLES):
        Base.metadata.tables[name].drop(bind=bind, checkfirst=True)
