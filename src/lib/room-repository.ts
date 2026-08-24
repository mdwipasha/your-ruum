import { LOCAL_CATALOG } from './defaults';
import { supabase } from './supabase';
import type { FurnitureCatalogItem, RoomDesign, SavedRoom } from './types';

const ROOMS_KEY = 'your-ruum-local-rooms';
const LEGACY_ROOMS_KEY = 'dream-room-local-rooms';
const TOKEN_KEY = 'your-ruum-owner-token';
const LEGACY_TOKEN_KEY = 'dream-room-owner-token';

function uid() {
  return crypto.randomUUID();
}

export function getOwnerToken(): string {
  if (typeof localStorage === 'undefined') return uid();
  const saved = localStorage.getItem(TOKEN_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY);
  if (saved) {
    localStorage.setItem(TOKEN_KEY, saved);
    return saved;
  }
  const token = uid();
  localStorage.setItem(TOKEN_KEY, token);
  return token;
}

export function localRooms(): SavedRoom[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ROOMS_KEY) || localStorage.getItem(LEGACY_ROOMS_KEY);
    return JSON.parse(raw ?? '[]') as SavedRoom[];
  } catch {
    return [];
  }
}

export function setLocalRooms(rooms: SavedRoom[]) {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(ROOMS_KEY, JSON.stringify(rooms));
}

// ---------------------------------------------------------------------------
// Save room — prefer owner_id (logged-in), fall back to owner_token.
// ---------------------------------------------------------------------------
export async function saveRoom(design: RoomDesign, isPublic = true): Promise<SavedRoom> {
  const ownerToken = getOwnerToken();

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // If user is not logged in, room MUST be public
    const finalIsPublic = user ? isPublic : true;

    if (design.id) {
      if (user) {
        // Try direct update with RLS (owners can update their rooms)
        const { data: updateData, error: updateError } = await supabase
          .from('rooms')
          .update({
            name: design.name,
            layout: design,
            is_public: finalIsPublic,
          })
          .eq('id', design.id)
          .eq('owner_id', user.id)
          .select()
          .maybeSingle();

        if (!updateError && updateData) {
          return { ...updateData, layout: updateData.layout as RoomDesign };
        }

        // Try RPC
        try {
          const { data, error } = await supabase.rpc('update_room_with_owner', {
            p_id: design.id,
            p_name: design.name,
            p_layout: design,
            p_is_public: finalIsPublic,
          });
          if (!error && data) {
            const room = Array.isArray(data) ? data[0] : data;
            if (room) return { ...room, layout: room.layout as RoomDesign };
          }
        } catch {
          // ignore and fall through
        }
      }

      // Token-based fallback for anonymous room updates
      const { data, error } = await supabase.rpc('update_room_with_token', {
        p_id: design.id,
        p_owner_token: ownerToken,
        p_name: design.name,
        p_layout: design,
      });
      if (error) throw error;
      const room = Array.isArray(data) ? data[0] : data;
      if (!room) throw new Error('This browser does not own the room.');
      return { ...room, layout: room.layout as RoomDesign };
    }

    // New room insert
    const insertPayload: Record<string, unknown> = {
      name: design.name,
      layout: design,
      owner_token: ownerToken,
      is_public: finalIsPublic,
    };
    if (user) insertPayload.owner_id = user.id;

    const { data, error } = await supabase.from('rooms').insert(insertPayload).select().single();
    if (error) throw error;
    return { ...data, layout: data.layout as RoomDesign };
  }

  // Local-storage fallback (when offline / no Supabase)
  const id = design.id ?? uid();
  const saved: SavedRoom = {
    id,
    name: design.name,
    layout: { ...design, id, is_public: isPublic },
    owner_token: ownerToken,
    is_public: isPublic,
    created_at: new Date().toISOString(),
  };
  const rooms = localRooms().filter((r) => r.id !== id);
  rooms.push(saved);
  setLocalRooms(rooms);
  return saved;
}

// ---------------------------------------------------------------------------
// Get room (client side)
// ---------------------------------------------------------------------------
export async function getRoom(id: string): Promise<SavedRoom | null> {
  if (supabase) {
    const { data, error } = await supabase
      .from('rooms')
      .select('id, name, layout, created_at, thumbnail_url, owner_id, owner_token, is_public, fork_of, like_count')
      .eq('id', id)
      .maybeSingle();
    if (!error && data) {
      return { ...data, layout: { ...(data.layout as RoomDesign), id: data.id } };
    }
  }
  return localRooms().find((r) => r.id === id) ?? null;
}

// ---------------------------------------------------------------------------
// Get room (server side for Astro SSR OpenGraph)
// ---------------------------------------------------------------------------
export async function getRoomServer(id: string): Promise<SavedRoom | null> {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('rooms')
        .select('id, name, layout, created_at, thumbnail_url, owner_id, is_public, fork_of, like_count')
        .eq('id', id)
        .maybeSingle();
      if (!error && data) {
        return { ...data, layout: { ...(data.layout as RoomDesign), id: data.id } };
      }
    } catch {
      return null;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Update room visibility
// ---------------------------------------------------------------------------
export async function updateRoomVisibility(id: string, isPublic: boolean): Promise<void> {
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Sign in required to change ruum visibility.');

    const { error } = await supabase
      .from('rooms')
      .update({ is_public: isPublic })
      .eq('id', id)
      .eq('owner_id', user.id);
    if (error) throw error;
    return;
  }

  const rooms = localRooms();
  const room = rooms.find((r) => r.id === id);
  if (room) {
    room.is_public = isPublic;
    if (room.layout) room.layout.is_public = isPublic;
    setLocalRooms(rooms);
  }
}

// ---------------------------------------------------------------------------
// Delete room
// ---------------------------------------------------------------------------
export async function deleteRoom(id: string): Promise<void> {
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const ownerToken = getOwnerToken();

    let query = supabase.from('rooms').delete().eq('id', id);
    if (user) {
      query = query.eq('owner_id', user.id);
    } else {
      query = query.eq('owner_token', ownerToken);
    }
    const { error } = await query;
    if (error) throw error;
  }

  const rooms = localRooms().filter((r) => r.id !== id);
  setLocalRooms(rooms);
}

// ---------------------------------------------------------------------------
// Save thumbnail
// ---------------------------------------------------------------------------
export async function saveRoomThumbnail(id: string, imageDataUrl: string): Promise<string> {
  const ownerToken = getOwnerToken();

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const storagePath = user
      ? `${user.id}/${id}-${Date.now()}.jpg`
      : `${ownerToken}/${id}-${Date.now()}.jpg`;

    const blob = await (await fetch(imageDataUrl)).blob();
    const { error: uploadError } = await supabase.storage
      .from('room-thumbnails')
      .upload(storagePath, blob, { contentType: 'image/jpeg', upsert: false });
    if (uploadError) throw uploadError;

    const { data: publicUrl } = supabase.storage.from('room-thumbnails').getPublicUrl(storagePath);

    if (user) {
      const { data, error } = await supabase.rpc('update_room_thumbnail_with_owner', {
        p_id: id,
        p_thumbnail_url: publicUrl.publicUrl,
      });
      if (!error && (Array.isArray(data) ? data[0] : data)) return publicUrl.publicUrl;
    }

    const { data, error } = await supabase.rpc('update_room_thumbnail_with_token', {
      p_id: id,
      p_owner_token: ownerToken,
      p_thumbnail_url: publicUrl.publicUrl,
    });
    if (error || !(Array.isArray(data) ? data[0] : data)) {
      throw error ?? new Error('This browser does not own the room.');
    }
    return publicUrl.publicUrl;
  }

  const rooms = localRooms();
  const room = rooms.find((r) => r.id === id && r.owner_token === ownerToken);
  if (!room) throw new Error('This browser does not own the room.');
  room.thumbnail_url = imageDataUrl;
  setLocalRooms(rooms);
  return imageDataUrl;
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------
function filterLocalCatalog(filters: { search?: string; category?: string; style?: string }) {
  return LOCAL_CATALOG.filter(
    (item) =>
      (!filters.search || item.label.toLowerCase().includes(filters.search.toLowerCase())) &&
      (!filters.category || filters.category === 'All' || item.category === filters.category) &&
      (!filters.style || filters.style === 'All' || item.style.includes(filters.style))
  );
}

export async function getCatalog(
  filters: { search?: string; category?: string; style?: string } = {}
): Promise<FurnitureCatalogItem[]> {
  if (!supabase) return filterLocalCatalog(filters);
  let query = supabase.from('furniture_catalog').select('*').order('category').order('label');
  if (filters.search) query = query.ilike('label', `%${filters.search}%`);
  if (filters.category && filters.category !== 'All') query = query.eq('category', filters.category);
  if (filters.style && filters.style !== 'All') query = query.contains('style', [filters.style]);
  const { data, error } = await query;
  if (!error && data?.length)
    return data.map((item) => ({ ...item, color: categoryColor(item.category) }));
  return filterLocalCatalog(filters);
}

export function categoryColor(category: string): string {
  return (
    ({
      Seating: '#bf684e',
      Tables: '#5d84a2',
      Storage: '#8aa17b',
      Bedroom: '#8a7ca1',
      Lighting: '#d4a94c',
      'Family Room': '#bf684e',
      Kitchen: '#8aa17b',
      Bathroom: '#77a5b5',
      'Gaming Room': '#56627d',
      Decor: '#5f936a',
    } as Record<string, string>)[category] ?? '#8c8178'
  );
}
