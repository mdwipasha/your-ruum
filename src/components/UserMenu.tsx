import { useEffect, useRef, useState } from 'react';
import { getUser, signOut, onAuthChange } from '../lib/auth';
import type { User } from '../lib/auth';

export default function UserMenu() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getUser().then(setUser);
    const {
      data: { subscription },
    } = onAuthChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  if (user === undefined) return null;

  if (!user) {
    return (
      <a
        href="/auth"
        id="sign-in-nav-link"
        className="rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-bold text-ink transition-colors hover:border-ink hover:bg-stone-50"
      >
        Sign In
      </a>
    );
  }

  const initials = (user.email ?? 'U').slice(0, 1).toUpperCase();

  return (
    <div ref={ref} className="relative">
      <button
        id="user-menu-trigger"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-terracotta text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-90"
      >
        {initials}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-10 z-50 min-w-48 rounded-xl border border-stone-200 bg-paper py-1.5 shadow-xl"
        >
          <div className="border-b border-stone-100 px-4 py-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">Signed in as</p>
            <p className="truncate text-xs font-bold text-ink">{user.email}</p>
          </div>

          <div className="py-1">
            <a
              href="/explore"
              role="menuitem"
              className="block px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 hover:text-terracotta"
              onClick={() => setOpen(false)}
            >
              Explore Ruums
            </a>
            <a
              href={`/profile/${user.id}`}
              role="menuitem"
              className="block px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 hover:text-terracotta"
              onClick={() => setOpen(false)}
            >
              My Profile & Ruums
            </a>
          </div>

          <div className="border-t border-stone-100 pt-1">
            <button
              role="menuitem"
              id="sign-out-btn"
              className="block w-full px-4 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-50"
              onClick={async () => {
                setOpen(false);
                await signOut();
                window.location.assign('/');
              }}
            >
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
