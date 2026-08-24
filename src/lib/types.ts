export interface RoomDesign { id: string | null; name: string; room: { points: [number, number][]; wallHeight: number; floorColor: string; wallColor: string; }; furniture: FurnitureInstance[]; }
export interface FurnitureInstance { id: string; type: string; x: number; y: number; rotation: number; scale: number; color?: string; }
export interface FurnitureCatalogItem { type: string; label: string; category: string; style: string[]; default_width_cm: number; default_depth_cm: number; model_url: string; thumbnail_url: string; material: string | null; source_attribution: string | null; color: string; }
export interface SavedRoom { id: string; name: string; layout: RoomDesign; owner_token?: string; created_at?: string; thumbnail_url?: string | null; }
