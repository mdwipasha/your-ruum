import type { FurnitureCatalogItem, FurnitureInstance, RoomDesign } from './types';
import { furnitureDimensionsCm } from './three-mapping';

export interface GuideLine {
  orientation: 'vertical' | 'horizontal';
  position: number; // coordinate in cm (x or y)
  start: number; // start coordinate
  end: number; // end coordinate
  type: 'center' | 'edge' | 'wall' | 'room_bound';
}

export interface SnapResult {
  x: number;
  y: number;
  guides: GuideLine[];
}

export interface DistanceDimension {
  start: [number, number];
  end: [number, number];
  value: number; // in cm
  label: string;
  orientation: 'horizontal' | 'vertical';
}

/**
 * Formats a measurement in cm according to chosen display unit ('m' or 'cm').
 */
export function formatDimension(cm: number, unit: 'm' | 'cm' = 'm'): string {
  if (unit === 'm') {
    const meters = cm / 100;
    return `${meters.toFixed(2)} m`;
  }
  return `${Math.round(cm)} cm`;
}

/**
 * Generate polygon points for standard architectural room shapes.
 */
export function generateRoomPolygon(
  shape: 'rectangle' | 'l_shape' | 't_shape' | 'u_shape' | 'custom',
  width: number,
  depth: number
): [number, number][] {
  const w = Math.max(100, width);
  const d = Math.max(100, depth);

  switch (shape) {
    case 'l_shape':
      return [
        [0, 0],
        [w, 0],
        [w, Math.round(d * 0.55)],
        [Math.round(w * 0.55), Math.round(d * 0.55)],
        [Math.round(w * 0.55), d],
        [0, d],
      ];
    case 't_shape': {
      const cutW = Math.round(w * 0.28);
      const cutD = Math.round(d * 0.45);
      return [
        [0, 0],
        [w, 0],
        [w, cutD],
        [w - cutW, cutD],
        [w - cutW, d],
        [cutW, d],
        [cutW, cutD],
        [0, cutD],
      ];
    }
    case 'u_shape': {
      const armW = Math.round(w * 0.32);
      const cutD = Math.round(d * 0.55);
      return [
        [0, 0],
        [w, 0],
        [w, d],
        [w - armW, d],
        [w - armW, d - cutD],
        [armW, d - cutD],
        [armW, d],
        [0, d],
      ];
    }
    case 'rectangle':
    default:
      return [
        [0, 0],
        [w, 0],
        [w, d],
        [0, d],
      ];
  }
}

/**
 * Calculates smart guides and snapped position when dragging an object in the room.
 */
/* Superseded snapping implementation retained here briefly for migration context.
function legacyCalculateSmartGuides(
  target: { x: number; y: number; width: number; height: number; id: string },
  design: RoomDesign,
  catalogByType: Map<string, FurnitureCatalogItem>,
  tolerance = 12 // snap threshold in cm
): SnapResult {
  const guides: GuideLine[] = [];
  let snappedX = target.x;
  let snappedY = target.y;

  const roomMaxX = Math.max(...design.room.points.map((p) => p[0]), 600);
  const roomMaxY = Math.max(...design.room.points.map((p) => p[1]), 420);

  const targetCenterX = target.x + target.width / 2;
  const targetCenterY = target.y + target.height / 2;
  const targetRight = target.x + target.width;
  const targetBottom = target.y + target.height;

  // 1. Room Center alignment
  const roomCenterX = roomMaxX / 2;
  const roomCenterY = roomMaxY / 2;

  if (Math.abs(targetCenterX - roomCenterX) < tolerance) {
    snappedX = roomCenterX - target.width / 2;
    guides.push({
      orientation: 'vertical',
      position: roomCenterX,
      start: 0,
      end: roomMaxY,
      type: 'center',
      label: 'ROOM CENTER',
    });
  }

  if (Math.abs(targetCenterY - roomCenterY) < tolerance) {
    snappedY = roomCenterY - target.height / 2;
    guides.push({
      orientation: 'horizontal',
      position: roomCenterY,
      start: 0,
      end: roomMaxX,
      type: 'center',
      label: 'ROOM CENTER',
    });
  }

  // 2. Room Boundary Snapping (North, South, East, West walls)
  if (Math.abs(target.x) < tolerance) {
    snappedX = 0;
    guides.push({
      orientation: 'vertical',
      position: 0,
      start: 0,
      end: roomMaxY,
      type: 'room_bound',
      label: 'WEST WALL',
    });
  } else if (Math.abs(targetRight - roomMaxX) < tolerance) {
    snappedX = roomMaxX - target.width;
    guides.push({
      orientation: 'vertical',
      position: roomMaxX,
      start: 0,
      end: roomMaxY,
      type: 'room_bound',
      label: 'EAST WALL',
    });
  }

  if (Math.abs(target.y) < tolerance) {
    snappedY = 0;
    guides.push({
      orientation: 'horizontal',
      position: 0,
      start: 0,
      end: roomMaxX,
      type: 'room_bound',
      label: 'NORTH WALL',
    });
  } else if (Math.abs(targetBottom - roomMaxY) < tolerance) {
    snappedY = roomMaxY - target.height;
    guides.push({
      orientation: 'horizontal',
      position: roomMaxY,
      start: 0,
      end: roomMaxX,
      type: 'room_bound',
      label: 'SOUTH WALL',
    });
  }

  // 3. Other Furniture Edge & Center Alignment
  for (const other of design.furniture) {
    if (other.id === target.id) continue;
    const cat = catalogByType.get(other.type);
    const otherWidth = (cat?.default_width_cm ?? 80) * other.scale;
    const otherHeight = (cat?.default_depth_cm ?? 60) * other.scale;
    const otherCenterX = other.x + otherWidth / 2;
    const otherCenterY = other.y + otherHeight / 2;
    const otherRight = other.x + otherWidth;
    const otherBottom = other.y + otherHeight;

    // Center X to Center X
    if (Math.abs(targetCenterX - otherCenterX) < tolerance) {
      snappedX = otherCenterX - target.width / 2;
      guides.push({
        orientation: 'vertical',
        position: otherCenterX,
        start: Math.min(target.y, other.y),
        end: Math.max(targetBottom, otherBottom),
        type: 'center',
        label: 'ALIGN CENTER',
      });
    }

    // Edge alignment X (Left-to-Left, Right-to-Right, Left-to-Right)
    if (Math.abs(target.x - other.x) < tolerance) {
      snappedX = other.x;
      guides.push({
        orientation: 'vertical',
        position: other.x,
        start: Math.min(target.y, other.y),
        end: Math.max(targetBottom, otherBottom),
        type: 'edge',
        label: 'ALIGN LEFT',
      });
    } else if (Math.abs(targetRight - otherRight) < tolerance) {
      snappedX = otherRight - target.width;
      guides.push({
        orientation: 'vertical',
        position: otherRight,
        start: Math.min(target.y, other.y),
        end: Math.max(targetBottom, otherBottom),
        type: 'edge',
        label: 'ALIGN RIGHT',
      });
    }

    // Center Y to Center Y
    if (Math.abs(targetCenterY - otherCenterY) < tolerance) {
      snappedY = otherCenterY - target.height / 2;
      guides.push({
        orientation: 'horizontal',
        position: otherCenterY,
        start: Math.min(target.x, other.x),
        end: Math.max(targetRight, otherRight),
        type: 'center',
        label: 'ALIGN CENTER',
      });
    }

    // Edge alignment Y (Top-to-Top, Bottom-to-Bottom)
    if (Math.abs(target.y - other.y) < tolerance) {
      snappedY = other.y;
      guides.push({
        orientation: 'horizontal',
        position: other.y,
        start: Math.min(target.x, other.x),
        end: Math.max(targetRight, otherRight),
        type: 'edge',
        label: 'ALIGN TOP',
      });
    } else if (Math.abs(targetBottom - otherBottom) < tolerance) {
      snappedY = otherBottom - target.height;
      guides.push({
        orientation: 'horizontal',
        position: otherBottom,
        start: Math.min(target.x, other.x),
        end: Math.max(targetRight, otherRight),
        type: 'edge',
        label: 'ALIGN BOTTOM',
      });
    }
  }

  // 4. Partition Walls alignment & snapping
  for (const wall of design.walls ?? []) {
    if (wall.id === target.id) continue;
    const isHorizontal = wall.rotation % 180 === 0;
    const wallLength = wall.length;
    const wallThickness = wall.thickness ?? 12;

    const wallX2 = isHorizontal ? wall.x + wallLength : wall.x + wallThickness;
    const wallY2 = isHorizontal ? wall.y + wallThickness : wall.y + wallLength;

    if (isHorizontal) {
      if (Math.abs(target.y - wallY2) < tolerance) {
        snappedY = wallY2;
        guides.push({
          orientation: 'horizontal',
          position: wallY2,
          start: Math.min(target.x, wall.x),
          end: Math.max(targetRight, wallX2),
          type: 'wall',
          label: 'WALL SNAP',
        });
      } else if (Math.abs(targetBottom - wall.y) < tolerance) {
        snappedY = wall.y - target.height;
        guides.push({
          orientation: 'horizontal',
          position: wall.y,
          start: Math.min(target.x, wall.x),
          end: Math.max(targetRight, wallX2),
          type: 'wall',
          label: 'WALL SNAP',
        });
      }
    }
  }

  return { x: snappedX, y: snappedY, guides };
}
*/

type DraggableBounds = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  centerX: number;
  centerY: number;
};

function rotatedBounds(
  x: number,
  y: number,
  width: number,
  height: number,
  rotation = 0
): DraggableBounds {
  const radians = (rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const corners: [number, number][] = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ].map(([localX, localY]) => [
    x + localX * cos - localY * sin,
    y + localX * sin + localY * cos,
  ]);
  const xs = corners.map(([pointX]) => pointX);
  const ys = corners.map(([, pointY]) => pointY);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  return { minX, maxX, minY, maxY, centerX: (minX + maxX) / 2, centerY: (minY + maxY) / 2 };
}

/**
 * Finds the closest horizontal and vertical alignment target for a dragged
 * object. Guides are intentionally visual-only: no labels or measurement
 * callouts are created while dragging.
 */
export function calculateSmartGuides(
  target: { x: number; y: number; width: number; height: number; id: string; rotation?: number },
  design: RoomDesign,
  catalogByType: Map<string, FurnitureCatalogItem>,
  tolerance = 12
): SnapResult {
  const roomXs = design.room.points.map(([x]) => x);
  const roomYs = design.room.points.map(([, y]) => y);
  const minRoomX = Math.min(...roomXs);
  const maxRoomX = Math.max(...roomXs);
  const minRoomY = Math.min(...roomYs);
  const maxRoomY = Math.max(...roomYs);
  const targetBounds = rotatedBounds(target.x, target.y, target.width, target.height, target.rotation);
  const guides: GuideLine[] = [];

  type AxisCandidate = { distance: number; delta: number; position: number; type: GuideLine['type'] };
  let bestX: AxisCandidate | undefined;
  let bestY: AxisCandidate | undefined;
  const consider = (
    axis: 'x' | 'y',
    targetValue: number,
    referenceValue: number,
    type: GuideLine['type']
  ) => {
    const distance = Math.abs(referenceValue - targetValue);
    if (distance > tolerance) return;
    const candidate = { distance, delta: referenceValue - targetValue, position: referenceValue, type };
    if (axis === 'x') {
      if (!bestX || candidate.distance < bestX.distance) bestX = candidate;
    } else if (!bestY || candidate.distance < bestY.distance) {
      bestY = candidate;
    }
  };

  const alignAgainst = (bounds: DraggableBounds, type: GuideLine['type']) => {
    const targetXAnchors = [targetBounds.minX, targetBounds.centerX, targetBounds.maxX];
    const referenceXAnchors = [bounds.minX, bounds.centerX, bounds.maxX];
    const targetYAnchors = [targetBounds.minY, targetBounds.centerY, targetBounds.maxY];
    const referenceYAnchors = [bounds.minY, bounds.centerY, bounds.maxY];
    for (const targetAnchor of targetXAnchors) {
      for (const referenceAnchor of referenceXAnchors) consider('x', targetAnchor, referenceAnchor, type);
    }
    for (const targetAnchor of targetYAnchors) {
      for (const referenceAnchor of referenceYAnchors) consider('y', targetAnchor, referenceAnchor, type);
    }
  };

  // Outer room edges and centre provide wall, edge, and centre snapping.
  alignAgainst(
    {
      minX: minRoomX,
      maxX: maxRoomX,
      minY: minRoomY,
      maxY: maxRoomY,
      centerX: (minRoomX + maxRoomX) / 2,
      centerY: (minRoomY + maxRoomY) / 2,
    },
    'room_bound'
  );

  for (const other of design.furniture) {
    if (other.id === target.id) continue;
    const dimensions = furnitureDimensionsCm(other, catalogByType.get(other.type));
    alignAgainst(rotatedBounds(other.x, other.y, dimensions.width, dimensions.depth, other.rotation), 'edge');
  }

  for (const wall of design.walls ?? []) {
    if (wall.id === target.id) continue;
    alignAgainst(
      rotatedBounds(wall.x, wall.y, wall.length, wall.thickness ?? 12, wall.rotation),
      'wall'
    );
  }

  if (bestX) {
    guides.push({
      orientation: 'vertical',
      position: bestX.position,
      start: minRoomY,
      end: maxRoomY,
      type: bestX.type,
    });
  }
  if (bestY) {
    guides.push({
      orientation: 'horizontal',
      position: bestY.position,
      start: minRoomX,
      end: maxRoomX,
      type: bestY.type,
    });
  }

  return {
    x: target.x + (bestX?.delta ?? 0),
    y: target.y + (bestY?.delta ?? 0),
    guides,
  };
}

/**
 * Computes live distance dimensions from a selected item to surrounding walls.
 */
export function calculateObjectDistances(
  item: FurnitureInstance,
  catalogItem: FurnitureCatalogItem | undefined,
  design: RoomDesign,
  unit: 'm' | 'cm' = 'm'
): DistanceDimension[] {
  const dimensions: DistanceDimension[] = [];
  const roomMaxX = Math.max(...design.room.points.map((p) => p[0]), 600);
  const roomMaxY = Math.max(...design.room.points.map((p) => p[1]), 420);

  const itemWidth = (catalogItem?.default_width_cm ?? 80) * item.scale;
  const itemDepth = (catalogItem?.default_depth_cm ?? 60) * item.scale;
  const right = item.x + itemWidth;
  const bottom = item.y + itemDepth;
  const centerX = item.x + itemWidth / 2;
  const centerY = item.y + itemDepth / 2;

  // Distance to North (Top) Wall
  if (item.y > 5) {
    dimensions.push({
      start: [centerX, 0],
      end: [centerX, item.y],
      value: item.y,
      label: formatDimension(item.y, unit),
      orientation: 'vertical',
    });
  }

  // Distance to West (Left) Wall
  if (item.x > 5) {
    dimensions.push({
      start: [0, centerY],
      end: [item.x, centerY],
      value: item.x,
      label: formatDimension(item.x, unit),
      orientation: 'horizontal',
    });
  }

  // Distance to East (Right) Wall
  const distEast = roomMaxX - right;
  if (distEast > 5) {
    dimensions.push({
      start: [right, centerY],
      end: [roomMaxX, centerY],
      value: distEast,
      label: formatDimension(distEast, unit),
      orientation: 'horizontal',
    });
  }

  // Distance to South (Bottom) Wall
  const distSouth = roomMaxY - bottom;
  if (distSouth > 5) {
    dimensions.push({
      start: [centerX, bottom],
      end: [centerX, roomMaxY],
      value: distSouth,
      label: formatDimension(distSouth, unit),
      orientation: 'vertical',
    });
  }

  return dimensions;
}
