"""Case 10: Full RPA App — SQLite database layer (SQLAlchemy Core)

Tables:
  workflows    — workflow definitions
  executions   — execution history
  schedules    — scheduler config
  activity_log — general activity log
"""

from __future__ import annotations
import os
import sys
import sqlite3
import json
from pathlib import Path
from datetime import datetime, timezone

# When running as a PyInstaller bundle, write the database next to the
# executable (writable). In development, keep it inside the backend folder.
if getattr(sys, 'frozen', False):
    _data_dir = Path(os.environ.get('DATA_DIR', str(Path(sys.executable).parent)))
    _data_dir.mkdir(parents=True, exist_ok=True)
else:
    _data_dir = Path(__file__).parent

DB_PATH = _data_dir / "rpa.db"


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


def init_db() -> None:
    with _connect() as conn:
        conn.executescript("""
            PRAGMA journal_mode=WAL;
        """)
        # Run migration for existing databases
        for col, definition in [
            ("schedule_type", "TEXT NOT NULL DEFAULT 'interval'"),
            ("scheduled_time", "TEXT"),
        ]:
            try:
                conn.execute(f"ALTER TABLE schedules ADD COLUMN {col} {definition}")
                conn.commit()
            except Exception:
                pass  # column already exists
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS workflows (
                id          TEXT PRIMARY KEY,
                name        TEXT NOT NULL,
                definition  TEXT NOT NULL,
                created_at  TEXT NOT NULL,
                updated_at  TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS executions (
                id            TEXT PRIMARY KEY,
                workflow_id   TEXT NOT NULL DEFAULT '',
                workflow_name TEXT NOT NULL DEFAULT '',
                status        TEXT NOT NULL DEFAULT 'running',
                started_at    TEXT NOT NULL,
                finished_at   TEXT,
                node_results  TEXT NOT NULL DEFAULT '{}',
                variables     TEXT NOT NULL DEFAULT '{}'
            );

            CREATE TABLE IF NOT EXISTS schedules (
                id               TEXT PRIMARY KEY,
                name             TEXT NOT NULL,
                workflow_id      TEXT NOT NULL,
                workflow_name    TEXT NOT NULL DEFAULT '',
                schedule_type    TEXT NOT NULL DEFAULT 'interval',
                interval_seconds INTEGER NOT NULL DEFAULT 60,
                scheduled_time   TEXT,
                enabled          INTEGER NOT NULL DEFAULT 1,
                last_run         TEXT,
                created_at       TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS activity_log (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                message     TEXT NOT NULL,
                level       TEXT NOT NULL DEFAULT 'info',
                created_at  TEXT NOT NULL
            );
        """)


# ── Workflows ─────────────────────────────────────────────────────────────────

def list_workflows() -> list[dict]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT * FROM workflows ORDER BY updated_at DESC"
        ).fetchall()
    return [dict(r) for r in rows]


def get_workflow(wf_id: str) -> dict | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM workflows WHERE id = ?", (wf_id,)
        ).fetchone()
    return dict(row) if row else None


def upsert_workflow(wf_id: str, name: str, definition: dict) -> dict:
    now = datetime.now(timezone.utc).isoformat()
    defn_str = json.dumps(definition)
    with _connect() as conn:
        existing = conn.execute(
            "SELECT id FROM workflows WHERE id = ?", (wf_id,)
        ).fetchone()
        if existing:
            conn.execute(
                "UPDATE workflows SET name=?, definition=?, updated_at=? WHERE id=?",
                (name, defn_str, now, wf_id),
            )
        else:
            conn.execute(
                "INSERT INTO workflows (id, name, definition, created_at, updated_at) VALUES (?,?,?,?,?)",
                (wf_id, name, defn_str, now, now),
            )
    return get_workflow(wf_id)  # type: ignore[return-value]


def delete_workflow(wf_id: str) -> bool:
    with _connect() as conn:
        cur = conn.execute("DELETE FROM workflows WHERE id = ?", (wf_id,))
    return cur.rowcount > 0


# ── Executions ────────────────────────────────────────────────────────────────

def list_executions(limit: int = 50) -> list[dict]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT * FROM executions ORDER BY started_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [dict(r) for r in rows]


def get_execution(exec_id: str) -> dict | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM executions WHERE id = ?", (exec_id,)
        ).fetchone()
    return dict(row) if row else None


def create_execution(exec_id: str, workflow_id: str, workflow_name: str) -> dict:
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        conn.execute(
            """INSERT INTO executions
               (id, workflow_id, workflow_name, status, started_at, node_results, variables)
               VALUES (?, ?, ?, 'running', ?, '{}', '{}')""",
            (exec_id, workflow_id, workflow_name, now),
        )
    return get_execution(exec_id)  # type: ignore[return-value]


def finish_execution(exec_id: str, status: str, node_results: dict, variables: dict) -> None:
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        conn.execute(
            """UPDATE executions
               SET status=?, finished_at=?, node_results=?, variables=?
               WHERE id=?""",
            (status, now, json.dumps(node_results), json.dumps(variables), exec_id),
        )


# ── Schedules ─────────────────────────────────────────────────────────────────

def list_schedules() -> list[dict]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT * FROM schedules ORDER BY created_at DESC"
        ).fetchall()
    return [dict(r) for r in rows]


def get_schedule(sched_id: str) -> dict | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM schedules WHERE id = ?", (sched_id,)
        ).fetchone()
    return dict(row) if row else None


def create_schedule(
    sched_id: str,
    name: str,
    workflow_id: str,
    workflow_name: str,
    schedule_type: str = 'interval',
    interval_seconds: int = 60,
    scheduled_time: str | None = None,
) -> dict:
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        conn.execute(
            """INSERT INTO schedules
               (id, name, workflow_id, workflow_name, schedule_type,
                interval_seconds, scheduled_time, enabled, last_run, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, 1, NULL, ?)""",
            (sched_id, name, workflow_id, workflow_name,
             schedule_type, interval_seconds, scheduled_time, now),
        )
    return get_schedule(sched_id)  # type: ignore[return-value]


def update_schedule(sched_id: str, updates: dict) -> dict | None:
    parts = []
    vals = []
    if "name" in updates and updates["name"] is not None:
        parts.append("name = ?")
        vals.append(updates["name"])
    if "enabled" in updates and updates["enabled"] is not None:
        parts.append("enabled = ?")
        vals.append(1 if updates["enabled"] else 0)
    if "interval_seconds" in updates and updates["interval_seconds"] is not None:
        parts.append("interval_seconds = ?")
        vals.append(updates["interval_seconds"])
    if not parts:
        return get_schedule(sched_id)
    vals.append(sched_id)
    with _connect() as conn:
        conn.execute(
            f"UPDATE schedules SET {', '.join(parts)} WHERE id = ?",
            vals,
        )
    return get_schedule(sched_id)


def update_schedule_last_run(sched_id: str) -> None:
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        conn.execute(
            "UPDATE schedules SET last_run = ? WHERE id = ?",
            (now, sched_id),
        )


def delete_schedule(sched_id: str) -> bool:
    with _connect() as conn:
        cur = conn.execute("DELETE FROM schedules WHERE id = ?", (sched_id,))
    return cur.rowcount > 0


# ── Activity Log ──────────────────────────────────────────────────────────────

def log_activity(message: str, level: str = "info") -> None:
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        conn.execute(
            "INSERT INTO activity_log (message, level, created_at) VALUES (?, ?, ?)",
            (message, level, now),
        )


def list_activity(limit: int = 100) -> list[dict]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT * FROM activity_log ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [dict(r) for r in rows]


# ── Stats ─────────────────────────────────────────────────────────────────────

def get_stats() -> dict:
    with _connect() as conn:
        total_workflows = conn.execute(
            "SELECT COUNT(*) as cnt FROM workflows"
        ).fetchone()["cnt"]
        total_executions = conn.execute(
            "SELECT COUNT(*) as cnt FROM executions"
        ).fetchone()["cnt"]
        success_count = conn.execute(
            "SELECT COUNT(*) as cnt FROM executions WHERE status = 'success'"
        ).fetchone()["cnt"]
        recent_rows = conn.execute(
            """SELECT id, workflow_name, status, started_at, finished_at
               FROM executions ORDER BY started_at DESC LIMIT 5"""
        ).fetchall()

    success_rate = (success_count / total_executions * 100) if total_executions > 0 else 0.0
    return {
        "total_workflows": total_workflows,
        "total_executions": total_executions,
        "success_rate": round(success_rate, 1),
        "recent_executions": [dict(r) for r in recent_rows],
    }
