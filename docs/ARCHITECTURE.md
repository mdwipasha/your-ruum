# Architecture

## High-Level Flow

```
[2D Editor (react-konva)]
        │  user draws room + places furniture
        ▼
[Room JSON] ── single source of truth ──┐
        │                               │
        ▼                               ▼
[Save to Supabase]              [3D Renderer (R3F)]
        │                               │
        ▼                               ▼
 [Shareable link /room/:id]     [Orbit-able 3D preview]
```

The 2D layout JSON is the **single source of truth**. The 3D scene is never edited directly — it's always derived/rendered from the same JSON that drives the 2D editor. This avoids ever having two data models to keep in sync.

## Pages / Routes (Astro)

- `/` — landing page, "Start Designing" CTA, gallery of public rooms
- `/editor` — new room, blank canvas
- `/editor/[id]` — edit an existing room you own (or a local draft before saving)
- `/room/[id]` — read-only public view of a shared room (2D + 3D preview), with a "Duplicate this room" button
- `/gallery` — browse public rooms (paginated from Supabase)

Astro handles routing and static shell; the editor, 3D viewer, and gallery grid are React islands (`client:load` or `client:visible` depending on above/below-the-fold).

## Component Breakdown

### 2D Editor Island (`RoomEditor2D.tsx`)
- `Stage` / `Layer` from react-konva as the canvas root
- `RoomShape` component — draggable polygon points defining wall outline
- `FurnitureItem` component — a `Konva.Group` per furniture piece (rect/shape + label), supports:
  - drag (`draggable`)
  - resize (via `Konva.Transformer` attached on select)
  - rotate (via the same `Transformer`, rotation snapped to 15° increments)
  - delete (Delete key or a small "x" handle)
- `FurnitureCatalogPanel` — sidebar list of available furniture types (icon + name), click or drag onto canvas to place
- Grid snapping: round x/y to nearest grid unit (e.g. 10px = 10cm) on drag-end for cleaner layouts

### State shape lives in a single React state object (or Zustand store if complexity grows):
```ts
interface RoomDesign {
  id: string | null;
  name: string;
  room: {
    points: [number, number][]; // polygon corners, in cm, top-down
    wallHeight: number;         // cm, default 280
    floorColor: string;
    wallColor: string;
  };
  furniture: FurnitureInstance[];
}

interface FurnitureInstance {
  id: string;
  type: string;       // e.g. "sofa_2seat", "table_round", "bed_queen"
  x: number;           // cm, top-down position
  y: number;
  rotation: number;    // degrees
  scale: number;       // uniform scale multiplier, default 1
  color?: string;      // optional tint override
}
```

### 3D Preview Island (`RoomPreview3D.tsx`)
- `Canvas` from `@react-three/fiber` as the scene root
- `OrbitControls` from `@react-three/drei` for camera movement
- `WallMesh` — built by extruding the `room.points` polygon upward by `wallHeight` using Three.js `ExtrudeGeometry` (via drei's `Shape` helpers), with an opening/no-roof so the camera can orbit from above
- `FloorMesh` — a flat plane matching the polygon footprint, colored/textured by `room.floorColor`
- `FurniturePiece` — for each `FurnitureInstance`, load the matching low-poly `.glb` model (via `useGLTF` from drei) and position/rotate/scale it to match the 2D data, converting cm → 3D units and the 2D x/y plane → 3D x/z plane
- Fallback: if a model for `type` isn't loaded yet, render a simple colored box primitive sized to a reasonable default — this lets development proceed before every furniture model is sourced

### 2D → 3D Coordinate Mapping
- 2D canvas: `x, y` in cm, y-down (canvas convention)
- 3D scene: `x, z` in meters, y-up (Three.js convention)
- Conversion: `x3d = x2d / 100`, `z3d = y2d / 100`, `y3d = 0` (furniture sits on floor unless it has a known height offset, e.g. wall art)
- Rotation: 2D rotation (degrees, clockwise) maps directly to `rotation.y` in radians in Three.js (`-rotation2d * Math.PI / 180`, sign flipped depending on canvas vs. Three.js winding — verify visually and adjust one flag rather than fighting the math abstractly)

## Data Persistence Flow

1. On "Save," serialize `RoomDesign` to JSON
2. `INSERT` (or `UPDATE` if editing) into Supabase `rooms` table, `layout` column as `jsonb`
3. If no user session, still allow save — assign a random `owner_token` (a UUID stored in `localStorage`) so the same browser can later edit their own anonymous rooms; this avoids requiring signup for MVP while still gating edit access
4. Return `id` → build shareable URL `/room/[id]`
5. "Duplicate" on a shared room = fetch that `layout` JSON, `INSERT` as a new row with the current visitor's `owner_token`, redirect to `/editor/[new-id]`

## Deployment

- Vercel project connected to GitHub repo, auto-deploy on push to `main`
- Environment variables (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) set in Vercel dashboard, never committed
- Astro's Vercel adapter (`@astrojs/vercel`) for the build target
- 3D model assets (`.glb` files) served as static files from `/public/models/` — bundled with the deploy, no separate CDN needed at MVP scale

## Performance Notes

- Lazy-load the 3D island (`client:visible` or a "Preview in 3D" button that mounts the component on click) so the 2D editor stays fast and the Three.js bundle isn't loaded until needed
- Keep furniture `.glb` models low-poly (a few hundred triangles each) and compressed (`gltf-transform` or similar) to keep load times low on the free hosting tier
- Cap room polygon complexity and furniture count in the editor (soft limit, e.g. 40 items) to keep both the 2D canvas and 3D scene smooth on average hardware