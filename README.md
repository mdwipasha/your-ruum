# Your Ruum

A free-to-use web app where anyone can design their dream room in a simple 2D top-down editor, then instantly preview it as an interactive 3D scene. No cost to build, no cost to run, no cost to use.

## Core Idea

1. User draws a room shape and places furniture on a 2D top-down canvas (drag, resize, rotate, layering).
2. The 2D layout is stored as structured JSON (room shape + furniture list).
3. That same JSON is used to auto-generate a 3D scene — walls are extruded from the floor plan, furniture becomes 3D models placed at matching positions and elevations — so the user can walk/orbit around their room.
4. Designs can be saved (Public / Private) and shared via a public link so other people can view or remix them.

## Tech Stack Summary

- **Astro** — page shell, routing, SEO & OpenGraph meta tags
- **React** — interactive islands (the editor, the 3D viewer, community gallery)
- **TypeScript** — type safety across the whole app
- **Tailwind CSS** — styling
- **react-konva** — 2D canvas editor (drag, resize, rotate, layer order)
- **React Three Fiber + drei** — 3D scene rendering from the same JSON data
- **Supabase** — Postgres DB, Auth, Storage, Community (likes, saves, comments)
- **Vercel** — deployment, free tier

## Run locally

```bash
npm install
npm run dev
```
