import React, { useEffect, useRef, useState } from 'react';
import {
  Bike,
  Bell,
  Camera,
  Map as MapIcon,
  Volume2,
  VolumeX,
  Sun,
  Sunset,
  Moon,
  RotateCcw,
  ArrowUp,
  Gauge,
  RotateCw,
  Maximize2,
  Hand,
  Waves,
  SlidersHorizontal,
} from 'lucide-react';
import { VillageGameEngine, type HudSnapshot, type TimeOfDay } from './game/engine';
import { VirtualJoystick } from './components/VirtualJoystick';
import { MiniMap } from './components/MiniMap';

const INITIAL_HUD: HudSnapshot = {
  loaded: false,
  loadProgress: 0,
  loadError: null,
  isRiding: false,
  isSwimming: false,
  nearBike: false,
  targetDoor: null,
  nearNpc: null,
  bikeCameraMode: 'first',
  lookSensitivity: 1.2,
  speedKmh: 0,
  zoneLabel: 'Homestead',
  zoneBn: 'মূল বাড়ি',
  timeOfDay: 'morning',
  muted: false,
  playerX: -4.2,
  playerZ: 1.0,
  playerYaw: 0,
  bikeX: -1.6,
  bikeZ: 1.1,
  visitedCount: 1,
  totalLandmarks: 15,
  distanceKm: 0,
};

const TOD_LABEL: Record<TimeOfDay, string> = {
  morning: 'Morning',
  midday: 'Midday',
  golden: 'Golden',
  dusk: 'Dusk',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<VillageGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [started, setStarted] = useState(false);
  const [showMap, setShowMap] = useState(true);
  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const [forceLandscape, setForceLandscape] = useState(false);

  const isCssRotated = isPortrait && forceLandscape;

  useEffect(() => {
    engineRef.current?.setRotatedLandscape(isCssRotated);
  }, [isCssRotated]);

  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      // If device physically rotated into real landscape, disable CSS fallback seamlessly
      if (!portrait) {
        setForceLandscape(false);
      }
      if (portrait && !forceLandscape && engineRef.current) {
        engineRef.current.input.joyX = 0;
        engineRef.current.input.joyY = 0;
        engineRef.current.input.sprint = false;
        engineRef.current.input.brake = false;
      }
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    document.addEventListener('fullscreenchange', checkOrientation);
    screen.orientation?.addEventListener?.('change', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
      document.removeEventListener('fullscreenchange', checkOrientation);
      screen.orientation?.removeEventListener?.('change', checkOrientation);
    };
  }, [forceLandscape]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new VillageGameEngine(el, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const lockLandscape = async (enableFallbackOnReject = true) => {
    let lockedNative = false;
    try {
      const docEl = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void>;
        msRequestFullscreen?: () => Promise<void>;
      };
      if (!document.fullscreenElement) {
        if (docEl.requestFullscreen) {
          await docEl.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        } else if (docEl.webkitRequestFullscreen) {
          await docEl.webkitRequestFullscreen();
        } else if (docEl.msRequestFullscreen) {
          await docEl.msRequestFullscreen();
        }
      }
    } catch {
      // Fullscreen may be blocked by iframe or browser policy (e.g. iOS Safari)
    }
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: 'landscape') => Promise<void>;
      };
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
        lockedNative = true;
      }
    } catch {
      // Orientation lock not supported or rejected inside iframe / iOS Safari
    }

    // Give browser a moment to update viewport dimensions; if still portrait, activate CSS Landscape Mode!
    if (enableFallbackOnReject) {
      window.setTimeout(() => {
        const stillPortrait = window.innerHeight > window.innerWidth;
        if (stillPortrait || !lockedNative) {
          if (stillPortrait) {
            setForceLandscape(true);
          }
        }
      }, 180);
    }
  };

  const handleStart = () => {
    engineRef.current?.unlockAudio();
    void lockLandscape(false);
    setStarted(true);
  };

  const handleJoystick = (x: number, y: number) => {
    if (!engineRef.current) return;
    engineRef.current.input.joyX = x;
    engineRef.current.input.joyY = y;
  };

  const setSprint = (down: boolean) => {
    if (!engineRef.current) return;
    engineRef.current.input.sprint = down;
  };

  const triggerJumpOrBrake = (down: boolean) => {
    if (!engineRef.current) return;
    if (hud.isRiding) {
      engineRef.current.input.brake = down;
    } else if (down) {
      engineRef.current.input.jump = true;
    }
  };

  const TimeIcon = hud.timeOfDay === 'dusk' ? Moon : hud.timeOfDay === 'golden' ? Sunset : Sun;

  return (
    <div
      className="overflow-hidden bg-[#8abae0]"
      style={
        isCssRotated
          ? {
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100dvh',
              height: '100dvw',
              transform: 'rotate(90deg) translateY(-100%)',
              transformOrigin: 'top left',
            }
          : { position: 'relative', width: '100%', height: '100%' }
      }
    >
      {/* Isolated full-viewport WebGL canvas mount */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full touch-game" />

      {/* Loading screen overlay (warm sunlit style, never black void) */}
      {!hud.loaded && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center"
          style={{ background: 'linear-gradient(180deg, #7eb4dc 0%, #c8dfc8 60%, #7d9e58 100%)' }}
        >
          <p className="font-bengali text-lg font-medium text-[#1b3425]/85">বাংলাদেশী গ্রাম এক্সপ্লোরার</p>
          <h1 className="font-display mt-1 text-4xl font-bold tracking-tight text-[#14291d] sm:text-5xl">
            Gramer Poth 3D
          </h1>
          <div className="mt-8 h-2 w-60 overflow-hidden rounded-full bg-white/40">
            <div
              className="h-full rounded-full bg-[#1a523c] transition-all duration-200"
              style={{ width: `${Math.max(8, hud.loadProgress)}%` }}
            />
          </div>
          <p className="mt-3 text-sm font-medium text-[#1b3425]/80 tabular-nums">
            Loading village map · {hud.loadProgress}%
          </p>
        </div>
      )}

      {/* Clean Start Title Overlay floating directly over the live 3D village */}
      {hud.loaded && !started && (
        <div
          className="fixed inset-0 z-40 flex flex-col items-center justify-between px-6 py-12 text-center"
          style={{ background: 'linear-gradient(180deg, rgba(16,32,24,0.34) 0%, rgba(16,32,24,0.12) 50%, rgba(16,32,24,0.48) 100%)' }}
        >
          <div className="mt-2">
            <p className="font-bengali text-base font-medium text-amber-100/95">
              গ্রামের পথ · প্রথম-ব্যক্তি থ্রিডি গেম
            </p>
            <h1 className="font-display mt-1 text-4xl font-bold tracking-tight text-white drop-shadow sm:text-5xl">
              Gramer Poth 3D
            </h1>
          </div>

          <div className="flex flex-col items-center gap-4">
            <button
              type="button"
              onClick={handleStart}
              className="min-h-[52px] rounded-xl bg-[#186047] px-9 py-3.5 text-base font-semibold text-white shadow-xl transition-transform hover:bg-[#1e7456] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 cursor-pointer"
            >
              Start Exploring
            </button>
            <p className="max-w-xs text-xs font-medium text-white/90 drop-shadow">
              Left joystick to move · Drag screen to look · Walk up to the green bicycle to ride
            </p>
            {hud.loadError && (
              <p className="text-xs font-medium text-amber-200">{hud.loadError}</p>
            )}
          </div>
        </div>
      )}

      {/* Active Gameplay HUD */}
      {hud.loaded && started && (
        <>
          {/* Subtle aquatic vignette when swimming in beel, river, or pond */}
          {hud.isSwimming && (
            <div
              className="pointer-events-none fixed inset-0 z-10"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(22, 118, 138, 0.0) 42%, rgba(16, 108, 128, 0.38) 100%)',
                boxShadow: 'inset 0 0 60px rgba(34, 175, 200, 0.25)',
              }}
            />
          )}

          {/* Top-left clean unboxed location & telemetry */}
          <div
            className="pointer-events-none fixed left-3 top-3 z-20 rounded-xl px-3.5 py-2 text-white sm:left-4 sm:top-4"
            style={{ backgroundColor: hud.isSwimming ? 'rgba(12, 58, 72, 0.62)' : 'rgba(18, 28, 22, 0.52)' }}
          >
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-semibold tracking-tight">{hud.zoneLabel}</span>
              <span aria-hidden="true" className="text-white/45">·</span>
              <span className="font-bengali text-sm text-amber-100/95">{hud.zoneBn}</span>
            </div>
            {hud.isSwimming && (
              <div className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-cyan-200">
                <Waves className="h-3.5 w-3.5" />
                <span className="font-bengali">সাঁতার কাটছেন</span>
                <span aria-hidden="true" className="text-cyan-200/60">·</span>
                <span>Swimming</span>
              </div>
            )}
            <div className="mt-0.5 flex items-center gap-2 text-xs text-white/80 tabular-nums">
              <span>{hud.speedKmh} km/h</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span>{hud.visitedCount}/{hud.totalLandmarks} spots</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span>{hud.distanceKm.toFixed(2)} km</span>
            </div>
          </div>

          {/* Top-right compact action controls & collapsible MiniMap */}
          <div className="fixed right-3 top-3 z-20 flex flex-col items-end gap-2 sm:right-4 sm:top-4">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => engineRef.current?.cycleLookSensitivity()}
                title={`Look sensitivity: ${hud.lookSensitivity}x`}
                aria-label={`Look sensitivity ${hud.lookSensitivity}x`}
                className="flex h-10 items-center gap-1 rounded-lg border border-white/25 px-2.5 text-xs font-medium text-white tabular-nums transition-colors hover:bg-black/60 active:scale-95 cursor-pointer"
                style={{ backgroundColor: 'rgba(18, 28, 22, 0.54)' }}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-amber-200" />
                <span>{hud.lookSensitivity}x</span>
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.cycleTimeOfDay()}
                title={`Time: ${TOD_LABEL[hud.timeOfDay]}`}
                className="flex h-10 items-center gap-1.5 rounded-lg border border-white/25 px-2.5 text-xs font-medium text-white transition-colors hover:bg-black/60 active:scale-95 cursor-pointer"
                style={{ backgroundColor: 'rgba(18, 28, 22, 0.54)' }}
              >
                <TimeIcon className="h-4 w-4 text-amber-200" />
                <span className="hidden sm:inline">{TOD_LABEL[hud.timeOfDay]}</span>
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.setMuted(!hud.muted)}
                aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/25 text-white transition-colors hover:bg-black/60 active:scale-95 cursor-pointer"
                style={{ backgroundColor: 'rgba(18, 28, 22, 0.54)' }}
              >
                {hud.muted ? <VolumeX className="h-4 w-4 text-white/70" /> : <Volume2 className="h-4 w-4 text-amber-100" />}
              </button>

              <button
                type="button"
                onClick={() => setShowMap((v) => !v)}
                aria-label="Toggle map"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/25 text-white transition-colors hover:bg-black/60 active:scale-95 cursor-pointer"
                style={{ backgroundColor: showMap ? 'rgba(24, 96, 71, 0.78)' : 'rgba(18, 28, 22, 0.54)' }}
              >
                <MapIcon className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.summonOrReset()}
                aria-label="Reset to village center"
                title="Reset to village center"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/25 text-white transition-colors hover:bg-black/60 active:scale-95 cursor-pointer"
                style={{ backgroundColor: 'rgba(18, 28, 22, 0.54)' }}
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            {showMap && (
              <div className="block origin-top-right scale-[0.76] sm:scale-100">
                <MiniMap
                  playerX={hud.playerX}
                  playerZ={hud.playerZ}
                  playerYaw={hud.playerYaw}
                  bikeX={hud.bikeX}
                  bikeZ={hud.bikeZ}
                  isRiding={hud.isRiding}
                />
              </div>
            )}
          </div>

          {/* Hand-shaped Door Interact Button (appears whenever facing a house door!) */}
          {hud.targetDoor && !hud.isRiding && (
            <div className="fixed left-1/2 top-1/2 z-30 -translate-x-1/2 translate-y-6">
              <button
                type="button"
                onClick={() => engineRef.current?.toggleTargetDoor()}
                aria-label={hud.targetDoor.isOpen ? 'Close door' : 'Open door'}
                className="touch-game flex flex-col items-center gap-1 rounded-2xl border-2 border-amber-200/85 px-4 py-2.5 text-white shadow-2xl transition-transform active:scale-90 cursor-pointer"
                style={{ backgroundColor: 'rgba(20, 62, 46, 0.9)' }}
              >
                <Hand className="h-7 w-7 text-amber-200" />
                <span className="font-bengali text-xs font-semibold leading-none whitespace-nowrap">
                  {hud.targetDoor.isOpen ? 'দরজা বন্ধ করুন' : 'দরজা খুলুন'}
                </span>
              </button>
            </div>
          )}

          {/* Friendly Bengali Villager Greeting (shows subtly when near an NPC) */}
          {hud.nearNpc && !hud.targetDoor && (
            <div
              className="pointer-events-none fixed bottom-20 left-1/2 z-20 -translate-x-1/2 rounded-xl border border-amber-200/45 px-4 py-2 text-center text-white shadow-lg"
              style={{ backgroundColor: 'rgba(18, 30, 22, 0.78)' }}
            >
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-200">
                <span className="font-bengali">{hud.nearNpc.nameBn}</span>
                <span aria-hidden="true" className="text-white/40">·</span>
                <span className="font-bengali font-normal text-white/80">{hud.nearNpc.roleBn}</span>
              </div>
              <p className="font-bengali mt-0.5 text-sm leading-snug text-white">
                "{hud.nearNpc.greetingBn}"
              </p>
            </div>
          )}

          {/* Contextual Ride Bicycle Prompt centered near bottom when approaching parked bike */}
          {hud.nearBike && !hud.isRiding && !hud.targetDoor && (
            <div className="fixed bottom-8 left-1/2 z-30 -translate-x-1/2">
              <button
                type="button"
                onClick={() => engineRef.current?.toggleRide()}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-amber-200/70 bg-[#186047] px-5 py-2.5 text-sm font-semibold text-white shadow-xl transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <Bike className="h-5 w-5 text-amber-200" />
                <span>Ride Cycle</span>
              </button>
            </div>
          )}

          {/* Bottom-left Virtual Joystick */}
          <div className="fixed bottom-5 left-4 z-30 sm:bottom-6 sm:left-6">
            <VirtualJoystick onChange={handleJoystick} rotated={isCssRotated} />
          </div>

          {/* Bottom-right Mobile Thumb Controls */}
          <div className="fixed bottom-5 right-4 z-30 flex items-end gap-2.5 sm:bottom-6 sm:right-6">
            {/* Secondary stack */}
            <div className="flex flex-col gap-2">
              {hud.isRiding && (
                <>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.ringBell()}
                    aria-label="Ring bicycle bell"
                    className="touch-game flex h-12 w-12 items-center justify-center rounded-full border border-amber-200/60 text-amber-200 shadow-lg active:scale-90 cursor-pointer"
                    style={{ backgroundColor: 'rgba(24, 34, 26, 0.72)' }}
                  >
                    <Bell className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleBikeCamera()}
                    aria-label="Toggle 1st or 3rd person view"
                    className="touch-game flex h-12 w-12 items-center justify-center rounded-full border border-white/40 text-white shadow-lg active:scale-90 cursor-pointer"
                    style={{ backgroundColor: 'rgba(24, 34, 26, 0.65)' }}
                  >
                    <Camera className="h-5 w-5" />
                  </button>
                </>
              )}

              {(hud.isRiding || hud.nearBike) && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleRide()}
                  aria-label={hud.isRiding ? 'Get off bicycle' : 'Ride bicycle'}
                  className="touch-game flex h-12 w-12 items-center justify-center rounded-full border border-white/50 text-white shadow-lg active:scale-90 cursor-pointer"
                  style={{
                    backgroundColor: hud.isRiding ? 'rgba(153, 52, 42, 0.88)' : 'rgba(24, 96, 71, 0.9)',
                  }}
                >
                  <Bike className="h-5 w-5" />
                </button>
              )}
            </div>

            {/* Primary thumb cluster: Jump/Brake + Fast/Sprint */}
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSprint(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setSprint(false);
                }}
                onPointerCancel={() => setSprint(false)}
                onPointerLeave={() => setSprint(false)}
                aria-label={hud.isRiding ? 'Pedal faster' : hud.isSwimming ? 'Swim faster' : 'Sprint'}
                className="touch-game flex h-14 w-14 flex-col items-center justify-center rounded-full border border-white/45 text-white shadow-lg active:scale-90 cursor-pointer"
                style={{ backgroundColor: hud.isSwimming ? 'rgba(18, 108, 128, 0.78)' : 'rgba(24, 96, 71, 0.72)' }}
              >
                {hud.isSwimming ? (
                  <Waves className="h-5 w-5 text-cyan-100" />
                ) : (
                  <Gauge className="h-5 w-5 text-amber-100" />
                )}
                <span className="text-[10px] font-medium leading-none mt-0.5">
                  {hud.isRiding ? 'Fast' : hud.isSwimming ? 'Swim' : 'Run'}
                </span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  triggerJumpOrBrake(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  triggerJumpOrBrake(false);
                }}
                onPointerCancel={() => triggerJumpOrBrake(false)}
                onPointerLeave={() => triggerJumpOrBrake(false)}
                aria-label={hud.isRiding ? 'Brake bicycle' : 'Jump'}
                className="touch-game flex h-14 w-14 flex-col items-center justify-center rounded-full border border-white/45 text-white shadow-lg active:scale-90 cursor-pointer"
                style={{
                  backgroundColor: hud.isRiding ? 'rgba(130, 56, 44, 0.78)' : 'rgba(24, 34, 26, 0.62)',
                }}
              >
                {hud.isRiding ? (
                  <span className="text-xs font-semibold">Brake</span>
                ) : (
                  <>
                    <ArrowUp className="h-5 w-5" />
                    <span className="text-[10px] font-medium leading-none mt-0.5">Jump</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </>
      )}
      {/* Strict Landscape Mode Overlay (blocks portrait orientation until rotated or button tapped) */}
      {isPortrait && !forceLandscape && (
        <div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center px-8 text-center text-white"
          style={{
            background: 'linear-gradient(180deg, #132d22 0%, #194534 55%, #11241c 100%)',
          }}
        >
          <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-2xl border-2 border-amber-200/50 bg-white/10">
            <RotateCw className="h-12 w-12 text-amber-200" />
          </div>
          <h2 className="font-bengali text-2xl font-bold text-white">
            ফোনটি আড়াআড়ি (Landscape) করুন
          </h2>
          <p className="mt-2 max-w-xs text-sm text-amber-100/85">
            এই গেমটি পোর্ট্রেট মোডে চলে না। ফোন ঘোরান অথবা নিচের বাটনে চাপ দিয়ে ল্যান্ডস্কেপ মোডে খেলুন।
          </p>
          <p className="mt-1 text-xs text-white/65">
            Rotate your device, or tap below to switch to landscape mode.
          </p>
          <button
            type="button"
            onClick={() => void lockLandscape(true)}
            className="mt-7 flex min-h-[48px] items-center gap-2 rounded-xl bg-amber-300 px-6 py-3 text-sm font-semibold text-[#132d22] shadow-lg active:scale-95 cursor-pointer"
          >
            <Maximize2 className="h-4 w-4" />
            <span>Landscape Fullscreen</span>
          </button>
        </div>
      )}
    </div>
  );
}
