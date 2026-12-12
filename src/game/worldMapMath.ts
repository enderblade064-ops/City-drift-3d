export interface MapRegionZone {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  priority: number;
}

/**
 * Closed polygon outline (clockwise in world X, Z) matching the Southern California /
 * San Andreas island silhouette from North (Fillmore, -Z) to South (LAIS / Terminal Island, +Z).
 */
export const ISLAND_COAST_POLYGON: readonly [number, number][] = [
  [-62, -558],  // Fillmore north tip
  [24, -522],
  [145, -496],
  [242, -445],  // Bakersfield NE coast
  [288, -320],  // San Jacinto Mountain Range east coast
  [292, -160],
  [274, 15],
  [254, 145],
  [226, 255],   // Long Beach SE coast
  [125, 298],   // Terminal Island harbor
  [40, 292],
  [-42, 310],   // LAIS airport peninsula south
  [-195, 304],
  [-242, 232],  // LAIS / Santa Monica bay
  [-248, 82],   // Santa Monica beach
  [-256, -42],  // Malibu headland
  [-234, -172],
  [-252, -296], // Vandenberg airbase cape
  [-230, -396],
  [-176, -468], // Bixby coast
  [-116, -526], // Fillmore west coast
];

/**
 * Salton Sea inland lake polygon (Central-North basin).
 */
export const SALTON_SEA_POLYGON: readonly [number, number][] = [
  [-58, -372],
  [65, -384],
  [158, -366],
  [168, -324],
  [112, -298],
  [15, -304],
  [-52, -325],
];

export const MAP_REGIONS: readonly MapRegionZone[] = [
  { id: 'salton_sea', name: 'Salton Sea', minX: -62, maxX: 170, minZ: -388, maxZ: -296, priority: 10 },
  { id: 'lais', name: 'LAIS Airport', minX: -245, maxX: -88, minZ: 192, maxZ: 308, priority: 9 },
  { id: 'terminal_island', name: 'Terminal Island', minX: -88, maxX: 112, minZ: 215, maxZ: 305, priority: 9 },
  { id: 'vandenberg', name: 'Vandenberg', minX: -255, maxX: -88, minZ: -395, maxZ: -248, priority: 8 },
  { id: 'fillmore', name: 'Fillmore', minX: -145, maxX: 50, minZ: -565, maxZ: -475, priority: 8 },
  { id: 'bixby', name: 'Bixby', minX: -235, maxX: -95, minZ: -475, maxZ: -395, priority: 7 },
  { id: 'bakersfield', name: 'Bakersfield', minX: 115, maxX: 255, minZ: -450, maxZ: -355, priority: 7 },
  { id: 'mt_san_jacinto', name: 'Mount San Jacinto', minX: -95, maxX: 135, minZ: -495, maxZ: -388, priority: 6 },
  { id: 'san_jacinto_range', name: 'San Jacinto Range', minX: 185, maxX: 305, minZ: -355, maxZ: -60, priority: 7 },
  { id: 'slab_city', name: 'Slab City', minX: 112, maxX: 190, minZ: -315, maxZ: -225, priority: 7 },
  { id: 'salton_city', name: 'Salton City', minX: -48, maxX: 112, minZ: -302, maxZ: -225, priority: 6 },
  { id: 'victorville', name: 'Victorville', minX: -65, maxX: 165, minZ: -225, maxZ: -175, priority: 5 },
  { id: 'malibu', name: 'Malibu', minX: -260, maxX: -182, minZ: -248, maxZ: -42, priority: 7 },
  { id: 'taponga_canyon', name: 'Taponga Canyon', minX: -182, maxX: -65, minZ: -248, maxZ: -86, priority: 6 },
  { id: 'griffith_park', name: 'Griffith Park', minX: -65, maxX: 88, minZ: -175, maxZ: -82, priority: 6 },
  { id: 'glendale', name: 'Glendale', minX: 88, maxX: 192, minZ: -175, maxZ: -82, priority: 6 },
  { id: 'santa_monica', name: 'Santa Monica', minX: -365, maxX: -158, minZ: -42, maxZ: 192, priority: 8 },
  { id: 'beverly_hills', name: 'Beverly Hills', minX: -158, maxX: -34, minZ: -86, maxZ: 28, priority: 7 },
  { id: 'iw', name: 'IW · Inglewood', minX: -158, maxX: -34, minZ: 28, maxZ: 120, priority: 6 },
  { id: 'la', name: 'LA · Downtown', minX: -34, maxX: 98, minZ: -82, maxZ: 52, priority: 7 },
  { id: 'paramount', name: 'Paramount', minX: 98, maxX: 255, minZ: -82, maxZ: 56, priority: 6 },
  { id: 'compton', name: 'Compton', minX: -88, maxX: 92, minZ: 52, maxZ: 215, priority: 6 },
  { id: 'long_beach', name: 'Long Beach', minX: 92, maxX: 255, minZ: 56, maxZ: 238, priority: 7 },
];

export function isPointInPolygon(
  x: number,
  z: number,
  poly: readonly [number, number][],
): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect =
      zi > z !== zj > z &&
      x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isInsideIslandCoast(x: number, z: number): boolean {
  // Include Del Perro / Santa Monica pier corridor extending to -355
  if (x <= -195 && x >= -356 && Math.abs(z) <= 18) return true;
  return isPointInPolygon(x, z, ISLAND_COAST_POLYGON);
}

export function getMapDistrictName(x: number, z: number): string {
  if (x < -206 && Math.abs(z) < 20) return 'Santa Monica Pier';

  let best: MapRegionZone | null = null;
  for (let i = 0; i < MAP_REGIONS.length; i++) {
    const r = MAP_REGIONS[i];
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      if (!best || r.priority > best.priority) {
        best = r;
      }
    }
  }
  if (best) return best.name;
  return z < -180 ? 'San Jacinto Backcountry' : 'LA Metro Basin';
}
