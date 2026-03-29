"""Case 10: WorkflowEngine — BFS/topological execution with callbacks."""

from __future__ import annotations
import asyncio
from datetime import datetime, timezone
from typing import Any, Callable, Awaitable

from models import WorkflowDef, NodeResult
from graph import WorkflowGraph
from actions import run_action


OnResultCallback = Callable[[NodeResult], Awaitable[None]]


class WorkflowEngine:
    def __init__(self, workflow: WorkflowDef):
        self.workflow = workflow
        self.graph = WorkflowGraph(workflow)
        self.variables: dict[str, Any] = {}
        self.results: dict[str, NodeResult] = {}
        self._stop_flag = False
        self.on_result: OnResultCallback | None = None

    def stop(self) -> None:
        self._stop_flag = True

    async def _emit(self, result: NodeResult) -> None:
        self.results[result.node_id] = result
        if self.on_result:
            try:
                await self.on_result(result)
            except Exception:
                pass

    async def run(self) -> dict[str, NodeResult]:
        """Execute workflow in topological order using BFS level-by-level."""
        nodes_map = {n.id: n for n in self.workflow.nodes}

        # Initialise all nodes as pending
        for node_id in self.graph.nodes:
            node = nodes_map[node_id]
            await self._emit(NodeResult(
                node_id=node_id,
                action=node.action,
                status="pending",
            ))

        # Track which nodes have been executed
        executed: set[str] = set()
        # Track in-degree for BFS scheduling
        in_degree = dict(self.graph.in_degree)
        ready: asyncio.Queue[str] = asyncio.Queue()

        # Enqueue roots
        for nid, deg in in_degree.items():
            if deg == 0:
                await ready.put(nid)

        # Safety fallback: if no roots found (shouldn't happen), enqueue all
        if ready.empty():
            for nid in self.graph.nodes:
                await ready.put(nid)

        while not ready.empty() and not self._stop_flag:
            node_id = await ready.get()
            if node_id in executed:
                continue
            if node_id not in nodes_map:
                continue

            node = nodes_map[node_id]
            started_at = datetime.now(timezone.utc).isoformat()

            # Mark running
            await self._emit(NodeResult(
                node_id=node_id,
                action=node.action,
                status="running",
                started_at=started_at,
            ))

            # Execute
            result_data = await run_action(node.action, node.params, self.variables)
            finished_at = datetime.now(timezone.utc).isoformat()
            status = "failed" if result_data.get("error") else "success"

            node_result = NodeResult(
                node_id=node_id,
                action=node.action,
                status=status,
                output=result_data.get("output"),
                error=result_data.get("error"),
                started_at=started_at,
                finished_at=finished_at,
            )
            await self._emit(node_result)
            executed.add(node_id)

            if self._stop_flag:
                break

            # Enqueue next nodes based on edge conditions
            next_nodes = self.graph.get_next_nodes(node_id, self.variables)
            for next_id in next_nodes:
                if next_id not in executed:
                    in_degree[next_id] = max(0, in_degree.get(next_id, 0) - 1)
                    if in_degree[next_id] == 0:
                        await ready.put(next_id)

        return self.results
