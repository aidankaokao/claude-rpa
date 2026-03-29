"""資料處理動作：字串、數字、計算"""
from actions.base import register_action


@register_action("calculate")
def action_calculate(params: dict, ctx: dict) -> dict:
    """
    簡單四則運算。
    params: { "expression": "{{a}} + {{b}}", "output": "result" }
    表達式已由 ExecutionContext.resolve 解析過，直接求值。
    """
    expr   = str(params.get("expression", "0"))
    output = str(params.get("output", "result"))

    # 只允許數字與運算符，避免注入
    import re
    safe = re.sub(r'[^0-9+\-*/().\s]', '', expr)
    try:
        value = eval(safe)  # noqa: S307 — 已過濾為純數學式
    except Exception:
        value = 0
    return {output: value}


@register_action("string_format")
def action_string_format(params: dict, ctx: dict) -> dict:
    """
    組合字串。
    params: { "template": "Hello, {{name}}!", "output": "greeting" }
    注意：{{name}} 在執行前已由 context.resolve 替換。
    """
    template = str(params.get("template", ""))
    output   = str(params.get("output", "formatted"))
    return {output: template}


@register_action("counter")
def action_counter(params: dict, ctx: dict) -> dict:
    """
    計數器：讀取 ctx 中的計數變數，加 1 後寫回。
    params: { "var": "count", "step": 1 }
    """
    var  = str(params.get("var", "count"))
    step = int(params.get("step", 1))
    current = int(ctx.get(var, 0))
    return {var: current + step}
