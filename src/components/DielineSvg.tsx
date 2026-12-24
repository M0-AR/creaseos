import { MARK_STYLE, flatPaths } from "@/lib/engine/svg";
import { MARK_KINDS } from "@/lib/engine/types";
import type { Dieline } from "@/lib/engine/types";

interface DielineSvgProps {
  dieline: Dieline;
  className?: string;
  fill?: boolean;
}

export default function DielineSvg({ dieline, className, fill = true }: DielineSvgProps) {
  const g = flatPaths(dieline);
  return (
    <svg
      viewBox={`0 0 ${g.width} ${g.height}`}
      className={className}
      role="img"
      aria-label={`${dieline.styleName} flat dieline blank`}
    >
      <g transform={g.transform}>
        <path
          d={g.cutPath}
          fill={fill ? "#f1ecff" : "none"}
          fillRule="evenodd"
          stroke="#dc2626"
          strokeWidth={0.7}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={g.creasePath}
          fill="none"
          stroke="#2563eb"
          strokeWidth={0.55}
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
        />
        {MARK_KINDS.filter((k) => g.markPaths[k]).map((k) => (
          <path
            key={k}
            d={g.markPaths[k]}
            fill="none"
            stroke={MARK_STYLE[k].color}
            strokeWidth={0.55}
            strokeDasharray={MARK_STYLE[k].dash.map((v) => v * 1.4).join(" ")}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
    </svg>
  );
}
