import { useEffect, useState } from 'react';
import { getExplore, getTrending } from '../lib/community';
import type { RoomCard as RoomCardType } from '../lib/types';
import RoomCard from './RoomCard';

type Tab = 'new' | 'trending';

export default function ExploreGrid() {
  const [tab, setTab] = useState<Tab>('new');
  const [rooms, setRooms] = useState<RoomCardType[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const PAGE_SIZE = 24;

  const fetchRooms = (currentTab: Tab, pageNum: number) => {
    const fetcher = currentTab === 'trending' ? getTrending : getExplore;
    return fetcher(pageNum, PAGE_SIZE);
  };

  // Reload whenever tab changes
  useEffect(() => {
    setLoading(true);
    setPage(0);
    setHasMore(true);
    fetchRooms(tab, 0)
      .then((data) => {
        setRooms(data);
        setHasMore(data.length === PAGE_SIZE);
      })
      .finally(() => setLoading(false));
  }, [tab]);

  async function loadMore() {
    const nextPage = page + 1;
    setLoadingMore(true);
    const data = await fetchRooms(tab, nextPage);
    setRooms((prev) => [...prev, ...data]);
    setPage(nextPage);
    setHasMore(data.length === PAGE_SIZE);
    setLoadingMore(false);
  }

  function handleRoomDeleted(deletedId: string) {
    setRooms((prev) => prev.filter((r) => r.id !== deletedId));
  }

  return (
    <div>
      {/* Tab Switcher */}
      <div className="mb-6 flex gap-1 rounded-xl bg-stone-100 p-1 w-fit">
        <button
          id="explore-tab-new"
          onClick={() => setTab('new')}
          className={`rounded-lg px-5 py-2 text-xs font-bold transition-colors ${
            tab === 'new' ? 'bg-white shadow-sm text-ink' : 'text-stone-500 hover:text-ink'
          }`}
        >
          New
        </button>
        <button
          id="explore-tab-trending"
          onClick={() => setTab('trending')}
          className={`rounded-lg px-5 py-2 text-xs font-bold transition-colors ${
            tab === 'trending' ? 'bg-white shadow-sm text-ink' : 'text-stone-500 hover:text-ink'
          }`}
        >
          Trending
        </button>
      </div>

      {loading && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-video rounded-xl bg-stone-100 animate-pulse" />
          ))}
        </div>
      )}

      {!loading && rooms.length === 0 && (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-paper py-16 text-center">
          <p className="text-base font-bold text-ink">No ruums found yet</p>
          <p className="mt-1 text-xs text-stone-500 max-w-sm mx-auto">
            Be the first to design a ruum and share it with the community.
          </p>
          <a
            href="/editor"
            className="mt-5 inline-block rounded-full bg-terracotta px-6 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-terracotta/90"
          >
            Create a Ruum
          </a>
        </div>
      )}

      {!loading && rooms.length > 0 && (
        <div id="explore-grid" className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {rooms.map((room) => (
            <RoomCard key={room.id} room={room} onDeleted={handleRoomDeleted} />
          ))}
        </div>
      )}

      {hasMore && !loading && (
        <div className="mt-10 flex justify-center">
          <button
            id="load-more-btn"
            onClick={loadMore}
            disabled={loadingMore}
            className="rounded-full border border-stone-300 bg-white px-6 py-2 text-xs font-bold text-stone-700 shadow-sm transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
          >
            {loadingMore ? 'Loading…' : 'Load more'}
          </button>
        </div>
      )}
    </div>
  );
}
