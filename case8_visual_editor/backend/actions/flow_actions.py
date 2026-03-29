"""流程控制動作：等待、日誌、條件分支"""
import time
from actions.base import register_action


@register_action("wait")
def action_wait(params: dict, ctx: dict) -> dict:
    """等待指定秒數"""
    seconds = float(params.get("seconds", 1))
    time.sleep(seconds)
    return {"waited_seconds": seconds}


@register_action("log")
def action_log(params: dict, ctx: dict) -> dict:
    """記錄訊息（輸出到 message 變數，前端可顯示）"""
    msg = str(params.get("message", ""))
    print(f"[LOG] {msg}")
    return {"log_message": msg}


@register_action("set_variable")
def action_set_variable(params: dict, ctx: dict) -> dict:
    """
    設定一個或多個變數。
    params 中除了保留鍵外，其餘 key-value 都作為變數設定。
    範例 params: {"name": "Alice", "count": 0}
    """
    return dict(params)


@register_action("noop")
def action_noop(params: dict, ctx: dict) -> dict:
    """空動作，僅用於測試或流程標記"""
    return {}
