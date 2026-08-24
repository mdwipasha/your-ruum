import { LOCAL_CATALOG } from './defaults';
import { supabase } from './supabase';
import type { FurnitureCatalogItem, RoomDesign, SavedRoom } from './types';

const ROOMS_KEY = 'dream-room-local-rooms'; const TOKEN_KEY = 'dream-room-owner-token';
function uid() { return crypto.randomUUID(); }
export function getOwnerToken(): string { const saved = localStorage.getItem(TOKEN_KEY); if (saved) return saved; const token = uid(); localStorage.setItem(TOKEN_KEY, token); return token; }
function localRooms(): SavedRoom[] { try { return JSON.parse(localStorage.getItem(ROOMS_KEY) ?? '[]') as SavedRoom[]; } catch { return []; } }
function setLocalRooms(rooms: SavedRoom[]) { localStorage.setItem(ROOMS_KEY, JSON.stringify(rooms)); }

export async function saveRoom(design: RoomDesign): Promise<SavedRoom> {
  const ownerToken = getOwnerToken();
  if (supabase) {
    if (design.id) { const { data, error } = await supabase.rpc('update_room_with_token', { p_id: design.id, p_owner_token: ownerToken, p_name: design.name, p_layout: design }); if (error) throw error; const room = Array.isArray(data) ? data[0] : data; if (!room) throw new Error('This browser does not own the room.'); return { ...room, layout: room.layout as RoomDesign }; }
    const { data, error } = await supabase.from('rooms').insert({ name: design.name, layout: design, owner_token: ownerToken }).select().single(); if (error) throw error; return { ...data, layout: data.layout as RoomDesign };
  }
  const id = design.id ?? uid(); const saved: SavedRoom = { id, name: design.name, layout: { ...design, id }, owner_token: ownerToken, created_at: new Date().toISOString() }; const rooms = localRooms().filter((room) => room.id !== id); rooms.push(saved); setLocalRooms(rooms); return saved;
}
export async function getRoom(id: string): Promise<SavedRoom | null> { if (supabase) { const { data, error } = await supabase.from('rooms').select('id,name,layout,created_at,thumbnail_url').eq('id', id).single(); if (error) return null; return { ...data, layout: { ...(data.layout as RoomDesign), id: data.id } }; } return localRooms().find((room) => room.id === id) ?? null; }
export async function saveRoomThumbnail(id: string, imageDataUrl: string): Promise<string> {
  const ownerToken = getOwnerToken();
  if (supabase) {
    const blob = await (await fetch(imageDataUrl)).blob();
    const path = `${ownerToken}/${id}-${Date.now()}.jpg`;
    const { error: uploadError } = await supabase.storage.from('room-thumbnails').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
    if (uploadError) throw uploadError;
    const { data: publicUrl } = supabase.storage.from('room-thumbnails').getPublicUrl(path);
    const { data, error } = await supabase.rpc('update_room_thumbnail_with_token', { p_id: id, p_owner_token: ownerToken, p_thumbnail_url: publicUrl.publicUrl });
    if (error || !(Array.isArray(data) ? data[0] : data)) throw error ?? new Error('This browser does not own the room.');
    return publicUrl.publicUrl;
  }
  const rooms = localRooms(); const room = rooms.find((candidate) => candidate.id === id && candidate.owner_token === ownerToken);
  if (!room) throw new Error('This browser does not own the room.'); room.thumbnail_url = imageDataUrl; setLocalRooms(rooms); return imageDataUrl;
}
function filterLocalCatalog(filters: { search?: string; category?: string; style?: string }) { return LOCAL_CATALOG.filter((item) => (!filters.search || item.label.toLowerCase().includes(filters.search.toLowerCase())) && (!filters.category || filters.category === 'All' || item.category === filters.category) && (!filters.style || filters.style === 'All' || item.style.includes(filters.style))); }
export async function getCatalog(filters: { search?: string; category?: string; style?: string } = {}): Promise<FurnitureCatalogItem[]> {
  if (!supabase) return filterLocalCatalog(filters);
  let query = supabase.from('furniture_catalog').select('*').order('category').order('label');
  if (filters.search) query = query.ilike('label', `%${filters.search}%`);
  if (filters.category && filters.category !== 'All') query = query.eq('category', filters.category);
  if (filters.style && filters.style !== 'All') query = query.contains('style', [filters.style]);
  const { data, error } = await query;
  if (!error && data?.length) return data.map((item) => ({ ...item, color: categoryColor(item.category) }));
  // A configured but unseeded/temporarily unavailable project must not leave the editor unusable.
  return filterLocalCatalog(filters);
}
export function categoryColor(category: string): string { return ({ Seating: '#bf684e', Tables: '#5d84a2', Storage: '#8aa17b', Bedroom: '#8a7ca1', Lighting: '#d4a94c' } as Record<string, string>)[category] ?? '#8c8178'; }
