# Features & Roadmap

Product direction: **Room Planner → Asset Library → 3D → Social Platform for Interior Design**. Each phase should ship as a usable product on its own before moving to the next — don't start Phase 2 work until Phase 1 is live and usable end to end.

## Phase 1 — Room Planner (MVP)

Goal: **anyone can build a room from scratch, entirely in 2D, and take something away from it.**

- [ ] Create room, set dimensions (rectangle first, polygon later)
- [ ] 2D top-down canvas
- [ ] Drag, rotate, resize, delete furniture
- [ ] Wall color / floor color picker
- [ ] Save room (anonymous, `localStorage` owner token — see `DATA_SCHEMA.md`)
- [ ] **Export image** — download the 2D layout as a PNG (Konva's `stage.toDataURL()` does this natively, client-side, no extra service needed)
- [ ] Shareable link (`/room/[id]`)

*Added vs. original doc: export image was already scoped for 3D screenshots in v1.1 — pulling a 2D export into Phase 1 is trivial (one line via Konva) and gives every user a concrete takeaway even before 3D exists. Worth keeping in Phase 1 exactly as you've scoped it.*

## Phase 2 — Asset Library

Goal: furniture stops being a flat hardcoded array and becomes a real, browsable catalog.

- [ ] Furniture catalog (move from hardcoded array to the `furniture_catalog` Supabase table — see updated `DATA_SCHEMA.md`)
- [ ] Categories (seating, tables, storage, bedroom, lighting, decor, etc.)
- [ ] Search (by name, `ilike` query on `label`)
- [ ] Filters (by category, by style tag, by price range if price is used — see discussion below)
- [ ] Styles (tag each item: minimalist, scandinavian, industrial, modern, traditional, etc. — powers both filtering and future "style-matching" suggestions)
- [ ] Furniture metadata (dimensions, material, brand/source attribution for CC0 assets)

*Price dropped from scope for now — can revisit as a metadata-only field later if it turns out useful, but no need to build it in Phase 2.*

## Phase 3 — 3D

Goal: the wow-factor layer, built on top of a data model that hasn't changed since Phase 1.

- [ ] Three.js / React Three Fiber integration
- [ ] 3D room generated from the same room JSON (wall extrusion, floor plane — per `ARCHITECTURE.md`)
- [ ] Camera (orbit controls for browsing)
- [ ] Lighting (ambient + directional, as scoped)
- [ ] Materials (map furniture `color`/style metadata from Phase 2 into actual 3D material properties — this is why Phase 2's metadata matters before Phase 3 starts)
- [ ] First-person camera (walk-through mode)
- [ ] **3D screenshot export** — same export-image idea as Phase 1, now capturing the 3D canvas (`renderer.domElement.toDataURL()`), useful for gallery thumbnails in Phase 4

*Suggestion: keep orbit mode as the default and make first-person opt-in ("Walk Around" button). First-person navigation on a small room is easy to get wrong (getting stuck in corners, no collision handling) — worth treating collision/movement bounds as its own small task rather than assuming it falls out of adding a camera.*

## Phase 4 — Community

Goal: the product becomes a social platform for interior design, not just a personal tool.

- [ ] Public rooms (already exists as a concept via `is_public`, now becomes a first-class feed)
- [ ] Profiles (requires real Supabase Auth — this is the point where the anonymous `owner_token` system from Phase 1 needs to be replaced or bridged, see `DATA_SCHEMA.md` update)
- [ ] Likes
- [ ] Comments
- [ ] Saves (bookmarking someone else's room without duplicating/editing it — distinct from "remix")
- [ ] Remix (this is the existing "Duplicate" feature, renamed and extended with visible lineage — "remixed from [original]")
- [ ] Explore (browsable feed beyond just "recent" — by category, by style, by most-remixed)
- [ ] Trending (needs a ranking approach — see discussion below)

**Worth discussing — moderation:** the moment comments and public profiles exist, there's a moderation surface (spam, abuse, inappropriate room names/comments). Even a lightweight version matters: a "report" button that flags a row for manual review, and a simple `is_hidden` column checked in `RLS`/queries. This doesn't need to be built in Phase 4's first pass, but it should be scoped before comments go live publicly, not after a problem shows up.

**Worth discussing — trending algorithm:** simplest viable approach is a time-decayed score computed at query time or via a scheduled Supabase Edge Function, e.g. `score = likes / (hours_since_created + 2)^1.5` (a basic "hot" ranking, same shape as Reddit/HN's algorithm). Cheap to compute, no separate infra needed, and can be refined later once there's real usage data to tune against.

## Additional Suggestions Not in Either List

- **Onboarding/empty state for Phase 1**: a tiny pre-built example room users can open and tweak, rather than a totally blank canvas on first visit — lowers the "what do I even do" barrier for a completely new visitor
- **Room dimensions input in real units** (meters/feet toggle) rather than raw canvas numbers — makes the tool feel like a real planning tool, not a toy, and costs nothing extra
- **"Copy link" + basic Open Graph meta tags on `/room/[id]`** so shared links preview nicely on WhatsApp/social media (a static preview image via the 3D screenshot export makes shares look good with near-zero extra work)
- **Rate limiting on saves/comments** at the Supabase RLS or Edge Function level once Phase 4 ships — anonymous+free-tier is an easy target for spam bots if there's no friction at all

## Explicitly Out of Scope (for cost/complexity reasons)

- AI-generated room images or AI furniture suggestions (requires paid inference APIs at any real scale — revisit only if a genuinely free-tier-sufficient model/API becomes available)
- Real-time multiplayer co-editing of the same room (Supabase Realtime could support this later, but adds meaningful complexity — not needed for the core value proposition)
- Photorealistic rendering/ray tracing (Three.js's standard renderer is enough for a clean, stylized preview; photorealism would need server-side rendering, which isn't free at scale)
- Real e-commerce/checkout for furniture (affiliate links to external retailers are fine and cheap; an actual cart/payment flow is a different product)
- Furniture pricing (dropped from Phase 2 scope — reference-only price could be revisited later, but not part of the current build)