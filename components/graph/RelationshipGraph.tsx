"use client";

import { useCallback, useEffect, useMemo } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  type Node,
  type Edge,
  type Connection,
  BackgroundVariant,
  MarkerType,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { motion } from "framer-motion";
import type { GraphData } from "@/lib/types";
import { getEntityTypeColor, confidenceToColor } from "@/lib/utils";
import { CustomNode } from "./CustomNode";

interface RelationshipGraphProps {
  data: GraphData;
  isLoading?: boolean;
}

const nodeTypes = { custom: CustomNode };

function buildFlowNodes(data: GraphData): Node[] {
  if (!data.nodes.length) return [];

  // Use a force-directed-like layout
  const rootNode = data.nodes.find((n) => n.metadata?.isRoot);
  const otherNodes = data.nodes.filter((n) => !n.metadata?.isRoot);

  const nodes: Node[] = [];

  if (rootNode) {
    nodes.push({
      id: rootNode.id,
      type: "custom",
      position: { x: 0, y: 0 },
      data: {
        label: rootNode.label,
        type: rootNode.type,
        confidence: rootNode.confidence,
        isRoot: true,
        metadata: rootNode.metadata,
        sources: rootNode.sources,
      },
    });
  }

  // Arrange other nodes in a spiral/circle
  otherNodes.forEach((node, i) => {
    const angle = (i / otherNodes.length) * 2 * Math.PI;
    const radius = 220 + Math.floor(i / 8) * 120;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;

    nodes.push({
      id: node.id,
      type: "custom",
      position: { x, y },
      data: {
        label: node.label,
        type: node.type,
        confidence: node.confidence,
        isRoot: false,
        metadata: node.metadata,
        sources: node.sources,
      },
    });
  });

  return nodes;
}

function buildFlowEdges(data: GraphData): Edge[] {
  return data.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    label: edge.label,
    type: "smoothstep",
    animated: edge.confidence > 0.8,
    markerEnd: {
      type: MarkerType.ArrowClosed,
      color: "rgba(34, 211, 238, 0.4)",
      width: 12,
      height: 12,
    },
    style: {
      stroke: `rgba(34, 211, 238, ${edge.confidence * 0.6})`,
      strokeWidth: Math.max(1, edge.confidence * 2),
    },
    labelStyle: {
      fill: "#64748b",
      fontSize: 9,
      fontFamily: "monospace",
    },
    labelBgStyle: {
      fill: "rgba(10, 10, 20, 0.8)",
      fillOpacity: 1,
    },
  }));
}

export function RelationshipGraph({ data, isLoading }: RelationshipGraphProps) {
  const initialNodes = useMemo(() => buildFlowNodes(data), [data]);
  const initialEdges = useMemo(() => buildFlowEdges(data), [data]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    setNodes(buildFlowNodes(data));
    setEdges(buildFlowEdges(data));
  }, [data, setNodes, setEdges]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  if (isLoading && data.nodes.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="relative w-16 h-16 mx-auto mb-4">
            <div className="absolute inset-0 border-2 border-cyan-500/20 rounded-full" />
            <div className="absolute inset-0 border-t-2 border-cyan-400 rounded-full animate-spin" />
            <div className="absolute inset-3 border border-cyan-500/20 rounded-full" />
            <div className="absolute inset-3 border-t border-cyan-400/60 rounded-full animate-spin" style={{ animationDirection: "reverse", animationDuration: "1.5s" }} />
          </div>
          <p className="text-sm text-text-muted font-mono">Building graph...</p>
        </div>
      </div>
    );
  }

  if (data.nodes.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-text-muted">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 opacity-20">
            <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
              <circle cx="32" cy="32" r="6" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="8" cy="16" r="4" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="56" cy="16" r="4" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="8" cy="48" r="4" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="56" cy="48" r="4" stroke="currentColor" strokeWidth="1.5" />
              <line x1="12" y1="18" x2="27" y2="28" stroke="currentColor" strokeWidth="1" strokeOpacity="0.5" />
              <line x1="52" y1="18" x2="37" y2="28" stroke="currentColor" strokeWidth="1" strokeOpacity="0.5" />
              <line x1="12" y1="46" x2="27" y2="36" stroke="currentColor" strokeWidth="1" strokeOpacity="0.5" />
              <line x1="52" y1="46" x2="37" y2="36" stroke="currentColor" strokeWidth="1" strokeOpacity="0.5" />
            </svg>
          </div>
          <p className="text-sm">Entity graph will populate during investigation</p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="w-full h-full"
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.1}
        maxZoom={3}
        attributionPosition="bottom-left"
        style={{ background: "transparent" }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1}
          color="rgba(255,255,255,0.04)"
        />
        <Controls showInteractive={false} />
        <MiniMap
          nodeColor={(node) => getEntityTypeColor((node.data?.type as import("@/lib/types").EntityType | undefined) ?? "name")}
          maskColor="rgba(7, 7, 17, 0.8)"
          style={{ background: "rgba(10, 10, 20, 0.9)" }}
        />
      </ReactFlow>
    </motion.div>
  );
}
