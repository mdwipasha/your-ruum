import type { FurnitureCatalogItem, FurnitureInstance, RoomDesign } from './types';

export const CM_TO_M = 1 / 100;
export const DEFAULT_MODEL_URLS: Record<string, string> = {
  sofa_2seat: '/models/sofa_2seat.glb', armchair: '/models/armchair.glb', table_round: '/models/table_round.glb', bed_queen: '/models/bed_queen.glb', bookshelf: '/models/bookshelf.glb', floor_lamp: '/models/floor_lamp.glb',
};
export const FURNITURE_HEIGHT_METERS: Record<string, number> = { sofa_2seat: 0.82, armchair: 0.9, table_round: 0.74, bed_queen: 0.55, bookshelf: 2, floor_lamp: 1.65 };

/** Canvas cm (x right, y down) to scene metres (x right, z forward). */
export function furnitureToScene(item: FurnitureInstance) { return { x: item.x * CM_TO_M, y: 0, z: item.y * CM_TO_M, rotationY: -item.rotation * Math.PI / 180 }; }
export function roomPointToScene([x, y]: [number, number]) { return { x: x * CM_TO_M, z: y * CM_TO_M }; }
export function furnitureFootprint(item: FurnitureInstance, catalogItem?: FurnitureCatalogItem) { return { width: (catalogItem?.default_width_cm ?? 80) * CM_TO_M * item.scale, depth: (catalogItem?.default_depth_cm ?? 60) * CM_TO_M * item.scale, height: (FURNITURE_HEIGHT_METERS[item.type] ?? 0.8) * item.scale }; }
export function roomBounds(design: RoomDesign) { const points = design.room.points.map(roomPointToScene); return { minX: Math.min(...points.map((p) => p.x)), maxX: Math.max(...points.map((p) => p.x)), minZ: Math.min(...points.map((p) => p.z)), maxZ: Math.max(...points.map((p) => p.z)) }; }
