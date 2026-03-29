"""動作登錄表：所有動作函數在這裡統一註冊"""
from actions.base         import ACTION_REGISTRY, register_action  # noqa
from actions.flow_actions import *   # noqa — 觸發各模組的 @register_action
from actions.data_actions import *   # noqa
from actions.http_actions import *   # noqa
