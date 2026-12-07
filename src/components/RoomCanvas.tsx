import { useEffect, useMemo, useRef, useState } from 'react';
import type Konva from 'konva';
import { Circle, Group, Layer, Line, Rect, Stage, Text, Transformer } from 'react-konva';
import type { FurnitureCatalogItem, FurnitureInstance, RoomDesign, WallInstance, WallOpening } from '../lib/types';
import { calculateSmartGuides, type GuideLine } from '../lib/measurements';
import { furnitureDimensionsCm } from '../lib/three-mapping';

const ORIGIN = 60;
const GRID = 10;

interface Props {
  design: RoomDesign;
  catalog: FurnitureCatalogItem[];
  selectedId?: string | null;
  selectedWallId?: string | null;
  selectedOpeningId?: string | null;
  editable?: boolean;
  unit?: 'm' | 'cm';
  onSelect?: (id: string | null) => void;
  onSelectWall?: (id: string | null) => void;
  onChangeItem?: (id: string, patch: Partial<FurnitureInstance>) => void;
  onChangeWall?: (id: string, patch: Partial<WallInstance>) => void;
  onSelectOpening?: (wallId: string | null, openingId: string | null) => void;
  onChangeOpening?: (wallId: string, openingId: string, patch: Partial<WallOpening>) => void;
  stageRef?: React.RefObject<Konva.Stage | null>;
}

export default function RoomCanvas({
  design,
  catalog,
  selectedId,
  selectedWallId,
  selectedOpeningId,
  editable = false,
  onSelect,
  onSelectWall,
  onChangeItem,
  onChangeWall,
  onSelectOpening,
  onChangeOpening,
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
  const roomMaxX = Math.max(...design.room.points.map((p) => p[0]));
  const roomMaxY = Math.max(...design.room.points.map((p) => p[1]));
  const stageWidth = Math.max(1400, roomMaxX + ORIGIN * 2 + 400);
  const stageHeight = Math.max(1000, roomMaxY + ORIGIN * 2 + 400);

  const numCols = Math.ceil(stageWidth / GRID);
  const numRows = Math.ceil(stageHeight / GRID);

  const itemSize = (item: FurnitureInstance) => {
    const product = catalogByType.get(item.type);
    const dimensions = furnitureDimensionsCm(item, product);
    return {
      width: dimensions.width,
      depth: dimensions.depth,
      color: item.color ?? product?.color ?? '#8c8178',
      label: product?.label ?? item.type,
    };
  };

  const snapToGrid = (snap: ReturnType<typeof calculateSmartGuides>) => ({
    x: snap.guides.some((guide) => guide.orientation === 'vertical')
      ? snap.x
      : Math.round(snap.x / GRID) * GRID,
    y: snap.guides.some((guide) => guide.orientation === 'horizontal')
      ? snap.y
      : Math.round(snap.y / GRID) * GRID,
  });

  const handleStageClick = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (editable && e.target === e.target.getStage()) {
      onSelect?.(null);
      onSelectWall?.(null);
      onSelectOpening?.(null, null);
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
        {/* Layer 0: Background grid and room shell */}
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
                  onSelectOpening?.(null, null);
                }}
                onTap={() => {
                  onSelect?.(null);
                  onSelectWall?.(wall.id);
                  onSelectOpening?.(null, null);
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
                      rotation: wall.rotation,
                    },
                    design,
                    catalogByType
                  );
                  const next = snapToGrid(snap);
                  node.position({ x: ORIGIN + next.x, y: ORIGIN + next.y });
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
                      rotation: wall.rotation,
                    },
                    design,
                    catalogByType
                  );
                  setActiveGuides([]);
                  const next = snapToGrid(snap);
                  onChangeWall?.(wall.id, { x: next.x, y: next.y });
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
                {(wall.openings ?? []).map((opening) => {
                  const openingSelected = opening.id === selectedOpeningId;
                  const openingColor = opening.type === 'window' ? '#67b7d1' : '#bf684e';
                  const maxOffset = Math.max(0, wallLength - opening.width);
                  return (
                    <Group
                      key={opening.id}
                      x={Math.max(0, Math.min(maxOffset, opening.offset))}
                      y={-4}
                      rotation={opening.rotation ?? 0}
                      draggable={editable}
                      dragBoundFunc={(position) => ({
                        x: Math.max(0, Math.min(maxOffset, position.x)),
                        y: -4,
                      })}
                      onClick={(event) => {
                        event.cancelBubble = true;
                        onSelect?.(null);
                        onSelectWall?.(wall.id);
                        onSelectOpening?.(wall.id, opening.id);
                      }}
                      onTap={(event) => {
                        event.cancelBubble = true;
                        onSelect?.(null);
                        onSelectWall?.(wall.id);
                        onSelectOpening?.(wall.id, opening.id);
                      }}
                      onDragEnd={(event) => {
                        onChangeOpening?.(wall.id, opening.id, {
                          offset: Math.round(event.target.x() / GRID) * GRID,
                        });
                      }}
                    >
                      <Rect
                        width={opening.width}
                        height={thickness + 8}
                        fill={opening.type === 'window' ? '#c9ecf5' : '#f9f6ef'}
                        opacity={opening.type === 'window' ? 0.92 : 1}
                        stroke={openingSelected ? '#bf684e' : openingColor}
                        strokeWidth={openingSelected ? 3 : 1.5}
                        cornerRadius={2}
                      />
                      {opening.type === 'door' ? (
                        <>
                          <Line
                            points={[2, thickness + 5, opening.width - 2, 2]}
                            stroke={openingColor}
                            strokeWidth={1.5}
                            dash={[4, 3]}
                            listening={false}
                          />
                          <Circle
                            x={opening.width - 8}
                            y={thickness / 2 + 2}
                            radius={2.5}
                            fill={openingColor}
                            listening={false}
                          />
                        </>
                      ) : (
                        <Line
                          points={[opening.width / 2, 1, opening.width / 2, thickness + 7]}
                          stroke="#458aa2"
                          strokeWidth={1.5}
                          listening={false}
                        />
                      )}
                    </Group>
                  );
                })}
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
                  onSelectOpening?.(null, null);
                  onSelect?.(item.id);
                }}
                onTap={() => {
                  onSelectWall?.(null);
                  onSelectOpening?.(null, null);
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
                      rotation: item.rotation,
                    },
                    design,
                    catalogByType
                  );
                  const next = snapToGrid(snap);
                  node.position({ x: ORIGIN + next.x, y: ORIGIN + next.y });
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
                      rotation: item.rotation,
                    },
                    design,
                    catalogByType
                  );
                  setActiveGuides([]);
                  const next = snapToGrid(snap);
                  onChangeItem?.(item.id, { x: next.x, y: next.y });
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

        {/* Layer 3: minimal visual snap guides, shown only while dragging */}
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
              </Group>
            );
          })}
        </Layer>
      </Stage>
    </div>
  );
}
