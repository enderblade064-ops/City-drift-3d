export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export type MenuScreen = 'main' | 'garage' | 'atmosphere' | 'guide';

export type TrafficMode = 'open_world' | 'two_way' | 'one_way' | 'rush';

export type CameraMode = 'chase' | 'close' | 'hood';

export type StaticTimeOfDay = 'dusk' | 'night' | 'day';

export type TimeOfDay = StaticTimeOfDay | 'cycle';

export type WeatherType = 'clear' | 'rain' | 'fog';

export type PlayerMode = 'driving' | 'on_foot';

export type CarModelId =
  | 'apex_rs'
  | 'veloce_gt'
  | 'toyota_prado'
  | 'spectre_proto'
  | 'titan_v8'
  | 'toyota_hiace'
  | 'honda_city'
  | 'suzuki_alto'
  | 'suzuki_mehran';

export interface CarSpec {
  id: CarModelId;
  name: string;
  category: string;
  topSpeedKmh: number;
  accelRating: number; // 1-100
  handlingRating: number; // 1-100
  nitroRating: number; // 1-100
  defaultColor: string;
  maxSpeedUnits: number; // internal world units/sec
  accelForce: number;
  brakeForce: number;
  steerResponsiveness: number;
  nitroCapacity: number;
}

export interface PaintOption {
  id: string;
  name: string;
  hex: string;
  accentHex: string;
}

export interface ControlInputState {
  accelerate: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  nitro: boolean;
  steerAxis: number; // -1..1 analog joystick horizontal
  moveAxis: number; // -1..1 analog joystick vertical
}

export interface CalloutEvent {
  id: number;
  label: string;
  pointsText?: string;
  tone: 'amber' | 'cyan' | 'red' | 'emerald';
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind: 'traffic' | 'ramp' | 'repair' | 'nitro' | 'parked_car';
}

export interface HudSnapshot {
  speedKmh: number;
  gear: number;
  rpmRatio: number;
  score: number;
  bestScore: number;
  distanceKm: number;
  combo: number;
  comboTimerRatio: number; // 0..1
  nitro: number; // 0..100
  isBoosting: boolean;
  isSlipstreaming: boolean;
  integrity: number; // 0..3
  maxIntegrity: number;
  isOncoming: boolean;
  nearMissCount: number;
  topSpeedReachedKmh: number;
  cameraMode: CameraMode;
  isOpenWorld: boolean;
  playerMode: PlayerMode;
  weather: WeatherType;
  nearVehicleName: string | null;
  isSprinting: boolean;
  autoGas: boolean;
  districtName: string;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  minimapBlips: MinimapBlip[];
}

export interface RunSummary {
  score: number;
  bestScore: number;
  isNewBest: boolean;
  distanceKm: number;
  topSpeedKmh: number;
  nearMissCount: number;
  carName: string;
  trafficMode: TrafficMode;
}

export const TRAFFIC_MODE_OPTIONS: {
  id: TrafficMode;
  label: string;
  subtitle: string;
  scoreMult: string;
}[] = [
  {
    id: 'open_world',
    label: 'San Andreas Free Roam',
    subtitle: 'Full island: LA, Compton, LAIS Airport, Malibu, Salton Sea & Mt. San Jacinto',
    scoreMult: '1.2x',
  },
  {
    id: 'two_way',
    label: 'Two-Way Express',
    subtitle: '2 flow lanes + 2 oncoming lanes for risk bonus',
    scoreMult: '1.0x',
  },
  {
    id: 'one_way',
    label: 'One-Way Highway',
    subtitle: '4 same-direction lanes with dense lane weaving',
    scoreMult: '1.15x',
  },
  {
    id: 'rush',
    label: 'Metro Rush Hour',
    subtitle: 'Heavy two-way traffic with higher combo rewards',
    scoreMult: '1.35x',
  },
];

export const CAR_SPECS: CarSpec[] = [
  {
    id: 'apex_rs',
    name: 'Honda Civic RS',
    category: 'Sport Sedan',
    topSpeedKmh: 245,
    accelRating: 84,
    handlingRating: 92,
    nitroRating: 82,
    defaultColor: '#881c28',
    maxSpeedUnits: 62,
    accelForce: 27,
    brakeForce: 48,
    steerResponsiveness: 1.06,
    nitroCapacity: 100,
  },
  {
    id: 'veloce_gt',
    name: 'Toyota Corolla Grande',
    category: 'Executive Sedan',
    topSpeedKmh: 228,
    accelRating: 78,
    handlingRating: 88,
    nitroRating: 80,
    defaultColor: '#f4f4f5',
    maxSpeedUnits: 59,
    accelForce: 25,
    brakeForce: 47,
    steerResponsiveness: 1.02,
    nitroCapacity: 100,
  },
  {
    id: 'toyota_prado',
    name: 'Toyota Land Cruiser Prado',
    category: 'Luxury 4x4 SUV',
    topSpeedKmh: 236,
    accelRating: 83,
    handlingRating: 84,
    nitroRating: 88,
    defaultColor: '#f4f4f5',
    maxSpeedUnits: 60,
    accelForce: 27,
    brakeForce: 46,
    steerResponsiveness: 0.96,
    nitroCapacity: 110,
  },
  {
    id: 'spectre_proto',
    name: 'Toyota Fortuner Legender',
    category: 'Sport 4x4 SUV',
    topSpeedKmh: 240,
    accelRating: 86,
    handlingRating: 85,
    nitroRating: 88,
    defaultColor: '#121418',
    maxSpeedUnits: 61,
    accelForce: 28,
    brakeForce: 47,
    steerResponsiveness: 0.96,
    nitroCapacity: 110,
  },
  {
    id: 'titan_v8',
    name: 'Toyota Land Cruiser V8',
    category: 'Full-Size 4x4 SUV',
    topSpeedKmh: 252,
    accelRating: 90,
    handlingRating: 80,
    nitroRating: 94,
    defaultColor: '#121418',
    maxSpeedUnits: 64,
    accelForce: 30,
    brakeForce: 46,
    steerResponsiveness: 0.92,
    nitroCapacity: 120,
  },
  {
    id: 'toyota_hiace',
    name: 'Toyota Hiace',
    category: 'Commuter Van',
    topSpeedKmh: 196,
    accelRating: 70,
    handlingRating: 78,
    nitroRating: 85,
    defaultColor: '#f4f4f5',
    maxSpeedUnits: 52,
    accelForce: 23,
    brakeForce: 44,
    steerResponsiveness: 0.9,
    nitroCapacity: 105,
  },
  {
    id: 'honda_city',
    name: 'Honda City Aspire',
    category: 'Compact Sedan',
    topSpeedKmh: 215,
    accelRating: 76,
    handlingRating: 90,
    nitroRating: 78,
    defaultColor: '#3f444c',
    maxSpeedUnits: 56,
    accelForce: 24.5,
    brakeForce: 48,
    steerResponsiveness: 1.05,
    nitroCapacity: 100,
  },
  {
    id: 'suzuki_alto',
    name: 'Suzuki Alto',
    category: 'City Kei Hatch',
    topSpeedKmh: 175,
    accelRating: 68,
    handlingRating: 95,
    nitroRating: 74,
    defaultColor: '#f4f4f5',
    maxSpeedUnits: 48,
    accelForce: 22,
    brakeForce: 50,
    steerResponsiveness: 1.12,
    nitroCapacity: 95,
  },
  {
    id: 'suzuki_mehran',
    name: 'Suzuki Mehran',
    category: 'Classic Hatch',
    topSpeedKmh: 162,
    accelRating: 64,
    handlingRating: 91,
    nitroRating: 72,
    defaultColor: '#7ea688',
    maxSpeedUnits: 45,
    accelForce: 21,
    brakeForce: 46,
    steerResponsiveness: 1.08,
    nitroCapacity: 90,
  },
];

export const PAINT_OPTIONS: PaintOption[] = [
  { id: 'burgundy', name: 'Vinewood Burgundy', hex: '#881c28', accentHex: '#18181b' },
  { id: 'glacier', name: 'Glacier White', hex: '#f4f4f5', accentHex: '#18181b' },
  { id: 'graphite', name: 'Obsidian Black', hex: '#121418', accentHex: '#18181b' },
  { id: 'gunmetal', name: 'Meteorite Gray', hex: '#3f444c', accentHex: '#18181b' },
  { id: 'crimson', name: 'Corsa Red', hex: '#e11d48', accentHex: '#18181b' },
  { id: 'mint', name: 'Classic Mint Sage', hex: '#7ea688', accentHex: '#18181b' },
  { id: 'silver', name: 'Metallic Silver', hex: '#cbd5e1', accentHex: '#18181b' },
  { id: 'cobalt', name: 'Metro Cobalt', hex: '#2563eb', accentHex: '#e2e8f0' },
];

