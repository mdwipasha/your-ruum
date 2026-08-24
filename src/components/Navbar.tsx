import UserMenu from './UserMenu';

interface Props {
  activePath?: string;
}

export default function Navbar({ activePath = '' }: Props) {
  const isExplore = activePath === '/explore' || activePath.startsWith('/explore');

  return (
    <header className="w-full border-b border-stone-200 bg-paper/95 backdrop-blur-sm sticky top-0 z-40">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-2.5 sm:py-3">
        {/* Brand Logo */}
        <a href="/" className="flex items-center transition-opacity hover:opacity-90">
          <img
            src="/logo.png"
            alt="Your Ruum"
            className="h-9 sm:h-10 w-auto object-contain"
          />
        </a>

        {/* Navigation Actions */}
        <nav className="flex items-center gap-3 sm:gap-5">
          <a
            href="/explore"
            className={`text-sm font-semibold transition-colors ${
              isExplore
                ? 'text-terracotta'
                : 'text-stone-600 hover:text-ink'
            }`}
          >
            Explore
          </a>

          <a
            href="/editor"
            className="rounded-full bg-terracotta px-4 py-2 text-sm font-bold text-white shadow-sm transition-all hover:bg-terracotta/90"
          >
            New Ruum
          </a>

          <div className="border-l border-stone-200 pl-3 sm:pl-4">
            <UserMenu />
          </div>
        </nav>
      </div>
    </header>
  );
}
