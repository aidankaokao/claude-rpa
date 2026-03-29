"""HTTP 動作：呼叫外部 API"""
import json
import urllib.request
import urllib.error
from actions.base import register_action


@register_action("http_get")
def action_http_get(params: dict, ctx: dict) -> dict:
    """
    發送 GET 請求，將回應 JSON 存入指定變數。
    params: { "url": "https://...", "output": "response" }
    使用標準庫 urllib，不需要 requests 套件。
    """
    url    = str(params.get("url", ""))
    output = str(params.get("output", "response"))
    timeout = int(params.get("timeout", 10))

    try:
        req = urllib.request.Request(url, headers={"User-Agent": "RPA-Bot/1.0"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = resp.read().decode("utf-8", errors="replace")
        try:
            data = json.loads(body)
        except json.JSONDecodeError:
            data = body
        return {output: data, "http_status": 200}
    except urllib.error.HTTPError as e:
        return {output: None, "http_status": e.code, "http_error": str(e)}
    except Exception as e:
        raise RuntimeError(f"HTTP GET 失敗：{e}") from e
