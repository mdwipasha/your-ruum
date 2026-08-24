# Dream Room Designer

A free-to-use web app where anyone can design their dream room in a simple 2D top-down editor, then instantly preview it as an interactive 3D scene. No cost to build, no cost to run, no cost to use.

## Core Idea

1. User draws a room shape and places furniture on a 2D top-down canvas (drag, resize, rotate).
2. The 2D layout is stored as structured JSON (room shape + furniture list).
3. That same JSON is used to auto-generate a 3D scene — walls are extruded from the floor plan, furniture becomes 3D models placed at matching positions — so the user can walk/orbit around their room.
4. Designs can be saved and shared via a public link so other people can view or duplicate ("fork") them.

## Why This Stack Is Rp.0

| Need | Choice | Cost |
|---|---|---|
| Frontend framework | Astro + React islands + TypeScript | Free, open source |
| Styling | Tailwind CSS | Free, open source |
| 2D editor | react-konva (Konva.js) | Free, open source |
| 3D preview | React Three Fiber + drei (Three.js) | Free, open source |
| 3D furniture models | Poly Pizza / Kenney.nl (CC0) | Free, no attribution required |
| Backend + DB + Auth | Supabase Free Tier | Free (500MB DB, 1GB storage, 50k monthly active users) |
| Hosting | Vercel Free (Hobby) Tier | Free, generous bandwidth for personal projects |

No paid API calls anywhere in the pipeline (no AI image generation, no paid 3D model marketplace, no paid hosting tier needed for MVP scale).

## Tech Stack Summary

- **Astro** — page shell, routing, SEO-friendly static pages
- **React** — interactive islands (the editor, the 3D viewer, the gallery)
- **TypeScript** — type safety across the whole app
- **Tailwind CSS** — styling
- **react-konva** — 2D canvas editor (drag, resize, rotate, snap-to-grid)
- **React Three Fiber + drei** — 3D scene rendering from the same JSON data
- **Supabase** — Postgres DB, Auth (optional/anonymous), Storage (if custom thumbnails needed), Realtime (optional, for future collab features)
- **Vercel** — deployment, free tier

## Project Docs

- `ARCHITECTURE.md` — system design, data flow, the 2D→3D conversion pipeline
- `DATA_SCHEMA.md` — Supabase table structure and the room JSON format
- `DESIGN.md` — visual style, UI layout, component breakdown
- `FEATURES.md` — MVP scope, feature list, and roadmap phases
- `AI_AGENT_PROMPT.md` — structured prompt to drive an AI coding agent through building this project step by step

## MVP Definition (v1 Scope)

A user can, without logging in:
1. Pick a room shape (rectangle, L-shape) and set dimensions
2. Drag furniture from a catalog panel onto the 2D canvas
3. Resize/rotate/delete placed furniture
4. Click "Preview in 3D" and see an auto-generated 3D room they can orbit around
5. Save the design (creates an anonymous Supabase row) and get a shareable link
6. Anyone opening that link sees the same room and can click "Duplicate" to make their own editable copy

Everything beyond this (accounts, texture/color customization, furniture catalog expansion, mobile touch support, collaborative editing) is phased into `FEATURES.md` as v1.1+.

## Run locally

```bash
npm install
npm run dev
```

The editor works locally without a backend using browser storage. To enable shareable, cross-browser rooms and the database-backed Phase 2 catalog, create a free Supabase project, run the SQL files in `supabase/migrations/` in filename order, and populate `.env` from `.env.example`. No paid service is required.
