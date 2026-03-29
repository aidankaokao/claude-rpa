"""SQLite 任務紀錄：儲存每次爬取任務的基本資訊（非資料本身）"""

import json
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "scraper.db"


def init_db():
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS scrape_tasks (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                start_url   TEXT NOT NULL,
                config_json TEXT NOT NULL,
                started_at  TEXT DEFAULT (datetime('now')),
                total_rows  INTEGER DEFAULT 0,
                pages       INTEGER DEFAULT 0
            )
        """)


def save_task(start_url: str, config: dict, total_rows: int, pages: int) -> int:
    with sqlite3.connect(DB_PATH) as conn:
        cursor = conn.execute(
            "INSERT INTO scrape_tasks (start_url, config_json, total_rows, pages) VALUES (?, ?, ?, ?)",
            (start_url, json.dumps(config, ensure_ascii=False), total_rows, pages),
        )
        return cursor.lastrowid


def list_tasks(limit: int = 20) -> list[dict]:
    with sqlite3.connect(DB_PATH) as conn:
        rows = conn.execute(
            "SELECT id, start_url, started_at, total_rows, pages FROM scrape_tasks ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [
        {"id": r[0], "start_url": r[1], "started_at": r[2], "total_rows": r[3], "pages": r[4]}
        for r in rows
    ]
