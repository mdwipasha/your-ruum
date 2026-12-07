import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type Konva from 'konva';
import { DEFAULT_ROOM } from '../lib/defaults';
import { getCatalog, getRoom, saveRoom, saveRoomThumbnail } from '../lib/room-repository';
import { getUser } from '../lib/auth';
import type { FurnitureCatalogItem, FurnitureInstance, RoomDesign, WallInstance, WallOpening } from '../lib/types';
import type { User } from '../lib/auth';
import { formatDimension, generateRoomPolygon } from '../lib/measurements';
import FurnitureCatalogPanel from './FurnitureCatalogPanel';
import FurnitureLayerSidebar from './FurnitureLayerSidebar';
import UserMenu from './UserMenu';

const RoomCanvas = lazy(() => import('./RoomCanvas'));
const RoomPreview3D = lazy(() => import('./RoomPreview3D'));

interface Props {
  roomId?: string;
}

const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export default function RoomEditor2D({ roomId }: Props) {
  const [design, setDesign] = useState<RoomDesign>(() => copy(DEFAULT_ROOM));
  const [catalog, setCatalog] = useState<FurnitureCatalogItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedWallId, setSelectedWallId] = useState<string | null>(null);
  const [selectedOpeningId, setSelectedOpeningId] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(Boolean(roomId));
  const [previewOpen, setPreviewOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(true);
  const [catalogOpenMobile, setCatalogOpenMobile] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isPublic, setIsPublic] = useState<boolean>(true);
  const [unit, setUnit] = useState<'m' | 'cm'>('m');
  const [roomBoxOpen, setRoomBoxOpen] = useState(false);
  const [roomBoxWidth, setRoomBoxWidth] = useState(300);
  const [roomBoxDepth, setRoomBoxDepth] = useState(240);

  const initialWidth = DEFAULT_ROOM.room.points[1][0];
  const initialDepth = DEFAULT_ROOM.room.points[2][1];
  const [widthText, setWidthText] = useState(unit === 'm' ? (initialWidth / 100).toFixed(2) : String(initialWidth));
  const [depthText, setDepthText] = useState(unit === 'm' ? (initialDepth / 100).toFixed(2) : String(initialDepth));

  const stageRef = useRef<Konva.Stage>(null);
  const previousDesign = useRef(copy(design));
  const undoStack = useRef<RoomDesign[]>([]);
  const redoStack = useRef<RoomDesign[]>([]);
  const restoringHistory = useRef(false);

  useEffect(() => {
    getUser().then(setUser);
  }, []);

  useEffect(() => {
    if (restoringHistory.current) {
      restoringHistory.current = false;
      previousDesign.current = copy(design);
      return;
    }
    if (JSON.stringify(previousDesign.current) !== JSON.stringify(design)) {
      undoStack.current.push(copy(previousDesign.current));
      if (undoStack.current.length > 50) undoStack.current.shift();
      redoStack.current = [];
      previousDesign.current = copy(design);
    }
  }, [design]);

  const undo = () => {
    const previous = undoStack.current.pop();
    if (!previous) return;
    redoStack.current.push(copy(design));
    restoringHistory.current = true;
    setDesign(previous);
  };

  const redo = () => {
    const next = redoStack.current.pop();
    if (!next) return;
    undoStack.current.push(copy(design));
    restoringHistory.current = true;
    setDesign(next);
  };

  useEffect(() => {
    getCatalog()
      .then(setCatalog)
      .catch(() => setStatus('Catalog could not be loaded.'));
  }, []);

  useEffect(() => {
    if (!roomId) return;
    getRoom(roomId)
      .then((saved) => {
        if (saved) {
          const layoutWithWalls = { ...saved.layout, walls: saved.layout.walls ?? [] };
          setDesign({ ...layoutWithWalls, id: saved.id, name: saved.name });
          setIsPublic(saved.is_public !== false);
          const w = saved.layout.room.points[1]?.[0] ?? 600;
          const d = saved.layout.room.points[2]?.[1] ?? 420;
          setWidthText(unit === 'm' ? (w / 100).toFixed(2) : String(w));
          setDepthText(unit === 'm' ? (d / 100).toFixed(2) : String(d));
        } else {
          setStatus('Ruum not found.');
        }
      })
      .finally(() => setLoading(false));
  }, [roomId]);

  // Handle unit change and sync inputs
  const handleUnitToggle = (newUnit: 'm' | 'cm') => {
    setUnit(newUnit);
    const w = Math.max(...design.room.points.map((p) => p[0]), 600);
    const d = Math.max(...design.room.points.map((p) => p[1]), 420);
    if (newUnit === 'm') {
      setWidthText((w / 100).toFixed(2));
      setDepthText((d / 100).toFixed(2));
    } else {
      setWidthText(String(Math.round(w)));
      setDepthText(String(Math.round(d)));
    }
  };

  // Keyboard Shortcuts
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey) {
        if (event.key.toLowerCase() === 'z') {
          event.preventDefault();
          if (event.shiftKey) redo();
          else undo();
          return;
        }
        if (event.key.toLowerCase() === 'y') {
          event.preventDefault();
          redo();
          return;
        }
      }
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;

      // Handle Furniture Keyboard actions
      if (selectedId) {
        const selected = design.furniture.find((item) => item.id === selectedId);
        if (!selected) return;
        if (event.key === 'Delete' || event.key === 'Backspace') {
          event.preventDefault();
          removeSelected();
        } else if (event.key === 'r' || event.key === 'R') {
          updateItem(selectedId, { rotation: (selected.rotation + 15) % 360 });
        } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
          event.preventDefault();
          updateItem(selectedId, {
            x:
              selected.x +
              (event.key === 'ArrowRight' ? 10 : event.key === 'ArrowLeft' ? -10 : 0),
            y:
              selected.y +
              (event.key === 'ArrowDown' ? 10 : event.key === 'ArrowUp' ? -10 : 0),
          });
        }
      }

      // Handle Wall Keyboard actions
      if (selectedWallId) {
        const selectedWall = (design.walls ?? []).find((w) => w.id === selectedWallId);
        if (!selectedWall) return;
        if (event.key === 'Delete' || event.key === 'Backspace') {
          event.preventDefault();
          deleteWall(selectedWallId);
        } else if (event.key === 'r' || event.key === 'R') {
          updateWall(selectedWallId, { rotation: (selectedWall.rotation + 45) % 360 });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, selectedWallId, design]);

  const selectedIndex = useMemo(
    () => design.furniture.findIndex((item) => item.id === selectedId),
    [design.furniture, selectedId]
  );
  const selected = selectedIndex >= 0 ? design.furniture[selectedIndex] : undefined;
  const selectedCatalogItem = catalog.find((item) => item.type === selected?.type);

  const selectedWall = useMemo(
    () => (design.walls ?? []).find((w) => w.id === selectedWallId),
    [design.walls, selectedWallId]
  );
  const selectedOpening = useMemo(
    () => selectedWall?.openings?.find((opening) => opening.id === selectedOpeningId),
    [selectedWall, selectedOpeningId]
  );

  const updateRoom = (patch: Partial<RoomDesign['room']>) =>
    setDesign((old) => ({ ...old, room: { ...old.room, ...patch } }));

  // Resize room with 1:1 real-world scaling
  const resizeRoom = (axis: 'width' | 'depth', raw: number) => {
    // Convert raw from meters if unit is 'm'
    const cmValue = unit === 'm' ? Math.round(raw * 100) : Math.round(raw);
    const value = Math.max(100, Math.min(2000, Number.isFinite(cmValue) ? cmValue : 100));

    const currentW = Math.max(...design.room.points.map((p) => p[0]), 600);
    const currentD = Math.max(...design.room.points.map((p) => p[1]), 420);
    const width = axis === 'width' ? value : currentW;
    const depth = axis === 'depth' ? value : currentD;

    const currentShape = design.shape ?? 'rectangle';
    const newPoints = generateRoomPolygon(currentShape, width, depth);

    updateRoom({ points: newPoints });

    if (axis === 'width') {
      setWidthText(unit === 'm' ? (value / 100).toFixed(2) : String(value));
    } else {
      setDepthText(unit === 'm' ? (value / 100).toFixed(2) : String(value));
    }
  };

  // Change room architectural shape preset (Rectangle, L-Shape, T-Shape, U-Shape)
  const changeRoomShape = (newShape: 'rectangle' | 'l_shape' | 't_shape' | 'u_shape') => {
    const currentW = Math.max(...design.room.points.map((p) => p[0]), 600);
    const currentD = Math.max(...design.room.points.map((p) => p[1]), 420);
    const newPoints = generateRoomPolygon(newShape, currentW, currentD);
    setDesign((old) => ({
      ...old,
      shape: newShape,
      room: { ...old.room, points: newPoints },
    }));
  };

  // --- Furniture Actions ---
  const addItem = (item: FurnitureCatalogItem) => {
    if (item.type.startsWith('door_') || item.type.startsWith('window_')) {
      addOpening(item.type.startsWith('door_') ? 'door' : 'window', item);
      return;
    }
    const count = design.furniture.length;
    const instance: FurnitureInstance = {
      id: crypto.randomUUID(),
      type: item.type,
      x: 60 + (count % 6) * 35,
      y: 60 + (count % 6) * 35,
      rotation: 0,
      scale: 1,
      color: item.color,
      elevation: 0,
    };
    setDesign((old) => ({ ...old, furniture: [...old.furniture, instance] }));
    setSelectedWallId(null);
    setSelectedOpeningId(null);
    setSelectedId(instance.id);
    setCatalogOpenMobile(false);
  };

  const updateItem = (id: string, patch: Partial<FurnitureInstance>) =>
    setDesign((old) => ({
      ...old,
      furniture: old.furniture.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));

  const removeItem = (id: string) => {
    setDesign((old) => ({
      ...old,
      furniture: old.furniture.filter((item) => item.id !== id),
    }));
    if (selectedId === id) setSelectedId(null);
  };

  const removeSelected = () => {
    if (selectedId) removeItem(selectedId);
  };

  // --- Wall Actions ---
  const addWall = () => {
    const wallCount = design.walls?.length ?? 0;
    const newWall: WallInstance = {
      id: crypto.randomUUID(),
      x: 100 + (wallCount % 4) * 30,
      y: 100 + (wallCount % 4) * 30,
      length: 180,
      thickness: 12,
      height: design.room.wallHeight || 280,
      rotation: 0,
      color: design.room.wallColor,
    };
    setDesign((old) => ({
      ...old,
      walls: [...(old.walls ?? []), newWall],
    }));
    setSelectedId(null);
    setSelectedOpeningId(null);
    setSelectedWallId(newWall.id);
  };

  /** Creates four independent walls; each remains editable with the existing wall tools. */
  const createRoomBox = () => {
    const width = Math.max(80, Math.min(1800, Math.round(roomBoxWidth / 10) * 10));
    const depth = Math.max(80, Math.min(1800, Math.round(roomBoxDepth / 10) * 10));
    const roomWidth = Math.max(...design.room.points.map(([x]) => x));
    const roomDepth = Math.max(...design.room.points.map(([, y]) => y));
    const x = Math.max(20, Math.round((roomWidth - width) / 20) * 10);
    const y = Math.max(20, Math.round((roomDepth - depth) / 20) * 10);
    const height = design.room.wallHeight || 280;
    const color = design.room.wallColor;
    const walls: WallInstance[] = [
      { id: crypto.randomUUID(), x, y, length: width, thickness: 12, height, rotation: 0, color },
      { id: crypto.randomUUID(), x: x + width, y, length: depth, thickness: 12, height, rotation: 90, color },
      { id: crypto.randomUUID(), x: x + width, y: y + depth, length: width, thickness: 12, height, rotation: 180, color },
      { id: crypto.randomUUID(), x, y: y + depth, length: depth, thickness: 12, height, rotation: 270, color },
    ];
    setDesign((old) => ({ ...old, walls: [...(old.walls ?? []), ...walls] }));
    setSelectedId(null);
    setSelectedOpeningId(null);
    setSelectedWallId(walls[0].id);
    setRoomBoxOpen(false);
  };

  const updateWall = (id: string, patch: Partial<WallInstance>) =>
    setDesign((old) => ({
      ...old,
      walls: (old.walls ?? []).map((wall) => {
        if (wall.id !== id) return wall;
        const next = { ...wall, ...patch };
        return {
          ...next,
          openings: next.openings?.map((opening) => ({
            ...opening,
            offset: Math.max(0, Math.min(opening.offset, next.length - opening.width)),
          })),
        };
      }),
    }));

  const addOpening = (type: 'door' | 'window', preset?: FurnitureCatalogItem) => {
    const wall = (design.walls ?? []).find((item) => item.id === selectedWallId);
    if (!wall) {
      setStatus('Select a wall first, then add a door or window.');
      return;
    }
    const width = preset?.default_width_cm ?? (type === 'door' ? 90 : 120);
    const opening: WallOpening = {
      id: crypto.randomUUID(),
      type,
      offset: Math.max(0, Math.round((wall.length - width) / 20) * 10),
      width: Math.min(width, wall.length),
      height: type === 'door' ? 210 : 120,
      elevation: type === 'door' ? 0 : 90,
      rotation: 0,
    };
    updateWall(wall.id, { openings: [...(wall.openings ?? []), opening] });
    setSelectedId(null);
    setSelectedOpeningId(opening.id);
  };

  const updateOpening = (wallId: string, openingId: string, patch: Partial<WallOpening>) =>
    setDesign((old) => ({
      ...old,
      walls: (old.walls ?? []).map((wall) => {
        if (wall.id !== wallId) return wall;
        return {
          ...wall,
          openings: (wall.openings ?? []).map((opening) => {
            if (opening.id !== openingId) return opening;
            const next = { ...opening, ...patch };
            return {
              ...next,
              width: Math.max(30, Math.min(next.width, wall.length)),
              height: Math.max(30, Math.min(next.height, wall.height ?? 280)),
              offset: Math.max(0, Math.min(next.offset, wall.length - next.width)),
            };
          }),
        };
      }),
    }));

  const deleteOpening = (wallId: string, openingId: string) => {
    updateWall(wallId, {
      openings: ((design.walls ?? []).find((wall) => wall.id === wallId)?.openings ?? []).filter(
        (opening) => opening.id !== openingId
      ),
    });
    setSelectedOpeningId(null);
  };

  const deleteWall = (id: string) => {
    setDesign((old) => ({
      ...old,
      walls: (old.walls ?? []).filter((w) => w.id !== id),
    }));
    if (selectedWallId === id) setSelectedWallId(null);
    setSelectedOpeningId(null);
  };

  // --- Layering Controls ---
  const bringItemToFront = (id: string) => {
    const idx = design.furniture.findIndex((i) => i.id === id);
    if (idx < 0 || idx === design.furniture.length - 1) return;
    const item = design.furniture[idx];
    const rest = design.furniture.filter((_, i) => i !== idx);
    setDesign((old) => ({ ...old, furniture: [...rest, item] }));
  };

  const bringItemForward = (id: string) => {
    const idx = design.furniture.findIndex((i) => i.id === id);
    if (idx < 0 || idx === design.furniture.length - 1) return;
    const items = [...design.furniture];
    const temp = items[idx];
    items[idx] = items[idx + 1];
    items[idx + 1] = temp;
    setDesign((old) => ({ ...old, furniture: items }));
  };

  const sendItemBackward = (id: string) => {
    const idx = design.furniture.findIndex((i) => i.id === id);
    if (idx <= 0) return;
    const items = [...design.furniture];
    const temp = items[idx];
    items[idx] = items[idx - 1];
    items[idx - 1] = temp;
    setDesign((old) => ({ ...old, furniture: items }));
  };

  const sendItemToBack = (id: string) => {
    const idx = design.furniture.findIndex((i) => i.id === id);
    if (idx <= 0) return;
    const item = design.furniture[idx];
    const rest = design.furniture.filter((_, i) => i !== idx);
    setDesign((old) => ({ ...old, furniture: [item, ...rest] }));
  };

  const bringToFront = () => selectedId && bringItemToFront(selectedId);
  const bringForward = () => selectedId && bringItemForward(selectedId);
  const sendBackward = () => selectedId && sendItemBackward(selectedId);
  const sendToBack = () => selectedId && sendItemToBack(selectedId);

  // --- Visibility Control ---
  const handleVisibilityChange = (value: boolean) => {
    if (!value && !user) {
      alert('Sign in required to make ruums private. Ruum will remain public.');
      setIsPublic(true);
      return;
    }
    setIsPublic(value);
  };

  const save = async () => {
    setStatus('Saving…');
    try {
      const designToSave = { ...design, is_public: isPublic, unit };
      const saved = await saveRoom(designToSave, isPublic);
      window.location.assign(`/room/${saved.id}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not save ruum.');
    }
  };

  const exportPng = () => {
    const url = stageRef.current?.toDataURL({ pixelRatio: 2 });
    if (!url) return;
    const link = document.createElement('a');
    link.download = `${design.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'ruum-layout'}.png`;
    link.href = url;
    link.click();
    setStatus('PNG exported.');
  };

  const save3DThumbnail = async (imageDataUrl: string) => {
    setStatus('Saving 3D screenshot…');
    try {
      const saved = await saveRoom({ ...design, is_public: isPublic, unit }, isPublic);
      setDesign((old) => ({ ...old, id: saved.id }));
      await saveRoomThumbnail(saved.id, imageDataUrl);
      setStatus('3D screenshot saved.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not save 3D screenshot.');
    }
  };

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center text-sm font-semibold text-stone-500">
        Loading ruum…
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col bg-cream overflow-x-hidden">
      {/* Workspace Editor Header */}
      <header className="w-full border-b border-stone-200 bg-paper px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2.5 sticky top-0 z-40 shadow-xs">
        {/* Left: Logo & Ruum Name & Visibility */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-4">
          <a
            href="/"
            title="Return to Home"
            className="flex items-center transition-opacity hover:opacity-90 shrink-0"
          >
            <img
              src="/logo.png"
              alt="Your Ruum"
              className="h-7 sm:h-9 w-auto object-contain"
            />
          </a>

          <div className="hidden sm:block h-4 w-px bg-stone-200" />

          {/* Ruum Name Input */}
          <label className="flex items-center gap-1.5 rounded-lg border border-dashed border-stone-300 bg-white px-2.5 py-1 focus-within:border-terracotta transition-colors">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-stone-400">Name:</span>
            <input
              aria-label="Ruum name (click to rename)"
              value={design.name}
              onChange={(e) => setDesign((old) => ({ ...old, name: e.target.value }))}
              title="Click to rename ruum"
              className="w-24 sm:w-36 bg-transparent text-xs font-bold text-ink outline-none"
            />
          </label>

          {/* Unit Toggle: m / cm */}
          <div className="flex items-center rounded-lg border border-stone-300 bg-white p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => handleUnitToggle('m')}
              className={`rounded-md px-2 py-0.5 text-[11px] sm:text-xs transition-colors ${
                unit === 'm' ? 'bg-ink text-white font-bold' : 'text-stone-600 hover:text-ink'
              }`}
              title="Metric Meters (1:1 World Scale)"
            >
              m
            </button>
            <button
              type="button"
              onClick={() => handleUnitToggle('cm')}
              className={`rounded-md px-2 py-0.5 text-[11px] sm:text-xs transition-colors ${
                unit === 'cm' ? 'bg-ink text-white font-bold' : 'text-stone-600 hover:text-ink'
              }`}
              title="Centimeters (1:1 World Scale)"
            >
              cm
            </button>
          </div>

          {/* Visibility Toggle Pills */}
          <div className="flex items-center rounded-lg border border-stone-300 bg-white p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => handleVisibilityChange(true)}
              className={`rounded-md px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs transition-colors ${
                isPublic ? 'bg-sage text-white font-bold' : 'text-stone-600 hover:text-ink'
              }`}
              title="Public: visible in Explore and profile"
            >
              Public
            </button>
            <button
              type="button"
              onClick={() => handleVisibilityChange(false)}
              className={`rounded-md px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs transition-colors ${
                !isPublic ? 'bg-ink text-white font-bold' : 'text-stone-600 hover:text-ink'
              }`}
              title={user ? 'Private: accessible only via link' : 'Sign in required for Private ruums'}
            >
              Private {!user && <span className="text-[10px] text-stone-400">(Sign in)</span>}
            </button>
          </div>

          {status && <span className="hidden md:inline text-xs font-medium text-stone-500">{status}</span>}
        </div>

        {/* Right: Actions, Add Wall & User */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5">
          <button
            onClick={undo}
            title="Undo (Ctrl+Z)"
            className="rounded-lg border border-stone-300 bg-white px-2 py-1 sm:px-2.5 sm:py-1.5 text-xs font-semibold text-stone-700 hover:border-ink"
          >
            Undo
          </button>
          <button
            onClick={redo}
            title="Redo (Ctrl+Y)"
            className="rounded-lg border border-stone-300 bg-white px-2 py-1 sm:px-2.5 sm:py-1.5 text-xs font-semibold text-stone-700 hover:border-ink"
          >
            Redo
          </button>

          {/* Add Partition Wall Action */}
          <button
            type="button"
            onClick={addWall}
            title="Add Interior Partition Wall"
            className="rounded-lg border border-stone-800 bg-stone-900 px-2.5 py-1 sm:px-3 sm:py-1.5 text-xs font-bold text-white shadow-xs hover:bg-black transition-colors"
          >
            + Add Wall
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setRoomBoxOpen((open) => !open)}
              title="Create four editable walls as a room or partition"
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 sm:px-3 sm:py-1.5 text-xs font-bold text-stone-700 hover:border-ink"
            >
              + Create Room
            </button>
            {roomBoxOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-stone-200 bg-white p-3 shadow-xl">
                <p className="text-xs font-bold text-ink">Room box / partition</p>
                <p className="mt-1 text-[11px] text-stone-500">Creates four separately editable walls.</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <label className="text-[11px] font-semibold text-stone-600">
                    Width (cm)
                    <input type="number" min={80} step={10} value={roomBoxWidth} onChange={(e) => setRoomBoxWidth(Number(e.target.value))} className="mt-1 w-full rounded border border-stone-300 px-2 py-1 text-xs" />
                  </label>
                  <label className="text-[11px] font-semibold text-stone-600">
                    Depth (cm)
                    <input type="number" min={80} step={10} value={roomBoxDepth} onChange={(e) => setRoomBoxDepth(Number(e.target.value))} className="mt-1 w-full rounded border border-stone-300 px-2 py-1 text-xs" />
                  </label>
                </div>
                <button type="button" onClick={createRoomBox} className="mt-3 w-full rounded-lg bg-ink px-3 py-2 text-xs font-bold text-white hover:bg-black">Create editable walls</button>
              </div>
            )}
          </div>

          <button
            onClick={exportPng}
            className="hidden sm:inline-block rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:border-ink"
          >
            Export PNG
          </button>
          <button
            onClick={() => setPreviewOpen(true)}
            className="rounded-lg border border-ink bg-white px-3 py-1 sm:px-3.5 sm:py-1.5 text-xs font-bold text-ink hover:bg-stone-50"
          >
            Preview 3D
          </button>
          <button
            onClick={save}
            className="rounded-lg bg-terracotta px-3.5 py-1 sm:px-4 sm:py-1.5 text-xs font-bold text-white shadow-sm hover:bg-terracotta/90"
          >
            Save & Share
          </button>

          <div className="border-l border-stone-200 pl-1.5 sm:pl-3">
            <UserMenu />
          </div>
        </div>
      </header>

      {/* Main 3-Column Responsive Editor Layout */}
      <div className="relative flex min-h-[600px] flex-1 overflow-hidden">
        {/* Left: Furniture Catalog (Desktop static, Mobile overlay drawer) */}
        <div
          className={`shrink-0 z-30 transition-all lg:static lg:block ${
            catalogOpenMobile
              ? 'fixed inset-y-0 left-0 w-72 bg-paper shadow-2xl z-50'
              : 'hidden lg:block lg:w-[270px]'
          }`}
        >
          {catalogOpenMobile && (
            <div className="flex items-center justify-between border-b border-stone-200 p-3 lg:hidden">
              <span className="text-xs font-bold uppercase text-stone-500">Catalog</span>
              <button
                onClick={() => setCatalogOpenMobile(false)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                ✕
              </button>
            </div>
          )}
          <FurnitureCatalogPanel onAdd={addItem} />
        </div>

        {/* Center: Canvas Workspace */}
        <section className="flex min-w-0 flex-1 flex-col">
          {/* Dimensions, Shapes, Color Bar & Smart Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-paper px-3 sm:px-6 py-2 text-xs font-medium text-stone-700">
            {/* Shape Presets & Dimensions */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              {/* Room Shape Presets */}
              <div className="flex items-center gap-1">
                <span className="text-stone-500 font-semibold">Shape:</span>
                <select
                  value={design.shape ?? 'rectangle'}
                  onChange={(e) => changeRoomShape(e.target.value as any)}
                  className="rounded border border-stone-300 bg-white px-2 py-0.5 text-xs font-bold text-ink outline-none"
                >
                  <option value="rectangle">Rectangle (Standard)</option>
                  <option value="l_shape">L-Shape</option>
                  <option value="t_shape">T-Shape</option>
                  <option value="u_shape">U-Shape</option>
                </select>
              </div>

              {/* Width Input */}
              <label className="flex items-center">
                Width:
                <input
                  inputMode="decimal"
                  value={widthText}
                  onChange={(e) => setWidthText(e.target.value)}
                  onBlur={() => resizeRoom('width', Number(widthText))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                  className="ml-1 w-14 sm:w-16 rounded border border-stone-300 px-1.5 py-0.5 text-center text-xs"
                />
                <span className="ml-1 text-stone-400 font-semibold">{unit}</span>
              </label>

              {/* Depth Input */}
              <label className="flex items-center">
                Depth:
                <input
                  inputMode="decimal"
                  value={depthText}
                  onChange={(e) => setDepthText(e.target.value)}
                  onBlur={() => resizeRoom('depth', Number(depthText))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                  className="ml-1 w-14 sm:w-16 rounded border border-stone-300 px-1.5 py-0.5 text-center text-xs"
                />
                <span className="ml-1 text-stone-400 font-semibold">{unit}</span>
              </label>

              {/* Floor Color */}
              <label className="flex items-center gap-1">
                Floor:
                <input
                  aria-label="Floor color"
                  type="color"
                  value={design.room.floorColor}
                  onChange={(e) => updateRoom({ floorColor: e.target.value })}
                  className="h-5 w-5 cursor-pointer rounded border border-stone-300"
                />
              </label>

              {/* Wall Color */}
              <label className="flex items-center gap-1">
                Walls:
                <input
                  aria-label="Wall color"
                  type="color"
                  value={design.room.wallColor}
                  onChange={(e) => updateRoom({ wallColor: e.target.value })}
                  className="h-5 w-5 cursor-pointer rounded border border-stone-300"
                />
              </label>
            </div>

            {/* Mobile Catalog Trigger & Layers Trigger */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCatalogOpenMobile((v) => !v)}
                className="lg:hidden rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700"
              >
                Catalog
              </button>
              <button
                type="button"
                onClick={() => setLayersOpen((v) => !v)}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  layersOpen
                    ? 'bg-ink text-white'
                    : 'border border-stone-300 bg-white text-stone-700 hover:border-ink'
                }`}
                title="Toggle Layers sidebar"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
                <span>Objects ({design.furniture.length + (design.walls?.length ?? 0)})</span>
              </button>
            </div>
          </div>

          {/* 2D Canvas Area */}
          <div className="flex-1 min-h-[500px] sm:min-h-[640px] flex overflow-hidden">
            <Suspense
              fallback={
                <div className="grid h-full w-full place-items-center bg-[#ede6db] text-xs font-semibold text-stone-500">
                  Loading 2D canvas…
                </div>
              }
            >
              <RoomCanvas
                design={design}
                catalog={catalog}
                selectedId={selectedId}
                selectedWallId={selectedWallId}
                selectedOpeningId={selectedOpeningId}
                editable
                unit={unit}
                onSelect={(id) => {
                  setSelectedWallId(null);
                  setSelectedOpeningId(null);
                  setSelectedId(id);
                }}
                onSelectWall={(id) => {
                  setSelectedId(null);
                  setSelectedOpeningId(null);
                  setSelectedWallId(id);
                }}
                onSelectOpening={(wallId, openingId) => {
                  setSelectedId(null);
                  setSelectedWallId(wallId);
                  setSelectedOpeningId(openingId);
                }}
                onChangeItem={updateItem}
                onChangeWall={updateWall}
                onChangeOpening={updateOpening}
                stageRef={stageRef}
              />
            </Suspense>
          </div>
        </section>

        {/* Right: Objects & Layers Sidebar */}
        <FurnitureLayerSidebar
          furniture={design.furniture}
          walls={design.walls}
          catalog={catalog}
          selectedId={selectedId}
          selectedWallId={selectedWallId}
          onSelect={(id) => {
            setSelectedWallId(null);
            setSelectedOpeningId(null);
            setSelectedId(id);
          }}
          onSelectWall={(id) => {
            setSelectedId(null);
            setSelectedOpeningId(null);
            setSelectedWallId(id);
          }}
          onBringToFront={bringItemToFront}
          onBringForward={bringItemForward}
          onSendBackward={sendItemBackward}
          onSendToBack={sendItemToBack}
          onDeleteFurniture={removeItem}
          onDeleteWall={deleteWall}
          onAddWall={addWall}
          isOpen={layersOpen}
          onToggle={() => setLayersOpen((v) => !v)}
        />
      </div>

      {/* Dynamic Bottom Selected Properties Toolbar */}
      <footer className="min-h-14 sm:min-h-16 border-t border-stone-200 bg-paper px-4 sm:px-6 py-2.5">
        {/* Case 1: A door or window is selected */}
        {selectedWall && selectedOpening ? (
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-bold text-sm text-ink">{selectedOpening.type === 'door' ? 'Door' : 'Window'} on wall</span>
              <label className="flex items-center gap-1 text-stone-600">Offset <input type="number" min={0} max={selectedWall.length - selectedOpening.width} step={10} value={selectedOpening.offset} onChange={(e) => updateOpening(selectedWall.id, selectedOpening.id, { offset: Number(e.target.value) })} className="w-16 rounded border border-stone-300 px-1.5 py-0.5 text-center" /><span>cm</span></label>
              <label className="flex items-center gap-1 text-stone-600">Width <input type="number" min={30} max={selectedWall.length} step={10} value={selectedOpening.width} onChange={(e) => updateOpening(selectedWall.id, selectedOpening.id, { width: Number(e.target.value) })} className="w-16 rounded border border-stone-300 px-1.5 py-0.5 text-center" /><span>cm</span></label>
              <label className="flex items-center gap-1 text-stone-600">Height <input type="number" min={30} max={selectedWall.height ?? 280} step={10} value={selectedOpening.height} onChange={(e) => updateOpening(selectedWall.id, selectedOpening.id, { height: Number(e.target.value) })} className="w-16 rounded border border-stone-300 px-1.5 py-0.5 text-center" /><span>cm</span></label>
              {selectedOpening.type === 'window' && <label className="flex items-center gap-1 text-stone-600">Sill <input type="number" min={0} max={(selectedWall.height ?? 280) - selectedOpening.height} step={10} value={selectedOpening.elevation ?? 90} onChange={(e) => updateOpening(selectedWall.id, selectedOpening.id, { elevation: Number(e.target.value) })} className="w-16 rounded border border-stone-300 px-1.5 py-0.5 text-center" /><span>cm</span></label>}
              <label className="flex items-center gap-1 text-stone-600">Rotation <input type="number" min={-45} max={45} step={15} value={selectedOpening.rotation ?? 0} onChange={(e) => updateOpening(selectedWall.id, selectedOpening.id, { rotation: Number(e.target.value) })} className="w-14 rounded border border-stone-300 px-1.5 py-0.5 text-center" /><span>°</span></label>
            </div>
            <button onClick={() => deleteOpening(selectedWall.id, selectedOpening.id)} className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100">Delete {selectedOpening.type}</button>
          </div>
        ) : selectedWall ? (
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-bold text-sm text-ink flex items-center gap-1.5">
                <span className="h-3 w-1.5 rounded-xs bg-stone-800" />
                Partition Wall
              </span>
              <label className="flex items-center gap-1.5 text-stone-600">
                Length:
                <input
                  type="number"
                  min={unit === 'm' ? 0.4 : 40}
                  max={unit === 'm' ? 20 : 2000}
                  step={unit === 'm' ? 0.1 : 10}
                  value={unit === 'm' ? Number((selectedWall.length / 100).toFixed(2)) : Math.round(selectedWall.length)}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    const cm = unit === 'm' ? val * 100 : val;
                    updateWall(selectedWall.id, { length: Math.max(40, cm) });
                  }}
                  className="w-16 rounded border border-stone-300 px-1.5 py-0.5 text-center text-xs"
                />
                <span className="text-stone-400 font-semibold">{unit}</span>
              </label>
              <label className="flex items-center gap-1.5 text-stone-600">
                Thickness:
                <select
                  value={selectedWall.thickness ?? 12}
                  onChange={(e) => updateWall(selectedWall.id, { thickness: Number(e.target.value) })}
                  className="rounded border border-stone-300 bg-white px-1.5 py-0.5 text-xs font-semibold"
                >
                  <option value={10}>10 cm</option>
                  <option value={12}>12 cm (Standard)</option>
                  <option value={15}>15 cm</option>
                  <option value={20}>20 cm (Load-bearing)</option>
                </select>
              </label>
              <label className="flex items-center gap-1.5 text-stone-600">
                Color:
                <input
                  aria-label="Wall color"
                  type="color"
                  value={selectedWall.color ?? design.room.wallColor}
                  onChange={(e) => updateWall(selectedWall.id, { color: e.target.value })}
                  className="h-5 w-5 cursor-pointer rounded border border-stone-300"
                />
              </label>
            </div>

            {/* Quick Rotation Buttons for Walls */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-stone-100 px-2.5 py-1">
              <span className="font-bold text-stone-700">Angle:</span>
              <span className="font-bold text-ink w-8">{selectedWall.rotation}°</span>
              <div className="flex gap-1 border-l border-stone-300 pl-1.5">
                {[0, 90, 180, 270].map((angle) => (
                  <button
                    key={angle}
                    type="button"
                    onClick={() => updateWall(selectedWall.id, { rotation: angle })}
                    className={`rounded px-1.5 py-0.5 text-[11px] font-bold transition-colors ${
                      selectedWall.rotation === angle
                        ? 'bg-terracotta text-white'
                        : 'bg-white text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    {angle}°
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-1.5">
              <button onClick={() => addOpening('door')} className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-700 hover:border-terracotta">+ Door</button>
              <button onClick={() => addOpening('window')} className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-700 hover:border-terracotta">+ Window</button>
            </div>

            <button
              onClick={() => deleteWall(selectedWall.id)}
              className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
            >
              Delete Wall
            </button>
          </div>
        ) : selected && selectedCatalogItem ? (
          /* Case 2: Furniture is Selected */
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Item Info & Dimensions */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-bold text-sm text-ink">{selectedCatalogItem.label}</span>
              <span className="text-[11px] text-stone-500 font-semibold">
                ({formatDimension((selectedCatalogItem.default_width_cm ?? 80) * selected.scale, unit)} × {formatDimension((selectedCatalogItem.default_depth_cm ?? 60) * selected.scale, unit)})
              </span>
              <label className="flex items-center gap-1.5 text-stone-600">
                Color:
                <input
                  aria-label="Furniture color"
                  type="color"
                  value={selected.color ?? selectedCatalogItem.color}
                  onChange={(e) => updateItem(selected.id, { color: e.target.value })}
                  className="h-5 w-5 cursor-pointer rounded border border-stone-300"
                />
              </label>
            </div>

            {/* Rotate Controls */}
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-stone-100 px-2.5 py-1">
              <span className="font-bold text-stone-700">Rotation:</span>
              <input
                aria-label="Rotation slider"
                type="range"
                min="0"
                max="345"
                step="15"
                value={selected.rotation}
                onChange={(e) => updateItem(selected.id, { rotation: Number(e.target.value) })}
                className="w-20 sm:w-24 cursor-pointer accent-terracotta"
              />
              <span className="w-8 font-bold text-ink">{selected.rotation}°</span>
              <div className="flex gap-1 border-l border-stone-300 pl-1.5">
                <button
                  type="button"
                  title="Rotate -45°"
                  onClick={() =>
                    updateItem(selected.id, {
                      rotation: (((selected.rotation - 45) % 360) + 360) % 360,
                    })
                  }
                  className="rounded bg-white px-1.5 py-0.5 text-[11px] font-bold text-stone-700 hover:bg-terracotta hover:text-white"
                >
                  -45°
                </button>
                <button
                  type="button"
                  title="Rotate +45°"
                  onClick={() =>
                    updateItem(selected.id, { rotation: (selected.rotation + 45) % 360 })
                  }
                  className="rounded bg-white px-1.5 py-0.5 text-[11px] font-bold text-stone-700 hover:bg-terracotta hover:text-white"
                >
                  +45°
                </button>
                <button
                  type="button"
                  title="Rotate 90°"
                  onClick={() =>
                    updateItem(selected.id, { rotation: (selected.rotation + 90) % 360 })
                  }
                  className="rounded bg-white px-1.5 py-0.5 text-[11px] font-bold text-stone-700 hover:bg-terracotta hover:text-white"
                >
                  90°
                </button>
              </div>
            </div>

            {/* Layering Order */}
            <div className="hidden sm:flex flex-wrap items-center gap-1 rounded-lg bg-stone-100 px-2 py-1">
              <span className="font-bold text-stone-700">Layer:</span>
              <button
                type="button"
                onClick={bringToFront}
                title="Bring to Front"
                className="rounded bg-white px-2 py-0.5 text-[11px] font-bold text-stone-700 hover:bg-stone-200"
              >
                Top
              </button>
              <button
                type="button"
                onClick={bringForward}
                title="Bring Forward"
                className="rounded bg-white px-2 py-0.5 text-[11px] font-bold text-stone-700 hover:bg-stone-200"
              >
                Forward
              </button>
              <button
                type="button"
                onClick={sendBackward}
                title="Send Backward"
                className="rounded bg-white px-2 py-0.5 text-[11px] font-bold text-stone-700 hover:bg-stone-200"
              >
                Backward
              </button>
              <button
                type="button"
                onClick={sendToBack}
                title="Send to Back"
                className="rounded bg-white px-2 py-0.5 text-[11px] font-bold text-stone-700 hover:bg-stone-200"
              >
                Bottom
              </button>
            </div>

            <button
              onClick={removeSelected}
              className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
            >
              Delete
            </button>
          </div>
        ) : (
          /* Case 3: Empty Selection Helper */
          <div className="flex flex-wrap items-center justify-between text-xs text-stone-500">
            <p>
              Smart guides and 1:1 scale dimension annotations appear automatically when moving items or selecting walls.
            </p>
            <p className="hidden md:block">Tip: Switch unit between 'm' and 'cm' at the top bar.</p>
          </div>
        )}
      </footer>

      {/* 3D Preview Modal */}
      {previewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="3D ruum preview"
          className="fixed inset-0 z-50 flex flex-col bg-ink/60 p-2 sm:p-6"
        >
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between rounded-t-xl bg-paper px-4 py-2.5">
            <div>
              <p className="font-bold text-sm text-ink">3D Ruum Preview (1:1 Real Scale)</p>
              <p className="text-xs text-stone-500">
                Orbit camera by default, or switch to Walk around mode to explore inside.
              </p>
            </div>
            <button
              onClick={() => setPreviewOpen(false)}
              className="rounded-lg border border-stone-300 px-3.5 py-1.5 text-xs font-bold text-ink hover:border-ink"
            >
              Back to Editor
            </button>
          </div>
          <div className="mx-auto min-h-0 w-full max-w-6xl flex-1 overflow-hidden rounded-b-xl">
            <Suspense
              fallback={
                <div className="grid h-full place-items-center bg-white text-xs font-semibold text-stone-500">
                  Loading 3D preview…
                </div>
              }
            >
              <RoomPreview3D
                design={{ ...design, is_public: isPublic }}
                catalog={catalog}
                onScreenshot={save3DThumbnail}
              />
            </Suspense>
          </div>
        </div>
      )}
    </main>
  );
}
