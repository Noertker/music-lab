/* DiagramSvg.tsx — draws a @music-lab/core Diagram with plain browser SVG.
 * The Expo version is the same ~30 lines using react-native-svg (Rect, Circle, Line, Text). */

import type { Diagram } from "@music-lab/core";

const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

export function DiagramSvg({ diagram, width, label }: { diagram: Diagram; width: number; label?: string }) {
  const { w, h, shapes } = diagram;
  return (
    <svg width={width} height={(h / w) * width} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>
      {shapes.map((s, i) => {
        switch (s.t) {
          case "rect":
            return <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx} fill={s.fill} stroke={s.stroke} strokeWidth={s.sw} />;
          case "circle":
            return <circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill={s.fill} stroke={s.stroke} strokeWidth={s.sw} />;
          case "line":
            return <line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={s.stroke} strokeWidth={s.sw} />;
          case "text":
            return (
              <text key={i} x={s.x} y={s.y} fontSize={s.size} fontWeight={s.weight} fill={s.fill} textAnchor={s.anchor} fontFamily={s.mono ? MONO : undefined}>
                {s.text}
              </text>
            );
        }
      })}
    </svg>
  );
}
