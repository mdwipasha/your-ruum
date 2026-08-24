import { useEffect, useState } from 'react';
import { getProfile, getRoomsByUser, getSavedRooms, updateProfile } from '../lib/community';
import { getUser } from '../lib/auth';
import type { Profile, RoomCard as RoomCardType } from '../lib/types';
import type { User } from '../lib/auth';
import RoomCard from './RoomCard';

interface Props {
  userId: string;
}

type Tab = 'rooms' | 'saved';

export default function ProfilePage({ userId }: Props) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [rooms, setRooms] = useState<RoomCardType[]>([]);
  const [savedRooms, setSavedRooms] = useState<RoomCardType[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [tab, setTab] = useState<Tab>('rooms');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    Promise.all([getProfile(userId), getUser(), getRoomsByUser(userId)])
      .then(([p, u, r]) => {
        setProfile(p);
        setCurrentUser(u);
        setRooms(r);
        if (u?.id === userId) {
          getSavedRooms().then(setSavedRooms);
        }
      })
      .finally(() => setLoading(false));
  }, [userId]);

  const isOwn = currentUser?.id === userId;

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    try {
      await updateProfile({ display_name: editName, bio: editBio });
      setProfile((p) => (p ? { ...p, display_name: editName, bio: editBio } : p));
      setEditing(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  }

  function handleRoomDeleted(deletedId: string) {
    setRooms((prev) => prev.filter((r) => r.id !== deletedId));
    setSavedRooms((prev) => prev.filter((r) => r.id !== deletedId));
  }

  if (loading)
    return (
      <div className="grid min-h-64 place-items-center">
        <p className="text-xs font-semibold text-stone-500">Loading profile…</p>
      </div>
    );

  if (!profile)
    return (
      <div className="grid min-h-64 place-items-center text-center">
        <p className="text-lg font-bold text-ink">Profile not found</p>
      </div>
    );

  const displayedRooms = tab === 'saved' ? savedRooms : rooms;

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      {/* Profile Header */}
      <div className="mb-8 flex flex-wrap items-start gap-6">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-terracotta text-2xl font-black text-white shadow-sm">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.display_name}
              className="h-20 w-20 rounded-full object-cover"
            />
          ) : (
            (profile.display_name || profile.username).slice(0, 1).toUpperCase()
          )}
        </div>

        <div className="flex-1">
          {editing ? (
            <form id="profile-edit-form" onSubmit={handleSaveProfile} className="space-y-3 max-w-sm">
              <input
                id="profile-display-name"
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Display name"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs font-medium focus:border-terracotta outline-none"
              />
              <textarea
                id="profile-bio"
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                placeholder="Tell the community about your style or dream ruum…"
                rows={3}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs font-medium focus:border-terracotta outline-none"
              />
              {saveError && <p className="text-xs text-red-600">{saveError}</p>}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  id="profile-save-btn"
                  className="rounded-lg bg-terracotta px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-terracotta/90 disabled:opacity-50"
                >
                  {saving ? 'Saving…' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-lg border border-stone-300 px-4 py-1.5 text-xs font-semibold text-stone-700 hover:border-ink"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              <h1 className="text-2xl font-black text-ink">{profile.display_name || profile.username}</h1>
              {profile.display_name && <p className="text-xs text-stone-500">@{profile.username}</p>}
              {profile.bio && <p className="mt-2 max-w-lg text-xs leading-relaxed text-stone-700">{profile.bio}</p>}
              {isOwn && (
                <button
                  id="profile-edit-btn"
                  onClick={() => {
                    setEditName(profile.display_name);
                    setEditBio(profile.bio ?? '');
                    setEditing(true);
                  }}
                  className="mt-3 rounded-lg border border-stone-300 bg-white px-3 py-1 text-xs font-semibold text-stone-700 transition-colors hover:border-terracotta hover:text-terracotta"
                >
                  Edit Profile
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-1 rounded-xl bg-stone-100 p-1 w-fit">
        <button
          id="profile-tab-rooms"
          onClick={() => setTab('rooms')}
          className={`rounded-lg px-5 py-1.5 text-xs font-bold transition-colors ${
            tab === 'rooms' ? 'bg-white shadow-sm text-ink' : 'text-stone-500 hover:text-ink'
          }`}
        >
          Ruums ({rooms.length})
        </button>
        {isOwn && (
          <button
            id="profile-tab-saved"
            onClick={() => setTab('saved')}
            className={`rounded-lg px-5 py-1.5 text-xs font-bold transition-colors ${
              tab === 'saved' ? 'bg-white shadow-sm text-ink' : 'text-stone-500 hover:text-ink'
            }`}
          >
            Saved ({savedRooms.length})
          </button>
        )}
      </div>

      {displayedRooms.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-paper py-12 text-center">
          <p className="text-xs text-stone-500">
            {tab === 'rooms' ? (
              isOwn ? (
                <>
                  No ruums created yet.{' '}
                  <a href="/editor" className="font-bold text-terracotta underline">
                    Design your first ruum!
                  </a>
                </>
              ) : (
                'No public ruums published yet.'
              )
            ) : (
              'No saved ruums yet.'
            )}
          </p>
        </div>
      ) : (
        <div id="profile-rooms-grid" className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {displayedRooms.map((room) => (
            <RoomCard key={room.id} room={room} showAuthor={false} onDeleted={handleRoomDeleted} />
          ))}
        </div>
      )}
    </div>
  );
}
