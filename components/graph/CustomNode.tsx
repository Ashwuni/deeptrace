"use client";

import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Mail, Phone, User, MapPin, Globe, Building2, AtSign, Network } from "lucide-react";
import type { EntityType } from "@/lib/types";
import { getEntityTypeColor, confidenceToColor } from "@/lib/utils";
import { cn } from "@/lib/utils";

const ICONS: Record<EntityType, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  email: Mail,
  phone: Phone,
  name: User,
  address: MapPin,
  domain: Globe,
  company: Building2,
  username: AtSign,
  ip: Network,
};

interface CustomNodeData {
  label: string;
  type: EntityType;
  confidence: number;
  isRoot: boolean;
  metadata?: Record<string, unknown>;
  sources?: unknown[];
}

export const CustomNode = memo(({ data, selected }: NodeProps) => {
  const nodeData = data as unknown as CustomNodeData;
  const { label, type, confidence, isRoot } = nodeData;
  const color = getEntityTypeColor(type as EntityType);
  const confColor = confidenceToColor(confidence);
  const Icon = ICONS[type as EntityType] || User;

  return (
    <div
      className={cn(
        "relative flex flex-col items-center gap-1.5 cursor-pointer select-none",
        "transition-all duration-200",
        selected && "scale-110"
      )}
    >
      <Handle type="target" position={Position.Top} className="opacity-0" />
      <Handle type="source" position={Position.Bottom} className="opacity-0" />

      {/* Node circle */}
      <div
        className="relative flex items-center justify-center rounded-full transition-transform duration-200"
        style={{
          width: isRoot ? 52 : 40,
          height: isRoot ? 52 : 40,
          background: `${color}18`,
          border: `${selected ? 2 : 1.5}px solid ${color}${selected ? "cc" : "60"}`,
          boxShadow: selected
            ? `0 0 16px ${color}40, inset 0 0 16px ${color}10`
            : `0 0 8px ${color}20`,
        }}
      >
        {/* Inner glow */}
        {isRoot && (
          <div
            className="absolute inset-0 rounded-full animate-pulse"
            style={{ background: `${color}10`, animationDuration: "2s" }}
          />
        )}
        <Icon
          className={cn(isRoot ? "w-6 h-6" : "w-4 h-4")}
          style={{ color }}
        />

        {/* Confidence ring */}
        <svg
          className="absolute inset-0"
          width={isRoot ? 52 : 40}
          height={isRoot ? 52 : 40}
          style={{ transform: "rotate(-90deg)" }}
        >
          <circle
            cx={(isRoot ? 52 : 40) / 2}
            cy={(isRoot ? 52 : 40) / 2}
            r={(isRoot ? 52 : 40) / 2 - 2}
            fill="none"
            stroke={confColor}
            strokeWidth="1.5"
            strokeOpacity="0.3"
            strokeDasharray={`${(isRoot ? 152 : 115) * confidence} ${(isRoot ? 152 : 115) * (1 - confidence)}`}
          />
        </svg>
      </div>

      {/* Label */}
      <div
        className="text-center max-w-[100px] px-2 py-0.5 rounded text-xs font-mono"
        style={{
          background: "rgba(7, 7, 17, 0.85)",
          color: isRoot ? color : "#94a3b8",
          fontSize: isRoot ? "11px" : "10px",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          maxWidth: "110px",
        }}
      >
        {label}
      </div>

      {/* Type tag */}
      <div
        className="text-center px-1.5 py-0.5 rounded text-xs font-mono"
        style={{
          background: `${color}15`,
          color: `${color}90`,
          fontSize: "9px",
          letterSpacing: "0.05em",
        }}
      >
        {type}
      </div>
    </div>
  );
});

CustomNode.displayName = "CustomNode";
