import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  buildPlayerCar,
  buildTrafficVehicle,
  BuiltVehicle,
  TrafficKind,
} from './carBuilder';
import {
  animateHumanRig,
  buildHumanCharacter,
  CharacterColors,
  HumanRig,
} from './characterBuilder';
import {
  createCityScroller,
  CityScroller,
  LANE_CENTERS,
  ROAD_WIDTH,
} from './cityBuilder';
import {
  createOpenWorld,
  OPEN_AVENUE_XS,
  OPEN_STREET_ZS,
  OpenWorldHandle,
  WORLD_BOUNDS,
} from './openWorldBuilder';
import { createProceduralTextures, ProceduralTextures } from './textures';
import { RacingAudio } from './audio';
import {
  CalloutEvent,
  CameraMode,
  CAR_SPECS,
  CarModelId,
  CarSpec,
  ControlInputState,
  GamePhase,
  HudSnapshot,
  MenuScreen,
  MinimapBlip,
  PAINT_OPTIONS,
  PlayerMode,
  RunSummary,
  TimeOfDay,
  TrafficMode,
  WeatherType,
} from './types';

interface TrafficEntity {
  vehicle: BuiltVehicle;
  lane: number;
  targetLane: number;
  laneChangeCooldown: number;
  blinkerTimer: number;
  speed: number;
  baseSpeed: number;
  z: number;
  x: number;
  heading: number;
  axis: 'ns' | 'ew';
  isOncoming: boolean;
  nearMissed: boolean;
}

interface WorldDrivableCar {
  vehicle: BuiltVehicle;
  spec: CarSpec;
  x: number;
  y: number;
  z: number;
  heading: number;
}

interface PedestrianEntity {
  rig: HumanRig;
  x: number;
  z: number;
  blockCenterX: number;
  blockCenterZ: number;
  sidewalkHalf: number;
  dir: number; // 0: +X, 1: +Z, 2: -X, 3: -Z
  speed: number;
  isPier: boolean;
}

interface NitroPickup {
  mesh: THREE.Group;
  active: boolean;
  x: number;
  z: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface SpeedStreak {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  zOffset: number;
}

interface SmokeParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onCallout: (event: CalloutEvent) => void;
  onGameOver: (summary: RunSummary) => void;
  onContextLost: (lost: boolean) => void;
}

const BEST_SCORE_STORAGE_KEY = 'apex_metro_best_score_v1';

const TRAFFIC_COLORS = [
  '#7f1d28',
  '#d4d4d8',
  '#374151',
  '#1e3a8a',
  '#8c242e',
  '#4b5563',
  '#f4f4f5',
  '#475243',
];

const TRAFFIC_KINDS: TrafficKind[] = [
  'suv',
  'sedan',
  'sports',
  'taxi',
  'van',
  'hatch',
  'truck',
];

const OPEN_PICKUP_SPOTS: [number, number][] = [
  [0, -48],
  [-96, 48],
  [96, 96],
  [-192, -48],
  [0, -342],   // Salton Sea Causeway
  [-158, 252], // LAIS Airport Runway
  [0, -455],   // Mount San Jacinto Pass
  [-265, 0],   // Santa Monica Pier
];

const SHOWCASE_PARKED_SLOTS: readonly {
  x: number;
  z: number;
  heading: number;
}[] = [
  { x: 10.6, z: 74, heading: -0.42 },
  { x: 10.6, z: 84, heading: -0.42 },
  { x: 10.6, z: 94, heading: -0.42 },
  { x: 10.6, z: 104, heading: -0.42 },
  { x: 10.6, z: 114, heading: -0.42 },
  { x: -9.8, z: 72, heading: 0.42 },
  { x: -9.8, z: 92, heading: 0.42 },
  { x: -9.8, z: 112, heading: 0.42 },
];

const DEFAULT_CAR_FINISHES: Record<
  CarModelId,
  { paintHex: string; accentHex: string }
> = {
  apex_rs: { paintHex: '#333840', accentHex: '#ef4444' },
  veloce_gt: { paintHex: '#f4f4f5', accentHex: '#18181b' },
  toyota_prado: { paintHex: '#f4f4f5', accentHex: '#94a3b8' },
  spectre_proto: { paintHex: '#121418', accentHex: '#ef4444' },
  titan_v8: { paintHex: '#121418', accentHex: '#94a3b8' },
  toyota_hiace: { paintHex: '#f4f4f5', accentHex: '#18181b' },
  honda_city: { paintHex: '#3f444c', accentHex: '#cbd5e1' },
  suzuki_alto: { paintHex: '#f4f4f5', accentHex: '#18181b' },
  suzuki_mehran: { paintHex: '#7ea688', accentHex: '#18181b' },
};

const PEDESTRIAN_PALETTES: CharacterColors[] = [
  { jacketHex: '#3b4956', shirtHex: '#f4f4f5', pantsHex: '#9c896d', skinHex: '#e0ac78', hairHex: '#2c221e', shoeHex: '#e4e4e7', outfitStyle: 'polo_shorts' },
  { jacketHex: '#8d2e26', shirtHex: '#202024', pantsHex: '#d8d3c8', skinHex: '#d69e74', hairHex: '#2a201b', shoeHex: '#27272a', outfitStyle: 'plaid_cargo' },
  { jacketHex: '#334155', shirtHex: '#f8fafc', pantsHex: '#1e293b', skinHex: '#e0ac69', hairHex: '#18181b', shoeHex: '#e4e4e7', outfitStyle: 'jacket_jeans' },
  { jacketHex: '#0f766e', shirtHex: '#fef3c7', pantsHex: '#1e3a8a', skinHex: '#c68642', hairHex: '#09090b', shoeHex: '#f4f4f5', outfitStyle: 'polo_shorts' },
  { jacketHex: '#4b5563', shirtHex: '#bae6fd', pantsHex: '#2b323c', skinHex: '#f1c28e', hairHex: '#6b4226', shoeHex: '#27272a', outfitStyle: 'jacket_jeans' },
  { jacketHex: '#1d4ed8', shirtHex: '#f4f4f5', pantsHex: '#8a7a62', skinHex: '#e0ac69', hairHex: '#27272a', shoeHex: '#ffffff', outfitStyle: 'polo_shorts' },
];

const RAIN_DROP_COUNT = 280;

export class RacingEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private audio: RacingAudio;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private isSoftwareGl = false;

  private textures!: ProceduralTextures;
  private city: CityScroller | null = null;
  private openWorld: OpenWorldHandle | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private headlightSpot!: THREE.SpotLight;
  private taillightGlow!: THREE.PointLight;

  // Vehicles & Third-Person Player Rig
  private playerHuman!: HumanRig;
  private worldCars: WorldDrivableCar[] = [];
  private activeVehicleIdx = 0;
  private currentCarSpec: CarSpec = CAR_SPECS[0];
  private currentPaintHex: string = PAINT_OPTIONS[0].hex;
  private currentAccentHex: string = PAINT_OPTIONS[0].accentHex;

  // Ambient NPCs & Effects
  private trafficPool: TrafficEntity[] = [];
  private pedestrians: PedestrianEntity[] = [];
  private pickups: NitroPickup[] = [];
  private sparks: SparkParticle[] = [];
  private speedStreaks: SpeedStreak[] = [];
  private smokeParticles: SmokeParticle[] = [];
  private smokeSpawnAccum = 0;

  // Weather Rain System
  private rainLines!: THREE.LineSegments;
  private rainOffsets = new Float32Array(RAIN_DROP_COUNT * 3);

  private phase: GamePhase = 'menu';
  private menuScreen: MenuScreen = 'main';
  private menuOrbitYawOffset = Math.PI - 0.58;
  private trafficMode: TrafficMode = 'open_world';
  private cameraMode: CameraMode = 'chase';
  private timeOfDay: TimeOfDay = 'dusk';
  private cyclePhase = 0; // 0 = Golden Hour -> 0.35 = Night -> 0.68 = Day -> 1.0 = Golden Hour
  private readonly sunOffset = new THREE.Vector3(-18, 18, -42);
  private weather: WeatherType = 'clear';
  private playerMode: PlayerMode = 'driving';
  private autoGas = false;

  private input: ControlInputState = {
    accelerate: false,
    brake: false,
    left: false,
    right: false,
    nitro: false,
    steerAxis: 0,
    moveAxis: 0,
  };

  // Player physics state (shared between active vehicle or on-foot character)
  private playerX = 1.8;
  private playerY = 0.02;
  private playerZ = 96;
  private playerVy = 0;
  private playerHeading = 0;
  private playerSpeed = 0;
  private playerLatVel = 0;
  private playerYawVel = 0;
  private steerAngle = 0;
  private bodyRoll = 0;
  private bodyPitch = 0;
  private wheelSpin = 0;
  private lastGear = 1;
  private isSlipstreaming = false;
  private airTime = 0;
  private serviceCooldown = 0;
  private wallImpactCooldown = 0;
  private nearVehicleIdx: number | null = null;
  private onFootCamYaw = 0;
  private freeCamYawOffset = 0;
  private freeCamPitch = 0;
  private isDraggingCamera = false;
  private tapFaceTargetHeading: number | null = null;

  // Game & scoring state
  private score = 0;
  private bestScore = 0;
  private distanceMeters = 0;
  private combo = 1;
  private comboTimer = 0;
  private nitro = 100;
  private integrity = 3;
  private maxIntegrity = 3;
  private invulnTimer = 0;
  private nearMissCount = 0;
  private topSpeedReachedKmh = 0;
  private oncomingTickAccum = 0;
  private slipstreamTickAccum = 0;
  private cameraShake = 0;
  private nextPickupZ = -130;
  private calloutSeq = 1;
  private hudEmitAccum = 0;

  // Loop management
  private frameId = 0;
  private lastTime = 0;
  private menuOrbitTime = 0;
  private disposed = false;

  // Pre-allocated math objects (Zero-GC)
  private readonly _camPos = new THREE.Vector3();
  private readonly _camTargetPos = new THREE.Vector3();
  private readonly _lookTarget = new THREE.Vector3();
  private readonly _lookDesired = new THREE.Vector3();
  private readonly _raycaster = new THREE.Raycaster();
  private readonly _ndcPoint = new THREE.Vector2();
  private readonly _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly _groundHit = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    audio: RacingAudio,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.audio = audio;
    this.callbacks = callbacks;
    this.bestScore = this.loadBestScore();

    this.initRendererAndScene();
    this.initLighting();
    this.initEnvironment();
    this.initPlayerHumanAndCars();
    this.initTrafficAndPickups();
    this.initPedestrians();
    this.initRainSystem();
    this.initSparksAndStreaks();
    this.setTrafficMode(this.trafficMode);
    this.applyLightingAndWeather();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindResize();
    this.lastTime = performance.now();
    this.startLoop();
  }

  private get activeCar(): WorldDrivableCar | undefined {
    return this.worldCars[this.activeVehicleIdx];
  }

  private loadBestScore(): number {
    try {
      const raw = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
    } catch {
      return 0;
    }
  }

  private saveBestScore(val: number) {
    try {
      localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(Math.floor(val)));
    } catch {
      // ignore storage quota
    }
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initRendererAndScene() {
    this.isSoftwareGl = this.detectSoftwareWebGL();
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.25, 920);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';

    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.container.appendChild(canvas);
    this.textures = createProceduralTextures(this.renderer);

    // Subtle, restrained HDR Bloom on GPU only
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.05,
        0.25,
        0.98,
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private initLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xfde6c4, 0x3b332d, 0.52);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffd29d, 1.42);
    this.sunLight.position.set(-18, 18, -42);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = this.isSoftwareGl ? 1024 : 2048;
    this.sunLight.shadow.mapSize.height = this.isSoftwareGl ? 1024 : 2048;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 175;
    const d = 42;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.22);
    this.rimLight.position.set(22, 16, 34);
    this.scene.add(this.rimLight);

    this.headlightSpot = new THREE.SpotLight(0xe0f2fe, 1.4, 34, Math.PI / 6, 0.85, 1.8);
    this.headlightSpot.position.set(0, 0.85, -1.8);
    this.scene.add(this.headlightSpot);
    this.scene.add(this.headlightSpot.target);

    this.taillightGlow = new THREE.PointLight(0xef4444, 0.32, 5.0, 2.0);
    this.taillightGlow.position.set(0, 0.72, 2.5);
    this.scene.add(this.taillightGlow);
  }

  private initEnvironment() {
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    pmremGenerator.compileEquirectangularShader();

    // Custom Los Santos sunlit sky + concrete horizon + studio overhead reflection rig
    const envScene = new RoomEnvironment();
    const skySphereGeo = new THREE.SphereGeometry(28, 24, 16);
    const skySphereMat = new THREE.MeshBasicMaterial({
      map: this.textures.skies.dusk,
      side: THREE.BackSide,
    });
    const skySphere = new THREE.Mesh(skySphereGeo, skySphereMat);
    envScene.add(skySphere);

    // Warm sun specular card + crisp sky top fill for authentic clearcoat reflections
    const sunCardGeo = new THREE.PlaneGeometry(10, 10);
    const sunCardMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.4, 2.15, 1.75),
      side: THREE.DoubleSide,
    });
    const sunCard = new THREE.Mesh(sunCardGeo, sunCardMat);
    sunCard.position.set(-10, 14, -18);
    sunCard.lookAt(0, 0, 0);
    envScene.add(sunCard);

    const groundCardGeo = new THREE.PlaneGeometry(36, 36);
    groundCardGeo.rotateX(-Math.PI / 2);
    const groundCardMat = new THREE.MeshBasicMaterial({ color: 0x3b3833 });
    const groundCard = new THREE.Mesh(groundCardGeo, groundCardMat);
    groundCard.position.y = -4;
    envScene.add(groundCard);

    this.envRT = pmremGenerator.fromScene(envScene, 0.035);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.85;

    skySphereGeo.dispose();
    skySphereMat.dispose();
    sunCardGeo.dispose();
    sunCardMat.dispose();
    groundCardGeo.dispose();
    groundCardMat.dispose();
    envScene.dispose();
    pmremGenerator.dispose();
  }

  private initPlayerHumanAndCars() {
    this.playerHuman = buildHumanCharacter(
      {
        jacketHex: '#3c4e5c',
        shirtHex: '#f4f4f5',
        pantsHex: '#9e8969',
        skinHex: '#d9a580',
        hairHex: '#362820',
        shoeHex: '#e6e6e8',
        hasSunglasses: false,
        outfitStyle: 'polo_shorts',
      },
      this.textures.contactShadow,
      !this.isSoftwareGl,
      {
        plaidFabric: this.textures.plaidFabric,
        cargoFabric: this.textures.cargoFabric,
      },
    );
    this.playerHuman.group.visible = false;
    this.scene.add(this.playerHuman.group);

    // Primary Player Car (slot 0)
    const primaryBuilt = buildPlayerCar(
      this.currentCarSpec.id,
      this.currentPaintHex,
      this.currentAccentHex,
      this.textures,
      this.isSoftwareGl,
    );
    this.scene.add(primaryBuilt.group);
    this.worldCars.push({
      vehicle: primaryBuilt,
      spec: this.currentCarSpec,
      x: 1.8,
      y: 0.036,
      z: 96,
      heading: 0,
    });

    this.rebuildParkedFleet();
  }

  private rebuildParkedFleet() {
    while (this.worldCars.length > 1) {
      const removed = this.worldCars.pop();
      if (removed) {
        this.scene.remove(removed.vehicle.group);
      }
    }

    const otherSpecs = CAR_SPECS.filter((s) => s.id !== this.currentCarSpec.id);
    otherSpecs.forEach((spec, idx) => {
      const slot = SHOWCASE_PARKED_SLOTS[idx % SHOWCASE_PARKED_SLOTS.length];
      const finish = DEFAULT_CAR_FINISHES[spec.id];
      const built = buildPlayerCar(
        spec.id,
        finish.paintHex,
        finish.accentHex,
        this.textures,
        this.isSoftwareGl,
      );
      const gy = this.openWorld?.groundHeightAt(slot.x, slot.z) ?? 0.04;
      built.group.position.set(slot.x, gy, slot.z);
      built.group.rotation.y = slot.heading;
      built.group.visible = this.trafficMode === 'open_world';
      this.scene.add(built.group);
      this.worldCars.push({
        vehicle: built,
        spec,
        x: slot.x,
        y: gy,
        z: slot.z,
        heading: slot.heading,
      });
    });
  }

  private initTrafficAndPickups() {
    const poolSize = 24;
    for (let i = 0; i < poolSize; i++) {
      const kind = TRAFFIC_KINDS[i % TRAFFIC_KINDS.length];
      const color =
        kind === 'taxi'
          ? '#f59e0b'
          : TRAFFIC_COLORS[i % TRAFFIC_COLORS.length];
      const vehicle = buildTrafficVehicle(kind, color, this.textures);
      this.scene.add(vehicle.group);

      this.trafficPool.push({
        vehicle,
        lane: 2,
        targetLane: 2,
        laneChangeCooldown: 3 + Math.random() * 5,
        blinkerTimer: 0,
        speed: 18,
        baseSpeed: 18,
        z: -60 - i * 24,
        x: LANE_CENTERS[2],
        heading: 0,
        axis: i % 2 === 0 ? 'ns' : 'ew',
        isOncoming: false,
        nearMissed: false,
      });
    }

    const coreGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.05, 14);
    const capGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.16, 14);
    const ringGeo = new THREE.TorusGeometry(0.7, 0.06, 10, 24);
    ringGeo.rotateX(Math.PI / 2);

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.6,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xe4e4e7,
      metalness: 0.9,
      roughness: 0.2,
    });

    for (let i = 0; i < 8; i++) {
      const group = new THREE.Group();
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = 0.95;
      group.add(core);

      const topCap = new THREE.Mesh(capGeo, capMat);
      topCap.position.y = 1.5;
      group.add(topCap);

      const botCap = new THREE.Mesh(capGeo, capMat);
      botCap.position.y = 0.4;
      group.add(botCap);

      const ring = new THREE.Mesh(ringGeo, coreMat);
      ring.position.y = 0.2;
      group.add(ring);

      group.visible = false;
      this.scene.add(group);
      this.pickups.push({ mesh: group, active: false, x: 0, z: 0 });
    }
  }

  private initPedestrians() {
    const blockCenters = [-144, -48, 48, 144];
    let idx = 0;

    // Sidewalk pedestrians strolling around city blocks
    for (let bxIdx = 0; bxIdx < blockCenters.length; bxIdx++) {
      for (let bzIdx = 0; bzIdx < blockCenters.length; bzIdx++) {
        if ((bxIdx + bzIdx) % 2 === 1 && idx > 10) continue;
        const bx = blockCenters[bxIdx];
        const bz = blockCenters[bzIdx];
        const palette = PEDESTRIAN_PALETTES[idx % PEDESTRIAN_PALETTES.length];
        const rig = buildHumanCharacter(
          palette,
          this.textures.contactShadow,
          false,
          {
            plaidFabric: this.textures.plaidFabric,
            cargoFabric: this.textures.cargoFabric,
          },
        );
        const dir = idx % 4;
        const sidewalkHalf = 37.5;
        const px = dir === 1 ? bx + sidewalkHalf : dir === 3 ? bx - sidewalkHalf : bx;
        const pz = dir === 0 ? bz - sidewalkHalf : dir === 2 ? bz + sidewalkHalf : bz;
        rig.group.position.set(px, 0.14, pz);
        this.scene.add(rig.group);

        this.pedestrians.push({
          rig,
          x: px,
          z: pz,
          blockCenterX: bx,
          blockCenterZ: bz,
          sidewalkHalf,
          dir,
          speed: 1.8 + (idx % 3) * 0.4,
          isPier: false,
        });
        idx++;
      }
    }

    // 4 Pedestrians strolling along Del Perro Pier & Vespucci Beach boardwalk
    for (let p = 0; p < 4; p++) {
      const palette = PEDESTRIAN_PALETTES[(idx + p) % PEDESTRIAN_PALETTES.length];
      const rig = buildHumanCharacter(palette, this.textures.contactShadow, false, {
        plaidFabric: this.textures.plaidFabric,
        cargoFabric: this.textures.cargoFabric,
      });
      const px = -225 - p * 26;
      const pz = p % 2 === 0 ? -4.2 : 4.2;
      rig.group.position.set(px, 0.96, pz);
      this.scene.add(rig.group);
      this.pedestrians.push({
        rig,
        x: px,
        z: pz,
        blockCenterX: -275,
        blockCenterZ: pz,
        sidewalkHalf: 50,
        dir: p % 2 === 0 ? 0 : 2,
        speed: 1.7 + p * 0.15,
        isPier: true,
      });
    }
  }

  private initRainSystem() {
    const positions = new Float32Array(RAIN_DROP_COUNT * 2 * 3);
    for (let i = 0; i < RAIN_DROP_COUNT; i++) {
      this.rainOffsets[i * 3] = (Math.random() - 0.5) * 44;
      this.rainOffsets[i * 3 + 1] = Math.random() * 20;
      this.rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);
  }

  private initSparksAndStreaks() {
    const sparkGeo = new THREE.BoxGeometry(0.12, 0.12, 0.28);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    for (let i = 0; i < 20; i++) {
      const mesh = new THREE.Mesh(sparkGeo, sparkMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.sparks.push({ mesh, vel: new THREE.Vector3(), life: 0 });
    }

    const streakGeo = new THREE.BoxGeometry(0.03, 0.03, 3.2);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.24,
    });
    for (let i = 0; i < 16; i++) {
      const mesh = new THREE.Mesh(streakGeo, streakMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.speedStreaks.push({
        mesh,
        x: (Math.random() < 0.5 ? -1 : 1) * (3.2 + Math.random() * 4.5),
        y: 0.8 + Math.random() * 2.5,
        zOffset: -Math.random() * 48,
      });
    }

    const smokeGeo = new THREE.PlaneGeometry(1.15, 1.15);
    smokeGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 16; i++) {
      const smokeMat = new THREE.MeshBasicMaterial({
        map: this.textures.smokePuff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(smokeGeo, smokeMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.smokeParticles.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.55,
      });
    }
  }

  private ensureWorldForMode(mode: TrafficMode) {
    if (mode === 'open_world') {
      if (this.city) {
        this.scene.remove(this.city.group);
        this.city.dispose();
        this.city = null;
      }
      if (!this.openWorld) {
        this.openWorld = createOpenWorld(this.textures, this.isSoftwareGl);
        this.scene.add(this.openWorld.group);
      }
      this.pedestrians.forEach((p) => (p.rig.group.visible = true));
      this.worldCars.forEach((c, i) => {
        if (i > 0) c.vehicle.group.visible = true;
      });
    } else {
      if (this.openWorld) {
        this.scene.remove(this.openWorld.group);
        this.openWorld.dispose();
        this.openWorld = null;
      }
      if (!this.city) {
        this.city = createCityScroller(this.textures, mode !== 'one_way');
        this.scene.add(this.city.group);
      } else {
        this.city.setRoadMode(mode !== 'one_way');
      }
      this.pedestrians.forEach((p) => (p.rig.group.visible = false));
      this.worldCars.forEach((c, i) => {
        if (i > 0) c.vehicle.group.visible = false;
      });
    }
    this.openWorld?.setWetness(this.weather === 'rain');
  }

  private emitSparks(x: number, y: number, z: number) {
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      s.mesh.position.set(x, y, z);
      s.vel.set(
        (Math.random() - 0.5) * 14,
        2.5 + Math.random() * 6,
        (Math.random() - 0.5) * 14,
      );
      s.life = 0.35 + Math.random() * 0.25;
      s.mesh.visible = true;
    }
  }

  private activeTrafficCount(): number {
    if (this.trafficMode === 'open_world') return 24;
    return this.trafficMode === 'rush' ? 18 : 14;
  }

  private resetTrafficLayout() {
    const activeCount = this.activeTrafficCount();

    if (this.trafficMode === 'open_world') {
      const extStreets = [...OPEN_STREET_ZS, -265, 252];
      for (let i = 0; i < this.trafficPool.length; i++) {
        const t = this.trafficPool[i];
        t.vehicle.group.visible = true;
        t.nearMissed = false;
        t.blinkerTimer = 0;
        const axis: 'ns' | 'ew' = i % 2 === 0 ? 'ns' : 'ew';
        t.axis = axis;
        const laneDir = (i >> 1) % 2 === 0 ? 1 : -1;
        const laneOffset = laneDir * (i % 3 === 0 ? 5.4 : 1.8);
        t.baseSpeed = 12 + Math.random() * 8;
        t.speed = t.baseSpeed;

        if (axis === 'ns') {
          const aveX = OPEN_AVENUE_XS[i % OPEN_AVENUE_XS.length];
          t.x = aveX + laneOffset;
          t.z = -350 + ((i * 53) % 580);
          t.heading = laneDir > 0 ? 0 : Math.PI;
        } else {
          const stZ = extStreets[i % extStreets.length];
          t.z = stZ + laneOffset;
          t.x = -190 + ((i * 43) % 380);
          t.heading = laneDir > 0 ? -Math.PI / 2 : Math.PI / 2;
        }
        const ty = this.openWorld?.groundHeightAt(t.x, t.z) ?? 0.02;
        t.vehicle.group.position.set(t.x, ty, t.z);
        t.vehicle.group.rotation.y = t.heading;
      }
      return;
    }

    const spacing = this.trafficMode === 'rush' ? 22 : 27;
    for (let i = 0; i < this.trafficPool.length; i++) {
      const t = this.trafficPool[i];
      if (i >= activeCount) {
        t.vehicle.group.visible = false;
        t.z = this.playerZ + 100;
        continue;
      }
      t.vehicle.group.visible = true;
      t.z = this.playerZ - 55 - i * spacing;
      this.assignTrafficLane(t, i % 4, t.z);
    }
  }

  private assignTrafficLane(
    entity: TrafficEntity,
    preferredLane: number,
    zPos: number,
  ) {
    let lane = preferredLane;
    const activeCount = this.activeTrafficCount();
    for (let attempt = 0; attempt < 4; attempt++) {
      const candidate = (preferredLane + attempt) % 4;
      let laneClear = true;
      let occupiedNearbyCount = 0;

      for (let j = 0; j < activeCount; j++) {
        const other = this.trafficPool[j];
        if (other === entity) continue;
        const dz = Math.abs(other.z - zPos);
        if (other.lane === candidate && dz < 26) {
          laneClear = false;
        }
        if (dz < 16) {
          occupiedNearbyCount++;
        }
      }

      if (laneClear && occupiedNearbyCount < 3) {
        lane = candidate;
        break;
      }
    }

    entity.lane = lane;
    entity.targetLane = lane;
    entity.blinkerTimer = 0;
    entity.laneChangeCooldown = 2.5 + Math.random() * 5;
    entity.x = LANE_CENTERS[lane];
    entity.z = zPos;
    entity.axis = 'ns';

    const isTwoWay = this.trafficMode !== 'one_way';
    entity.isOncoming = isTwoWay && lane < 2;
    entity.nearMissed = false;

    const base = entity.isOncoming
      ? 18 + Math.random() * 7
      : 13 + Math.random() * 9 + (lane === 0 || lane === 2 ? 3 : 0);
    entity.baseSpeed = base;
    entity.speed = base;
    entity.heading = entity.isOncoming ? Math.PI : 0;

    entity.vehicle.group.position.set(entity.x, 0, entity.z);
    entity.vehicle.group.rotation.y = entity.heading;
  }

  public rebuildPlayerCar(
    modelId: CarModelId,
    paintHex: string,
    accentHex: string,
  ) {
    const spec = CAR_SPECS.find((c) => c.id === modelId) ?? CAR_SPECS[0];
    this.currentCarSpec = spec;
    this.currentPaintHex = paintHex;
    this.currentAccentHex = accentHex;

    const primaryCar = this.worldCars[0];
    if (primaryCar) {
      this.scene.remove(primaryCar.vehicle.group);
    }

    const built = buildPlayerCar(
      modelId,
      paintHex,
      accentHex,
      this.textures,
      this.isSoftwareGl,
    );

    if (primaryCar) {
      primaryCar.vehicle = built;
      primaryCar.spec = spec;
      built.group.position.set(primaryCar.x, primaryCar.y, primaryCar.z);
      built.group.rotation.y = primaryCar.heading;
      this.scene.add(built.group);
    }

    this.rebuildParkedFleet();

    if (this.phase === 'menu') {
      this.snapMenuShowcaseCamera();
      this.renderOnce();
    }
  }

  private snapMenuShowcaseCamera() {
    const isGarage = this.menuScreen === 'garage';
    const angle = isGarage
      ? this.menuOrbitYawOffset + Math.sin(this.menuOrbitTime * 0.22) * 0.09
      : Math.PI - 0.5 + Math.sin(this.menuOrbitTime * 0.3) * 0.16;
    const dist = isGarage ? 5.35 : 6.0;
    const camHeight = isGarage ? 1.56 : 1.92;
    this._camTargetPos.set(
      this.playerX + Math.sin(angle) * dist,
      this.playerY + camHeight,
      this.playerZ + Math.cos(angle) * dist,
    );
    this._camPos.copy(this._camTargetPos);
    this.camera.position.copy(this._camPos);
    this.camera.fov = isGarage ? 44 : 50;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(
      this.playerX,
      this.playerY + (isGarage ? 0.72 : 0.84),
      this.playerZ + 0.2,
    );
  }

  private renderOnce() {
    if (!this.renderer || this.disposed) return;
    if (this.isSoftwareGl || !this.composer) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }

  public setTrafficMode(mode: TrafficMode) {
    this.trafficMode = mode;
    this.playerMode = 'driving';
    this.activeVehicleIdx = 0;
    this.playerHuman.group.visible = false;
    this.ensureWorldForMode(mode);

    if (mode === 'open_world') {
      this.playerX = 1.8;
      this.playerZ = 96;
      this.playerY = 0.02;
      this.playerHeading = 0;
    } else {
      this.playerX = LANE_CENTERS[2];
      this.playerZ = 0;
      this.playerY = 0;
      this.playerHeading = 0;
    }

    const car0 = this.worldCars[0];
    if (car0) {
      car0.x = this.playerX;
      car0.y = this.playerY;
      car0.z = this.playerZ;
      car0.heading = this.playerHeading;
      car0.vehicle.group.position.set(this.playerX, this.playerY, this.playerZ);
      car0.vehicle.group.rotation.y = this.playerHeading;
    }

    this.resetTrafficLayout();
    this.emitHudSnapshot();
  }

  public setMenuScreen(screen: MenuScreen) {
    this.menuScreen = screen;
    if (this.phase === 'menu') {
      this.snapMenuShowcaseCamera();
      this.renderOnce();
    }
  }

  public nudgeMenuYaw(deltaRad: number) {
    this.menuOrbitYawOffset += deltaRad;
    if (this.phase === 'menu') {
      this.snapMenuShowcaseCamera();
      this.renderOnce();
    }
  }

  public applyTimeOfDay(tod: TimeOfDay) {
    this.timeOfDay = tod;
    this.applyLightingAndWeather();
  }

  public setWeather(weather: WeatherType) {
    this.weather = weather;
    this.applyLightingAndWeather();
    this.emitHudSnapshot();
  }

  public cycleWeather(): WeatherType {
    const order: WeatherType[] = ['clear', 'rain', 'fog'];
    const idx = order.indexOf(this.weather);
    this.weather = order[(idx + 1) % order.length];
    this.applyLightingAndWeather();
    this.emitHudSnapshot();
    return this.weather;
  }

  private applyLightingAndWeather() {
    const tod = this.timeOfDay;
    const weather = this.weather;

    if (tod === 'cycle') {
      this.applyCycleAtmosphere();
      return;
    }

    this.scene.background = this.textures.skies[tod];

    let fogColor = 0xc9ab88;
    let fogDensity = 0.0034;
    let sunScale = 1.0;

    if (tod === 'dusk') {
      // Peak-clarity luminous California afternoon / golden hour (rich highlights without blowing out white paint)
      fogColor = weather === 'clear' ? 0xc2d5e8 : 0x958c82;
      fogDensity = 0.0017;
      this.hemiLight.color.setHex(0xd6ebff);
      this.hemiLight.groundColor.setHex(0x61594b);
      this.hemiLight.intensity = 0.68;
      this.sunLight.color.setHex(0xffe8c2);
      this.sunLight.intensity = 1.56;
      this.sunOffset.set(-22, 28, -42);
      this.rimLight.color.setHex(0x9ec8f5);
      this.rimLight.intensity = 0.34;
      this.headlightSpot.intensity = 1.0;
      this.renderer.toneMappingExposure = 0.94;
      this.scene.environmentIntensity = 0.88;
      this.openWorld?.setNightGlow(0.08);
      if (this.bloomPass) this.bloomPass.strength = 0.04;
    } else if (tod === 'night') {
      fogColor = weather === 'clear' ? 0x090f1d : 0x111827;
      fogDensity = 0.0038;
      this.hemiLight.color.setHex(0x38bdf8);
      this.hemiLight.groundColor.setHex(0x09090b);
      this.hemiLight.intensity = 0.38;
      this.sunLight.color.setHex(0xcbd5e1);
      this.sunLight.intensity = 0.88;
      this.sunOffset.set(-22, 40, -18);
      this.rimLight.color.setHex(0xf59e0b);
      this.rimLight.intensity = 0.32;
      this.headlightSpot.intensity = 4.6;
      this.renderer.toneMappingExposure = 0.94;
      this.scene.environmentIntensity = 0.58;
      this.openWorld?.setNightGlow(1.0);
      if (this.bloomPass) this.bloomPass.strength = 0.07;
    } else {
      fogColor = weather === 'clear' ? 0xb8d6ee : 0x94a3b8;
      fogDensity = 0.0014;
      this.hemiLight.color.setHex(0xd4ebff);
      this.hemiLight.groundColor.setHex(0x635d52);
      this.hemiLight.intensity = 0.72;
      this.sunLight.color.setHex(0xfff7e8);
      this.sunLight.intensity = 1.66;
      this.sunOffset.set(28, 52, -24);
      this.rimLight.color.setHex(0x9ec8f5);
      this.rimLight.intensity = 0.28;
      this.headlightSpot.intensity = 0.35;
      this.renderer.toneMappingExposure = 0.95;
      this.scene.environmentIntensity = 0.92;
      this.openWorld?.setNightGlow(0.0);
      if (this.bloomPass) this.bloomPass.strength = 0.03;
    }

    if (weather === 'rain') {
      fogDensity = Math.max(fogDensity, 0.006);
      sunScale = 0.68;
      this.rainLines.visible = true;
    } else if (weather === 'fog') {
      fogDensity = 0.012;
      sunScale = 0.62;
      this.rainLines.visible = false;
    } else {
      this.rainLines.visible = false;
    }

    this.sunLight.intensity *= sunScale;
    this.scene.fog = new THREE.FogExp2(fogColor, fogDensity);
    this.openWorld?.setWetness(weather === 'rain');
  }

  private applyCycleAtmosphere() {
    const p = this.cyclePhase; // 0..1 continuous cycle
    const weather = this.weather;

    // 0.00..0.28 Golden Hour -> 0.28..0.60 Night -> 0.60..0.88 Day -> 0.88..1.00 Golden Hour
    const duskCol = new THREE.Color(0xc9ab88);
    const nightCol = new THREE.Color(0x090f1d);
    const dayCol = new THREE.Color(0xa5c9e8);

    const duskSun = new THREE.Color(0xffd29d);
    const nightSun = new THREE.Color(0xcbd5e1);
    const daySun = new THREE.Color(0xfffbeb);

    const fogColor = new THREE.Color();
    const sunColor = new THREE.Color();
    let fogDensity = 0.0033;
    let sunInt = 1.4;
    let hemiInt = 0.54;
    let nightFactor = 0.15;
    let exposure = 0.88;

    if (p < 0.3) {
      const t = THREE.MathUtils.smoothstep(p, 0.08, 0.3);
      fogColor.copy(duskCol).lerp(nightCol, t);
      sunColor.copy(duskSun).lerp(nightSun, t);
      fogDensity = THREE.MathUtils.lerp(0.0033, 0.0042, t);
      sunInt = THREE.MathUtils.lerp(1.45, 0.8, t);
      hemiInt = THREE.MathUtils.lerp(0.54, 0.34, t);
      nightFactor = THREE.MathUtils.lerp(0.15, 1.0, t);
      exposure = THREE.MathUtils.lerp(0.88, 0.9, t);
      this.sunOffset.set(
        THREE.MathUtils.lerp(-18, -22, t),
        THREE.MathUtils.lerp(17, 40, t),
        THREE.MathUtils.lerp(-42, -18, t),
      );
      this.scene.background =
        t < 0.55 ? this.textures.skies.dusk : this.textures.skies.night;
    } else if (p < 0.64) {
      const t = THREE.MathUtils.smoothstep(p, 0.42, 0.64);
      fogColor.copy(nightCol).lerp(dayCol, t);
      sunColor.copy(nightSun).lerp(daySun, t);
      fogDensity = THREE.MathUtils.lerp(0.0042, 0.0024, t);
      sunInt = THREE.MathUtils.lerp(0.8, 1.48, t);
      hemiInt = THREE.MathUtils.lerp(0.34, 0.66, t);
      nightFactor = THREE.MathUtils.lerp(1.0, 0.0, t);
      exposure = THREE.MathUtils.lerp(0.9, 0.84, t);
      this.sunOffset.set(
        THREE.MathUtils.lerp(-22, 28, t),
        THREE.MathUtils.lerp(40, 52, t),
        THREE.MathUtils.lerp(-18, -24, t),
      );
      this.scene.background =
        t < 0.45 ? this.textures.skies.night : this.textures.skies.day;
    } else {
      const t = THREE.MathUtils.smoothstep(p, 0.78, 1.0);
      fogColor.copy(dayCol).lerp(duskCol, t);
      sunColor.copy(daySun).lerp(duskSun, t);
      fogDensity = THREE.MathUtils.lerp(0.0024, 0.0033, t);
      sunInt = THREE.MathUtils.lerp(1.48, 1.45, t);
      hemiInt = THREE.MathUtils.lerp(0.66, 0.54, t);
      nightFactor = THREE.MathUtils.lerp(0.0, 0.15, t);
      exposure = THREE.MathUtils.lerp(0.84, 0.88, t);
      this.sunOffset.set(
        THREE.MathUtils.lerp(28, -18, t),
        THREE.MathUtils.lerp(52, 17, t),
        THREE.MathUtils.lerp(-24, -42, t),
      );
      this.scene.background =
        t < 0.5 ? this.textures.skies.day : this.textures.skies.dusk;
    }

    let sunScale = 1.0;
    if (weather === 'rain') {
      fogColor.lerp(new THREE.Color(0x64748b), 0.35);
      fogDensity = Math.max(fogDensity, 0.006);
      sunScale = 0.68;
      this.rainLines.visible = true;
    } else if (weather === 'fog') {
      fogColor.lerp(new THREE.Color(0x94a3b8), 0.45);
      fogDensity = 0.012;
      sunScale = 0.62;
      this.rainLines.visible = false;
    } else {
      this.rainLines.visible = false;
    }

    this.sunLight.color.copy(sunColor);
    this.sunLight.intensity = sunInt * sunScale;
    this.hemiLight.intensity = hemiInt;
    this.headlightSpot.intensity = 0.45 + nightFactor * 4.15;
    this.renderer.toneMappingExposure = exposure;
    this.scene.environmentIntensity = 0.68 - nightFactor * 0.18;
    this.openWorld?.setNightGlow(nightFactor);
    if (this.bloomPass) this.bloomPass.strength = 0.03 + nightFactor * 0.04;

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(fogColor);
      this.scene.fog.density = fogDensity;
    } else {
      this.scene.fog = new THREE.FogExp2(fogColor.getHex(), fogDensity);
    }
    this.openWorld?.setWetness(weather === 'rain');
  }

  public toggleEnterExitVehicle() {
    if (this.phase !== 'playing' || this.trafficMode !== 'open_world') return;

    if (this.playerMode === 'driving') {
      // Park current vehicle and step out beside driver's door
      const car = this.activeCar;
      if (car) {
        car.x = this.playerX;
        car.y = this.playerY;
        car.z = this.playerZ;
        car.heading = this.playerHeading;
        car.vehicle.group.position.set(car.x, car.y, car.z);
        car.vehicle.group.rotation.y = car.heading;
        car.vehicle.nitroFlames.forEach((f) => (f.visible = false));
      }

      const rightX = Math.cos(this.playerHeading);
      const rightZ = -Math.sin(this.playerHeading);
      this.playerX = car ? car.x - rightX * 1.95 : this.playerX - rightX * 1.95;
      this.playerZ = car ? car.z - rightZ * 1.95 : this.playerZ - rightZ * 1.95;
      this.playerY = this.openWorld?.groundHeightAt(this.playerX, this.playerZ) ?? 0.02;
      this.playerVy = 0;
      this.playerSpeed = 0;
      this.playerMode = 'on_foot';
      this.playerHeading = (car ? car.heading : this.playerHeading) + 0.35;
      this.onFootCamYaw = (car ? car.heading : this.playerHeading) - 0.32;
      this.freeCamYawOffset = 0;
      this.freeCamPitch = 0;
      this.tapFaceTargetHeading = null;
      this.playerHuman.group.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerHuman.group.rotation.y = this.playerHeading;
      this.playerHuman.group.visible = true;

      // Immediately position third-person camera behind-left of Michael showing him & his car
      const camFwdX = -Math.sin(this.onFootCamYaw);
      const camFwdZ = -Math.cos(this.onFootCamYaw);
      this._camPos.set(
        this.playerX - camFwdX * 4.1,
        this.playerY + 1.98,
        this.playerZ - camFwdZ * 4.1,
      );
      this._lookTarget.set(
        this.playerX + camFwdX * 4.5,
        this.playerY + 1.34,
        this.playerZ + camFwdZ * 4.5,
      );
      this.camera.position.copy(this._camPos);
      this.camera.lookAt(this._lookTarget);

      this.audio.updateEngine(false, 0, false, 0, 0);
      this.speedStreaks.forEach((s) => (s.mesh.visible = false));
      this.pushCallout('On Foot', 'Explore Los Santos', 'cyan');
      this.emitHudSnapshot();
      this.renderOnce();
    } else {
      // Find nearest drivable car within 4.6m
      let bestIdx: number | null = null;
      let bestDistSq = 4.6 * 4.6;
      for (let i = 0; i < this.worldCars.length; i++) {
        const c = this.worldCars[i];
        const dx = this.playerX - c.x;
        const dz = this.playerZ - c.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }

      if (bestIdx !== null) {
        this.activeVehicleIdx = bestIdx;
        const targetCar = this.worldCars[bestIdx];
        this.currentCarSpec = targetCar.spec;
        this.playerX = targetCar.x;
        this.playerY = targetCar.y;
        this.playerZ = targetCar.z;
        this.playerHeading = targetCar.heading;
        this.playerSpeed = 0;
        this.playerVy = 0;
        this.playerMode = 'driving';
        this.freeCamYawOffset = 0;
        this.freeCamPitch = 0;
        this.tapFaceTargetHeading = null;
        this.playerHuman.group.visible = false;
        this.nearVehicleIdx = null;
        this.pushCallout(`Entered ${targetCar.spec.name}`, undefined, 'amber');
        this.emitHudSnapshot();
      }
    }
  }

  public startGame() {
    this.audio.unlock();
    this.phase = 'playing';
    this.playerMode = 'driving';
    this.activeVehicleIdx = 0;
    this.playerHuman.group.visible = false;
    this.ensureWorldForMode(this.trafficMode);

    if (this.trafficMode === 'open_world') {
      this.playerX = 1.8;
      this.playerZ = 96;
      this.playerY = 0.02;
      this.playerVy = 0;
      this.playerHeading = 0;
      this.playerSpeed = 0;

      // Reset active player car + 8 showcase parked cars along the Travertine Showcase Plaza
      this.worldCars.forEach((wc, idx) => {
        if (idx === 0) {
          wc.x = 1.8;
          wc.y = 0.036;
          wc.z = 96;
          wc.heading = 0;
        } else {
          const slot = SHOWCASE_PARKED_SLOTS[(idx - 1) % SHOWCASE_PARKED_SLOTS.length];
          wc.x = slot.x;
          wc.y = this.openWorld?.groundHeightAt(slot.x, slot.z) ?? 0.04;
          wc.z = slot.z;
          wc.heading = slot.heading;
        }
        wc.vehicle.group.position.set(wc.x, wc.y, wc.z);
        wc.vehicle.group.rotation.y = wc.heading;
        wc.vehicle.group.visible = true;
      });
    } else {
      this.playerX = LANE_CENTERS[2];
      this.playerZ = 0;
      this.playerY = 0;
      this.playerVy = 0;
      this.playerHeading = 0;
      this.playerSpeed = 20;
    }

    this.currentCarSpec = this.worldCars[0]?.spec ?? this.currentCarSpec;
    this.playerLatVel = 0;
    this.playerYawVel = 0;
    this.steerAngle = 0;
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.lastGear = 1;
    this.isSlipstreaming = false;
    this.airTime = 0;
    this.serviceCooldown = 0;
    this.wallImpactCooldown = 0;
    this.nearVehicleIdx = null;

    this.score = 0;
    this.distanceMeters = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.nitro = this.currentCarSpec.nitroCapacity;
    this.integrity = this.maxIntegrity;
    this.invulnTimer = 0;
    this.nearMissCount = 0;
    this.topSpeedReachedKmh = 0;
    this.oncomingTickAccum = 0;
    this.slipstreamTickAccum = 0;
    this.cameraShake = 0;
    this.nextPickupZ = -120;

    // Snap chase camera cleanly behind player car on race start
    const fwdX = -Math.sin(this.playerHeading);
    const fwdZ = -Math.cos(this.playerHeading);
    this._camPos.set(
      this.playerX - fwdX * 5.9,
      this.playerY + 2.15,
      this.playerZ - fwdZ * 5.9,
    );
    this._lookTarget.set(
      this.playerX + fwdX * 14,
      this.playerY + 1.0,
      this.playerZ + fwdZ * 14,
    );
    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this._lookTarget);

    if (this.trafficMode !== 'open_world' && this.city) {
      this.scene.remove(this.city.group);
      this.city.dispose();
      this.city = createCityScroller(
        this.textures,
        this.trafficMode !== 'one_way',
      );
      this.scene.add(this.city.group);
    }

    this.pickups.forEach((p, idx) => {
      if (this.trafficMode === 'open_world') {
        const spot = OPEN_PICKUP_SPOTS[idx % OPEN_PICKUP_SPOTS.length];
        p.active = true;
        p.x = spot[0];
        p.z = spot[1];
        const py = this.openWorld?.groundHeightAt(spot[0], spot[1]) ?? 0.02;
        p.mesh.position.set(p.x, py, p.z);
        p.mesh.visible = true;
      } else {
        p.active = false;
        p.mesh.visible = false;
      }
    });

    this.speedStreaks.forEach((s) => (s.mesh.visible = false));
    this.resetTrafficLayout();
    this.emitHudSnapshot();
  }

  public setPhase(phase: GamePhase) {
    this.phase = phase;
    if (phase === 'paused' || phase === 'menu' || phase === 'gameover') {
      this.audio.updateEngine(false, 0, false, 0, 0);
      this.speedStreaks.forEach((s) => (s.mesh.visible = false));
    }
  }

  public cycleCameraMode(): CameraMode {
    const order: CameraMode[] = ['chase', 'close', 'hood'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.emitHudSnapshot();
    return this.cameraMode;
  }

  public setControlInput(partial: Partial<ControlInputState>) {
    Object.assign(this.input, partial);
  }

  public toggleAutoGas(): boolean {
    this.autoGas = !this.autoGas;
    this.emitHudSnapshot();
    return this.autoGas;
  }

  public setViewportDragging(dragging: boolean) {
    this.isDraggingCamera = dragging;
  }

  public orbitViewportCamera(deltaYaw: number, deltaPitch: number) {
    if (this.phase !== 'playing') return;
    if (this.playerMode === 'on_foot') {
      this.onFootCamYaw += deltaYaw;
      this.freeCamPitch = THREE.MathUtils.clamp(
        this.freeCamPitch + deltaPitch,
        -0.2,
        0.45,
      );
      const stickActive =
        Math.hypot(this.input.steerAxis, this.input.moveAxis) > 0.08 ||
        this.input.accelerate ||
        this.input.brake ||
        this.input.left ||
        this.input.right;
      if (!stickActive) {
        this.tapFaceTargetHeading = this.onFootCamYaw;
      }
    } else if (this.trafficMode === 'open_world') {
      this.freeCamYawOffset = THREE.MathUtils.clamp(
        this.freeCamYawOffset + deltaYaw,
        -Math.PI,
        Math.PI,
      );
      this.freeCamPitch = THREE.MathUtils.clamp(
        this.freeCamPitch + deltaPitch,
        -0.16,
        0.42,
      );
    }
  }

  public faceTowardScreenPoint(clientX: number, clientY: number) {
    if (this.phase !== 'playing' || this.trafficMode !== 'open_world') return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    this._ndcPoint.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this._raycaster.setFromCamera(this._ndcPoint, this.camera);
    this._groundPlane.constant = -this.playerY;

    if (this._raycaster.ray.intersectPlane(this._groundPlane, this._groundHit)) {
      const dx = this._groundHit.x - this.playerX;
      const dz = this._groundHit.z - this.playerZ;
      if (dx * dx + dz * dz > 0.04) {
        const targetHeading = Math.atan2(-dx, -dz);
        if (this.playerMode === 'on_foot') {
          this.tapFaceTargetHeading = targetHeading;
        } else if (Math.abs(this.playerSpeed) < 3.0) {
          this.tapFaceTargetHeading = targetHeading;
        }
      }
    }
  }

  private getSteerAxis(): number {
    if (Math.abs(this.input.steerAxis) > 0.05) {
      const clamped = THREE.MathUtils.clamp(this.input.steerAxis, -1, 1);
      return Math.sign(clamped) * Math.pow(Math.abs(clamped), 1.15);
    }
    return (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
  }

  private bindResize = () => {
    window.addEventListener('resize', this.handleResize);
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
    this.renderOnce();
  };

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      this.update(dt);
      if (this.isSoftwareGl || !this.composer) {
        this.renderer.render(this.scene, this.camera);
      } else {
        this.composer.render();
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number) {
    if (this.phase === 'paused') {
      return;
    }

    if (this.timeOfDay === 'cycle') {
      this.cyclePhase = (this.cyclePhase + dt / 90) % 1;
      this.applyCycleAtmosphere();
    }

    this.openWorld?.update(dt);
    this.updateRain(dt);
    this.updatePedestrians(dt);

    if (this.phase === 'menu' || this.phase === 'gameover') {
      this.menuOrbitTime += dt;
      const car0 = this.worldCars[0];
      if (this.phase === 'menu' && car0) {
        if (this.trafficMode === 'open_world') {
          const cruiseSpeed = this.menuScreen === 'garage' ? 12 : 18;
          this.playerZ -= cruiseSpeed * dt;
          if (this.playerZ < -165) {
            this.playerZ = 165;
          }
          this.playerX = THREE.MathUtils.damp(this.playerX, 1.8, 3, dt);
          this.playerHeading = 0;
          this.playerY = this.openWorld?.groundHeightAt(this.playerX, this.playerZ) ?? 0.02;
          this.updateOpenWorldTraffic(dt, false);
          this.animateCarWheels(car0.vehicle, cruiseSpeed, 0, dt);
        } else {
          const cruiseSpeed = this.menuScreen === 'garage' ? 16 : 24;
          this.playerZ -= cruiseSpeed * dt;
          this.playerX = THREE.MathUtils.damp(this.playerX, LANE_CENTERS[2], 3, dt);
          this.playerHeading = 0;
          this.playerY = 0;
          this.city?.update(this.playerZ);
          this.updateHighwayTraffic(dt, false);
          this.animateCarWheels(car0.vehicle, cruiseSpeed, 0, dt);
        }
        car0.x = this.playerX;
        car0.y = this.playerY;
        car0.z = this.playerZ;
        car0.vehicle.group.position.set(this.playerX, this.playerY, this.playerZ);
        car0.vehicle.group.rotation.y = this.playerHeading;
        car0.vehicle.group.visible = true;
        car0.vehicle.nitroFlames.forEach((f) => (f.visible = false));
      }

      const isGarage = this.phase === 'menu' && this.menuScreen === 'garage';
      const angle = isGarage
        ? this.menuOrbitYawOffset + Math.sin(this.menuOrbitTime * 0.22) * 0.09
        : Math.PI - 0.5 + Math.sin(this.menuOrbitTime * 0.3) * 0.16;
      const dist = isGarage ? 5.35 : 6.0;
      const camHeight = isGarage ? 1.56 : 1.92;

      this._camTargetPos.set(
        this.playerX + Math.sin(angle) * dist,
        this.playerY + camHeight,
        this.playerZ + Math.cos(angle) * dist,
      );
      if (isGarage) {
        this._camPos.copy(this._camTargetPos);
      } else {
        this._camPos.x = THREE.MathUtils.damp(this._camPos.x, this._camTargetPos.x, 12, dt);
        this._camPos.y = THREE.MathUtils.damp(this._camPos.y, this._camTargetPos.y, 12, dt);
        this._camPos.z = this._camTargetPos.z;
      }
      this.camera.position.copy(this._camPos);

      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, isGarage ? 44 : 50, 5, dt);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(
        this.playerX,
        this.playerY + (isGarage ? 0.72 : 0.84),
        this.playerZ + 0.2,
      );

      this.updateSunFollow();
      return;
    }

    if (this.trafficMode === 'open_world') {
      if (this.playerMode === 'on_foot') {
        this.updateOpenWorldOnFoot(dt);
      } else {
        this.updateOpenWorldPlaying(dt);
      }
    } else {
      this.updateHighwayPlaying(dt);
    }
  }

  private updateRain(dt: number) {
    if (this.weather !== 'rain' || !this.rainLines.visible) return;
    const posAttr = this.rainLines.geometry.getAttribute(
      'position',
    ) as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;

    for (let i = 0; i < RAIN_DROP_COUNT; i++) {
      const oi = i * 3;
      this.rainOffsets[oi] -= 2.2 * dt;
      this.rainOffsets[oi + 1] -= 26 * dt;
      this.rainOffsets[oi + 2] += 1.5 * dt;

      if (this.rainOffsets[oi + 1] < 0) {
        this.rainOffsets[oi] = (Math.random() - 0.5) * 44;
        this.rainOffsets[oi + 1] = 17 + Math.random() * 5;
        this.rainOffsets[oi + 2] = (Math.random() - 0.5) * 44;
      }

      const wx = this.playerX + this.rainOffsets[oi];
      const wy = this.playerY + this.rainOffsets[oi + 1];
      const wz = this.playerZ + this.rainOffsets[oi + 2];

      const vi = i * 6;
      arr[vi] = wx;
      arr[vi + 1] = wy;
      arr[vi + 2] = wz;
      arr[vi + 3] = wx - 0.08;
      arr[vi + 4] = wy - 0.75;
      arr[vi + 5] = wz + 0.05;
    }
    posAttr.needsUpdate = true;
  }

  private updatePedestrians(dt: number) {
    if (this.trafficMode !== 'open_world') return;

    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.isPier) {
        // Walk back & forth along Del Perro Pier
        if (p.dir === 0) {
          p.x += p.speed * dt;
          p.rig.group.rotation.y = -Math.PI / 2;
          if (p.x > -216) p.dir = 2;
        } else {
          p.x -= p.speed * dt;
          p.rig.group.rotation.y = Math.PI / 2;
          if (p.x < -332) p.dir = 0;
        }
        p.rig.group.position.set(p.x, 0.96, p.z);
      } else {
        // Walk loop cleanly along city block sidewalk edges
        const minX = p.blockCenterX - p.sidewalkHalf;
        const maxX = p.blockCenterX + p.sidewalkHalf;
        const minZ = p.blockCenterZ - p.sidewalkHalf;
        const maxZ = p.blockCenterZ + p.sidewalkHalf;

        if (p.dir === 0) {
          p.x += p.speed * dt;
          p.rig.group.rotation.y = -Math.PI / 2;
          if (p.x >= maxX) {
            p.x = maxX;
            p.dir = 1;
          }
        } else if (p.dir === 1) {
          p.z += p.speed * dt;
          p.rig.group.rotation.y = Math.PI;
          if (p.z >= maxZ) {
            p.z = maxZ;
            p.dir = 2;
          }
        } else if (p.dir === 2) {
          p.x -= p.speed * dt;
          p.rig.group.rotation.y = Math.PI / 2;
          if (p.x <= minX) {
            p.x = minX;
            p.dir = 3;
          }
        } else {
          p.z -= p.speed * dt;
          p.rig.group.rotation.y = 0;
          if (p.z <= minZ) {
            p.z = minZ;
            p.dir = 0;
          }
        }

        // Sidestep slightly if player's car approaches closely
        const dx = p.x - this.playerX;
        const dz = p.z - this.playerZ;
        const dSq = dx * dx + dz * dz;
        if (dSq < 11 && dSq > 0.01) {
          const d = Math.sqrt(dSq);
          p.x += (dx / d) * 3.5 * dt;
          p.z += (dz / d) * 3.5 * dt;
        }

        p.rig.group.position.set(p.x, 0.14, p.z);
      }

      animateHumanRig(p.rig, p.speed, false, dt);
    }
  }

  private updateOpenWorldOnFoot(dt: number) {
    if (!this.openWorld) return;

    const rawX =
      Math.abs(this.input.steerAxis) > 0.06
        ? THREE.MathUtils.clamp(this.input.steerAxis, -1, 1)
        : (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const rawY =
      Math.abs(this.input.moveAxis) > 0.06
        ? THREE.MathUtils.clamp(this.input.moveAxis, -1, 1)
        : (this.input.accelerate ? 1 : 0) - (this.input.brake ? 1 : 0);

    const stickMag = Math.min(1, Math.hypot(rawX, rawY));
    const camFwdX = -Math.sin(this.onFootCamYaw);
    const camFwdZ = -Math.cos(this.onFootCamYaw);
    const camRightX = Math.cos(this.onFootCamYaw);
    const camRightZ = -Math.sin(this.onFootCamYaw);

    let isSprinting = false;
    let targetSpeed = 0;

    if (stickMag > 0.08) {
      this.tapFaceTargetHeading = null;
      const dirX = camFwdX * rawY + camRightX * rawX;
      const dirZ = camFwdZ * rawY + camRightZ * rawX;
      const targetHeading = Math.atan2(-dirX, -dirZ);
      const diff = Math.atan2(
        Math.sin(targetHeading - this.playerHeading),
        Math.cos(targetHeading - this.playerHeading),
      );
      this.playerHeading += diff * Math.min(1, 16 * dt);

      isSprinting = this.input.nitro || stickMag > 0.85;
      const baseMax = isSprinting ? 10.6 : 5.3;
      targetSpeed = baseMax * Math.max(0.45, stickMag);
    } else if (this.tapFaceTargetHeading !== null) {
      const diff = Math.atan2(
        Math.sin(this.tapFaceTargetHeading - this.playerHeading),
        Math.cos(this.tapFaceTargetHeading - this.playerHeading),
      );
      if (Math.abs(diff) < 0.015) {
        this.playerHeading = this.tapFaceTargetHeading;
        this.tapFaceTargetHeading = null;
      } else {
        this.playerHeading += diff * Math.min(1, 16 * dt);
      }
    }

    this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, targetSpeed, 14, dt);

    const fwdX = -Math.sin(this.playerHeading);
    const fwdZ = -Math.cos(this.playerHeading);

    const prevX = this.playerX;
    const prevZ = this.playerZ;

    this.playerX += fwdX * this.playerSpeed * dt;
    this.playerZ += fwdZ * this.playerSpeed * dt;

    this.applyWorldBoundsAndColliders(0.55, false);

    const groundY = this.openWorld.groundHeightAt(this.playerX, this.playerZ);
    this.playerY = THREE.MathUtils.damp(this.playerY, groundY, 20, dt);

    // Animate third-person character rig
    this.playerHuman.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerHuman.group.rotation.y = this.playerHeading;
    animateHumanRig(this.playerHuman, this.playerSpeed, isSprinting, dt);

    // Check proximity to drivable cars
    let nearestIdx: number | null = null;
    let bestDistSq = 4.6 * 4.6;
    for (let i = 0; i < this.worldCars.length; i++) {
      const c = this.worldCars[i];
      const dx = this.playerX - c.x;
      const dz = this.playerZ - c.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        nearestIdx = i;
      }
    }
    this.nearVehicleIdx = nearestIdx;

    // LS Customs repair & Nitro pickup check on foot too
    this.checkPickupsAndServiceBays();

    this.updateOpenWorldTraffic(dt, false);
    this.updateSparks(dt);
    this.updateSmoke(dt, false);
    this.updateSunFollow();

    const moved = Math.hypot(this.playerX - prevX, this.playerZ - prevZ);
    this.distanceMeters += moved;

    // Third-Person Over-Shoulder Camera following onFootCamYaw & freeCamPitch
    const camDist = 4.35;
    const camHeight = 2.0 + this.freeCamPitch * 2.2;
    this._camTargetPos.set(
      this.playerX - camFwdX * camDist,
      this.playerY + camHeight,
      this.playerZ - camFwdZ * camDist,
    );
    this._lookDesired.set(
      this.playerX + camFwdX * 4.5,
      this.playerY + 1.38 - this.freeCamPitch * 0.8,
      this.playerZ + camFwdZ * 4.5,
    );

    this._camPos.x = THREE.MathUtils.damp(this._camPos.x, this._camTargetPos.x, 11, dt);
    this._camPos.y = THREE.MathUtils.damp(this._camPos.y, this._camTargetPos.y, 11, dt);
    this._camPos.z = THREE.MathUtils.damp(this._camPos.z, this._camTargetPos.z, 11, dt);

    this._lookTarget.x = THREE.MathUtils.damp(this._lookTarget.x, this._lookDesired.x, 14, dt);
    this._lookTarget.y = THREE.MathUtils.damp(this._lookTarget.y, this._lookDesired.y, 14, dt);
    this._lookTarget.z = THREE.MathUtils.damp(this._lookTarget.z, this._lookDesired.z, 14, dt);

    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this._lookTarget);

    const targetFov = isSprinting ? 66 : 60;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.045) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }
  }

  private applyWorldBoundsAndColliders(radius: number, checkImpact: boolean) {
    if (!this.openWorld) return;
    const onPierCorridor =
      this.playerX < -195 && Math.abs(this.playerZ) <= 13.5;

    if (onPierCorridor) {
      if (this.playerX < -349) {
        this.playerX = -349;
        if (checkImpact) this.playerSpeed *= -0.25;
      }
      const pierHalfZ = this.playerX < -324 ? 12.2 : 5.6;
      if (this.playerZ > pierHalfZ) this.playerZ = pierHalfZ;
      else if (this.playerZ < -pierHalfZ) this.playerZ = -pierHalfZ;
    } else {
      if (this.playerX < WORLD_BOUNDS.minX) {
        this.playerX = WORLD_BOUNDS.minX;
        if (checkImpact) this.playerSpeed *= 0.65;
      } else if (this.playerX > WORLD_BOUNDS.maxX) {
        this.playerX = WORLD_BOUNDS.maxX;
        if (checkImpact) this.playerSpeed *= 0.65;
      }
      if (this.playerZ < WORLD_BOUNDS.minZ) {
        this.playerZ = WORLD_BOUNDS.minZ;
        if (checkImpact) this.playerSpeed *= 0.65;
      } else if (this.playerZ > WORLD_BOUNDS.maxZ) {
        this.playerZ = WORLD_BOUNDS.maxZ;
        if (checkImpact) this.playerSpeed *= 0.65;
      }
    }

    const absSpeed = Math.abs(this.playerSpeed);
    for (let i = 0; i < this.openWorld.colliders.length; i++) {
      const b = this.openWorld.colliders[i];
      if (
        this.playerX + radius > b.minX &&
        this.playerX - radius < b.maxX &&
        this.playerZ + radius > b.minZ &&
        this.playerZ - radius < b.maxZ
      ) {
        const penLeft = this.playerX + radius - b.minX;
        const penRight = b.maxX - (this.playerX - radius);
        const penTop = this.playerZ + radius - b.minZ;
        const penBot = b.maxZ - (this.playerZ - radius);
        const minPen = Math.min(penLeft, penRight, penTop, penBot);

        if (minPen === penLeft) this.playerX = b.minX - radius;
        else if (minPen === penRight) this.playerX = b.maxX + radius;
        else if (minPen === penTop) this.playerZ = b.minZ - radius;
        else this.playerZ = b.maxZ + radius;

        if (checkImpact && absSpeed > 18 && this.wallImpactCooldown <= 0) {
          this.wallImpactCooldown = 0.6;
          this.cameraShake = 0.55;
          this.emitSparks(this.playerX, this.playerY + 0.6, this.playerZ);
          this.audio.playCrash(false);
        }
        if (checkImpact) this.playerSpeed *= 0.62;
      }
    }
  }

  private checkPickupsAndServiceBays() {
    if (!this.openWorld) return;
    for (let i = 0; i < this.openWorld.serviceBays.length; i++) {
      const bay = this.openWorld.serviceBays[i];
      const distSq =
        (this.playerX - bay.x) * (this.playerX - bay.x) +
        (this.playerZ - bay.z) * (this.playerZ - bay.z);
      if (distSq < bay.radius * bay.radius && this.serviceCooldown <= 0) {
        this.serviceCooldown = 6.0;
        this.integrity = this.maxIntegrity;
        this.nitro = this.currentCarSpec.nitroCapacity;
        this.score += 200;
        this.audio.playPickup();
        this.pushCallout('LS Customs · Full Repair', '+200', 'emerald');
      }
    }
  }

  private updateOpenWorldPlaying(dt: number) {
    if (!this.openWorld) return;
    const spec = this.currentCarSpec;
    const isBoosting = this.input.nitro && this.nitro > 1.5 && this.playerSpeed > 8;

    if (isBoosting) {
      this.nitro = Math.max(0, this.nitro - 24 * dt);
    } else {
      this.nitro = Math.min(spec.nitroCapacity, this.nitro + 3.2 * dt);
    }

    const effectiveMaxSpeed = isBoosting
      ? spec.maxSpeedUnits * 1.24
      : spec.maxSpeedUnits;

    const stickMag = Math.hypot(this.input.steerAxis, this.input.moveAxis);
    const joystickDrive =
      !this.input.accelerate &&
      !this.input.brake &&
      !this.autoGas &&
      stickMag > 0.16;
    const joystickSteerOnlyDrive =
      joystickDrive && Math.abs(this.input.steerAxis) > 0.2 && this.input.moveAxis >= -0.35;

    const gasActive =
      this.input.accelerate ||
      (this.autoGas && !this.input.brake) ||
      this.input.moveAxis > 0.25 ||
      joystickSteerOnlyDrive;
    const brakeActive =
      this.input.brake || (this.input.moveAxis < -0.35 && !joystickSteerOnlyDrive);

    let pitchTarget = 0;
    if (isBoosting) {
      this.playerSpeed += spec.accelForce * 1.65 * dt;
      pitchTarget = 0.032;
    } else if (gasActive) {
      if (this.playerSpeed < 0) {
        this.playerSpeed += spec.brakeForce * 1.3 * dt;
      } else {
        const throttleFactor =
          joystickSteerOnlyDrive && !this.input.accelerate
            ? Math.max(0.58, Math.min(1, stickMag))
            : 1.08;
        this.playerSpeed += spec.accelForce * throttleFactor * dt;
      }
      pitchTarget = 0.016;
    } else if (brakeActive) {
      if (this.playerSpeed > 1) {
        this.playerSpeed -= spec.brakeForce * 1.1 * dt;
        pitchTarget = -0.034;
      } else {
        this.playerSpeed -= spec.accelForce * 0.8 * dt;
        pitchTarget = 0.01;
      }
    } else {
      this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, 0, 0.95, dt);
    }

    this.playerSpeed = THREE.MathUtils.clamp(
      this.playerSpeed,
      -20,
      effectiveMaxSpeed,
    );

    const steerInput = this.getSteerAxis();
    const absSpeed = Math.abs(this.playerSpeed);
    const hasSteerInput = Math.abs(steerInput) > 0.05;
    const lowSpeedRamp =
      absSpeed < 0.8 && !hasSteerInput
        ? 0
        : THREE.MathUtils.clamp(0.45 + absSpeed / 10, 0.45, 1);
    const highSpeedStability = 1 - THREE.MathUtils.clamp(absSpeed / 120, 0, 0.32);
    const turnDir = this.playerSpeed >= -0.5 ? 1 : -1;
    const driftTurnBoost = brakeActive && absSpeed > 14 ? 1.25 : 1.0;
    const targetYawRate =
      -steerInput *
      2.65 *
      spec.steerResponsiveness *
      lowSpeedRamp *
      highSpeedStability *
      driftTurnBoost *
      turnDir;

    this.playerYawVel = THREE.MathUtils.damp(this.playerYawVel, targetYawRate, 14, dt);
    const yawRate = this.playerYawVel;
    this.playerHeading += yawRate * dt;

    if (
      this.tapFaceTargetHeading !== null &&
      !hasSteerInput &&
      absSpeed < 3.0
    ) {
      const diff = Math.atan2(
        Math.sin(this.tapFaceTargetHeading - this.playerHeading),
        Math.cos(this.tapFaceTargetHeading - this.playerHeading),
      );
      if (Math.abs(diff) < 0.02) {
        this.playerHeading = this.tapFaceTargetHeading;
        this.tapFaceTargetHeading = null;
      } else {
        this.playerHeading += diff * Math.min(1, 8 * dt);
      }
    } else if (hasSteerInput || absSpeed >= 3.0) {
      this.tapFaceTargetHeading = null;
    }

    const fwdX = -Math.sin(this.playerHeading);
    const fwdZ = -Math.cos(this.playerHeading);

    const prevGroundY = this.openWorld.groundHeightAt(this.playerX, this.playerZ);
    const prevX = this.playerX;
    const prevZ = this.playerZ;

    this.playerX += fwdX * this.playerSpeed * dt;
    this.playerZ += fwdZ * this.playerSpeed * dt;

    if (this.wallImpactCooldown > 0) this.wallImpactCooldown -= dt;
    if (this.serviceCooldown > 0) this.serviceCooldown -= dt;

    this.applyWorldBoundsAndColliders(1.65, true);

    const newGroundY = this.openWorld.groundHeightAt(this.playerX, this.playerZ);
    const slopeClimb = newGroundY - prevGroundY;

    if (this.playerY <= prevGroundY + 0.14) {
      if (slopeClimb > 0.01 && absSpeed > 5) {
        this.playerY = newGroundY;
        this.playerVy = Math.max(0, slopeClimb / Math.max(0.008, dt));
      } else if (newGroundY < this.playerY - 0.12 && this.playerVy > 0.8) {
        this.playerVy -= 24 * dt;
        this.playerY += this.playerVy * dt;
      } else {
        this.playerY = THREE.MathUtils.damp(this.playerY, newGroundY, 22, dt);
        this.playerVy = 0;
      }
    } else {
      this.playerVy -= 24 * dt;
      this.playerY += this.playerVy * dt;
    }

    const isAirborne = this.playerY > newGroundY + 0.18;
    if (isAirborne) {
      this.airTime += dt;
      pitchTarget = THREE.MathUtils.clamp(this.playerVy * 0.03, -0.25, 0.28);
    } else {
      if (this.airTime > 0.45) {
        const stuntBonus = Math.round((250 + this.airTime * 420) * this.combo);
        this.score += stuntBonus;
        this.nitro = Math.min(spec.nitroCapacity, this.nitro + 25);
        this.audio.playPickup();
        this.pushCallout('Stunt Jump', `+${stuntBonus}`, 'amber');
        this.cameraShake = 0.35;
      }
      this.airTime = 0;
      this.playerY = newGroundY;
      this.playerVy = 0;
    }

    this.checkPickupsAndServiceBays();

    this.playerLatVel = yawRate * Math.min(absSpeed, 25) * 0.35;
    const targetSteer = -steerInput * 0.38;
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, targetSteer, 14, dt);
    const targetRoll = THREE.MathUtils.clamp(-yawRate * (absSpeed / 32) * 0.045, -0.09, 0.09);
    this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, targetRoll, 10, dt);
    this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, pitchTarget, 9, dt);

    const car = this.activeCar;
    if (car) {
      car.x = this.playerX;
      car.y = this.playerY;
      car.z = this.playerZ;
      car.heading = this.playerHeading;

      this.animateCarWheels(car.vehicle, this.playerSpeed, this.steerAngle, dt);
      car.vehicle.group.position.set(this.playerX, this.playerY, this.playerZ);
      car.vehicle.group.rotation.y = this.playerHeading;
      car.vehicle.bodyGroup.rotation.z = this.bodyRoll;
      car.vehicle.bodyGroup.rotation.x = this.bodyPitch;

      const tailIntensity = this.input.brake ? 1.55 : 0.55;
      car.vehicle.brakeMaterials.forEach((m) => {
        m.emissiveIntensity = tailIntensity;
      });

      const flameScale = 0.75 + Math.random() * 0.65;
      car.vehicle.nitroFlames.forEach((f) => {
        f.visible = isBoosting;
        if (isBoosting) {
          f.scale.set(1, 1, flameScale);
        }
      });

      if (this.invulnTimer > 0) {
        this.invulnTimer -= dt;
        car.vehicle.group.visible = Math.floor(this.invulnTimer * 14) % 2 === 0;
      } else {
        car.vehicle.group.visible = true;
      }
    }

    this.updateOpenWorldTraffic(dt, true);
    this.updateOpenWorldPickups(dt);
    this.updateSparks(dt);
    this.updateSmoke(dt, Math.abs(yawRate) > 1.0 && absSpeed > 18);
    this.updateSpeedStreaks(dt, isBoosting);
    this.updateSunFollow();

    const speedKmh = this.computeSpeedKmh();
    if (speedKmh > this.topSpeedReachedKmh) {
      this.topSpeedReachedKmh = speedKmh;
    }

    const moved = Math.hypot(this.playerX - prevX, this.playerZ - prevZ);
    this.distanceMeters += moved;
    if (speedKmh > 12) {
      this.score += speedKmh * dt * 0.28 * this.combo * 1.2;
    }

    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
        this.comboTimer = 0;
      }
    }

    if (this.score > this.bestScore) {
      this.bestScore = Math.floor(this.score);
    }

    this.updateGameplayCamera(dt, speedKmh, isBoosting);
    this.updateAudioAndHud(dt, speedKmh, isBoosting);
  }

  private updateHighwayPlaying(dt: number) {
    const spec = this.currentCarSpec;
    const isBoosting = this.input.nitro && this.nitro > 1.5 && this.playerSpeed > 12;

    if (isBoosting) {
      this.nitro = Math.max(0, this.nitro - 26 * dt);
    } else {
      this.nitro = Math.min(spec.nitroCapacity, this.nitro + 2.8 * dt);
    }

    const slipstreamBonus = this.isSlipstreaming ? 1.12 : 1.0;
    const effectiveMaxSpeed =
      (isBoosting ? spec.maxSpeedUnits * 1.24 : spec.maxSpeedUnits) *
      slipstreamBonus;

    const gasActive =
      this.input.accelerate ||
      (this.autoGas && !this.input.brake) ||
      this.input.moveAxis > 0.28;
    const brakeActive = this.input.brake || this.input.moveAxis < -0.35;

    let pitchTarget = 0;
    if (isBoosting) {
      this.playerSpeed += spec.accelForce * 1.7 * dt;
      pitchTarget = 0.032;
    } else if (gasActive) {
      this.playerSpeed +=
        spec.accelForce * (this.isSlipstreaming ? 1.2 : 1.05) * dt;
      pitchTarget = 0.016;
    } else if (brakeActive) {
      this.playerSpeed -= spec.brakeForce * 1.08 * dt;
      pitchTarget = -0.036;
    } else {
      // Traffic Racer style smooth forward cruise coast
      this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, 20, 0.75, dt);
    }

    this.playerSpeed = THREE.MathUtils.clamp(
      this.playerSpeed,
      brakeActive ? 8 : 16,
      effectiveMaxSpeed,
    );

    const steerInput = this.getSteerAxis();
    const speedFactor = THREE.MathUtils.clamp(0.62 + this.playerSpeed / 36, 0.75, 1.28);
    const targetLatVel = steerInput * 14.5 * spec.steerResponsiveness * speedFactor;
    this.playerLatVel = THREE.MathUtils.damp(this.playerLatVel, targetLatVel, 16, dt);

    this.playerX += this.playerLatVel * dt;
    this.playerZ -= this.playerSpeed * dt;
    this.playerHeading = 0;

    const car = this.activeCar;
    const maxLat = ROAD_WIDTH / 2 - (car?.vehicle.halfWidth ?? 1.0) - 0.15;
    if (this.playerX < -maxLat) {
      this.playerX = -maxLat;
      this.playerLatVel = Math.max(0, -this.playerLatVel * 0.25);
      this.playerSpeed = Math.max(12, this.playerSpeed - 10 * dt);
    } else if (this.playerX > maxLat) {
      this.playerX = maxLat;
      this.playerLatVel = Math.min(0, -this.playerLatVel * 0.25);
      this.playerSpeed = Math.max(12, this.playerSpeed - 10 * dt);
    }

    const targetSteer = -steerInput * 0.4;
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, targetSteer, 16, dt);
    const targetRoll = (this.playerLatVel / 14) * 0.082;
    this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, targetRoll, 12, dt);
    this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, pitchTarget, 10, dt);
    const roadRipple = Math.sin(this.playerZ * 0.55) * 0.008 * (this.playerSpeed / 65);
    this.playerY = roadRipple;

    if (car) {
      this.animateCarWheels(car.vehicle, this.playerSpeed, this.steerAngle, dt);
      car.vehicle.group.position.set(this.playerX, this.playerY, this.playerZ);
      car.vehicle.group.rotation.y = -this.playerLatVel * 0.024;
      car.vehicle.bodyGroup.rotation.z = this.bodyRoll;
      car.vehicle.bodyGroup.rotation.x = this.bodyPitch;

      const tailIntensity = this.input.brake ? 1.55 : 0.55;
      car.vehicle.brakeMaterials.forEach((m) => {
        m.emissiveIntensity = tailIntensity;
      });

      const flameScale = 0.75 + Math.random() * 0.65;
      car.vehicle.nitroFlames.forEach((f) => {
        f.visible = isBoosting;
        if (isBoosting) {
          f.scale.set(1, 1, flameScale);
        }
      });

      if (this.invulnTimer > 0) {
        this.invulnTimer -= dt;
        car.vehicle.group.visible = Math.floor(this.invulnTimer * 14) % 2 === 0;
      } else {
        car.vehicle.group.visible = true;
      }
    }

    this.city?.update(this.playerZ);
    this.updateHighwayTraffic(dt, true);
    this.updateHighwayPickups(dt);
    this.updateSparks(dt);
    this.updateSmoke(dt, Math.abs(this.playerLatVel) > 6.5);
    this.updateSpeedStreaks(dt, isBoosting);
    this.updateSunFollow();

    const speedKmh = this.computeSpeedKmh();
    if (speedKmh > this.topSpeedReachedKmh) {
      this.topSpeedReachedKmh = speedKmh;
    }

    const modeMult =
      this.trafficMode === 'rush'
        ? 1.35
        : this.trafficMode === 'one_way'
          ? 1.15
          : 1.0;

    this.distanceMeters += this.playerSpeed * dt;
    this.score += speedKmh * dt * 0.32 * this.combo * modeMult;

    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
        this.comboTimer = 0;
      }
    }

    if (this.isSlipstreaming) {
      this.score += 75 * this.combo * dt;
      this.slipstreamTickAccum += dt;
      if (this.slipstreamTickAccum > 1.8) {
        this.slipstreamTickAccum = 0;
        this.pushCallout('Slipstream', `+${Math.round(140 * this.combo)}`, 'cyan');
      }
    } else {
      this.slipstreamTickAccum = 0;
    }

    const isOncoming = this.trafficMode !== 'one_way' && this.playerX < -0.15;
    if (isOncoming && speedKmh > 95) {
      this.score += 115 * this.combo * modeMult * dt;
      this.nitro = Math.min(spec.nitroCapacity, this.nitro + 5.5 * dt);
      this.oncomingTickAccum += dt;
      if (this.oncomingTickAccum > 2.2) {
        this.oncomingTickAccum = 0;
        this.pushCallout(
          'Oncoming Risk',
          `+${Math.round(220 * this.combo * modeMult)}`,
          'amber',
        );
      }
    } else {
      this.oncomingTickAccum = 0;
    }

    if (this.score > this.bestScore) {
      this.bestScore = Math.floor(this.score);
    }

    this.updateGameplayCamera(dt, speedKmh, isBoosting);
    this.updateAudioAndHud(dt, speedKmh, isBoosting);
  }

  private updateAudioAndHud(dt: number, speedKmh: number, isBoosting: boolean) {
    const spec = this.currentCarSpec;
    const { gear, rpmRatio } = this.computeGearAndRpm(speedKmh);
    if (gear !== this.lastGear) {
      this.audio.playGearShift(gear > this.lastGear);
      this.lastGear = gear;
    }

    const speedRatio = THREE.MathUtils.clamp(
      Math.abs(this.playerSpeed) / spec.maxSpeedUnits,
      0,
      1.25,
    );
    const steerSlip = Math.abs(this.playerLatVel) / 11.5;
    this.audio.updateEngine(true, rpmRatio, isBoosting, speedRatio, steerSlip);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.042) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }
  }

  private animateCarWheels(
    vehicle: BuiltVehicle,
    speed: number,
    steerAngle: number,
    dt: number,
  ) {
    this.wheelSpin -= (speed / vehicle.wheelRadius) * dt;
    vehicle.wheels.forEach((w, idx) => {
      const dir = idx % 2 === 1 ? -1 : 1;
      w.rotation.x = this.wheelSpin * dir;
    });
    vehicle.frontSteerPivots.forEach((p) => {
      p.rotation.y = steerAngle;
    });
  }

  private updateOpenWorldTraffic(dt: number, checkGameplayEvents: boolean) {
    const count = this.trafficPool.length;
    const car = this.activeCar;
    const pHalfW = (car?.vehicle.halfWidth ?? 0.96) * 0.85;
    const pHalfL = (car?.vehicle.halfLength ?? 2.2) * 0.85;
    const playerSpeedKmh = this.computeSpeedKmh();

    for (let i = 0; i < count; i++) {
      const t = this.trafficPool[i];
      const fwdX = -Math.sin(t.heading);
      const fwdZ = -Math.cos(t.heading);

      t.x += fwdX * t.speed * dt;
      t.z += fwdZ * t.speed * dt;

      if (t.x > 212) t.x = -212;
      else if (t.x < -212) t.x = 212;
      if (t.z > 265) t.z = -385;
      else if (t.z < -385) t.z = 265;

      const ty = this.openWorld?.groundHeightAt(t.x, t.z) ?? 0.02;
      t.vehicle.group.position.set(t.x, ty, t.z);
      t.vehicle.group.rotation.y = t.heading;

      const spinStep = (t.speed / t.vehicle.wheelRadius) * dt;
      t.vehicle.wheels.forEach((w, idx) => {
        const dir = idx % 2 === 1 ? 1 : -1;
        w.rotation.x += spinStep * dir;
      });

      if (!checkGameplayEvents) continue;

      const dx = this.playerX - t.x;
      const dz = this.playerZ - t.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 8) {
        t.nearMissed = false;
        continue;
      }

      const hitRadius = pHalfW + t.vehicle.halfWidth + 0.65;
      const longRadius = pHalfL + t.vehicle.halfLength * 0.72;
      if (dist < Math.min(hitRadius, longRadius)) {
        if (this.invulnTimer <= 0) {
          this.handleCollision(t);
        }
      } else if (!t.nearMissed && dist < hitRadius + 1.4 && playerSpeedKmh > 80) {
        t.nearMissed = true;
        this.handleNearMiss();
      }
    }
  }

  private updateHighwayTraffic(dt: number, checkGameplayEvents: boolean) {
    const car = this.activeCar;
    const pHalfW = (car?.vehicle.halfWidth ?? 0.96) * 0.84;
    const pHalfL = (car?.vehicle.halfLength ?? 2.2) * 0.86;
    const activeCount = this.activeTrafficCount();
    const isTwoWay = this.trafficMode !== 'one_way';

    let foundSlipstream = false;

    for (let i = 0; i < activeCount; i++) {
      const t = this.trafficPool[i];

      let targetSpeed = t.baseSpeed;
      let braking = false;
      let blockedAhead = false;

      for (let j = 0; j < activeCount; j++) {
        if (i === j) continue;
        const other = this.trafficPool[j];
        if (other.lane !== t.lane) continue;
        const gap = t.isOncoming ? other.z - t.z : t.z - other.z;
        if (gap > 0 && gap < 15) {
          targetSpeed = Math.min(targetSpeed, other.speed * 0.9);
          braking = true;
          blockedAhead = true;
        }
      }
      t.speed = THREE.MathUtils.damp(t.speed, targetSpeed, 4, dt);

      if (!t.isOncoming && t.lane === t.targetLane) {
        t.laneChangeCooldown -= dt;
        if (
          (blockedAhead || t.laneChangeCooldown <= 0) &&
          Math.abs(t.z - this.playerZ) > 18
        ) {
          t.laneChangeCooldown = 4 + Math.random() * 6;
          const minSameDirLane = isTwoWay ? 2 : 0;
          const candidates: number[] = [];
          if (t.lane - 1 >= minSameDirLane) candidates.push(t.lane - 1);
          if (t.lane + 1 <= 3) candidates.push(t.lane + 1);
          if (candidates.length > 0) {
            const pick = candidates[Math.floor(Math.random() * candidates.length)];
            let clear = true;
            for (let j = 0; j < activeCount; j++) {
              const other = this.trafficPool[j];
              if (other === t) continue;
              if (
                (other.lane === pick || other.targetLane === pick) &&
                Math.abs(other.z - t.z) < 20
              ) {
                clear = false;
                break;
              }
            }
            if (clear) {
              t.targetLane = pick;
              t.blinkerTimer = 0.65;
            }
          }
        }
      }

      if (t.blinkerTimer > 0) {
        t.blinkerTimer -= dt;
        const blinkOn = Math.floor(t.blinkerTimer * 10) % 2 === 0;
        const goingLeft = t.targetLane < t.lane;
        if (t.vehicle.leftBlinkerMat) {
          t.vehicle.leftBlinkerMat.emissiveIntensity = goingLeft && blinkOn ? 1.2 : 0;
        }
        if (t.vehicle.rightBlinkerMat) {
          t.vehicle.rightBlinkerMat.emissiveIntensity = !goingLeft && blinkOn ? 1.2 : 0;
        }
      } else if (t.lane !== t.targetLane) {
        const destX = LANE_CENTERS[t.targetLane];
        const diff = destX - t.x;
        t.x = THREE.MathUtils.damp(t.x, destX, 4.5, dt);
        t.vehicle.group.rotation.y = (t.isOncoming ? Math.PI : 0) - diff * 0.045;
        if (Math.abs(diff) < 0.06) {
          t.x = destX;
          t.lane = t.targetLane;
          t.vehicle.group.rotation.y = t.isOncoming ? Math.PI : 0;
          if (t.vehicle.leftBlinkerMat) t.vehicle.leftBlinkerMat.emissiveIntensity = 0;
          if (t.vehicle.rightBlinkerMat) t.vehicle.rightBlinkerMat.emissiveIntensity = 0;
        }
      }

      if (t.isOncoming) {
        t.z += t.speed * dt;
      } else {
        t.z -= t.speed * dt;
      }

      t.vehicle.group.position.set(t.x, 0, t.z);
      t.vehicle.brakeMaterials.forEach((m) => {
        m.emissiveIntensity = braking ? 1.2 : 0.45;
      });

      const spinStep = (t.speed / t.vehicle.wheelRadius) * dt;
      t.vehicle.wheels.forEach((w, idx) => {
        const dir = idx % 2 === 1 ? 1 : -1;
        w.rotation.x += spinStep * dir;
      });

      if (t.z > this.playerZ + 28) {
        const newZ = this.playerZ - (165 + Math.random() * 115);
        this.assignTrafficLane(t, Math.floor(Math.random() * 4), newZ);
        continue;
      }

      if (!checkGameplayEvents) continue;

      const dx = Math.abs(this.playerX - t.x);
      const dz = Math.abs(this.playerZ - t.z);
      const hitW = pHalfW + t.vehicle.halfWidth * 0.84;
      const hitL = pHalfL + t.vehicle.halfLength * 0.86;

      if (
        !t.isOncoming &&
        dx < 1.15 &&
        this.playerZ - t.z > hitL &&
        this.playerZ - t.z < 18 &&
        this.computeSpeedKmh() > 100
      ) {
        foundSlipstream = true;
      }

      if (dx < hitW && dz < hitL) {
        if (this.invulnTimer <= 0) {
          this.handleCollision(t);
        }
      } else if (
        !t.nearMissed &&
        dz < hitL + 0.65 &&
        dx < hitW + 1.1 &&
        this.computeSpeedKmh() > 85
      ) {
        t.nearMissed = true;
        this.handleNearMiss();
      }
    }

    this.isSlipstreaming = foundSlipstream;
  }

  private handleNearMiss() {
    this.nearMissCount++;
    this.combo = Math.min(6, this.combo + 1);
    this.comboTimer = 4.5;
    const modeMult =
      this.trafficMode === 'rush'
        ? 1.35
        : this.trafficMode === 'open_world'
          ? 1.2
          : this.trafficMode === 'one_way'
            ? 1.15
            : 1.0;
    const bonus = Math.round(250 * this.combo * modeMult);
    this.score += bonus;
    this.nitro = Math.min(this.currentCarSpec.nitroCapacity, this.nitro + 15);
    this.audio.playNearMiss(this.combo);
    this.pushCallout(
      this.combo > 2 ? `Near Miss · ${this.combo}x Combo` : 'Near Miss',
      `+${bonus}`,
      'cyan',
    );
  }

  private handleCollision(t: TrafficEntity) {
    this.integrity = Math.max(0, this.integrity - 1);
    this.invulnTimer = 1.45;
    this.cameraShake = 0.85;
    this.combo = 1;
    this.comboTimer = 0;
    this.playerSpeed = Math.max(8, this.playerSpeed * 0.5);

    if (this.trafficMode === 'open_world') {
      const dx = this.playerX - t.x;
      const dz = this.playerZ - t.z;
      const len = Math.max(0.1, Math.hypot(dx, dz));
      this.playerX += (dx / len) * 1.4;
      this.playerZ += (dz / len) * 1.4;
    } else {
      const pushDir = this.playerX >= t.x ? 1 : -1;
      this.playerLatVel = pushDir * 8.5;
    }

    this.emitSparks(
      (this.playerX + t.x) * 0.5,
      this.playerY + 0.75,
      (this.playerZ + t.z) * 0.5,
    );
    this.audio.playCrash(this.integrity === 0);

    if (this.integrity === 0) {
      this.triggerGameOver();
    } else {
      this.pushCallout('Impact', `${this.integrity} Shield Left`, 'red');
      this.emitHudSnapshot();
    }
  }

  private triggerGameOver() {
    this.phase = 'gameover';
    this.audio.updateEngine(false, 0, false, 0, 0);
    this.speedStreaks.forEach((s) => (s.mesh.visible = false));
    const prevBest = this.loadBestScore();
    const finalScore = Math.floor(this.score);
    const isNewBest = finalScore > prevBest;
    if (isNewBest) {
      this.bestScore = finalScore;
      this.saveBestScore(finalScore);
    }

    this.emitHudSnapshot();
    this.callbacks.onGameOver({
      score: finalScore,
      bestScore: Math.max(prevBest, finalScore),
      isNewBest,
      distanceKm: Number((this.distanceMeters / 1000).toFixed(2)),
      topSpeedKmh: Math.round(this.topSpeedReachedKmh),
      nearMissCount: this.nearMissCount,
      carName: this.currentCarSpec.name,
      trafficMode: this.trafficMode,
    });
  }

  private updateOpenWorldPickups(dt: number) {
    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i];
      if (!p.active) continue;
      p.mesh.rotation.y += 2.6 * dt;

      const dx = this.playerX - p.x;
      const dz = this.playerZ - p.z;
      if (dx * dx + dz * dz < 6.5) {
        p.active = false;
        p.mesh.visible = false;
        this.nitro = Math.min(this.currentCarSpec.nitroCapacity, this.nitro + 35);
        this.score += 150 * this.combo;
        this.audio.playPickup();
        this.pushCallout('Nitro Refill', `+${150 * this.combo}`, 'emerald');
      }
    }
  }

  private updateHighwayPickups(dt: number) {
    if (this.playerZ < this.nextPickupZ + 140) {
      const inactive = this.pickups.find((p) => !p.active);
      if (inactive) {
        const lane = LANE_CENTERS[Math.floor(Math.random() * 4)];
        inactive.active = true;
        inactive.x = lane;
        inactive.z = this.nextPickupZ;
        inactive.mesh.position.set(lane, 0, this.nextPickupZ);
        inactive.mesh.visible = true;
        this.nextPickupZ -= 115 + Math.random() * 75;
      }
    }

    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i];
      if (!p.active) continue;

      p.mesh.rotation.y += 2.6 * dt;

      if (p.z > this.playerZ + 18) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      const dx = Math.abs(this.playerX - p.x);
      const dz = Math.abs(this.playerZ - p.z);
      if (dx < 1.55 && dz < 2.6) {
        p.active = false;
        p.mesh.visible = false;
        this.nitro = Math.min(this.currentCarSpec.nitroCapacity, this.nitro + 35);
        this.score += 150 * this.combo;
        this.audio.playPickup();
        this.pushCallout('Nitro Refill', `+${150 * this.combo}`, 'emerald');
      }
    }
  }

  private updateSparks(dt: number) {
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (s.life <= 0) continue;
      s.life -= dt;
      s.vel.y -= 18 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      if (s.mesh.position.y < 0.05) {
        s.mesh.position.y = 0.05;
        s.vel.y *= -0.4;
      }
      if (s.life <= 0) {
        s.mesh.visible = false;
      }
    }
  }

  private updateSpeedStreaks(dt: number, isBoosting: boolean) {
    const speedKmh = this.computeSpeedKmh();
    const show = this.playerMode === 'driving' && (speedKmh > 165 || isBoosting);
    const streakSpeed = Math.abs(this.playerSpeed) * 0.75;
    const fwdX = -Math.sin(this.playerHeading);
    const fwdZ = -Math.cos(this.playerHeading);
    const rightX = Math.cos(this.playerHeading);
    const rightZ = -Math.sin(this.playerHeading);

    for (let i = 0; i < this.speedStreaks.length; i++) {
      const st = this.speedStreaks[i];
      st.mesh.visible = show;
      if (!show) continue;
      st.zOffset += streakSpeed * dt;
      if (st.zOffset > 6) {
        st.zOffset = -45 - Math.random() * 15;
        st.x = (Math.random() < 0.5 ? -1 : 1) * (3.2 + Math.random() * 4.5);
        st.y = 0.7 + Math.random() * 2.5;
      }
      st.mesh.position.set(
        this.playerX + rightX * st.x - fwdX * st.zOffset,
        this.playerY + st.y,
        this.playerZ + rightZ * st.x - fwdZ * st.zOffset,
      );
      st.mesh.rotation.y = this.playerHeading;
    }
  }

  private updateSmoke(dt: number, drifting: boolean) {
    const isDriftingOrBraking =
      this.phase === 'playing' &&
      this.playerMode === 'driving' &&
      Math.abs(this.playerSpeed) > 16 &&
      (this.input.brake || drifting);

    if (isDriftingOrBraking) {
      this.smokeSpawnAccum += dt;
      if (this.smokeSpawnAccum > 0.045) {
        this.smokeSpawnAccum = 0;
        const rightX = Math.cos(this.playerHeading);
        const rightZ = -Math.sin(this.playerHeading);
        const fwdX = -Math.sin(this.playerHeading);
        const fwdZ = -Math.cos(this.playerHeading);
        for (const side of [-0.9, 0.9]) {
          const slot = this.smokeParticles.find((s) => s.life <= 0);
          if (!slot) break;
          slot.life = 0.5;
          slot.maxLife = 0.5;
          slot.mesh.position.set(
            this.playerX + rightX * side - fwdX * 1.5,
            this.playerY + 0.14,
            this.playerZ + rightZ * side - fwdZ * 1.5,
          );
          slot.mesh.scale.setScalar(0.8);
          slot.vel.set((Math.random() - 0.5) * 1.4, 0.7, (Math.random() - 0.5) * 1.4);
          slot.mesh.visible = true;
        }
      }
    }

    for (let i = 0; i < this.smokeParticles.length; i++) {
      const s = this.smokeParticles[i];
      if (s.life <= 0) continue;
      s.life -= dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      const t = 1 - s.life / s.maxLife;
      s.mesh.scale.setScalar(0.8 + t * 2.1);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0,
        (1 - t) * 0.38,
      );
      if (s.life <= 0) {
        s.mesh.visible = false;
      }
    }
  }

  private updateSunFollow() {
    const car = this.activeCar;
    const carX = car ? car.x : this.playerX;
    const carY = car ? car.y : this.playerY;
    const carZ = car ? car.z : this.playerZ;
    const carHeading = car ? car.heading : this.playerHeading;

    const fwdX = -Math.sin(carHeading);
    const fwdZ = -Math.cos(carHeading);

    this.sunLight.position.set(
      this.playerX + this.sunOffset.x,
      this.sunOffset.y,
      this.playerZ + this.sunOffset.z,
    );
    this.sunLight.target.position.set(this.playerX, 0, this.playerZ - 8);
    this.sunLight.target.updateMatrixWorld();

    const activeLights = this.playerMode === 'driving';
    this.headlightSpot.visible = activeLights;
    this.taillightGlow.visible = activeLights;

    if (activeLights) {
      this.headlightSpot.position.set(
        carX + fwdX * 1.9,
        carY + 0.85,
        carZ + fwdZ * 1.9,
      );
      this.headlightSpot.target.position.set(
        carX + fwdX * 28,
        carY + 0.1,
        carZ + fwdZ * 28,
      );
      this.headlightSpot.target.updateMatrixWorld();

      this.taillightGlow.position.set(
        carX - fwdX * 2.6,
        carY + 0.65,
        carZ - fwdZ * 2.6,
      );
      this.taillightGlow.intensity =
        this.phase === 'playing' && this.input.brake ? 0.9 : 0.25;
    }
  }

  private updateGameplayCamera(dt: number, speedKmh: number, isBoosting: boolean) {
    const speedRatio = THREE.MathUtils.clamp(speedKmh / 300, 0, 1);
    if (!this.isDraggingCamera && Math.abs(this.playerSpeed) > 6) {
      this.freeCamYawOffset = THREE.MathUtils.damp(this.freeCamYawOffset, 0, 2.2, dt);
      this.freeCamPitch = THREE.MathUtils.damp(this.freeCamPitch, 0, 2.2, dt);
    }

    const camHeading =
      this.trafficMode === 'open_world'
        ? this.playerHeading + this.freeCamYawOffset
        : this.playerHeading;
    const fwdX = -Math.sin(camHeading);
    const fwdZ = -Math.cos(camHeading);

    if (this.cameraMode === 'chase') {
      // Classic GTA V low wide chase perspective showing roof reflections & road shadow
      const dist = 5.9 + speedRatio * 0.85;
      this._camTargetPos.set(
        this.playerX - fwdX * dist,
        this.playerY + 2.15 + speedRatio * 0.26 + this.freeCamPitch * 2.4,
        this.playerZ - fwdZ * dist,
      );
      this._lookDesired.set(
        this.playerX + fwdX * 14,
        this.playerY + 1.0 - this.freeCamPitch * 1.1,
        this.playerZ + fwdZ * 14,
      );
    } else if (this.cameraMode === 'close') {
      const dist = 4.5;
      this._camTargetPos.set(
        this.playerX - fwdX * dist,
        this.playerY + 1.78 + this.freeCamPitch * 2.0,
        this.playerZ - fwdZ * dist,
      );
      this._lookDesired.set(
        this.playerX + fwdX * 15,
        this.playerY + 0.92 - this.freeCamPitch * 1.0,
        this.playerZ + fwdZ * 15,
      );
    } else {
      const carFwdX = -Math.sin(this.playerHeading);
      const carFwdZ = -Math.cos(this.playerHeading);
      this._camTargetPos.set(
        this.playerX + carFwdX * 1.15,
        this.playerY + 1.18,
        this.playerZ + carFwdZ * 1.15,
      );
      this._lookDesired.set(
        this.playerX + carFwdX * 26,
        this.playerY + 0.98,
        this.playerZ + carFwdZ * 26,
      );
    }

    const posDamp = this.cameraMode === 'hood' ? 35 : 10;
    this._camPos.x = THREE.MathUtils.damp(this._camPos.x, this._camTargetPos.x, posDamp, dt);
    this._camPos.y = THREE.MathUtils.damp(this._camPos.y, this._camTargetPos.y, 10, dt);
    this._camPos.z = THREE.MathUtils.damp(this._camPos.z, this._camTargetPos.z, posDamp, dt);

    if (this.cameraShake > 0.01) {
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 10, dt);
      this._camPos.x += (Math.random() - 0.5) * this.cameraShake * 0.65;
      this._camPos.y += (Math.random() - 0.5) * this.cameraShake * 0.45;
    }

    this._lookTarget.x = THREE.MathUtils.damp(this._lookTarget.x, this._lookDesired.x, 14, dt);
    this._lookTarget.y = THREE.MathUtils.damp(this._lookTarget.y, this._lookDesired.y, 12, dt);
    this._lookTarget.z = THREE.MathUtils.damp(this._lookTarget.z, this._lookDesired.z, 14, dt);

    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this._lookTarget);

    const targetFov = 56 + speedRatio * 13 + (isBoosting ? 6 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private computeSpeedKmh(): number {
    return Math.abs(this.playerSpeed) * 4.25;
  }

  private computeGearAndRpm(speedKmh: number): { gear: number; rpmRatio: number } {
    const thresholds = [0, 48, 92, 138, 188, 240, 340];
    let gear = 1;
    for (let g = 1; g <= 6; g++) {
      if (speedKmh >= thresholds[g - 1]) gear = g;
    }
    const low = thresholds[gear - 1];
    const high = thresholds[gear];
    const rpmRatio = THREE.MathUtils.clamp(
      0.24 + ((speedKmh - low) / Math.max(1, high - low)) * 0.72,
      0.18,
      0.98,
    );
    return { gear, rpmRatio };
  }

  private pushCallout(
    label: string,
    pointsText: string | undefined,
    tone: CalloutEvent['tone'],
  ) {
    this.callbacks.onCallout({
      id: this.calloutSeq++,
      label,
      pointsText,
      tone,
    });
  }

  private buildMinimapBlips(): MinimapBlip[] {
    if (this.trafficMode !== 'open_world' || !this.openWorld) return [];
    const blips: MinimapBlip[] = [];
    for (let i = 0; i < this.trafficPool.length; i++) {
      const t = this.trafficPool[i];
      blips.push({ x: t.x, z: t.z, kind: 'traffic' });
    }
    for (let i = 0; i < this.worldCars.length; i++) {
      if (this.playerMode === 'driving' && i === this.activeVehicleIdx) continue;
      const c = this.worldCars[i];
      blips.push({ x: c.x, z: c.z, kind: 'parked_car' });
    }
    for (let i = 0; i < this.openWorld.ramps.length; i++) {
      const r = this.openWorld.ramps[i];
      blips.push({ x: r.x, z: r.z, kind: 'ramp' });
    }
    for (let i = 0; i < this.openWorld.serviceBays.length; i++) {
      const b = this.openWorld.serviceBays[i];
      blips.push({ x: b.x, z: b.z, kind: 'repair' });
    }
    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i];
      if (p.active) blips.push({ x: p.x, z: p.z, kind: 'nitro' });
    }
    return blips;
  }

  private emitHudSnapshot() {
    const speedKmh = this.computeSpeedKmh();
    const { gear, rpmRatio } = this.computeGearAndRpm(speedKmh);
    const nitroPct = Math.round(
      (this.nitro / this.currentCarSpec.nitroCapacity) * 100,
    );
    const isBoosting =
      this.playerMode === 'driving' &&
      this.input.nitro &&
      this.nitro > 1.5 &&
      Math.abs(this.playerSpeed) > 8;
    const isOpenWorld = this.trafficMode === 'open_world';
    const isSprinting =
      this.playerMode === 'on_foot' &&
      ((this.input.nitro && (this.input.accelerate || this.input.moveAxis > 0.1)) ||
        this.input.moveAxis > 0.78);

    const nearVehicleName =
      this.playerMode === 'on_foot' && this.nearVehicleIdx !== null
        ? this.worldCars[this.nearVehicleIdx]?.spec.name ?? null
        : null;

    this.callbacks.onHudUpdate({
      speedKmh: Math.round(speedKmh),
      gear,
      rpmRatio,
      score: Math.floor(this.score),
      bestScore: Math.max(this.bestScore, Math.floor(this.score)),
      distanceKm: Number((this.distanceMeters / 1000).toFixed(2)),
      combo: this.combo,
      comboTimerRatio: Math.max(0, Math.min(1, this.comboTimer / 4.5)),
      nitro: Math.max(0, Math.min(100, nitroPct)),
      isBoosting,
      isSlipstreaming: this.isSlipstreaming,
      integrity: this.integrity,
      maxIntegrity: this.maxIntegrity,
      isOncoming:
        !isOpenWorld &&
        this.trafficMode !== 'one_way' &&
        this.playerX < -0.15 &&
        speedKmh > 95,
      nearMissCount: this.nearMissCount,
      topSpeedReachedKmh: Math.round(this.topSpeedReachedKmh),
      cameraMode: this.cameraMode,
      isOpenWorld,
      playerMode: this.playerMode,
      weather: this.weather,
      nearVehicleName,
      isSprinting,
      autoGas: this.autoGas,
      districtName: isOpenWorld
        ? this.openWorld?.getDistrictName(this.playerX, this.playerZ) ??
          'Los Santos'
        : 'Metro Expressway',
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerHeading: this.playerHeading,
      minimapBlips: this.buildMinimapBlips(),
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.playerHuman.dispose();
    this.pedestrians.forEach((p) => p.rig.dispose());
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
    this.city?.dispose();
    this.openWorld?.dispose();
    this.textures.dispose();
    this.envRT?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
