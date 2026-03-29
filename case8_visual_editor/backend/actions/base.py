"""動作插件架構：@register_action decorator"""
from typing import Any, Callable

# 全域登錄表：action_name → function
ACTION_REGISTRY: dict[str, Callable] = {}


def register_action(name: str):
    """
    裝飾器：將函數註冊為可用動作。

    用法：
        @register_action("my_action")
        def my_action(params: dict, ctx: dict) -> dict:
            ...
    """
    def decorator(fn: Callable):
        ACTION_REGISTRY[name] = fn
        return fn
    return decorator
