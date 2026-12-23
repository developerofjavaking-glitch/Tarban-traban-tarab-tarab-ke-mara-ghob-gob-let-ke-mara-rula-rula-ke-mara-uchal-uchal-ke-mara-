import React from 'react';
import {
  LANDMARKS,
  EAST_POND,
  NORTH_BRIDGE,
  SOUTH_BRIDGE,
  MAIN_BRIDGE,
  beelChannelCenterX,
  roadCenterZ,
} from '../game/terrain';
import { HOUSE_SPECS } from '../game/houses';
import { NPC_SPECS } from '../game/npcs';

interface MiniMapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  bikeX: number;
  bikeZ: number;
  isRiding: boolean;
}

const WORLD_SPAN = 136; // -136 .. +136 mapped onto SVG 0..140
const SIZE = 140;

function toSvg(x: number, z: number): [number, number] {
  const sx = ((x + WORLD_SPAN) / (WORLD_SPAN * 2)) * SIZE;
  const sy = ((z + WORLD_SPAN) / (WORLD_SPAN * 2)) * SIZE;
  return [sx, sy];
}

// Precompute static river & road SVG paths once
const BEEL_PATH = (() => {
  const pts: string[] = [];
  for (let z = -134; z <= 134; z += 6) {
    const [sx, sy] = toSvg(beelChannelCenterX(z), z);
    pts.push(`${z === -134 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`);
  }
  return pts.join(' ');
})();

const MAIN_ROAD_PATH = (() => {
  const pts: string[] = [];
  for (let x = -124; x <= 124; x += 8) {
    const [sx, sy] = toSvg(x, roadCenterZ(x));
    pts.push(`${x === -124 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`);
  }
  return pts.join(' ');
})();

export const MiniMap: React.FC<MiniMapProps> = ({
  playerX,
  playerZ,
  playerYaw,
  bikeX,
  bikeZ,
  isRiding,
}) => {
  const [px, py] = toSvg(playerX, playerZ);
  const [bx, by] = toSvg(bikeX, bikeZ);
  const [pondX, pondY] = toSvg(EAST_POND.cx, EAST_POND.cz);
  const [w1x, w1y] = toSvg(-36, -90);
  const [w2x, w2y] = toSvg(-36, 90);
  const [e1x, e1y] = toSvg(34, -90);
  const [e2x, e2y] = toSvg(34, 90);

  // Convert player yaw (0 = -Z up on map, +yaw = counter-clockwise left)
  const headingDeg = (-playerYaw * 180) / Math.PI;

  return (
    <div
      className="pointer-events-none overflow-hidden rounded-xl border border-white/30 shadow-lg"
      style={{ width: SIZE, height: SIZE, backgroundColor: 'rgba(20, 32, 24, 0.72)' }}
    >
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        {/* Core GLB village subtle frame */}
        <rect
          x={toSvg(-24, -21)[0]}
          y={toSvg(-24, -21)[1]}
          width={((48 / (WORLD_SPAN * 2)) * SIZE)}
          height={((42 / (WORLD_SPAN * 2)) * SIZE)}
          fill="rgba(122, 158, 78, 0.35)"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="0.7"
        />

        {/* Beel water channel */}
        <path d={BEEL_PATH} fill="none" stroke="#4598b3" strokeWidth="11" strokeLinecap="round" opacity="0.88" />

        {/* East pond */}
        <ellipse cx={pondX} cy={pondY} rx={8} ry={6.2} fill="#4598b3" opacity="0.9" />

        {/* Loop roads */}
        <line x1={w1x} y1={w1y} x2={w2x} y2={w2y} stroke="#c8ab7c" strokeWidth="2.4" opacity="0.8" />
        <line x1={e1x} y1={e1y} x2={e2x} y2={e2y} stroke="#c8ab7c" strokeWidth="2.4" opacity="0.8" />
        <line x1={w1x} y1={toSvg(0, NORTH_BRIDGE.cz)[1]} x2={e1x} y2={toSvg(0, NORTH_BRIDGE.cz)[1]} stroke="#c8ab7c" strokeWidth="2.4" opacity="0.8" />
        <line x1={w2x} y1={toSvg(0, SOUTH_BRIDGE.cz)[1]} x2={e2x} y2={toSvg(0, SOUTH_BRIDGE.cz)[1]} stroke="#c8ab7c" strokeWidth="2.4" opacity="0.8" />

        {/* Main E-W dirt road */}
        <path d={MAIN_ROAD_PATH} fill="none" stroke="#dfc190" strokeWidth="2.8" />

        {/* Bridges */}
        {[MAIN_BRIDGE, NORTH_BRIDGE, SOUTH_BRIDGE].map((b, i) => {
          const [x0, y0] = toSvg(b.x0, b.cz);
          const [x1] = toSvg(b.x1, b.cz);
          return <line key={i} x1={x0} y1={y0} x2={x1} y2={y0} stroke="#f5f0e4" strokeWidth="3.5" />;
        })}

        {/* Enterable house markers */}
        {HOUSE_SPECS.map((h) => {
          const [hx, hy] = toSvg(h.x, h.z);
          return (
            <rect
              key={h.id}
              x={hx - 2.6}
              y={hy - 2.1}
              width={5.2}
              height={4.2}
              rx={0.6}
              fill={h.style.startsWith('mud') ? '#c99c62' : '#7ea8bf'}
              stroke="#1c241d"
              strokeWidth="0.6"
            />
          );
        })}

        {/* Crop field subtle tint zones */}
        <rect x={toSvg(-118, -96)[0]} y={toSvg(-118, -96)[1]} width={39} height={42} fill="rgba(234, 198, 48, 0.28)" />
        <rect x={toSvg(-118, 12)[0]} y={toSvg(-118, 12)[1]} width={39} height={43} fill="rgba(118, 178, 62, 0.24)" />
        <rect x={toSvg(40, 30)[0]} y={toSvg(40, 30)[1]} width={40} height={35} fill="rgba(118, 178, 62, 0.24)" />
        <rect x={toSvg(78, -96)[0]} y={toSvg(78, -96)[1]} width={20} height={33} fill="rgba(234, 198, 48, 0.28)" />

        {/* Villager dots */}
        {NPC_SPECS.map((n) => {
          const [nx, ny] = toSvg(n.x, n.z);
          return <circle key={n.id} cx={nx} cy={ny} r={1.3} fill="#fca5a5" opacity="0.88" />;
        })}

        {/* Landmarks dots */}
        {LANDMARKS.map((lm) => {
          const [lx, ly] = toSvg(lm.x, lm.z);
          return <circle key={lm.id} cx={lx} cy={ly} r={1.7} fill="rgba(255,244,210,0.85)" />;
        })}

        {/* Parked Bicycle marker */}
        {!isRiding && (
          <circle cx={bx} cy={by} r={3.6} fill="#22c55e" stroke="#ffffff" strokeWidth="1.2" />
        )}

        {/* Player cone & dot */}
        <g transform={`translate(${px}, ${py}) rotate(${headingDeg})`}>
          <polygon points="0,-11 -5,2 5,2" fill="rgba(255, 224, 130, 0.35)" />
          <circle cx={0} cy={0} r={3.6} fill="#fbbf24" stroke="#1c1917" strokeWidth="1.2" />
        </g>

        {/* North label */}
        <text x={SIZE / 2} y={10} textAnchor="middle" fill="rgba(255,255,255,0.72)" fontSize="8" fontWeight="700">
          N
        </text>
      </svg>
    </div>
  );
};
