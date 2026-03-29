"""Case 10: WorkflowGraph — adjacency list + topological sort (Kahn's algorithm)"""

from __future__ import annotations
from collections import defaultdict, deque
from models import WorkflowDef


class WorkflowGraph:
    def __init__(self, workflow: WorkflowDef):
        self.nodes = {n.id: n for n in workflow.nodes}
        self.edges = workflow.edges
        # adjacency: node_id -> list of (to_id, condition)
        self.adj: dict[str, list[tuple[str, str]]] = defaultdict(list)
        self.in_degree: dict[str, int] = {n.id: 0 for n in workflow.nodes}
        for edge in self.edges:
            self.adj[edge.from_].append((edge.to, edge.condition))
            self.in_degree[edge.to] = self.in_degree.get(edge.to, 0) + 1

    def get_execution_order(self) -> list[str]:
        """Topological sort via Kahn's algorithm."""
        in_deg = dict(self.in_degree)
        queue: deque[str] = deque()
        for node_id, deg in in_deg.items():
            if deg == 0:
                queue.append(node_id)
        order: list[str] = []
        while queue:
            nid = queue.popleft()
            order.append(nid)
            for (to_id, _cond) in self.adj.get(nid, []):
                in_deg[to_id] -= 1
                if in_deg[to_id] == 0:
                    queue.append(to_id)
        # If there are cycles (skipped nodes), append remaining
        remaining = [nid for nid in self.nodes if nid not in order]
        order.extend(remaining)
        return order

    def get_next_nodes(self, node_id: str, variables: dict) -> list[str]:
        """Return list of next node IDs after evaluating edge conditions."""
        result = []
        for (to_id, condition) in self.adj.get(node_id, []):
            if not condition or not condition.strip():
                result.append(to_id)
            else:
                try:
                    passed = bool(eval(condition, {"__builtins__": {}}, dict(variables)))
                except Exception:
                    passed = True   # permissive on error
                if passed:
                    result.append(to_id)
        return result

    def get_roots(self) -> list[str]:
        """Nodes with no incoming edges."""
        return [nid for nid, deg in self.in_degree.items() if deg == 0]
