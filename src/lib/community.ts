/**
 * community.ts — Your Ruum Social & Community API
 */
import { supabase } from './supabase';
import { getOwnerToken, localRooms } from './room-repository';
import type { Comment, Profile, RoomCard, RoomDesign } from './types';

// ---------------------------------------------------------------------------
// Likes
// ---------------------------------------------------------------------------

export async function likeRoom(roomId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in to like rooms');
  const { error } = await supabase.from('likes').insert({ room_id: roomId, user_id: user.id });
  if (error && error.code !== '23505') throw error;
}

export async function unlikeRoom(roomId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in to unlike rooms');
  const { error } = await supabase
    .from('likes')
    .delete()
    .eq('room_id', roomId)
    .eq('user_id', user.id);
  if (error) throw error;
}

export async function hasLiked(roomId: string): Promise<boolean> {
  if (!supabase) return false;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase
    .from('likes')
    .select('room_id')
    .eq('room_id', roomId)
    .eq('user_id', user.id)
    .maybeSingle();
  return data !== null;
}

// ---------------------------------------------------------------------------
// Saves (bookmarks — private)
// ---------------------------------------------------------------------------

export async function saveBookmark(roomId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in to save rooms');
  const { error } = await supabase.from('saves').insert({ room_id: roomId, user_id: user.id });
  if (error && error.code !== '23505') throw error;
}

export async function unsaveBookmark(roomId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in to unsave rooms');
  const { error } = await supabase
    .from('saves')
    .delete()
    .eq('room_id', roomId)
    .eq('user_id', user.id);
  if (error) throw error;
}

export async function hasSaved(roomId: string): Promise<boolean> {
  if (!supabase) return false;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase
    .from('saves')
    .select('room_id')
    .eq('room_id', roomId)
    .eq('user_id', user.id)
    .maybeSingle();
  return data !== null;
}

// ---------------------------------------------------------------------------
// Comments
// ---------------------------------------------------------------------------

export async function getComments(roomId: string): Promise<Comment[]> {
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from('comments')
      .select('*, profiles(username, display_name, avatar_url)')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true });
    if (!error && data) return data as Comment[];
  } catch {
    // ignore
  }

  // Fallback query if profiles join is unavailable
  try {
    const { data, error } = await supabase
      .from('comments')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true });
    if (!error && data) return data as Comment[];
  } catch {
    // ignore
  }
  return [];
}

export async function addComment(roomId: string, body: string): Promise<Comment> {
  if (!supabase) throw new Error('Supabase not configured');
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in to comment');

  const { data, error } = await supabase
    .from('comments')
    .insert({ room_id: roomId, user_id: user.id, body: body.trim() })
    .select('*, profiles(username, display_name, avatar_url)')
    .single();

  if (error) {
    // Fallback insert without select join
    const fallback = await supabase
      .from('comments')
      .insert({ room_id: roomId, user_id: user.id, body: body.trim() })
      .select()
      .single();
    if (fallback.error) throw fallback.error;
    return fallback.data as Comment;
  }
  return data as Comment;
}

export async function deleteComment(commentId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const { error } = await supabase.from('comments').delete().eq('id', commentId);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Reporting
// ---------------------------------------------------------------------------

export async function reportRoom(roomId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const { error } = await supabase.rpc('report_room', { p_room_id: roomId });
  if (error) throw error;
}

export async function reportComment(commentId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const { error } = await supabase.rpc('report_comment', { p_comment_id: commentId });
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Explore — all public published rooms from any user
// ---------------------------------------------------------------------------

export async function getExplore(page = 0, pageSize = 24): Promise<RoomCard[]> {
  const localPublicRooms = localRooms().filter((r) => r.is_public !== false) as RoomCard[];

  if (!supabase) {
    return localPublicRooms.slice(page * pageSize, (page + 1) * pageSize);
  }

  try {
    const { data, error } = await supabase
      .from('rooms')
      .select(
        'id, name, thumbnail_url, like_count, fork_of, created_at, owner_id, is_public, layout, profiles(username, display_name, avatar_url)'
      )
      .eq('is_public', true)
      .eq('is_hidden', false)
      .order('created_at', { ascending: false })
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (!error && data && data.length > 0) {
      const flattened = data.map((item: any) => ({
        ...item,
        username: item.profiles?.username ?? null,
        display_name: item.profiles?.display_name ?? null,
        avatar_url: item.profiles?.avatar_url ?? null,
      }));
      return flattened as RoomCard[];
    }
  } catch (err) {
    console.warn('[community] getExplore joined query failed, trying simple query', err);
  }

  // Robust fallback without profiles join
  try {
    const { data, error } = await supabase
      .from('rooms')
      .select('id, name, thumbnail_url, like_count, fork_of, created_at, owner_id, is_public, layout')
      .eq('is_public', true)
      .eq('is_hidden', false)
      .order('created_at', { ascending: false })
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (!error && data && data.length > 0) {
      return data as RoomCard[];
    }
  } catch (err) {
    console.error('[community] getExplore fallback query error', err);
  }

  return localPublicRooms.slice(page * pageSize, (page + 1) * pageSize);
}

// ---------------------------------------------------------------------------
// Trending — time-decayed score
// ---------------------------------------------------------------------------

export async function getTrending(page = 0, pageSize = 24): Promise<RoomCard[]> {
  if (!supabase) {
    const local = localRooms().filter((r) => r.is_public !== false) as RoomCard[];
    return local.slice(page * pageSize, (page + 1) * pageSize);
  }

  try {
    const { data, error } = await supabase
      .from('trending_rooms')
      .select(
        'id, name, thumbnail_url, like_count, fork_of, created_at, owner_id, is_public, layout, username, display_name, avatar_url, trending_score'
      )
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (!error && data && data.length > 0) {
      return data as RoomCard[];
    }
  } catch (err) {
    console.warn('[community] getTrending view failed, falling back to explore', err);
  }

  return getExplore(page, pageSize);
}

// ---------------------------------------------------------------------------
// Remix
// ---------------------------------------------------------------------------

export async function remixRoom(sourceRoomId: string, sourceLayout: RoomDesign): Promise<string> {
  if (!supabase) {
    const newDesign: RoomDesign = {
      ...sourceLayout,
      id: null,
      name: `Remix of ${sourceLayout.name}`,
      is_public: true,
    };
    const saved = await (await import('./room-repository')).saveRoom(newDesign, true);
    return saved.id;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const ownerToken = getOwnerToken();

  const newLayout: RoomDesign = {
    ...sourceLayout,
    id: null,
    name: `Remix of ${sourceLayout.name}`,
    is_public: true,
  };

  const insertPayload: Record<string, unknown> = {
    name: newLayout.name,
    layout: newLayout,
    owner_token: user ? crypto.randomUUID() : ownerToken,
    fork_of: sourceRoomId,
    is_public: true,
  };
  if (user) insertPayload.owner_id = user.id;

  const { data, error } = await supabase.from('rooms').insert(insertPayload).select('id').single();
  if (error) throw error;
  return data.id as string;
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export async function getProfile(userId: string): Promise<Profile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) return null;
  return data as Profile | null;
}

export async function getProfileByUsername(username: string): Promise<Profile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', username)
    .maybeSingle();
  if (error) return null;
  return data as Profile | null;
}

export async function updateProfile(
  patch: Partial<Pick<Profile, 'display_name' | 'bio' | 'avatar_url'>>
): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in to update profile');
  const { error } = await supabase.from('profiles').update(patch).eq('id', user.id);
  if (error) throw error;
}

export async function getRoomsByUser(userId: string): Promise<RoomCard[]> {
  if (!supabase) {
    return localRooms() as RoomCard[];
  }
  const { data, error } = await supabase
    .from('rooms')
    .select(
      'id, name, thumbnail_url, like_count, fork_of, created_at, owner_id, is_public, layout, profiles(username, display_name, avatar_url)'
    )
    .eq('owner_id', userId)
    .eq('is_hidden', false)
    .order('created_at', { ascending: false });

  if (!error && data) {
    return data.map((item: any) => ({
      ...item,
      username: item.profiles?.username ?? null,
      display_name: item.profiles?.display_name ?? null,
      avatar_url: item.profiles?.avatar_url ?? null,
    })) as RoomCard[];
  }

  // Fallback query
  const fallback = await supabase
    .from('rooms')
    .select('id, name, thumbnail_url, like_count, fork_of, created_at, owner_id, is_public, layout')
    .eq('owner_id', userId)
    .eq('is_hidden', false)
    .order('created_at', { ascending: false });

  if (!fallback.error && fallback.data) {
    return fallback.data as RoomCard[];
  }
  return [];
}

export async function getSavedRooms(): Promise<RoomCard[]> {
  if (!supabase) return [];
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data, error } = await supabase
    .from('saves')
    .select(
      'rooms(id, name, thumbnail_url, like_count, fork_of, created_at, owner_id, is_public, layout, profiles(username, display_name, avatar_url))'
    )
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });
  if (error) return [];
  return (data ?? []).map((s: any) => s.rooms).filter(Boolean) as RoomCard[];
}
