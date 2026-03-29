"""條件表達式求值（安全的 eval 替代）

支援語法：
  {{var}} == "text"
  {{count}} > 3
  {{status}} != "error"
  {{flag}} == true
"""
import re
from engine.context import ExecutionContext


def evaluate(expr: str, ctx: ExecutionContext) -> bool:
    """
    解析並求值條件表達式，回傳 True / False。
    不使用 eval()，手動解析以避免安全風險。
    """
    expr = expr.strip()

    # 先把 {{var}} 替換為實際值字串
    def replace_var(m: re.Match) -> str:
        val = ctx.get(m.group(1))
        if val is None:
            return "null"
        if isinstance(val, bool):
            return "true" if val else "false"
        if isinstance(val, (int, float)):
            return str(val)
        return f'"{val}"'

    resolved = re.sub(r'\{\{(\w+)\}\}', replace_var, expr)

    # 支援的比較運算子
    for op in ("==", "!=", ">=", "<=", ">", "<"):
        if op in resolved:
            parts = resolved.split(op, 1)
            if len(parts) == 2:
                left  = _parse_val(parts[0].strip())
                right = _parse_val(parts[1].strip())
                return _compare(left, right, op)

    # 單一布林值
    low = resolved.lower().strip()
    if low in ("true", "1", "yes"):
        return True
    if low in ("false", "0", "no", "null"):
        return False

    # 非空字串視為 True
    return bool(resolved.strip())


def _parse_val(s: str):
    s = s.strip()
    # 字串（帶引號）
    if (s.startswith('"') and s.endswith('"')) or \
       (s.startswith("'") and s.endswith("'")):
        return s[1:-1]
    # 布林
    if s.lower() == "true":  return True
    if s.lower() == "false": return False
    if s.lower() == "null":  return None
    # 數字
    try:
        return int(s)
    except ValueError:
        pass
    try:
        return float(s)
    except ValueError:
        pass
    return s


def _compare(left, right, op: str) -> bool:
    try:
        if op == "==": return left == right
        if op == "!=": return left != right
        if op == ">":  return left >  right
        if op == "<":  return left <  right
        if op == ">=": return left >= right
        if op == "<=": return left <= right
    except TypeError:
        return False
    return False
