import { useEffect, useState } from 'react';
import type { RoomCard as RoomCardType } from '../lib/types';
import { remixRoom } from '../lib/community';
import { deleteRoom, getOwnerToken, updateRoomVisibility } from '../lib/room-repository';
import { getUser } from '../lib/auth';
import type { User } from '../lib/auth';

interface Props {
  room: RoomCardType;
  showAuthor?: boolean;
  onDeleted?: (id: string) => void;
}

export default function RoomCard({ room, showAuthor = true, onDeleted }: Props) {
  const [remixing, setRemixing] = useState(false);
  const [error, setError] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [isPublic, setIsPublic] = useState(room.is_public !== false);
  const [updatingVisibility, setUpdatingVisibility] = useState(false);

  useEffect(() => {
    getUser().then(setUser);
  }, []);

  const localToken = typeof window !== 'undefined' ? getOwnerToken() : null;
  const isOwner =
    (user && room.owner_id === user.id) ||
    (localToken && room.owner_token === localToken);

  const authorName = room.display_name || room.username || 'Anonymous';
  const date = room.created_at
    ? new Date(room.created_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : '';

  async function handleRemix(e: React.MouseEvent) {
    e.preventDefault();
    setRemixing(true);
    setError('');
    try {
      const newId = await remixRoom(room.id, room.layout);
      window.location.assign(`/editor/${newId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remix');
      setRemixing(false);
    }
  }

  async function handleToggleVisibility(e: React.MouseEvent) {
    e.preventDefault();
    if (!user) {
      alert('Sign in required to make ruums private.');
      return;
    }
    setUpdatingVisibility(true);
    try {
      const next = !isPublic;
      await updateRoomVisibility(room.id, next);
      setIsPublic(next);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to update visibility.');
    } finally {
      setUpdatingVisibility(false);
    }
  }

  async function handleDelete(e: React.MouseEvent) {
    e.preventDefault();
    if (!confirm(`Delete ruum "${room.name}"? This action cannot be undone.`)) return;
    try {
      await deleteRoom(room.id);
      onDeleted?.(room.id);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete ruum.');
    }
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-stone-200 bg-paper transition-shadow hover:shadow-md">
      {/* Thumbnail Area */}
      <a href={`/room/${room.id}`} className="relative block aspect-video bg-stone-100 overflow-hidden">
        {room.thumbnail_url ? (
          <img
            src={room.thumbnail_url}
            alt={room.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div
            className="relative h-full w-full overflow-hidden"
            style={{ backgroundColor: room.layout?.room?.floorColor ?? '#e8dcc8' }}
          >
            {room.layout?.walls?.slice(0, 6).map((wall) => (
              <span
                key={wall.id}
                className="absolute rounded-xs bg-stone-700/80 shadow-xs"
                style={{
                  left: `${10 + (wall.x / Math.max(room.layout.room.points[1]?.[0] ?? 600, 1)) * 75}%`,
                  top: `${10 + (wall.y / Math.max(room.layout.room.points[2]?.[1] ?? 420, 1)) * 75}%`,
                  width: `${Math.max(4, (wall.length / Math.max(room.layout.room.points[1]?.[0] ?? 600, 1)) * 75)}%`,
                  height: '3px',
                  transform: `rotate(${wall.rotation}deg)`,
                  transformOrigin: 'top left',
                }}
              />
            ))}
            {room.layout?.furniture?.slice(0, 8).map((item, index) => (
              <span
                key={item.id}
                className="absolute rounded-sm bg-white/70 shadow-sm"
                style={{
                  left: `${10 + (item.x / Math.max(room.layout.room.points[1]?.[0] ?? 600, 1)) * 75}%`,
                  top: `${10 + (item.y / Math.max(room.layout.room.points[2]?.[1] ?? 420, 1)) * 75}%`,
                  width: `${8 + (index % 3) * 4}%`,
                  height: `${7 + (index % 2) * 5}%`,
                  transform: `rotate(${item.rotation}deg)`,
                }}
              />
            ))}
            <span className="absolute inset-x-3 bottom-2.5 text-[11px] font-semibold text-ink/60">
              2D Layout Preview
            </span>
          </div>
        )}

        {/* Top Badges */}
        <div className="absolute left-2 top-2 flex items-center gap-1.5">
          {isOwner ? (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
                isPublic ? 'bg-sage text-white' : 'bg-ink text-white'
              }`}
            >
              {isPublic ? 'Public' : 'Private'}
            </span>
          ) : (
            room.fork_of && (
              <span className="rounded-full bg-stone-900/80 backdrop-blur-sm px-2 py-0.5 text-[10px] font-semibold text-white">
                Remix
              </span>
            )
          )}
        </div>

        {/* Likes Count */}
        <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-stone-900/70 backdrop-blur-sm px-2 py-0.5 text-[10px] font-semibold text-white">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 fill-current" viewBox="0 0 20 20">
            <path d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" />
          </svg>
          {room.like_count ?? 0}
        </span>
      </a>

      {/* Card Body */}
      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <div className="flex items-start justify-between gap-1">
          <a
            href={`/room/${room.id}`}
            className="font-bold text-sm leading-tight text-ink hover:text-terracotta line-clamp-1"
          >
            {room.name}
          </a>
          {isOwner && (
            <button
              onClick={handleDelete}
              title="Delete ruum"
              aria-label="Delete ruum"
              className="text-stone-400 hover:text-red-600 transition-colors p-0.5"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          )}
        </div>

        {showAuthor && (
          <p className="text-[11px] text-stone-500">
            {room.owner_id ? (
              <a href={`/profile/${room.owner_id}`} className="font-medium hover:underline">
                {authorName}
              </a>
            ) : (
              <span>Anonymous</span>
            )}
            {date && <> · {date}</>}
          </p>
        )}

        {error && <p className="text-xs text-red-600">{error}</p>}

        {/* Action Controls */}
        <div className="mt-auto pt-2">
          {isOwner ? (
            <div className="flex items-center gap-1.5">
              <a
                href={`/editor/${room.id}`}
                id={`edit-btn-${room.id}`}
                className="flex-1 text-center rounded-lg bg-terracotta py-1.5 text-xs font-bold text-white transition-colors hover:bg-terracotta/90"
              >
                Edit Ruum
              </a>
              {user && (
                <button
                  onClick={handleToggleVisibility}
                  disabled={updatingVisibility}
                  title="Toggle Public / Private"
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-stone-700 hover:border-ink hover:text-ink disabled:opacity-50"
                >
                  {isPublic ? 'Set Private' : 'Set Public'}
                </button>
              )}
            </div>
          ) : (
            <button
              id={`remix-btn-${room.id}`}
              onClick={handleRemix}
              disabled={remixing}
              className="w-full rounded-lg border border-stone-300 bg-white py-1.5 text-xs font-bold text-ink transition-colors hover:border-terracotta hover:text-terracotta disabled:opacity-50"
            >
              {remixing ? 'Opening editor…' : 'Remix'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
