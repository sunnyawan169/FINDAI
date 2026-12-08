"""Copy all FindAI data from the local SQLite database into Supabase (PostgreSQL).

Usage (from findai/backend, with DATABASE_URL in .env pointing at Supabase):
    python ../scripts/migrate_to_supabase.py            # copy findai.db -> Supabase
    python ../scripts/migrate_to_supabase.py --check    # only test the connection
    python ../scripts/migrate_to_supabase.py --force    # overwrite non-empty tables

The target tables are created automatically. Tables are copied parent-first
so foreign keys are always satisfied.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "backend"))

from sqlalchemy import create_engine, func, select, text  # noqa: E402

from app.config import settings  # noqa: E402
from app.database import Base  # noqa: E402
import app.models  # noqa: E402,F401  (registers all tables)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", default="sqlite:///./findai.db")
    ap.add_argument("--target", default=settings.database_url)
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    if not args.target.startswith("postgresql"):
        print("DATABASE_URL is not a PostgreSQL/Supabase URL. Set it in backend/.env first.")
        return 1

    target = create_engine(args.target, pool_pre_ping=True)
    with target.connect() as conn:
        version = conn.execute(text("select version()")).scalar()
    print(f"Connected to Supabase: {version.split(',')[0]}")
    if args.check:
        return 0

    Base.metadata.create_all(target)
    print("Tables created / verified.")

    source = create_engine(args.source)
    tables = Base.metadata.sorted_tables  # parents before children

    with target.begin() as dst:
        non_empty = [t.name for t in tables if dst.execute(select(func.count()).select_from(t)).scalar()]
        if non_empty and not args.force:
            print(f"Target already has data in: {', '.join(non_empty)}. Re-run with --force to replace it.")
            return 1
        for t in reversed(tables):  # children first when clearing
            dst.execute(t.delete())

        with source.connect() as src:
            for t in tables:
                src_cols = {c["name"] for c in src.dialect.get_columns(src, t.name)} if \
                    src.dialect.has_table(src, t.name) else set()
                if not src_cols:
                    print(f"  {t.name:22s} skipped (not in source)")
                    continue
                cols = [c for c in t.columns if c.name in src_cols]
                rows = [dict(r._mapping) for r in src.execute(select(*cols))]
                if rows:
                    dst.execute(t.insert(), rows)
                print(f"  {t.name:22s} {len(rows):6d} rows")

    print("Done. Restart the backend; it now uses Supabase.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
