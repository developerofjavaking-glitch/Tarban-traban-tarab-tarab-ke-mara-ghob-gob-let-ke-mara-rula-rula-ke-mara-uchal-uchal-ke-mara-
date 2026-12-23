import React, { useRef, useState } from 'react';

interface VirtualJoystickProps {
  onChange: (x: number, y: number) => void;
  disabled?: boolean;
  rotated?: boolean;
}

const MAX_RADIUS = 44;

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({ onChange, disabled, rotated }) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const screenDx = clientX - cx;
    const screenDy = clientY - cy;
    let dx = rotated ? screenDy : screenDx;
    let dy = rotated ? -screenDx : screenDy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    setKnob({ x: dx, y: dy });
    // Normalize: +x right, +y forward (up on screen is negative dy)
    const nx = dx / MAX_RADIUS;
    const ny = -dy / MAX_RADIUS;
    const dead = 0.08;
    onChange(Math.abs(nx) < dead ? 0 : nx, Math.abs(ny) < dead ? 0 : ny);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActive(true);
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onChange(0, 0);
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      aria-label="Movement joystick"
      className="touch-game relative flex items-center justify-center rounded-full border-2 border-white/45 transition-opacity"
      style={{
        width: 124,
        height: 124,
        backgroundColor: active ? 'rgba(18, 28, 22, 0.56)' : 'rgba(18, 28, 22, 0.36)',
        opacity: disabled ? 0.35 : 1,
      }}
    >
      {/* Subtle cardinal guide ticks */}
      <span className="pointer-events-none absolute top-2.5 h-2 w-0.5 rounded-full bg-white/50" />
      <span className="pointer-events-none absolute bottom-2.5 h-2 w-0.5 rounded-full bg-white/50" />
      <span className="pointer-events-none absolute left-2.5 h-0.5 w-2 rounded-full bg-white/50" />
      <span className="pointer-events-none absolute right-2.5 h-0.5 w-2 rounded-full bg-white/50" />

      {/* Center inner ring */}
      <span className="pointer-events-none h-11 w-11 rounded-full border border-white/25" />

      {/* Analog thumb knob */}
      <div
        className="pointer-events-none absolute rounded-full border border-white/80 shadow-md"
        style={{
          width: 48,
          height: 48,
          backgroundColor: active ? 'rgba(244, 232, 200, 0.94)' : 'rgba(245, 240, 228, 0.78)',
          transform: `translate(${knob.x}px, ${knob.y}px)`,
          transition: active ? 'none' : 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      />
    </div>
  );
};
