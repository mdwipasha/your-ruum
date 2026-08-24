import { useEffect, useMemo, useRef, useState } from 'react';
import type Konva from 'konva';
import { Arrow, Circle, Group, Layer, Line, Rect, Stage, Text, Transformer } from 'react-konva';
import type { FurnitureCatalogItem, FurnitureInstance, RoomDesign, WallInstance } from '../lib/types';
import {
  calculateObjectDistances,
  calculateSmartGuides,
  formatDimension,
  type DistanceDimension,
  type GuideLine,
} from '../lib/measurements';

const ORIGIN = 60;
const GRID = 10;

interface Props {
  design: RoomDesign;
  catalog: FurnitureCatalogItem[];
  selectedId?: string | null;
  selectedWallId?: string | null;
  editable?: boolean;
  unit?: 'm' | 'cm';
  onSelect?: (id: string | null) => void;
  onSelectWall?: (id: string | null) => void;
  onChangeItem?: (id: string, patch: Partial<FurnitureInstance>) => void;
  onChangeWall?: (id: string, patch: Partial<WallInstance>) => void;
  stageRef?: React.RefObject<Konva.Stage | null>;
}

export default function RoomCanvas({
  design,
  catalog,
  selectedId,
  selectedWallId,
  editable = false,
  unit = 'm',
  onSelect,
  onSelectWall,
  onChangeItem,
  onChangeWall,
  stageRef,
}: Props) {
  const furnitureTransformerRef = useRef<Konva.Transformer>(null);
  const wallTransformerRef = useRef<Konva.Transformer>(null);
  const selectedFurnitureRef = useRef<Konva.Group>(null);
  const selectedWallRef = useRef<Konva.Group>(null);

  const [activeGuides, setActiveGuides] = useState<GuideLine[]>([]);

  const catalogByType = useMemo(
    () => new Map(catalog.map((item) => [item.type, item])),
    [catalog]
  );

  useEffect(() => {
    if (editable && furnitureTransformerRef.current) {
      furnitureTransformerRef.current.nodes(selectedFurnitureRef.current ? [selectedFurnitureRef.current] : []);
      furnitureTransformerRef.current.getLayer()?.batchDraw();
    }
  }, [selectedId, editable, design.furniture]);

  useEffect(() => {
    if (editable && wallTransformerRef.current) {
      wallTransformerRef.current.nodes(selectedWallRef.current ? [selectedWallRef.current] : []);
      wallTransformerRef.current.getLayer()?.batchDraw();
    }
  }, [selectedWallId, editable, design.walls]);

  const points = design.room.points.flatMap(([x, y]) => [ORIGIN + x, ORIGIN + y]);

  // Dynamic canvas workspace dimensions
  const roomMaxX = Math.max(...design.room.points.map((p) => p[0]), 600);
  const roomMaxY = Math.max(...design.room.points.map((p) => p[1]), 420);
  const stageWidth = Math.max(1400, roomMaxX + ORIGIN * 2 + 400);
  const stageHeight = Math.max(1000, roomMaxY + ORIGIN * 2 + 400);

  const numCols = Math.ceil(stageWidth / GRID);
  const numRows = Math.ceil(stageHeight / GRID);

  const itemSize = (item: FurnitureInstance) => {
    const product = catalogByType.get(item.type);
    return {
      width: (product?.default_width_cm ?? 80) * item.scale,
      depth: (product?.default_depth_cm ?? 60) * item.scale,
      color: item.color ?? product?.color ?? '#8c8178',
      label: product?.label ?? item.type,
    };
  };

  const selectedItem = useMemo(
    () => design.furniture.find((i) => i.id === selectedId),
    [design.furniture, selectedId]
  );

  // Compute live distance dimension callouts
  const liveDimensions: DistanceDimension[] = useMemo(() => {
    if (!selectedItem) return [];
    const cat = catalogByType.get(selectedItem.type);
    return calculateObjectDistances(selectedItem, cat, design, unit);
  }, [selectedItem, catalogByType, design, unit]);

  const handleStageClick = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (editable && e.target === e.target.getStage()) {
      onSelect?.(null);
      onSelectWall?.(null);
      setActiveGuides([]);
    }
  };

  return (
    <div
      className="relative flex-1 h-full min-h-[500px] sm:min-h-[640px] overflow-auto bg-[#ede6db] touch-pan-x touch-pan-y"
      style={{
        backgroundImage: 'radial-gradient(#d3c9b9 1.2px, transparent 1.2px)',
        backgroundSize: '20px 20px',
      }}
    >
      <Stage
        ref={stageRef}
        width={stageWidth}
        height={stageHeight}
        style={{ display: 'block' }}
        className="bg-transparent"
        onMouseDown={handleStageClick}
        onTouchStart={handleStageClick}
      >
        {/* Layer 0: Background Grid, Room Floor & Outer Dimensions */}
        <Layer listening={false}>
          <Rect x={0} y={0} width={stageWidth} height={stageHeight} fill="#f9f6ef" />

          {/* Grid lines spanning the entire workspace */}
          {Array.from({ length: numCols }, (_, i) => (
            <Line
              key={`v${i}`}
              points={[i * GRID, 0, i * GRID, stageHeight]}
              stroke="#e4ded3"
              strokeWidth={i % 5 === 0 ? 0.85 : 0.35}
            />
          ))}
          {Array.from({ length: numRows }, (_, i) => (
            <Line
              key={`h${i}`}
              points={[0, i * GRID, stageWidth, i * GRID]}
              stroke="#e4ded3"
              strokeWidth={i % 5 === 0 ? 0.85 : 0.35}
            />
          ))}

          {/* Main Ruum Floor & Walls */}
          <Line
            points={points}
            closed
            fill={design.room.floorColor}
            stroke={design.room.wallColor}
            strokeWidth={14}
            lineJoin="round"
            shadowColor="#2b2621"
            shadowBlur={14}
            shadowOpacity={0.14}
            shadowOffset={{ x: 3, y: 3 }}
          />

          {/* Real-World Outer Room Dimension Callouts */}
          {/* Top Wall Dimension */}
          <Group x={ORIGIN} y={ORIGIN - 24}>
            <Line points={[0, 10, roomMaxX, 10]} stroke="#8f877d" strokeWidth={1.5} />
            <Line points={[0, 4, 0, 16]} stroke="#8f877d" strokeWidth={1.5} />
            <Line points={[roomMaxX, 4, roomMaxX, 16]} stroke="#8f877d" strokeWidth={1.5} />
            <Rect
              x={roomMaxX / 2 - 32}
              y={0}
              width={64}
              height={18}
              fill="#ffffff"
              cornerRadius={4}
              stroke="#ded7cc"
              strokeWidth={1}
            />
            <Text
              x={roomMaxX / 2 - 32}
              y={4}
              width={64}
              text={formatDimension(roomMaxX, unit)}
              align="center"
              fontSize={10}
              fontStyle="bold"
              fill="#3a3530"
            />
          </Group>

          {/* Left Wall Dimension */}
          <Group x={ORIGIN - 24} y={ORIGIN}>
            <Line points={[10, 0, 10, roomMaxY]} stroke="#8f877d" strokeWidth={1.5} />
            <Line points={[4, 0, 16, 0]} stroke="#8f877d" strokeWidth={1.5} />
            <Line points={[4, roomMaxY, 16, roomMaxY]} stroke="#8f877d" strokeWidth={1.5} />
            <Rect
              x={0}
              y={roomMaxY / 2 - 10}
              width={64}
              height={18}
              fill="#ffffff"
              cornerRadius={4}
              stroke="#ded7cc"
              strokeWidth={1}
              rotation={-90}
            />
            <Text
              x={0}
              y={roomMaxY / 2 - 6}
              width={64}
              text={formatDimension(roomMaxY, unit)}
              align="center"
              fontSize={10}
              fontStyle="bold"
              fill="#3a3530"
              rotation={-90}
            />
          </Group>
        </Layer>

        {/* Layer 1: Partition Walls */}
        <Layer>
          {(design.walls ?? []).map((wall) => {
            const isSelected = wall.id === selectedWallId;
            const thickness = wall.thickness ?? 12;
            const wallLength = wall.length;
            const wallColor = wall.color ?? design.room.wallColor;

            return (
              <Group
                key={wall.id}
                ref={isSelected ? selectedWallRef : undefined}
                x={ORIGIN + wall.x}
                y={ORIGIN + wall.y}
                rotation={wall.rotation}
                draggable={editable}
                onClick={() => {
                  onSelect?.(null);
                  onSelectWall?.(wall.id);
                }}
                onTap={() => {
                  onSelect?.(null);
                  onSelectWall?.(wall.id);
                }}
                onDragMove={(e) => {
                  if (!editable) return;
                  const node = e.target;
                  const currentX = node.x() - ORIGIN;
                  const currentY = node.y() - ORIGIN;
                  const snap = calculateSmartGuides(
                    {
                      id: wall.id,
                      x: currentX,
                      y: currentY,
                      width: wallLength,
                      height: thickness,
                    },
                    design,
                    catalogByType
                  );
                  setActiveGuides(snap.guides);
                }}
                onDragEnd={(e) => {
                  const node = e.target;
                  const currentX = node.x() - ORIGIN;
                  const currentY = node.y() - ORIGIN;
                  const snap = calculateSmartGuides(
                    {
                      id: wall.id,
                      x: currentX,
                      y: currentY,
                      width: wallLength,
                      height: thickness,
                    },
                    design,
                    catalogByType
                  );
                  setActiveGuides([]);
                  const finalX = Math.round(snap.x / GRID) * GRID;
                  const finalY = Math.round(snap.y / GRID) * GRID;
                  onChangeWall?.(wall.id, { x: finalX, y: finalY });
                }}
                onTransformEnd={(e) => {
                  const node = e.target;
                  const newLength = Math.max(40, Math.round((wall.length * node.scaleX()) / GRID) * GRID);
                  node.scaleX(1);
                  node.scaleY(1);
                  const rot = Math.round(((node.rotation() % 360) + 360) % 360);
                  const newX = Math.round((node.x() - ORIGIN) / GRID) * GRID;
                  const newY = Math.round((node.y() - ORIGIN) / GRID) * GRID;
                  onChangeWall?.(wall.id, {
                    x: newX,
                    y: newY,
                    length: newLength,
                    rotation: Math.round(rot / 15) * 15,
                  });
                }}
              >
                {/* Wall Body */}
                <Rect
                  x={0}
                  y={0}
                  width={wallLength}
                  height={thickness}
                  fill={wallColor}
                  stroke={isSelected ? '#bf684e' : '#312c28'}
                  strokeWidth={isSelected ? 2.5 : 1.2}
                  cornerRadius={2}
                  shadowColor="#2b2621"
                  shadowBlur={isSelected ? 8 : 4}
                  shadowOpacity={0.25}
                />
                {/* Structural Hatch Accent */}
                <Line
                  points={[4, thickness / 2, wallLength - 4, thickness / 2]}
                  stroke="#ffffff"
                  strokeWidth={2}
                  dash={[6, 4]}
                  opacity={0.75}
                  listening={false}
                />
                {/* 1:1 Scale Dimension label */}
                <Text
                  x={0}
                  y={thickness + 3}
                  text={formatDimension(wallLength, unit)}
                  fontSize={10}
                  fontStyle="bold"
                  fill={isSelected ? '#bf684e' : '#6b6359'}
                  listening={false}
                />
              </Group>
            );
          })}

          {editable && selectedWallId && (
            <Transformer
              ref={wallTransformerRef}
              rotateEnabled={true}
              rotateAnchorOffset={26}
              rotateAnchorCursor="grab"
              anchorSize={13}
              anchorCornerRadius={4}
              anchorFill="#ffffff"
              anchorStroke="#bf684e"
              anchorStrokeWidth={2}
              borderStroke="#bf684e"
              borderStrokeWidth={1.5}
              borderDash={[4, 4]}
              enabledAnchors={['middle-left', 'middle-right']}
              boundBoxFunc={(oldBox, newBox) => (newBox.width < 30 ? oldBox : newBox)}
            />
          )}
        </Layer>

        {/* Layer 2: Furniture Items */}
        <Layer>
          {design.furniture.map((item) => {
            const size = itemSize(item);
            const selected = item.id === selectedId;

            return (
              <Group
                key={item.id}
                ref={selected ? selectedFurnitureRef : undefined}
                x={ORIGIN + item.x}
                y={ORIGIN + item.y}
                rotation={item.rotation}
                draggable={editable}
                onClick={() => {
                  onSelectWall?.(null);
                  onSelect?.(item.id);
                }}
                onTap={() => {
                  onSelectWall?.(null);
                  onSelect?.(item.id);
                }}
                onDragMove={(e) => {
                  if (!editable) return;
                  const node = e.target;
                  const currentX = node.x() - ORIGIN;
                  const currentY = node.y() - ORIGIN;
                  const snap = calculateSmartGuides(
                    {
                      id: item.id,
                      x: currentX,
                      y: currentY,
                      width: size.width,
                      height: size.depth,
                    },
                    design,
                    catalogByType
                  );
                  setActiveGuides(snap.guides);
                }}
                onDragEnd={(e) => {
                  const node = e.target;
                  const currentX = node.x() - ORIGIN;
                  const currentY = node.y() - ORIGIN;
                  const snap = calculateSmartGuides(
                    {
                      id: item.id,
                      x: currentX,
                      y: currentY,
                      width: size.width,
                      height: size.depth,
                    },
                    design,
                    catalogByType
                  );
                  setActiveGuides([]);
                  const finalX = Math.round(snap.x / GRID) * GRID;
                  const finalY = Math.round(snap.y / GRID) * GRID;
                  onChangeItem?.(item.id, { x: finalX, y: finalY });
                }}
                onTransformEnd={(e) => {
                  const node = e.target;
                  const nextScale = Math.max(0.25, Math.min(3, item.scale * node.scaleX()));
                  node.scaleX(1);
                  node.scaleY(1);
                  const rot = Math.round(((node.rotation() % 360) + 360) % 360);
                  const newX = Math.round((node.x() - ORIGIN) / GRID) * GRID;
                  const newY = Math.round((node.y() - ORIGIN) / GRID) * GRID;
                  onChangeItem?.(item.id, {
                    x: newX,
                    y: newY,
                    scale: nextScale,
                    rotation: Math.round(rot / 15) * 15,
                  });
                }}
              >
                <Rect
                  width={size.width}
                  height={size.depth}
                  fill={size.color}
                  cornerRadius={6}
                  stroke={selected ? '#bf684e' : '#312c28'}
                  strokeWidth={selected ? 2.5 : 1}
                  shadowColor="#312c28"
                  shadowBlur={selected ? 10 : 3}
                  shadowOpacity={selected ? 0.35 : 0.18}
                />
                <Text
                  text={size.label}
                  width={size.width}
                  height={size.depth}
                  align="center"
                  verticalAlign="middle"
                  fontSize={Math.max(9, Math.min(13, 11 * item.scale))}
                  fontStyle="bold"
                  fill="#ffffff"
                  listening={false}
                />
                {/* 1:1 Scale Dimension Badge at top */}
                <Text
                  x={0}
                  y={size.depth + 3}
                  text={`${formatDimension(size.width, unit)} × ${formatDimension(size.depth, unit)}`}
                  fontSize={9}
                  fontStyle="bold"
                  fill={selected ? '#bf684e' : '#736b61'}
                  listening={false}
                />
                {/* Layer order indicator badge */}
                <Circle x={7} y={7} radius={3} fill="#ffffff" opacity={0.85} listening={false} />
              </Group>
            );
          })}

          {editable && selectedId && (
            <Transformer
              ref={furnitureTransformerRef}
              rotateEnabled={true}
              rotateAnchorOffset={28}
              rotateAnchorCursor="grab"
              anchorSize={13}
              anchorCornerRadius={5}
              anchorFill="#ffffff"
              anchorStroke="#bf684e"
              anchorStrokeWidth={2}
              borderStroke="#bf684e"
              borderStrokeWidth={1.5}
              borderDash={[4, 4]}
              enabledAnchors={['top-left', 'top-right', 'bottom-left', 'bottom-right']}
              boundBoxFunc={(oldBox, newBox) =>
                newBox.width < 25 || newBox.height < 25 ? oldBox : newBox
              }
            />
          )}
        </Layer>

        {/* Layer 3: Smart Alignment Guides & Distance Dimension Annotations */}
        <Layer listening={false}>
          {/* Active Smart Snapping Guides */}
          {activeGuides.map((guide, idx) => {
            const isVert = guide.orientation === 'vertical';
            const pts = isVert
              ? [ORIGIN + guide.position, ORIGIN + guide.start, ORIGIN + guide.position, ORIGIN + guide.end]
              : [ORIGIN + guide.start, ORIGIN + guide.position, ORIGIN + guide.end, ORIGIN + guide.position];

            return (
              <Group key={`guide_${idx}`}>
                <Line
                  points={pts}
                  stroke="#bf684e"
                  strokeWidth={1.5}
                  dash={[6, 4]}
                  shadowColor="#bf684e"
                  shadowBlur={4}
                  shadowOpacity={0.6}
                />
                {guide.label && (
                  <Group
                    x={isVert ? ORIGIN + guide.position + 4 : ORIGIN + (guide.start + guide.end) / 2 - 30}
                    y={isVert ? ORIGIN + (guide.start + guide.end) / 2 - 8 : ORIGIN + guide.position + 4}
                  >
                    <Rect
                      width={isVert ? 74 : 70}
                      height={16}
                      fill="#bf684e"
                      cornerRadius={3}
                    />
                    <Text
                      text={guide.label}
                      width={isVert ? 74 : 70}
                      height={16}
                      align="center"
                      verticalAlign="middle"
                      fontSize={8.5}
                      fontStyle="bold"
                      fill="#ffffff"
                    />
                  </Group>
                )}
              </Group>
            );
          })}

          {/* Selected Item Distance Annotations */}
          {liveDimensions.map((dim, idx) => (
            <Group key={`dim_${idx}`}>
              <Arrow
                points={[ORIGIN + dim.start[0], ORIGIN + dim.start[1], ORIGIN + dim.end[0], ORIGIN + dim.end[1]]}
                stroke="#6b7280"
                fill="#6b7280"
                strokeWidth={1.2}
                pointerLength={5}
                pointerWidth={4}
                dash={[3, 3]}
              />
              <Rect
                x={ORIGIN + (dim.start[0] + dim.end[0]) / 2 - 22}
                y={ORIGIN + (dim.start[1] + dim.end[1]) / 2 - 8}
                width={44}
                height={16}
                fill="#ffffff"
                stroke="#d1d5db"
                strokeWidth={1}
                cornerRadius={3}
              />
              <Text
                x={ORIGIN + (dim.start[0] + dim.end[0]) / 2 - 22}
                y={ORIGIN + (dim.start[1] + dim.end[1]) / 2 - 5}
                width={44}
                text={dim.label}
                align="center"
                fontSize={9}
                fontStyle="bold"
                fill="#374151"
              />
            </Group>
          ))}
        </Layer>
      </Stage>
    </div>
  );
}
