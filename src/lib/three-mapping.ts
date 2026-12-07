import type { FurnitureCatalogItem, FurnitureInstance, RoomDesign, WallInstance, WallOpening } from './types';

export const CM_TO_M = 1 / 100;
export const DEFAULT_MODEL_URLS: Record<string, string> = {
  sofa_2seat: '/models/sofa_2seat.glb',
  armchair: '/models/armchair.glb',
  table_round: '/models/table_round.glb',
  bed_queen: '/models/bed_queen.glb',
  bookshelf: '/models/bookshelf.glb',
  floor_lamp: '/models/floor_lamp.glb',
};

export const FURNITURE_HEIGHT_METERS: Record<string, number> = {
  sofa_2seat: 0.82,
  armchair: 0.9,
  table_round: 0.74,
  bed_queen: 0.55,
  bookshelf: 2,
  floor_lamp: 1.65,
  sofa_3seat: 0.82,
  side_table: 0.55,
  tv_stand: 0.7,
  rug: 0.02,
  fridge: 1.8,
  stove: 0.9,
  kitchen_sink: 0.9,
  kitchen_cabinet: 0.9,
  kitchen_cabinet_upper: 0.7,
  bathroom_sink: 0.85,
  toilet: 0.8,
  bathtub: 0.55,
  shower: 2,
  bathroom_cabinet: 0.85,
  bed_single: 0.5,
  nightstand: 0.55,
  gaming_desk: 0.74,
  gaming_chair: 1.15,
  monitor: 0.5,
  keyboard: 0.05,
  mouse: 0.04,
  speaker: 0.4,
  potted_plant: 0.8,
  table_lamp: 0.55,
  coat_rack: 1.7,
  storage_box: 0.45,
};

/** Surface items that can support other furniture on top */
export const SURFACE_TYPES = new Set([
  'table_round',
  'gaming_desk',
  'side_table',
  'nightstand',
  'tv_stand',
  'kitchen_cabinet',
  'bathroom_cabinet',
  'bed_single',
  'bed_queen',
  'storage_box',
]);

/** Canvas cm (x right, y down) to scene metres (x right, z forward). */
export function furnitureToScene(item: FurnitureInstance) {
  return {
    x: item.x * CM_TO_M,
    y: (item.elevation ?? 0) * CM_TO_M,
    z: item.y * CM_TO_M,
    rotationY: (-item.rotation * Math.PI) / 180,
  };
}

export function wallToScene(wall: WallInstance) {
  return {
    x: wall.x * CM_TO_M,
    y: 0,
    z: wall.y * CM_TO_M,
    rotationY: (-wall.rotation * Math.PI) / 180,
  };
}

export function wallFootprint(wall: WallInstance) {
  return {
    length: wall.length * CM_TO_M,
    thickness: (wall.thickness ?? 12) * CM_TO_M,
    height: (wall.height ?? 280) * CM_TO_M,
  };
}

export function roomPointToScene([x, y]: [number, number]) {
  return { x: x * CM_TO_M, z: y * CM_TO_M };
}

/** Canonical wall-opening dimensions in metres, derived from RoomDesign cm values. */
export function wallOpeningFootprint(opening: WallOpening, wall: WallInstance) {
  return {
    offset: opening.offset * CM_TO_M,
    width: opening.width * CM_TO_M,
    height: opening.height * CM_TO_M,
    elevation: (opening.elevation ?? (opening.type === 'window' ? 90 : 0)) * CM_TO_M,
    thickness: (wall.thickness ?? 12) * CM_TO_M,
  };
}

/**
 * The canonical furniture footprint in RoomDesign units (centimetres).
 * Both the Konva editor and the Three scene consume this so a catalog item
 * cannot silently acquire different 2D and 3D proportions.
 */
export function furnitureDimensionsCm(
  item: FurnitureInstance,
  catalogItem?: FurnitureCatalogItem
) {
  return {
    width: (catalogItem?.default_width_cm ?? 80) * item.scale,
    depth: (catalogItem?.default_depth_cm ?? 60) * item.scale,
  };
}

export function furnitureFootprint(item: FurnitureInstance, catalogItem?: FurnitureCatalogItem) {
  const dimensions = furnitureDimensionsCm(item, catalogItem);
  return {
    width: dimensions.width * CM_TO_M,
    depth: dimensions.depth * CM_TO_M,
    height: (FURNITURE_HEIGHT_METERS[item.type] ?? 0.8) * item.scale,
  };
}

export function roomBounds(design: RoomDesign) {
  const points = design.room.points.map(roomPointToScene);
  return {
    minX: Math.min(...points.map((p) => p.x)),
    maxX: Math.max(...points.map((p) => p.x)),
    minZ: Math.min(...points.map((p) => p.z)),
    maxZ: Math.max(...points.map((p) => p.z)),
  };
}

/**
 * Calculates elevation in meters for a furniture item based on layer order and 2D overlap with supporting surfaces.
 */
export function calculateFurnitureElevation(
  item: FurnitureInstance,
  allItems: FurnitureInstance[],
  catalogByType: Map<string, FurnitureCatalogItem>
): number {
  if (item.elevation !== undefined && item.elevation > 0) {
    return item.elevation * CM_TO_M;
  }

  const currentIndex = allItems.findIndex((i) => i.id === item.id);
  if (currentIndex <= 0) return 0;

  const itemCatalog = catalogByType.get(item.type);
  const itemWidthCm = (itemCatalog?.default_width_cm ?? 80) * item.scale;
  const itemDepthCm = (itemCatalog?.default_depth_cm ?? 60) * item.scale;

  // Calculate center of item in room coordinate system (taking rotation into account)
  const radB = (item.rotation * Math.PI) / 180;
  const itemCenterX = item.x + (itemWidthCm / 2) * Math.cos(radB) - (itemDepthCm / 2) * Math.sin(radB);
  const itemCenterY = item.y + (itemWidthCm / 2) * Math.sin(radB) + (itemDepthCm / 2) * Math.cos(radB);

  // Only consider items below this item in the layer order
  const lowerItems = allItems.slice(0, currentIndex);
  let maxSurfaceElevation = 0;

  for (const surface of lowerItems) {
    const surfaceCatalog = catalogByType.get(surface.type);
    const surfaceHeight = (FURNITURE_HEIGHT_METERS[surface.type] ?? 0.74) * surface.scale;
    const surfaceWidthCm = (surfaceCatalog?.default_width_cm ?? 80) * surface.scale;
    const surfaceDepthCm = (surfaceCatalog?.default_depth_cm ?? 60) * surface.scale;

    // Transform item center into surface's local coordinate system
    const dx = itemCenterX - surface.x;
    const dy = itemCenterY - surface.y;
    const radA = (-surface.rotation * Math.PI) / 180;
    const localX = dx * Math.cos(radA) - dy * Math.sin(radA);
    const localY = dx * Math.sin(radA) + dy * Math.cos(radA);

    // Check if the center of item is within the surface's bounding box
    const margin = 10; // 10cm tolerance
    if (
      localX >= -margin &&
      localX <= surfaceWidthCm + margin &&
      localY >= -margin &&
      localY <= surfaceDepthCm + margin
    ) {
      if (SURFACE_TYPES.has(surface.type) || surfaceHeight > 0.3) {
        maxSurfaceElevation = Math.max(maxSurfaceElevation, surfaceHeight);
      }
    }
  }

  return maxSurfaceElevation;
}
