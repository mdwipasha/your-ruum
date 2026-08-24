# Design

## Visual Direction

A warm, tactile, "paper blueprint meets cozy home" feel — since this is about people's dream rooms, the tone should feel personal and inviting rather than clinical/CAD-like.

- **Typography**: A friendly sans-serif for UI (e.g. `Inter` or `Plus Jakarta Sans`), and an optional soft serif or handwritten-style accent font for headings/room titles to add warmth
- **Color palette**: warm neutrals as the base (cream, warm gray, soft beige) with a small set of accent colors for furniture categories (e.g. terracotta for seating, sage green for storage, dusty blue for tables) — keeps the 2D canvas readable at a glance by category color
- **Canvas background**: subtle grid lines (like graph paper) to reinforce the "floor plan" feel and help with visual snapping
- **Shadows/depth**: soft, minimal — avoid heavy skeuomorphism, keep it flat/modern but not sterile

## Layout — Editor Page (`/editor`)

```
┌─────────────────────────────────────────────┐
│ Top bar: Room name | Save | Share | Preview 3D│
├───────────┬───────────────────────────────────┤
│           │                                   │
│ Furniture │        2D Canvas (Konva)          │
│ Catalog   │        (drag/resize/rotate)       │
│ (sidebar, │                                   │
│ scrollable│                                   │
│ list w/   │                                   │
│ icons)    │                                   │
│           │                                   │
├───────────┴───────────────────────────────────┤
│ Bottom bar: selected item's controls           │
│ (color picker, rotate slider, delete button)   │
└─────────────────────────────────────────────┘
```

- Clicking "Preview 3D" opens a modal or slides in a full-screen `RoomPreview3D` view with an "Back to Editor" button — keeps 2D and 3D as distinct focused modes rather than cramming both on screen at once
- Furniture catalog items show a small colored icon + label, grouped by category with collapsible section headers

## Layout — Shared Room Page (`/room/[id]`)

```
┌─────────────────────────────────────────────┐
│ Room name, by "Anonymous" · Created [date]    │
├───────────────────┬───────────────────────────┤
│   2D View (static, │   3D View (interactive,  │
│   read-only)        │   orbit controls)        │
├───────────────────┴───────────────────────────┤
│         [ Duplicate This Room ] button         │
└─────────────────────────────────────────────┘
```

Side-by-side 2D + 3D on the share page (rather than a toggle) works well here since both are read-only and small — it helps viewers understand the space from both an overhead and an immersive angle at once.

## Landing Page (`/`)

- Hero section: short headline ("Design your dream room. Free. No sign-up."), a "Start Designing" button, and a rotating showcase of 2-3 public room 3D previews (auto-rotating camera, no interaction needed) to immediately show what the tool produces
- Below the fold: a gallery grid pulling recent/popular public rooms from `/gallery`, each card showing a static thumbnail (rendered 3D screenshot, generated client-side via `three.js`'s canvas-to-image on save) and a "View" link

## Interaction Details Worth Deciding Early

- **Selection state**: clicking a furniture item shows a `Transformer` handle for resize/rotate, and reveals its controls in the bottom bar
- **Snapping**: furniture snaps to a grid (e.g. 10cm) and optionally to other furniture edges — start with grid-only for MVP, edge-snapping is a nice v1.1 addition
- **Keyboard shortcuts**: Delete/Backspace removes selected item, arrow keys nudge position, R rotates 15° — small touches that make the editor feel considered
- **Empty states**: a friendly illustration + "Add your first piece of furniture" prompt when the canvas is empty, rather than a blank void