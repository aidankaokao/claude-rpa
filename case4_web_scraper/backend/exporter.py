"""資料匯出：CSV / JSON"""

import csv
import io
import json

_INTERNAL_KEYS = ("_page",)


def export_csv(rows: list[dict]) -> bytes:
    if not rows:
        return b""
    fields = [k for k in rows[0].keys() if k not in _INTERNAL_KEYS]
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=fields, extrasaction="ignore")
    writer.writeheader()
    writer.writerows(rows)
    return buf.getvalue().encode("utf-8-sig")   # BOM，Excel 開啟中文不會亂碼


def export_json(rows: list[dict]) -> bytes:
    clean = [{k: v for k, v in row.items() if k not in _INTERNAL_KEYS} for row in rows]
    return json.dumps(clean, ensure_ascii=False, indent=2).encode()
