export interface WallOpening {
  id: string;
  type: 'door' | 'window' | 'opening';
  offset: number; // distance from wall start in cm
  width: number; // width in cm (e.g. 90 for door, 120 for window)
  height: number; // height in cm (e.g. 210 for door, 120 for window)
  elevation?: number; // height from floor in cm (e.g. 0 for door, 90 for window)
  rotation?: number; // local opening rotation in degrees; wall rotation is always inherited
}

export interface WallInstance {
  id: string;
  x: number;
  y: number;
  length: number; // in cm
  thickness?: number; // in cm (default: 12)
  height?: number; // in cm (default: 280)
  rotation: number; // degrees
  color?: string;
  openings?: WallOpening[];
}

export interface RoomShapePreset {
  id: 'rectangle' | 'l_shape' | 't_shape' | 'u_shape';
  label: string;
  description: string;
}

export interface RoomDesign {
  id: string | null;
  name: string;
  is_public?: boolean;
  unit?: 'm' | 'cm';
  shape?: 'rectangle' | 'l_shape' | 't_shape' | 'u_shape' | 'custom';
  room: { points: [number, number][]; wallHeight: number; floorColor: string; wallColor: string };
  furniture: FurnitureInstance[];
  walls?: WallInstance[];
}

export interface FurnitureInstance {
  id: string;
  type: string;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  color?: string;
  elevation?: number; // Height from floor in cm (e.g. 0 for floor, 74 for desk)
  placement?: 'floor' | 'surface';
}

export interface FurnitureCatalogItem {
  type: string;
  label: string;
  category: string;
  style: string[];
  default_width_cm: number;
  default_depth_cm: number;
  model_url: string;
  thumbnail_url: string;
  material: string | null;
  source_attribution: string | null;
  color: string;
}

export interface SavedRoom {
  id: string;
  name: string;
  layout: RoomDesign;
  owner_token?: string;
  owner_id?: string | null;
  fork_of?: string | null;
  like_count?: number;
  is_public?: boolean;
  is_hidden?: boolean;
  created_at?: string;
  thumbnail_url?: string | null;
}

/** Joined shape returned by trending_rooms view and explore queries. */
export interface RoomCard extends SavedRoom {
  username?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
  trending_score?: number;
}

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
}

export interface Comment {
  id: string;
  room_id: string;
  user_id: string;
  body: string;
  is_hidden: boolean;
  created_at: string;
  profiles?: Pick<Profile, 'username' | 'display_name' | 'avatar_url'>;
}
