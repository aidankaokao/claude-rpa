import { useCallback, useRef } from 'react'
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  type Node,
  type Edge,
  type Connection,
  type NodeTypes,
  type OnNodesChange,
  type OnEdgesChange,
  addEdge,
  useReactFlow,
} from 'reactflow'
import 'reactflow/dist/style.css'
import './FlowCanvas.css'

interface Props {
  nodes: Node[]
  edges: Edge[]
  onNodesChange: OnNodesChange
  onEdgesChange: OnEdgesChange
  onConnect: (connection: Connection) => void
  onNodeClick: (event: React.MouseEvent, node: Node) => void
  nodeTypes: NodeTypes
  onDropNode: (actionData: { action: string; label: string; defaultParams: Record<string, unknown> }, position: { x: number; y: number }) => void
}

export default function FlowCanvas({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onNodeClick,
  nodeTypes,
  onDropNode,
}: Props) {
  const { screenToFlowPosition } = useReactFlow()
  const reactFlowWrapper = useRef<HTMLDivElement>(null)

  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  }, [])

  const handleDrop = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    const raw = event.dataTransfer.getData('application/reactflow')
    if (!raw) return
    try {
      const data = JSON.parse(raw)
      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY })
      onDropNode(data, position)
    } catch {
      // ignore
    }
  }, [screenToFlowPosition, onDropNode])

  return (
    <div className="fc-root" ref={reactFlowWrapper}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
        nodeTypes={nodeTypes}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        defaultEdgeOptions={{
          type: 'smoothstep',
          style: { stroke: 'rgba(200,169,110,0.4)', strokeWidth: 1.5 },
          labelStyle: { fill: '#c8a96e', fontSize: 10 },
          labelBgStyle: { fill: 'rgba(5,13,26,0.85)' },
          labelBgPadding: [4, 2],
          labelBgBorderRadius: 3,
        }}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          color="rgba(255,255,255,0.04)"
          gap={24}
          size={1.5}
        />
        <Controls
          className="fc-controls"
          showInteractive={false}
        />
        <MiniMap
          className="fc-minimap"
          nodeColor={node => {
            const status = (node.data as { status?: string }).status
            if (status === 'running')  return '#c8a96e'
            if (status === 'success')  return '#4caf7d'
            if (status === 'failed')   return '#e05c5c'
            return 'rgba(255,255,255,0.15)'
          }}
          maskColor="rgba(5,13,26,0.7)"
          style={{ background: 'rgba(10,20,40,0.9)', border: '1px solid rgba(255,255,255,0.1)' }}
        />
      </ReactFlow>
    </div>
  )
}
