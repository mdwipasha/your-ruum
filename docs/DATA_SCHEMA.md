# Data Schema

## Supabase Tables

### `rooms`

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` (PK, default `gen_random_uuid()`) | shareable identifier, used in `/room/[id]` |
| `name` | `text` | user-given title, default "Untitled Room" |
| `layout` | `jsonb` | the full `RoomDesign` object (room shape + furniture array) |
| `owner_token` | `uuid` | anonymous ownership token stored in the visitor's `localStorage`; lets the same browser edit its own rooms without login (Phase 1) |
| `owner_id` | `uuid`, nullable, FK → `profiles.id` | Phase 4: real account ownership once Auth exists; nullable so Phase 1-3 anonymous rooms keep working |
| `is_public` | `boolean` | default `true` — controls whether it shows in `/gallery` |
| `fork_of` | `uuid`, nullable, FK → `rooms.id` | set when a room was created via "Duplicate"/"Remix" |
| `like_count` | `int`, default `0` | Phase 4: denormalized counter, updated via trigger on `likes` insert/delete — avoids a `COUNT()` query on every gallery render |
| `thumbnail_url` | `text`, nullable | Phase 1.1+/Phase 3: stored screenshot (2D or 3D export) used on gallery/explore cards |
| `is_hidden` | `boolean`, default `false` | Phase 4 soft-moderation flag |
| `created_at` | `timestamptz` | default `now()` |
| `updated_at` | `timestamptz` | default `now()`, updated via trigger on row update |

### `furniture_catalog`

Hardcoded array in Phase 1 (simplest for MVP); becomes a real table starting Phase 2, once search/filter/categories need to query something dynamic.

| Column | Type | Notes |
|---|---|---|
| `type` | `text` (PK) | e.g. `sofa_2seat`, `bed_queen` |
| `label` | `text` | display name, e.g. "2-Seater Sofa" |
| `category` | `text` | e.g. `seating`, `sleeping`, `storage`, `tables` |
| `style` | `text[]` | Phase 2: style tags, e.g. `{minimalist, scandinavian}` — an array so one item can match multiple styles |
| `default_width_cm` | `int` | used for default 2D bounding box |
| `default_depth_cm` | `int` | |
| `model_url` | `text` | path to `.glb` file, e.g. `/models/sofa_2seat.glb` |
| `thumbnail_url` | `text` | icon shown in the catalog panel |
| `material` | `text`, nullable | Phase 2 metadata, e.g. "oak wood", "linen upholstery" |
| `source_attribution` | `text`, nullable | credit for the CC0 model source (Poly Pizza / Kenney), even though not legally required, good practice |

### `profiles` (Phase 4)

Created once real Supabase Auth replaces the anonymous `owner_token` system.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` (PK) | matches `auth.users.id` |
| `username` | `text`, unique | |
| `display_name` | `text` | |
| `avatar_url` | `text`, nullable | |
| `bio` | `text`, nullable | |
| `created_at` | `timestamptz` | default `now()` |

`rooms.owner_token` (Phase 1) and `rooms.owner_id` (Phase 4, FK → `profiles.id`) can coexist — see the migration note at the bottom of this doc for how anonymous rooms bridge into real accounts.

### `likes` (Phase 4)

| Column | Type | Notes |
|---|---|---|
| `room_id` | `uuid`, FK → `rooms.id` | |
| `user_id` | `uuid`, FK → `profiles.id` | |
| `created_at` | `timestamptz` | default `now()` |

Composite primary key `(room_id, user_id)` — prevents double-liking and makes "did this user like this room" a simple existence check.

### `saves` (Phase 4)

Same shape as `likes`, kept as a separate table rather than a boolean flag, since "saved" and "liked" are conceptually different actions (bookmark vs. public endorsement) and may diverge in behavior later (e.g. saves stay private, likes are public counts).

| Column | Type | Notes |
|---|---|---|
| `room_id` | `uuid`, FK → `rooms.id` | |
| `user_id` | `uuid`, FK → `profiles.id` | |
| `created_at` | `timestamptz` | default `now()` |

### `comments` (Phase 4)

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` (PK) | |
| `room_id` | `uuid`, FK → `rooms.id` | |
| `user_id` | `uuid`, FK → `profiles.id` | |
| `body` | `text` | |
| `is_hidden` | `boolean`, default `false` | soft-moderation flag — see `FEATURES.md` moderation note |
| `created_at` | `timestamptz` | default `now()` |

## Row Level Security (RLS)

Since there's no forced login, RLS needs to allow:
- `SELECT`: anyone can read rows where `is_public = true`, or where `owner_token` matches their own (for private drafts, if added later)
- `INSERT`: anyone can insert (anonymous creation allowed)
- `UPDATE` / `DELETE`: only allowed where `owner_token` matches the token sent in the request (passed via a custom header or matched against a value the client includes in the request body, validated by a Postgres function — since there's no real auth session, this is a soft ownership check, not a hard security boundary; sufficient for a free hobby project, not for anything holding sensitive data)

```sql
-- Example policy sketch
create policy "public rooms are readable"
  on rooms for select
  using (is_public = true);

create policy "anyone can insert a room"
  on rooms for insert
  with check (true);
```

For stricter ownership later, migrating to real Supabase Auth (even anonymous auth sessions, which Supabase supports natively) is the recommended upgrade path — see `FEATURES.md` roadmap.

Once Phase 4 tables (`likes`, `saves`, `comments`, `profiles`) exist, their RLS is more standard since real Auth is required by that point:
- `likes`/`saves`: `INSERT`/`DELETE` only where `user_id = auth.uid()`; `SELECT` open to everyone (counts are public)
- `comments`: `INSERT` only where `user_id = auth.uid()` and the user is signed in; `SELECT` open where `is_hidden = false`; `UPDATE`/`DELETE` only by the comment's own author (or a moderator role, if that's added later)

## `RoomDesign` JSON Shape (stored in `rooms.layout`)

```json
{
  "room": {
    "points": [[0,0], [400,0], [400,300], [0,300]],
    "wallHeight": 280,
    "floorColor": "#e8dcc8",
    "wallColor": "#f5f0e6"
  },
  "furniture": [
    {
      "id": "f1",
      "type": "sofa_2seat",
      "x": 100,
      "y": 50,
      "rotation": 0,
      "scale": 1,
      "color": "#a3b18a"
    },
    {
      "id": "f2",
      "type": "table_round",
      "x": 250,
      "y": 150,
      "rotation": 45,
      "scale": 1
    }
  ]
}
```

- All position/size values in centimeters, keeping numbers human-readable and matching real-world room dimensions
- `points` describes the room polygon in a consistent winding order (clockwise), which matters for correctly extruding walls in the 3D pipeline described in `ARCHITECTURE.md`

## Migration Note: Anonymous → Real Accounts (Phase 1-3 → Phase 4)

When Phase 4 introduces real Supabase Auth, existing anonymous rooms shouldn't be orphaned or lost:

1. On first login, check `localStorage` for an existing `owner_token`
2. Run a one-time claim: `UPDATE rooms SET owner_id = auth.uid() WHERE owner_token = <local token>`
3. Keep `owner_token` on the row afterward (don't null it out) — it's harmless to keep and avoids a destructive migration step
4. New rooms created after login set `owner_id` directly and can skip generating an `owner_token` at all

This means Phase 1-3 can ship and get real usage before any account system exists, without a "sorry, your rooms are gone" moment when Phase 4 lands.