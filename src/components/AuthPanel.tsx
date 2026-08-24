import { useState } from 'react';
import { signInWithEmail, signUpWithEmail, signInWithMagicLink } from '../lib/auth';

type Mode = 'signin' | 'signup' | 'magic';

export default function AuthPanel() {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<{ text: string; ok?: boolean } | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      if (mode === 'magic') {
        await signInWithMagicLink(email);
        setStatus({ text: 'Magic link sent — check your inbox.', ok: true });
      } else if (mode === 'signup') {
        await signUpWithEmail(email, password);
        setStatus({ text: 'Account created! Check your email to confirm, then sign in.', ok: true });
      } else {
        await signInWithEmail(email, password);
        // claimAnonymousRooms is called inside signInWithEmail.
        window.location.assign('/');
      }
    } catch (err) {
      setStatus({ text: err instanceof Error ? err.message : 'Something went wrong.', ok: false });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-sm">
      {/* Tab switcher */}
      <div className="mb-6 flex gap-1 rounded-xl bg-stone-100 p-1">
        {(['signin', 'signup', 'magic'] as Mode[]).map((m) => (
          <button
            key={m}
            id={`auth-tab-${m}`}
            onClick={() => { setMode(m); setStatus(null); }}
            className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
              mode === m ? 'bg-white shadow-sm' : 'text-stone-500 hover:text-ink'
            }`}
          >
            {m === 'signin' ? 'Sign in' : m === 'signup' ? 'Sign up' : 'Magic link'}
          </button>
        ))}
      </div>

      <form id="auth-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="auth-email" className="mb-1 block text-sm font-medium">Email</label>
          <input
            id="auth-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-stone-300 bg-paper px-3 py-2 text-sm outline-none focus:border-terracotta"
            placeholder="you@example.com"
            autoComplete="email"
          />
        </div>

        {mode !== 'magic' && (
          <div>
            <label htmlFor="auth-password" className="mb-1 block text-sm font-medium">Password</label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-paper px-3 py-2 text-sm outline-none focus:border-terracotta"
              placeholder="At least 6 characters"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            />
          </div>
        )}

        {status && (
          <p
            id="auth-status"
            className={`rounded-lg px-3 py-2 text-sm ${
              status.ok ? 'bg-sage/10 text-sage' : 'bg-red-50 text-red-700'
            }`}
          >
            {status.text}
          </p>
        )}

        <button
          id="auth-submit"
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-terracotta py-2.5 text-sm font-bold text-white disabled:opacity-50"
        >
          {loading
            ? 'Please wait…'
            : mode === 'signin'
            ? 'Sign in'
            : mode === 'signup'
            ? 'Create account'
            : 'Send magic link'}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-stone-500">
        Your ruums are always yours — no account needed to design.
        <br />
        Signing in lets you like, comment, and follow others.
      </p>
    </div>
  );
}
