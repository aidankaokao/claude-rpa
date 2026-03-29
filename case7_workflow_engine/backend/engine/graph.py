"""WorkflowGraph：圖結構 + 拓撲排序 + 後繼節點查詢"""
from collections import defaultdict, deque
from models import WorkflowDef, EdgeDef


class WorkflowGraph:
    def __init__(self, wf: WorkflowDef):
        self.nodes = {n.id: n for n in wf.nodes}
        self.edges = wf.edges

        # adjacency list：from_node → list[EdgeDef]
        self.adj: dict[str, list[EdgeDef]] = defaultdict(list)
        # in-degree：計算每個節點有幾條入邊
        self.in_degree: dict[str, int] = {n.id: 0 for n in wf.nodes}

        for e in wf.edges:
            self.adj[e.from_node].append(e)
            self.in_degree[e.to_node] = self.in_degree.get(e.to_node, 0) + 1

    def start_nodes(self) -> list[str]:
        """回傳所有入度為 0 的節點（起點）"""
        return [nid for nid, deg in self.in_degree.items() if deg == 0]

    def successors(self, node_id: str) -> list[EdgeDef]:
        """回傳某節點的所有出邊"""
        return self.adj.get(node_id, [])

    def topological_order(self) -> list[str]:
        """
        Kahn's algorithm 拓撲排序。
        回傳節點 id 的執行順序（無條件分支時適用）。
        若有環則拋出 ValueError。
        """
        in_deg = dict(self.in_degree)
        queue  = deque(nid for nid, d in in_deg.items() if d == 0)
        order  = []

        while queue:
            nid = queue.popleft()
            order.append(nid)
            for edge in self.adj[nid]:
                in_deg[edge.to_node] -= 1
                if in_deg[edge.to_node] == 0:
                    queue.append(edge.to_node)

        if len(order) != len(self.nodes):
            raise ValueError("工作流中存在循環（cycle），無法執行")

        return order
