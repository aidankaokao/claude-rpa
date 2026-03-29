"""SQLite 資料庫 — 巨集 CRUD

資料表：
  macros (id, name, duration, event_count, platform, created_at, events_json)
"""

import sqlite3
import json
from pathlib import Path
from models import Macro, MacroMeta, InputEvent

DB_PATH = Path(__file__).parent / "macros.db"


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with get_conn() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS macros (
                id          TEXT PRIMARY KEY,
                name        TEXT NOT NULL,
                duration    REAL NOT NULL,
                event_count INTEGER NOT NULL,
                platform    TEXT NOT NULL,
                created_at  TEXT NOT NULL,
                events_json TEXT NOT NULL
            )
        """)
        conn.commit()


def save_macro(macro: Macro):
    with get_conn() as conn:
        conn.execute(
            """INSERT OR REPLACE INTO macros
               (id, name, duration, event_count, platform, created_at, events_json)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (
                macro.id,
                macro.name,
                macro.duration,
                macro.event_count,
                macro.platform,
                macro.created_at,
                json.dumps([e.model_dump() for e in macro.events]),
            ),
        )
        conn.commit()


def list_macros() -> list[MacroMeta]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT id, name, duration, event_count, platform, created_at "
            "FROM macros ORDER BY created_at DESC"
        ).fetchall()
    return [MacroMeta(**dict(r)) for r in rows]


def get_macro(macro_id: str) -> Macro | None:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM macros WHERE id = ?", (macro_id,)
        ).fetchone()
    if not row:
        return None
    data = dict(row)
    events = [InputEvent(**e) for e in json.loads(data.pop("events_json"))]
    return Macro(**data, events=events)


def delete_macro(macro_id: str) -> bool:
    with get_conn() as conn:
        cur = conn.execute("DELETE FROM macros WHERE id = ?", (macro_id,))
        conn.commit()
    return cur.rowcount > 0
