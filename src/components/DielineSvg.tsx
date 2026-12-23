import { flatPaths } from "@/lib/engine/svg";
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
      </g>
    </svg>
  );
}
