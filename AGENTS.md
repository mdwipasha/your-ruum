# AI Agent Build Guide

This doc defines two things every phase prompt depends on: the **build order per phase**, and the **Phase Completion Report format** used to validate before moving forward. Phase numbers here match `FEATURES.md` exactly (Phase 1 Room Planner, Phase 2 Asset Library, Phase 3 3D, Phase 4 Community) — any execution prompt referencing "Phase 2" means `FEATURES.md`'s Phase 2, not a renumbered step.

Read alongside `README.md`, `ARCHITECTURE.md`, `DATA_SCHEMA.md`, `DESIGN.md`, and `FEATURES.md`.

---

## Phase 1 — Room Planner (MVP)

1. Scaffold Astro + React (islands) + TypeScript strict + Tailwind CSS
2. Define `RoomDesign` / `FurnitureInstance` types exactly per `ARCHITECTURE.md`'s "State shape" section
3. Set up Supabase project, create the `rooms` table per `DATA_SCHEMA.md`, apply the Phase 1 RLS policies
4. Build the 2D editor (`react-konva`): room shape + dimension inputs, hardcoded starter furniture catalog (5-6 items, colored rectangles), drag/select/resize/rotate via `Konva.Transformer`, delete, grid snapping
5. Wall/floor color pickers wired to `room.wallColor` / `room.floorColor`
6. Save flow: `owner_token` in `localStorage`, upsert to Supabase, redirect to `/room/[id]`
7. Read-only `/room/[id]` view
8. Export current layout as PNG via `stage.toDataURL()`

## Phase 2 — Asset Library

1. Migrate the hardcoded furniture array into the real `furniture_catalog` Supabase table per `DATA_SCHEMA.md`
2. Build category grouping and search (`ilike` on `label`) in `FurnitureCatalogPanel`
3. Add style tag filtering (`style text[]` column)
4. Add furniture metadata display (dimensions, material, source attribution) — no price field, per the FEATURES.md scope note
5. Confirm the 2D editor still works identically end to end with catalog data now coming from Supabase instead of a hardcoded array

## Phase 3 — 3D

1. Source matching low-poly `.glb` models (Poly Pizza / Kenney.nl) for catalog items; place in `/public/models/`
2. Build `RoomPreview3D.tsx`: extrude room dimensions into wall geometry, floor plane, ambient + directional lighting, `OrbitControls`
3. Implement the coordinate mapping in `ARCHITECTURE.md`'s "2D → 3D Coordinate Mapping" section — verify with one furniture piece before wiring all of them
4. Fallback colored-box rendering for any `type` without a loaded model
5. First-person "Walk Around" mode as an opt-in toggle, separate from the default orbit camera — include basic movement bounds/collision so users can't walk through walls
6. 3D screenshot export (`renderer.domElement.toDataURL()`), stored as `rooms.thumbnail_url`

## Phase 4 — Community

1. Replace `owner_token` with real Supabase Auth per `DATA_SCHEMA.md`'s "Migration Note" — claim existing anonymous rooms on first login, don't discard them
2. Build `profiles` table + basic profile page
3. Build `likes`, `saves`, `comments` tables and their RLS policies per `DATA_SCHEMA.md`
4. Rename "Duplicate" to "Remix" with visible lineage (`fork_of`)
5. Build Explore and Trending feeds — trending uses the time-decay scoring approach from `FEATURES.md`'s discussion note
6. Add the `is_hidden` moderation flag + a report action on rooms and comments before comments go live publicly

---

## Working Rules for the Agent

- Do not introduce any paid API or service at any point. If a task seems to need one, stop and flag it — check `FEATURES.md`'s "Explicitly Out of Scope" section first.
- Keep the `RoomDesign` JSON shape as the single source of truth across every phase — the 3D scene, the catalog, and community features all read from it; none of them hold a parallel copy that could drift out of sync.
- Prefer simple primitives over chasing perfect assets early — get each phase's full pipeline working end to end with placeholders before polishing.
- Do a manual smoke test after each phase before moving to the next.
- Ask before changing an existing table's schema once a later phase depends on it — extend, don't reshape.

## Phase Completion Report Format

At the end of each phase, report back using this structure before moving to the next phase:

```
### Phase [N] Completion Report — [Phase Name]

**Implemented:**
- (bullet list of what was actually built)

**Deviations from docs:**
- (anything that differs from README/ARCHITECTURE/DATA_SCHEMA/DESIGN/FEATURES, and why)

**Smoke test result:**
- (what was manually tested, pass/fail per item)

**Known issues / follow-ups:**
- (anything incomplete, flaky, or deferred — carry this into the next session's prompt)

**Status: PASS / FAIL**
```

If status is FAIL, do not proceed to the next phase in the same session, and do not carry the failure silently into the next session — it must appear in that session's prompt as known context.