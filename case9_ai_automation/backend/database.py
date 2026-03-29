"""SQLite 儲存：工作流定義 + 執行紀錄"""
import json
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "workflows.db"


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with get_conn() as conn:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS workflows (
                id         TEXT PRIMARY KEY,
                name       TEXT NOT NULL,
                definition TEXT NOT NULL,   -- JSON
                created_at TEXT DEFAULT (datetime('now')),
                updated_at TEXT DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS executions (
                id            TEXT PRIMARY KEY,
                workflow_id   TEXT NOT NULL,
                workflow_name TEXT NOT NULL,
                status        TEXT NOT NULL,
                started_at    TEXT NOT NULL,
                finished_at   TEXT DEFAULT '',
                node_results  TEXT DEFAULT '[]',  -- JSON
                variables     TEXT DEFAULT '{}'   -- JSON
            );
        """)


# ── 工作流 CRUD ────────────────────────────────────────────────────────────

def save_workflow(wf_id: str, name: str, definition: dict):
    with get_conn() as conn:
        conn.execute("""
            INSERT INTO workflows (id, name, definition, updated_at)
            VALUES (?, ?, ?, datetime('now'))
            ON CONFLICT(id) DO UPDATE SET
                name=excluded.name,
                definition=excluded.definition,
                updated_at=excluded.updated_at
        """, (wf_id, name, json.dumps(definition, ensure_ascii=False)))


def list_workflows() -> list[dict]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT id, name, created_at, updated_at FROM workflows ORDER BY updated_at DESC"
        ).fetchall()
    return [dict(r) for r in rows]


def load_workflow(wf_id: str) -> dict | None:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT definition FROM workflows WHERE id=?", (wf_id,)
        ).fetchone()
    if row:
        return json.loads(row["definition"])
    return None


def delete_workflow(wf_id: str):
    with get_conn() as conn:
        conn.execute("DELETE FROM workflows WHERE id=?", (wf_id,))


# ── 執行紀錄 ───────────────────────────────────────────────────────────────

def save_execution(rec: dict):
    with get_conn() as conn:
        conn.execute("""
            INSERT OR REPLACE INTO executions
            (id, workflow_id, workflow_name, status, started_at, finished_at, node_results, variables)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            rec["execution_id"], rec["workflow_id"], rec["workflow_name"],
            rec["status"], rec["started_at"], rec.get("finished_at", ""),
            json.dumps(rec.get("node_results", []), ensure_ascii=False),
            json.dumps(rec.get("variables", {}), ensure_ascii=False),
        ))


def delete_execution(exec_id: str):
    with get_conn() as conn:
        conn.execute("DELETE FROM executions WHERE id=?", (exec_id,))


def clear_executions():
    with get_conn() as conn:
        conn.execute("DELETE FROM executions")


def list_executions(limit: int = 20) -> list[dict]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM executions ORDER BY started_at DESC LIMIT ?", (limit,)
        ).fetchall()
    result = []
    for r in rows:
        d = dict(r)
        d["node_results"] = json.loads(d["node_results"])
        d["variables"]    = json.loads(d["variables"])
        result.append(d)
    return result
