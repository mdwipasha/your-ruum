import { lazy, Suspense, useEffect, useState } from 'react';
import { getCatalog, getRoom, getOwnerToken, updateRoomVisibility, deleteRoom } from '../lib/room-repository';
import {
  hasLiked,
  likeRoom,
  unlikeRoom,
  hasSaved,
  saveBookmark,
  unsaveBookmark,
  remixRoom,
} from '../lib/community';
import { getUser } from '../lib/auth';
import type { FurnitureCatalogItem, SavedRoom } from '../lib/types';
import type { User } from '../lib/auth';
import CommentsPanel from './CommentsPanel';

const RoomCanvas = lazy(() => import('./RoomCanvas'));
const RoomPreview3D = lazy(() => import('./RoomPreview3D'));

interface Props {
  roomId: string;
}

export default function SharedRoomView({ roomId }: Props) {
  const [room, setRoom] = useState<SavedRoom | null | undefined>(undefined);
  const [catalog, setCatalog] = useState<FurnitureCatalogItem[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [saved, setSaved] = useState(false);
  const [remixing, setRemixing] = useState(false);
  const [isPublic, setIsPublic] = useState<boolean>(true);
  const [statusMsg, setStatusMsg] = useState('');
  const [forkName, setForkName] = useState<string | null>(null);

  useEffect(() => {
    getRoom(roomId).then(async (r) => {
      setRoom(r);
      if (!r) return;
      setLikeCount(r.like_count ?? 0);
      setIsPublic(r.is_public !== false);

      // Fetch fork source name for lineage display
      if (r.fork_of) {
        const source = await getRoom(r.fork_of);
        if (source) setForkName(source.name);
      }
    });
    getCatalog().then(setCatalog);
    getUser().then(setUser);
  }, [roomId]);

  // Load like/save state once user is known
  useEffect(() => {
    if (!user) return;
    hasLiked(roomId).then(setLiked);
    hasSaved(roomId).then(setSaved);
  }, [user, roomId]);

  const localToken = typeof window !== 'undefined' ? getOwnerToken() : null;
  const isOwner =
    Boolean(user && room?.owner_id === user.id) ||
    Boolean(localToken && room?.owner_token === localToken);

  async function toggleLike() {
    if (!user) {
      window.location.assign('/auth');
      return;
    }
    try {
      if (liked) {
        await unlikeRoom(roomId);
        setLiked(false);
        setLikeCount((n) => Math.max(0, n - 1));
      } else {
        await likeRoom(roomId);
        setLiked(true);
        setLikeCount((n) => n + 1);
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not update like.');
    }
  }

  async function toggleSave() {
    if (!user) {
      window.location.assign('/auth');
      return;
    }
    try {
      if (saved) {
        await unsaveBookmark(roomId);
        setSaved(false);
      } else {
        await saveBookmark(roomId);
        setSaved(true);
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not update bookmark.');
    }
  }

  async function handleRemix() {
    if (!room) return;
    setRemixing(true);
    setStatusMsg('');
    try {
      const newId = await remixRoom(roomId, room.layout);
      window.location.assign(`/editor/${newId}`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not remix ruum.');
      setRemixing(false);
    }
  }

  async function handleToggleVisibility() {
    if (!user) {
      alert('Sign in required to make ruums private.');
      return;
    }
    try {
      const next = !isPublic;
      await updateRoomVisibility(roomId, next);
      setIsPublic(next);
      setStatusMsg(`Ruum visibility updated to ${next ? 'Public' : 'Private'}.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to update visibility.');
    }
  }

  async function handleDeleteRoom() {
    if (!confirm(`Delete ruum "${room?.name}"? This action cannot be undone.`)) return;
    try {
      await deleteRoom(roomId);
      window.location.assign('/explore');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to delete ruum.');
    }
  }

  async function shareRoom() {
    const url = window.location.href;
    const title = `Your Ruum — ${room?.name ?? 'Ruum Design'}`;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // cancelled
      }
    } else {
      await navigator.clipboard.writeText(url);
      setStatusMsg('Link copied to clipboard.');
      setTimeout(() => setStatusMsg(''), 3000);
    }
  }

  if (room === undefined) {
    return <div className="grid min-h-[400px] place-items-center text-sm font-semibold text-stone-500">Loading ruum…</div>;
  }

  if (!room) {
    return (
      <div className="mx-auto max-w-xl py-20 px-6 text-center">
        <h1 className="text-2xl font-black text-ink">Ruum Not Found</h1>
        <p className="mt-2 text-sm text-stone-500">This ruum does not exist or has been removed.</p>
        <a
          className="mt-6 inline-block rounded-full bg-terracotta px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-terracotta/90"
          href="/editor"
        >
          Create New Ruum
        </a>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 pb-20">
      {/* Fork Lineage */}
      {room.fork_of && (
        <div className="mb-3 flex items-center gap-1.5 text-xs font-medium text-stone-500">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" />
          </svg>
          <span>Remixed from</span>
          <a href={`/room/${room.fork_of}`} className="font-bold text-ink hover:underline">
            {forkName ?? 'Original Ruum'}
          </a>
        </div>
      )}

      {/* Header Info & Actions */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-terracotta">
              Ruum Design
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                isPublic ? 'bg-sage text-white' : 'bg-ink text-white'
              }`}
            >
              {isPublic ? 'Public' : 'Private'}
            </span>
          </div>
          <h1 className="mt-1 text-3xl font-black sm:text-4xl text-ink">{room.name}</h1>
          <p className="mt-1.5 text-xs text-stone-500">
            {room.owner_id ? (
              <a href={`/profile/${room.owner_id}`} className="font-semibold text-stone-700 hover:underline">
                View Creator Profile
              </a>
            ) : (
              <span>Anonymous Creator</span>
            )}
            {room.created_at ? <> · {new Date(room.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</> : ''}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Owner Actions */}
          {isOwner ? (
            <>
              <a
                href={`/editor/${room.id}`}
                id="edit-room-btn"
                className="rounded-full bg-terracotta px-5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-terracotta/90"
              >
                Edit Ruum
              </a>
              {user && (
                <button
                  onClick={handleToggleVisibility}
                  className="rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-700 transition-colors hover:border-ink"
                >
                  {isPublic ? 'Make Private' : 'Make Public'}
                </button>
              )}
              <button
                onClick={handleDeleteRoom}
                className="rounded-full border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 transition-colors hover:bg-red-100"
              >
                Delete
              </button>
            </>
          ) : (
            /* Non-Owner Actions */
            <button
              id="remix-btn"
              onClick={handleRemix}
              disabled={remixing}
              className="rounded-full bg-terracotta px-5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-terracotta/90 disabled:opacity-50"
            >
              {remixing ? 'Opening editor…' : 'Remix Ruum'}
            </button>
          )}

          {/* Like */}
          <button
            id="like-btn"
            onClick={toggleLike}
            aria-pressed={liked}
            className={`flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
              liked
                ? 'border-terracotta bg-terracotta text-white'
                : 'border-stone-300 bg-white text-stone-700 hover:border-terracotta hover:text-terracotta'
            }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 fill-current" viewBox="0 0 20 20">
              <path d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" />
            </svg>
            <span>{likeCount > 0 ? likeCount : ''} {liked ? 'Liked' : 'Like'}</span>
          </button>

          {/* Save / Bookmark */}
          <button
            id="save-btn"
            onClick={toggleSave}
            aria-pressed={saved}
            className={`flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
              saved
                ? 'border-blueprint bg-blueprint text-white'
                : 'border-stone-300 bg-white text-stone-700 hover:border-blueprint hover:text-blueprint'
            }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 fill-current" viewBox="0 0 20 20">
              <path d="M5 4a2 2 0 012-2h6a2 2 0 012 2v14l-5-2.5L5 18V4z" />
            </svg>
            <span>{saved ? 'Saved' : 'Save'}</span>
          </button>

          {/* Share */}
          <button
            onClick={() => void shareRoom()}
            className="flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-700 transition-colors hover:border-terracotta hover:text-terracotta"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            <span>Share</span>
          </button>
        </div>
      </div>

      {statusMsg && <p className="mt-3 text-xs font-semibold text-terracotta">{statusMsg}</p>}

      {/* 2D / 3D Layout Grid */}
      <div className="mt-6 grid overflow-hidden rounded-xl border border-stone-200 bg-paper xl:grid-cols-2 shadow-sm">
        <Suspense
          fallback={
            <div className="grid min-h-[480px] place-items-center bg-stone-100 text-xs font-semibold text-stone-500">
              Loading 2D canvas…
            </div>
          }
        >
          <RoomCanvas design={room.layout} catalog={catalog} />
        </Suspense>
        <Suspense
          fallback={
            <div className="grid min-h-[480px] place-items-center bg-stone-100 text-xs font-semibold text-stone-500">
              Loading 3D preview…
            </div>
          }
        >
          <RoomPreview3D design={room.layout} catalog={catalog} />
        </Suspense>
      </div>

      {/* Comments Section */}
      <CommentsPanel roomId={roomId} />
    </div>
  );
}
