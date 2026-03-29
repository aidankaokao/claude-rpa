"""ExecutionContext：變數儲存 + {{placeholder}} 解析"""
import re
from typing import Any


class ExecutionContext:
    def __init__(self, initial_vars: dict[str, Any] | None = None):
        self._vars: dict[str, Any] = dict(initial_vars or {})

    # ── 變數讀寫 ──

    def set(self, key: str, value: Any):
        self._vars[key] = value

    def get(self, key: str, default: Any = None) -> Any:
        return self._vars.get(key, default)

    def update(self, d: dict[str, Any]):
        self._vars.update(d)

    def snapshot(self) -> dict[str, Any]:
        return dict(self._vars)

    # ── {{variable}} 佔位符解析 ──

    def resolve(self, value: Any) -> Any:
        """
        遞迴解析值中的 {{var}} 佔位符。
        支援字串、dict、list；其他類型原樣回傳。
        """
        if isinstance(value, str):
            return self._resolve_str(value)
        if isinstance(value, dict):
            return {k: self.resolve(v) for k, v in value.items()}
        if isinstance(value, list):
            return [self.resolve(item) for item in value]
        return value

    def _resolve_str(self, s: str) -> Any:
        # 整個字串就是一個佔位符 → 回傳原始型別
        single = re.fullmatch(r'\{\{(\w+)\}\}', s.strip())
        if single:
            return self._vars.get(single.group(1), s)

        # 字串中有多個佔位符 → 全部替換為字串
        def replacer(m: re.Match) -> str:
            val = self._vars.get(m.group(1), m.group(0))
            return str(val)

        return re.sub(r'\{\{(\w+)\}\}', replacer, s)
