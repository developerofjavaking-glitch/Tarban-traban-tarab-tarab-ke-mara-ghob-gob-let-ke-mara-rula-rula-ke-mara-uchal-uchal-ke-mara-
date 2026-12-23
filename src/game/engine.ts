import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  WATER_Y,
  createCoreColliders,
  resolveCollisions,
  walkableSurfaceY,
  terrainHeight,
  isOnBridge,
  isDeepWater,
  getZoneInfo,
  LANDMARKS,
  type Collider,
  clamp,
} from './terrain';
import { createVillageExpansion, type ExpansionHandle } from './expansion';
import { createBicycle, type BicycleRig } from './bicycle';
import { VillageAudio } from './audio';
import type { NpcGreetingInfo } from './npcs';

export type TimeOfDay = 'morning' | 'midday' | 'golden' | 'dusk';
export type BikeCameraMode = 'first' | 'third';

export interface TargetDoorInfo {
  id: string;
  labelEn: string;
  labelBn: string;
  isOpen: boolean;
}

export interface HudSnapshot {
  loaded: boolean;
  loadProgress: number;
  loadError: string | null;
  isRiding: boolean;
  isSwimming: boolean;
  nearBike: boolean;
  targetDoor: TargetDoorInfo | null;
  nearNpc: NpcGreetingInfo | null;
  bikeCameraMode: BikeCameraMode;
  lookSensitivity: number;
  speedKmh: number;
  zoneLabel: string;
  zoneBn: string;
  timeOfDay: TimeOfDay;
  muted: boolean;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  bikeX: number;
  bikeZ: number;
  visitedCount: number;
  totalLandmarks: number;
  distanceKm: number;
}

const LOOK_SENS_PRESETS = [0.8, 1.2, 1.7] as const;

const TIME_PRESETS: Record<
  TimeOfDay,
  {
    sky: number;
    fog: number;
    fogDensity: number;
    sunColor: number;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    exposure: number;
    lampsOn: boolean;
  }
> = {
  morning: {
    sky: 0x9acae8,
    fog: 0xaed4ec,
    fogDensity: 0.0056,
    sunColor: 0xfff0d0,
    sunIntensity: 2.0,
    sunPos: [55, 42, 30],
    hemiSky: 0xc2e2f8,
    hemiGround: 0x5c6e44,
    hemiIntensity: 1.05,
    exposure: 1.05,
    lampsOn: false,
  },
  midday: {
    sky: 0x86bce2,
    fog: 0x9ecae7,
    fogDensity: 0.0048,
    sunColor: 0xfffbe8,
    sunIntensity: 2.2,
    sunPos: [25, 85, 38],
    hemiSky: 0xbfe0fa,
    hemiGround: 0x627345,
    hemiIntensity: 1.15,
    exposure: 1.08,
    lampsOn: false,
  },
  golden: {
    sky: 0xe6ad7a,
    fog: 0xe2b184,
    fogDensity: 0.0064,
    sunColor: 0xffb36b,
    sunIntensity: 2.35,
    sunPos: [-65, 22, 18],
    hemiSky: 0xf4c89c,
    hemiGround: 0x574832,
    hemiIntensity: 0.9,
    exposure: 1.02,
    lampsOn: true,
  },
  dusk: {
    sky: 0x263452,
    fog: 0x2b3854,
    fogDensity: 0.0076,
    sunColor: 0x99b3e8,
    sunIntensity: 0.85,
    sunPos: [-45, 36, -30],
    hemiSky: 0x506794,
    hemiGround: 0x202824,
    hemiIntensity: 0.72,
    exposure: 0.95,
    lampsOn: true,
  },
};

export interface InputState {
  joyX: number; // -1 (left) .. +1 (right)
  joyY: number; // -1 (back) .. +1 (forward)
  sprint: boolean;
  jump: boolean;
  brake: boolean;
}

// Reusable math objects (zero GC in render loop)
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();

export class VillageGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;

  private expansion: ExpansionHandle;
  private bicycle: BicycleRig;
  private audio = new VillageAudio();
  private colliders: Collider[] = [];

  private loaded = false;
  private loadProgress = 0;
  private loadError: string | null = null;
  private disposed = false;
  private frameId = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private hudTimer = 0;

  // Player state
  private px = -4.2;
  private py = 0;
  private pz = 1.0;
  private pvy = 0;
  private pYaw = -Math.PI * 0.42; // facing toward bridge & village houses nicely on spawn
  private pPitch = -0.04;
  private pGrounded = true;
  private pSpeed = 0;
  private walkBob = 0;
  private isSwimming = false;
  private swimPhase = 0;
  private swimSoundTimer = 0;
  private swimBobOffset = 0;
  private swimVelX = 0;
  private swimVelZ = 0;

  // Bicycle state — parked right beside the dirt road facing east toward the arched bridge!
  private bikeX = -1.6;
  private bikeZ = 1.1;
  private bikeYaw = -Math.PI * 0.5; // -Z points toward +X (bridge)
  private bikeSpeed = 0;
  private bikeSteer = 0;
  private bikeLean = 0;
  private wheelSpin = 0;
  private pedalAngle = 0;
  private bellPulse = 0;
  private isRiding = false;
  private bikeCameraMode: BikeCameraMode = 'first';

  // Camera look offset when riding (lets user look left/right over handlebars!)
  private rideLookYawOffset = 0;
  private rideLookPitch = -0.14;

  // Game progression & preferences
  private timeOfDay: TimeOfDay = 'morning';
  private visited = new Set<string>(['home']);
  private totalDistance = 0;

  // Inputs
  public input: InputState = { joyX: 0, joyY: 0, sprint: false, jump: false, brake: false };
  private keys = new Set<string>();
  private activeLookPointerId: number | null = null;
  private lastLookX = 0;
  private lastLookY = 0;
  private lookSensitivity: number = LOOK_SENS_PRESETS[1];
  private rotatedLandscape = false;
  private targetDoorId: string | null = null;
  private nearNpcId: string | null = null;

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    // Detect software WebGL strictly for rendering cost (pixelRatio, shadows, frame pacing)
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(TIME_PRESETS.morning.sky);
    this.fog = new THREE.FogExp2(TIME_PRESETS.morning.fog, TIME_PRESETS.morning.fogDensity);
    this.scene.fog = this.fog;

    // Zero-dependency RoomEnvironment reflections for metallic bicycle chrome, brass bell & tin roofs
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(65, w / h, 0.1, 420);

    // Balanced outdoor daylight rig
    this.hemiLight = new THREE.HemisphereLight(
      TIME_PRESETS.morning.hemiSky,
      TIME_PRESETS.morning.hemiGround,
      TIME_PRESETS.morning.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(TIME_PRESETS.morning.sunColor, TIME_PRESETS.morning.sunIntensity);
    this.sunLight.position.set(...TIME_PRESETS.morning.sunPos);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const sd = 28;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 110;
    this.sunLight.shadow.bias = -0.0008;
    this.sunLight.shadow.normalBias = 0.035;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Build expanded village world & rideable bicycle
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.expansion = createVillageExpansion(maxAniso);
    this.scene.add(this.expansion.group);

    this.bicycle = createBicycle();
    this.bicycle.root.position.set(this.bikeX, walkableSurfaceY(this.bikeX, this.bikeZ), this.bikeZ);
    this.bicycle.root.rotation.y = this.bikeYaw;
    this.scene.add(this.bicycle.root);

    this.colliders = [...createCoreColliders(), ...this.expansion.colliders];
    this.py = walkableSurfaceY(this.px, this.pz);

    // Set initial camera framing showing both village houses, kolpar, arched bridge, and parked bicycle!
    this.camera.position.set(this.px, this.py + 1.62, this.pz);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.pPitch, this.pYaw, 0);

    // Load original GLB map
    this.loadCoreVillageGlb();

    // Listeners
    this.bindEvents();
    this.emitHud();

    // Start main loop
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.tick();
  }

  private loadCoreVillageGlb(): void {
    const loader = new GLTFLoader();
    loader.load(
      '/models/bangladeshi_village_map.glb',
      (gltf) => {
        if (this.disposed) return;
        const model = gltf.scene;
        model.name = 'CoreBangladeshiVillageGLB';
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            const matName = Array.isArray(mesh.material)
              ? mesh.material.map((m) => m.name).join(',')
              : mesh.material?.name || '';
            // Hide the clipped rectangular GLB BeelWater mesh so our expanded animated water sheet fills the entire beel seamlessly!
            if (mesh.name.includes('BeelWater') || matName.includes('BeelWater')) {
              mesh.visible = false;
              return;
            }
            mesh.castShadow = !matName.includes('Cloud') && !matName.includes('GroundTerrain');
            mesh.receiveShadow = !matName.includes('Cloud');
            if (mesh.material && !Array.isArray(mesh.material)) {
              const m = mesh.material as THREE.MeshStandardMaterial;
              if (m.envMapIntensity !== undefined) {
                m.envMapIntensity = matName.includes('Tin') || matName.includes('CastIron') ? 0.85 : 0.35;
              }
            }
          }
        });
        this.scene.add(model);
        this.loaded = true;
        this.loadProgress = 100;
        this.emitHud();
      },
      (xhr) => {
        if (xhr.total > 0) {
          this.loadProgress = Math.min(99, Math.round((xhr.loaded / xhr.total) * 100));
        } else {
          this.loadProgress = Math.min(95, this.loadProgress + 10);
        }
        this.emitHud();
      },
      (err) => {
        console.error('GLB load failed:', err);
        this.loadError = 'Could not load bangladeshi_village_map.glb';
        this.loaded = true;
        this.emitHud();
      }
    );
  }

  private resizeObserver: ResizeObserver | null = null;

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientationResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }

    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleOrientationResize = () => {
    window.setTimeout(() => this.handleResize(), 120);
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (e.code === 'KeyE' || e.code === 'KeyF') {
      if (this.targetDoorId && !this.isRiding) {
        this.toggleTargetDoor();
      } else {
        this.toggleRide();
      }
    } else if (e.code === 'KeyB') {
      this.ringBell();
    } else if (e.code === 'KeyV') {
      this.toggleBikeCamera();
    } else if (e.code === 'Space' && !this.isRiding) {
      if (this.isSwimming) {
        this.swimBobOffset = Math.min(0.22, this.swimBobOffset + 0.14);
      } else if (this.pGrounded) {
        this.pvy = 4.6;
        this.pGrounded = false;
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.audio.unlock();
    if (this.activeLookPointerId === null) {
      this.activeLookPointerId = e.pointerId;
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (e.pointerId !== this.activeLookPointerId) return;
    const screenDx = e.clientX - this.lastLookX;
    const screenDy = e.clientY - this.lastLookY;
    this.lastLookX = e.clientX;
    this.lastLookY = e.clientY;

    const dx = this.rotatedLandscape ? screenDy : screenDx;
    const dy = this.rotatedLandscape ? -screenDx : screenDy;

    const baseSens = e.pointerType === 'touch' ? 0.0115 : 0.0085;
    const sens = baseSens * this.lookSensitivity;
    if (this.isRiding) {
      this.rideLookYawOffset = clamp(this.rideLookYawOffset - dx * sens, -1.65, 1.65);
      this.rideLookPitch = clamp(this.rideLookPitch - dy * sens, -0.75, 0.72);
    } else {
      this.pYaw -= dx * sens;
      this.pPitch = clamp(this.pPitch - dy * sens, -1.15, 1.15);
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (e.pointerId === this.activeLookPointerId) {
      this.activeLookPointerId = null;
    }
  };

  public unlockAudio(): void {
    this.audio.unlock();
  }

  public setRotatedLandscape(rotated: boolean): void {
    this.rotatedLandscape = rotated;
    window.setTimeout(() => this.handleResize(), 40);
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
    this.emitHud();
  }

  public setTimeOfDay(tod: TimeOfDay): void {
    this.timeOfDay = tod;
    const p = TIME_PRESETS[tod];
    this.scene.background = new THREE.Color(p.sky);
    this.fog.color.setHex(p.fog);
    this.fog.density = p.fogDensity;
    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.sunLight.position.set(...p.sunPos);
    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;
    this.renderer.toneMappingExposure = p.exposure;
    this.emitHud();
  }

  public cycleTimeOfDay(): void {
    const order: TimeOfDay[] = ['morning', 'midday', 'golden', 'dusk'];
    const idx = (order.indexOf(this.timeOfDay) + 1) % order.length;
    this.setTimeOfDay(order[idx]);
  }

  public ringBell(): void {
    this.bellPulse = 1.0;
    this.audio.ringBell();
  }

  public toggleBikeCamera(): void {
    this.bikeCameraMode = this.bikeCameraMode === 'first' ? 'third' : 'first';
    this.emitHud();
  }

  public cycleLookSensitivity(): void {
    const idx = LOOK_SENS_PRESETS.indexOf(this.lookSensitivity as (typeof LOOK_SENS_PRESETS)[number]);
    const nextIdx = (idx + 1) % LOOK_SENS_PRESETS.length;
    this.lookSensitivity = LOOK_SENS_PRESETS[nextIdx];
    this.emitHud();
  }

  public toggleRide(): void {
    this.audio.unlock();
    if (this.isRiding) {
      // Dismount slightly to the left of the bicycle
      this.isRiding = false;
      const sideX = this.bikeX - Math.cos(this.bikeYaw) * 0.9;
      const sideZ = this.bikeZ + Math.sin(this.bikeYaw) * 0.9;
      if (!isDeepWater(sideX, sideZ)) {
        this.px = sideX;
        this.pz = sideZ;
      } else {
        this.px = this.bikeX;
        this.pz = this.bikeZ;
      }
      this.py = walkableSurfaceY(this.px, this.pz, this.expansion.floorZones);
      this.pYaw = this.bikeYaw;
      this.pPitch = -0.05;
      this.isSwimming = false;
      this.swimVelX = 0;
      this.swimVelZ = 0;
      this.bikeSpeed *= 0.2;
      this.emitHud();
      return;
    }

    const dist = Math.hypot(this.px - this.bikeX, this.pz - this.bikeZ);
    if (dist < 4.5) {
      this.isRiding = true;
      this.isSwimming = false;
      this.swimVelX = 0;
      this.swimVelZ = 0;
      this.rideLookYawOffset = 0;
      this.rideLookPitch = this.bikeCameraMode === 'first' ? -0.14 : -0.18;
      this.ringBell();
      this.emitHud();
    }
  }

  public toggleTargetDoor(): void {
    if (!this.targetDoorId) return;
    const door = this.expansion.doors.find((d) => d.id === this.targetDoorId);
    if (!door) return;
    door.isOpen = !door.isOpen;
    this.audio.playDoorToggle(door.isOpen);
    this.emitHud();
  }

  public summonOrReset(): void {
    this.isRiding = false;
    this.isSwimming = false;
    this.swimVelX = 0;
    this.swimVelZ = 0;
    this.swimBobOffset = 0;
    this.px = -4.2;
    this.pz = 1.0;
    this.py = walkableSurfaceY(this.px, this.pz, this.expansion.floorZones);
    this.pYaw = -Math.PI * 0.42;
    this.pPitch = -0.04;
    this.pGrounded = true;
    this.pvy = 0;
    this.bikeX = -1.6;
    this.bikeZ = 1.1;
    this.bikeYaw = -Math.PI * 0.5;
    this.bikeSpeed = 0;
    this.bikeSteer = 0;
    this.bikeLean = 0;
    this.emitHud();
  }

  private getEffectiveInput(): { moveX: number; moveY: number; sprint: boolean; brake: boolean } {
    let moveX = this.input.joyX;
    let moveY = this.input.joyY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }
    const sprint = this.input.sprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const brake = this.input.brake || (this.isRiding && this.keys.has('Space'));
    return { moveX, moveY, sprint, brake };
  }

  private stepSimulation(dt: number): void {
    this.elapsed += dt;
    const eff = this.getEffectiveInput();
    const lampsOn = TIME_PRESETS[this.timeOfDay].lampsOn;

    // Decay bell flick animation
    this.bellPulse = Math.max(0, this.bellPulse - dt * 4.5);

    if (this.isRiding) {
      // Bicycle physics: forward/back pedaling + smooth handlebars steering & banking lean
      const maxSpeed = eff.sprint ? 11.2 : 8.4;
      const accel = eff.moveY > 0.05 ? 9.5 * eff.moveY : eff.moveY < -0.05 ? 6.5 * eff.moveY : 0;

      if (eff.brake) {
        this.bikeSpeed *= Math.exp(-6.5 * dt);
      } else if (Math.abs(accel) > 0.01) {
        this.bikeSpeed += accel * dt;
      } else {
        // Gentle coasting roll friction
        this.bikeSpeed *= Math.exp(-1.15 * dt);
      }
      this.bikeSpeed = clamp(this.bikeSpeed, -2.6, maxSpeed);

      // Steering
      const targetSteer = -eff.moveX * 0.42;
      this.bikeSteer = THREE.MathUtils.damp(this.bikeSteer, targetSteer, 8.5, dt);

      // Turn bicycle heading proportionally to speed so it feels natural
      const turnDir = this.bikeSpeed >= -0.05 ? 1 : -1;
      const turnAuthority = Math.min(1, Math.abs(this.bikeSpeed) / 1.4);
      const yawRate = this.bikeSteer * 3.1 * turnAuthority * turnDir;
      this.bikeYaw += yawRate * dt;

      // Subtle lean into corners
      const targetLean = clamp(yawRate * Math.abs(this.bikeSpeed) * 0.045, -0.24, 0.24);
      this.bikeLean = THREE.MathUtils.damp(this.bikeLean, targetLean, 7.5, dt);

      // Save previous for deep-water pushback
      const prevX = this.bikeX;
      const prevZ = this.bikeZ;
      const stepDist = this.bikeSpeed * dt;
      this.bikeX -= Math.sin(this.bikeYaw) * stepDist;
      this.bikeZ -= Math.cos(this.bikeYaw) * stepDist;

      // Collide; if ridden into deep water, park bike on bank & auto-dismount into swimming mode!
      const tmp = { x: this.bikeX, z: this.bikeZ };
      resolveCollisions(tmp, 0.62, this.colliders);
      if (isDeepWater(tmp.x, tmp.z)) {
        this.bikeX = prevX;
        this.bikeZ = prevZ;
        this.bikeSpeed = 0;
        this.isRiding = false;
        this.isSwimming = true;
        this.pGrounded = false;
        this.pvy = 0;
        this.px = tmp.x;
        this.pz = tmp.z;
        this.py = WATER_Y - 0.92;
        this.pYaw = this.bikeYaw;
        this.pPitch = -0.06;
        this.swimVelX = 0;
        this.swimVelZ = 0;
        this.swimBobOffset = 0;
        this.swimSoundTimer = 0.35;
        this.audio.playSplash();
        this.bicycle.root.position.set(this.bikeX, walkableSurfaceY(this.bikeX, this.bikeZ), this.bikeZ);
        this.bicycle.root.rotation.set(0, this.bikeYaw, 0, 'YXZ');
        this.bicycle.setRideState(
          this.wheelSpin,
          this.bikeSteer * 0.5,
          this.pedalAngle,
          0,
          false,
          this.bellPulse,
          lampsOn
        );
        this.emitHud();
        return;
      }
      this.bikeX = tmp.x;
      this.bikeZ = tmp.z;

      const moved = Math.hypot(this.bikeX - prevX, this.bikeZ - prevZ);
      this.totalDistance += moved;

      // Wheel spin & pedal cadence
      this.wheelSpin += stepDist / this.bicycle.wheelRadius;
      if (eff.moveY > 0.05 && this.bikeSpeed > 0.2) {
        this.pedalAngle -= (this.bikeSpeed / 0.35) * dt * 0.55;
      }

      // Sync player position with bicycle
      const bikeY = walkableSurfaceY(this.bikeX, this.bikeZ);
      this.px = this.bikeX;
      this.py = bikeY;
      this.pz = this.bikeZ;
      this.pYaw = this.bikeYaw;
      this.pSpeed = Math.abs(this.bikeSpeed);

      // Align bicycle pitch to road/bridge slope
      const fX = this.bikeX - Math.sin(this.bikeYaw) * 0.6;
      const fZ = this.bikeZ - Math.cos(this.bikeYaw) * 0.6;
      const bX = this.bikeX + Math.sin(this.bikeYaw) * 0.6;
      const bZ = this.bikeZ + Math.cos(this.bikeYaw) * 0.6;
      const slopePitch = Math.atan2(walkableSurfaceY(fX, fZ) - walkableSurfaceY(bX, bZ), 1.2);

      this.bicycle.root.position.set(this.bikeX, bikeY, this.bikeZ);
      this.bicycle.root.rotation.set(slopePitch, this.bikeYaw, 0, 'YXZ');
      this.bicycle.setRideState(
        this.wheelSpin,
        this.bikeSteer,
        this.pedalAngle,
        this.bikeLean,
        true,
        this.bellPulse,
        lampsOn
      );

      // Smoothly recenter rider head look slightly while actively moving
      if (this.activeLookPointerId === null && Math.abs(this.bikeSpeed) > 1.5) {
        this.rideLookYawOffset = THREE.MathUtils.damp(this.rideLookYawOffset, 0, 1.8, dt);
      }

      // Camera placement (1st-person over real handlebars OR 3rd-person chase!)
      if (this.bikeCameraMode === 'first') {
        const localEyeX = 0;
        const localEyeY = 1.58 + Math.sin(this.pedalAngle * 2) * 0.015 * Math.min(1, Math.abs(eff.moveY));
        const localEyeZ = 0.20;
        const sinY = Math.sin(this.bikeYaw);
        const cosY = Math.cos(this.bikeYaw);
        this.camera.position.set(
          this.bikeX + localEyeX * cosY + localEyeZ * sinY,
          bikeY + localEyeY,
          this.bikeZ - localEyeX * sinY + localEyeZ * cosY
        );
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.set(
          this.rideLookPitch + slopePitch * 0.65,
          this.bikeYaw + this.rideLookYawOffset + this.bikeSteer * 0.14,
          this.bikeLean * 0.35
        );
      } else {
        const chaseDist = 3.85;
        const chaseH = 1.92;
        const viewYaw = this.bikeYaw + this.rideLookYawOffset;
        _camTargetPos.set(
          this.bikeX + Math.sin(viewYaw) * chaseDist,
          bikeY + chaseH - this.rideLookPitch * 1.1,
          this.bikeZ + Math.cos(viewYaw) * chaseDist
        );
        this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-9 * dt));
        _lookAt.set(this.bikeX, bikeY + 0.98, this.bikeZ);
        this.camera.lookAt(_lookAt);
      }

      // Dynamic subtle FOV widening when speeding
      const targetFov = 65 + clamp(Math.abs(this.bikeSpeed) / maxSpeed, 0, 1) * 9;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
        this.camera.updateProjectionMatrix();
      }
    } else {
      // Walking / Swimming mode
      _fwd.set(-Math.sin(this.pYaw), 0, -Math.cos(this.pYaw));
      _right.set(Math.cos(this.pYaw), 0, -Math.sin(this.pYaw));

      const prevX = this.px;
      const prevZ = this.pz;

      if (this.isSwimming) {
        const swimSpeed = eff.sprint ? 4.4 : 2.9;
        const targetVx = (_fwd.x * eff.moveY + _right.x * eff.moveX) * swimSpeed;
        const targetVz = (_fwd.z * eff.moveY + _right.z * eff.moveX) * swimSpeed;
        this.swimVelX = THREE.MathUtils.damp(this.swimVelX, targetVx, 4.8, dt);
        this.swimVelZ = THREE.MathUtils.damp(this.swimVelZ, targetVz, 4.8, dt);

        const tmp = { x: this.px + this.swimVelX * dt, z: this.pz + this.swimVelZ * dt };
        resolveCollisions(tmp, 0.45, this.colliders);
        this.px = tmp.x;
        this.pz = tmp.z;

        const moved = Math.hypot(this.px - prevX, this.pz - prevZ);
        this.pSpeed = moved / Math.max(dt, 0.001);
        this.totalDistance += moved;

        if (this.input.jump) {
          this.swimBobOffset = Math.min(0.22, this.swimBobOffset + 0.14);
          this.input.jump = false;
        }
        this.swimBobOffset = THREE.MathUtils.damp(this.swimBobOffset, 0, 3.6, dt);

        const moving = this.pSpeed > 0.35;
        this.swimPhase += dt * (moving ? (eff.sprint ? 7.2 : 4.8) : 1.9);
        if (moving) {
          this.swimSoundTimer -= dt;
          if (this.swimSoundTimer <= 0) {
            this.swimSoundTimer = eff.sprint ? 0.55 : 0.85;
            this.audio.playSwimStroke();
          }
        }

        // Exit swimming smoothly when reaching dry bank
        const th = terrainHeight(this.px, this.pz);
        if (th >= WATER_Y - 0.10) {
          this.isSwimming = false;
          this.swimVelX = 0;
          this.swimVelZ = 0;
          this.swimBobOffset = 0;
          this.py = walkableSurfaceY(this.px, this.pz, this.expansion.floorZones);
          this.pvy = 0;
          this.pGrounded = true;
          this.emitHud();
          this.camera.position.set(this.px, this.py + 1.62, this.pz);
          this.camera.rotation.order = 'YXZ';
          this.camera.rotation.set(this.pPitch, this.pYaw, 0);
        } else {
          this.py = WATER_Y - 0.92;
          this.pGrounded = false;
          const eyeY = WATER_Y + 0.56 + this.swimBobOffset + Math.sin(this.swimPhase) * (moving ? 0.06 : 0.025);
          const roll = Math.cos(this.swimPhase) * (moving ? 0.032 : 0.008);
          this.camera.position.set(this.px, eyeY, this.pz);
          this.camera.rotation.order = 'YXZ';
          this.camera.rotation.set(this.pPitch, this.pYaw, roll);
        }
      } else {
        const walkSpeed = eff.sprint ? 6.6 : 4.2;
        const vx = (_fwd.x * eff.moveY + _right.x * eff.moveX) * walkSpeed;
        const vz = (_fwd.z * eff.moveY + _right.z * eff.moveX) * walkSpeed;

        const tmp = { x: this.px + vx * dt, z: this.pz + vz * dt };
        resolveCollisions(tmp, 0.45, this.colliders);
        this.px = tmp.x;
        this.pz = tmp.z;

        const moved = Math.hypot(this.px - prevX, this.pz - prevZ);
        this.pSpeed = moved / Math.max(dt, 0.001);
        this.totalDistance += moved;

        // Auto-enter swimming mode when walking into beel, river, or pond
        const th = terrainHeight(this.px, this.pz);
        if (!isOnBridge(this.px, this.pz) && th < WATER_Y - 0.18) {
          this.isSwimming = true;
          this.pGrounded = false;
          this.pvy = 0;
          this.swimVelX = vx * 0.5;
          this.swimVelZ = vz * 0.5;
          this.swimBobOffset = 0;
          this.swimSoundTimer = 0.35;
          this.py = WATER_Y - 0.92;
          this.audio.playSplash();
          this.emitHud();
          this.camera.position.set(this.px, WATER_Y + 0.56, this.pz);
          this.camera.rotation.order = 'YXZ';
          this.camera.rotation.set(this.pPitch, this.pYaw, 0);
        } else {
          // Vertical jump & ground follow (smoothly steps onto house plinth floors!)
          const groundY = walkableSurfaceY(this.px, this.pz, this.expansion.floorZones);
          if (this.input.jump && this.pGrounded) {
            this.pvy = 4.6;
            this.pGrounded = false;
            this.input.jump = false;
          }
          this.pvy -= 12.8 * dt;
          this.py += this.pvy * dt;
          if (this.py <= groundY) {
            this.py = groundY;
            this.pvy = 0;
            this.pGrounded = true;
          }

          // Gentle stride bob
          if (this.pSpeed > 0.4 && this.pGrounded) {
            this.walkBob += dt * (eff.sprint ? 12.5 : 8.8);
          }
          const bobY = this.pGrounded ? Math.sin(this.walkBob) * 0.045 * Math.min(1, this.pSpeed / 3.5) : 0;

          this.camera.position.set(this.px, this.py + 1.62 + bobY, this.pz);
          this.camera.rotation.order = 'YXZ';
          this.camera.rotation.set(this.pPitch, this.pYaw, 0);
        }
      }

      if (Math.abs(this.camera.fov - 65) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 65, 6, dt);
        this.camera.updateProjectionMatrix();
      }

      // Keep parked bicycle resting cleanly on kickstand
      const by = walkableSurfaceY(this.bikeX, this.bikeZ);
      this.bicycle.root.position.set(this.bikeX, by, this.bikeZ);
      this.bicycle.root.rotation.set(0, this.bikeYaw, 0, 'YXZ');
      this.bicycle.setRideState(
        this.wheelSpin,
        this.bikeSteer * 0.5,
        this.pedalAngle,
        0,
        false,
        this.bellPulse,
        lampsOn
      );
    }

    // Track visited landmarks
    for (const lm of LANDMARKS) {
      if (!this.visited.has(lm.id) && Math.hypot(this.px - lm.x, this.pz - lm.z) < lm.radius) {
        this.visited.add(lm.id);
      }
    }

    // Keep shadow frustum centered near player for crisp shadows everywhere in the expanded village!
    if (!this.isSoftwareGl) {
      const p = TIME_PRESETS[this.timeOfDay];
      this.sunLight.position.set(this.px + p.sunPos[0] * 0.6, p.sunPos[1], this.pz + p.sunPos[2] * 0.6);
      this.sunLight.target.position.set(this.px, 0, this.pz);
      this.sunLight.target.updateMatrixWorld();
    }

    // Update animated expansion (water ripples, drifting clouds, bobbing boats, evening lamps, doors, fans & NPCs)
    this.expansion.update(this.elapsed, dt, lampsOn, this.px, this.pz);
    this.audio.update(dt, this.pSpeed, this.isRiding, this.pGrounded && !this.isSwimming);

    // Detect closest nearby villager NPC for warm Bengali greeting readout
    let closestNpcId: string | null = null;
    let closestDist = 4.6;
    for (let i = 0; i < this.expansion.npcs.length; i++) {
      const n = this.expansion.npcs[i];
      const d = Math.hypot(n.x - this.px, n.z - this.pz);
      if (d < closestDist) {
        closestDist = d;
        closestNpcId = n.spec.id;
      }
    }
    if (closestNpcId !== this.nearNpcId) {
      this.nearNpcId = closestNpcId;
      this.emitHud();
    }

    // Detect if player is facing a house door (within 4.0m & looking toward it)
    let bestDoorId: string | null = null;
    let bestScore = -1;
    if (!this.isRiding) {
      this.camera.getWorldDirection(_fwd);
      for (const d of this.expansion.doors) {
        const dx = d.worldX - this.camera.position.x;
        const dy = d.worldY - this.camera.position.y;
        const dz = d.worldZ - this.camera.position.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 4.0 && dist > 0.25) {
          const dot = (dx * _fwd.x + dy * _fwd.y + dz * _fwd.z) / dist;
          if (dot > 0.56 && dot > bestScore) {
            bestScore = dot;
            bestDoorId = d.id;
          }
        }
        // Subtle warm highlight on targeted door handle
        const isTarget = d.id === this.targetDoorId;
        d.handleMat.emissive.setHex(isTarget ? 0xffb84a : 0x000000);
        d.handleMat.emissiveIntensity = isTarget ? 0.75 : 0;
      }
    } else {
      for (const d of this.expansion.doors) {
        d.handleMat.emissiveIntensity = 0;
      }
    }
    if (bestDoorId !== this.targetDoorId) {
      this.targetDoorId = bestDoorId;
      this.emitHud();
    }

    // Keep safety check if player ever somehow falls below water on land
    if (!this.isSwimming && this.py < WATER_Y - 0.8) {
      this.py = walkableSurfaceY(this.px, this.pz, this.expansion.floorZones);
    }
  }

  private emitHud(): void {
    const zInfo = getZoneInfo(this.px, this.pz);
    const nearBike = !this.isRiding && Math.hypot(this.px - this.bikeX, this.pz - this.bikeZ) < 4.5;
    const foundDoor = this.targetDoorId
      ? this.expansion.doors.find((d) => d.id === this.targetDoorId) || null
      : null;
    const foundNpc = this.nearNpcId
      ? this.expansion.npcs.find((n) => n.spec.id === this.nearNpcId) || null
      : null;
    this.onHudUpdate({
      loaded: this.loaded,
      loadProgress: this.loadProgress,
      loadError: this.loadError,
      isRiding: this.isRiding,
      isSwimming: this.isSwimming,
      nearBike,
      targetDoor: foundDoor
        ? {
            id: foundDoor.id,
            labelEn: foundDoor.labelEn,
            labelBn: foundDoor.labelBn,
            isOpen: foundDoor.isOpen,
          }
        : null,
      nearNpc: foundNpc
        ? {
            id: foundNpc.spec.id,
            nameBn: foundNpc.spec.nameBn,
            roleBn: foundNpc.spec.roleBn,
            greetingBn: foundNpc.spec.greetingBn,
          }
        : null,
      bikeCameraMode: this.bikeCameraMode,
      lookSensitivity: this.lookSensitivity,
      speedKmh: Math.round(this.pSpeed * 3.6),
      zoneLabel: zInfo.label,
      zoneBn: zInfo.bn,
      timeOfDay: this.timeOfDay,
      muted: this.audio.isMuted(),
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.pYaw,
      bikeX: this.bikeX,
      bikeZ: this.bikeZ,
      visitedCount: this.visited.size,
      totalLandmarks: LANDMARKS.length,
      distanceKm: Number((this.totalDistance / 1000).toFixed(2)),
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.22) {
      this.hudTimer = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.resizeObserver?.disconnect();

    this.expansion.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
