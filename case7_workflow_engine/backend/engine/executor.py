"""WorkflowExecutor：依圖結構執行節點，支援條件分支與變數傳遞"""
import asyncio
import time
from collections.abc import Callable, Awaitable

from models import WorkflowDef, NodeResult, NodeStatus
from engine.graph import WorkflowGraph
from engine.context import ExecutionContext
from engine.conditions import evaluate
from actions import ACTION_REGISTRY

NodeCallback = Callable[[NodeResult], Awaitable[None]]

_running = False


def is_running() -> bool:
    return _running


async def execute_workflow(
    wf:        WorkflowDef,
    on_result: NodeCallback,
    stop_event: asyncio.Event,
) -> dict:
    """
    執行工作流。
    - 從入度為 0 的節點出發（BFS 方式擴展）
    - 每個節點執行完後，依邊的條件決定下一批節點
    - 透過 on_result callback 即時回傳每個節點結果
    回傳最終變數快照。
    """
    global _running
    _running = True

    graph = WorkflowGraph(wf)
    ctx   = ExecutionContext(wf.variables)
    loop  = asyncio.get_running_loop()

    # BFS queue：從起點出發
    queue: list[str] = graph.start_nodes()
    visited: set[str] = set()

    while queue and not stop_event.is_set():
        next_queue: list[str] = []

        for node_id in queue:
            if node_id in visited:
                continue
            visited.add(node_id)

            node = graph.nodes.get(node_id)
            if not node:
                continue

            # 通知前端：開始執行
            await on_result(NodeResult(node_id=node_id, status=NodeStatus.RUNNING))

            t0 = time.perf_counter()
            try:
                # 解析節點參數中的變數佔位符
                resolved_params = ctx.resolve(node.params)

                # 執行動作（阻塞操作丟到 executor）
                action_fn = ACTION_REGISTRY.get(node.action)
                if action_fn is None:
                    raise ValueError(f"未知動作：{node.action}")

                output = await loop.run_in_executor(
                    None, action_fn, resolved_params, ctx.snapshot()
                )

                # 將輸出合併到上下文
                if isinstance(output, dict):
                    ctx.update(output)

                elapsed = int((time.perf_counter() - t0) * 1000)
                result  = NodeResult(
                    node_id=node_id,
                    status=NodeStatus.SUCCESS,
                    output=output or {},
                    elapsed_ms=elapsed,
                )
                await on_result(result)

                # 根據邊的條件決定下一批節點
                for edge in graph.successors(node_id):
                    if edge.condition is None or evaluate(edge.condition, ctx):
                        if edge.to_node not in visited:
                            next_queue.append(edge.to_node)

            except Exception as exc:
                elapsed = int((time.perf_counter() - t0) * 1000)
                await on_result(NodeResult(
                    node_id=node_id,
                    status=NodeStatus.FAILED,
                    message=str(exc),
                    elapsed_ms=elapsed,
                ))
                # 失敗節點的下游全部跳過
                await _mark_skipped(graph, node_id, visited, on_result)
                break

        queue = list(dict.fromkeys(next_queue))  # 去重並保持順序

    # 被 stop_event 中斷的剩餘節點標為 skipped
    for nid in graph.nodes:
        if nid not in visited:
            await on_result(NodeResult(node_id=nid, status=NodeStatus.SKIPPED, message="已跳過"))

    _running = False
    return ctx.snapshot()


async def _mark_skipped(graph, failed_id, visited, on_result):
    """將失敗節點的所有下游遞迴標為 skipped"""
    queue = [e.to_node for e in graph.successors(failed_id)]
    while queue:
        nid = queue.pop()
        if nid in visited:
            continue
        visited.add(nid)
        await on_result(NodeResult(node_id=nid, status=NodeStatus.SKIPPED, message="上游失敗"))
        queue.extend(e.to_node for e in graph.successors(nid))
