import { useEffect, useRef, useState } from 'react';
import { getComments, addComment, deleteComment, reportComment } from '../lib/community';
import { getUser } from '../lib/auth';
import type { Comment } from '../lib/types';
import type { User } from '../lib/auth';

interface Props {
  roomId: string;
}

export default function CommentsPanel({ roomId }: Props) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [body, setBody] = useState('');
  const [posting, setPosting] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [postError, setPostError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getUser().then(setUser);
    getComments(roomId).then(setComments).catch(() => setLoadError('Could not load comments.'));
  }, [roomId]);

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setPosting(true);
    setPostError('');
    try {
      const comment = await addComment(roomId, body);
      setComments((prev) => [...prev, comment]);
      setBody('');
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    } catch (err) {
      setPostError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setPosting(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteComment(id);
      setComments((prev) => prev.filter((c) => c.id !== id));
    } catch {
      // Silently ignore — RLS will block unauthorized deletes anyway.
    }
  }

  async function handleReport(id: string) {
    try {
      await reportComment(id);
      setComments((prev) => prev.filter((c) => c.id !== id));
    } catch {
      // Non-fatal.
    }
  }

  return (
    <section aria-label="Comments" className="mt-8 border-t border-stone-200 pt-6">
      <h2 className="mb-4 text-lg font-bold">Comments</h2>

      {loadError && <p className="text-sm text-red-600">{loadError}</p>}

      {comments.length === 0 && !loadError && (
        <p className="text-sm text-stone-500">No comments yet — be the first!</p>
      )}

      <ol className="space-y-4">
        {comments.map((c) => {
          const author = c.profiles?.display_name || c.profiles?.username || 'Anonymous';
          const date = new Date(c.created_at).toLocaleDateString(undefined, {
            year: 'numeric', month: 'short', day: 'numeric',
          });
          const isOwn = user?.id === c.user_id;

          return (
            <li key={c.id} className="flex gap-3">
              {/* Avatar */}
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-stone-200 text-xs font-bold">
                {c.profiles?.avatar_url
                  ? <img src={c.profiles.avatar_url} alt={author} className="h-8 w-8 rounded-full object-cover" />
                  : author.slice(0, 1).toUpperCase()}
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  {c.user_id ? (
                    <a href={`/profile/${c.user_id}`} className="text-sm font-semibold hover:underline">{author}</a>
                  ) : (
                    <span className="text-sm font-semibold">{author}</span>
                  )}
                  <span className="text-xs text-stone-400">{date}</span>
                </div>
                <p className="mt-0.5 text-sm leading-relaxed">{c.body}</p>
                <div className="mt-1 flex gap-3">
                  {isOwn && (
                    <button
                      id={`delete-comment-${c.id}`}
                      onClick={() => handleDelete(c.id)}
                      className="text-xs text-stone-400 hover:text-red-600"
                    >
                      Delete
                    </button>
                  )}
                  {!isOwn && user && (
                    <button
                      id={`report-comment-${c.id}`}
                      onClick={() => handleReport(c.id)}
                      className="text-xs text-stone-400 hover:text-red-600"
                    >
                      Report
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <div ref={bottomRef} />

      {/* Comment form — visible only when logged in */}
      {user ? (
        <form id="comment-form" onSubmit={handlePost} className="mt-6 flex gap-2">
          <input
            id="comment-input"
            type="text"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Add a comment…"
            maxLength={1000}
            className="flex-1 rounded-lg border border-stone-300 bg-paper px-3 py-2 text-sm outline-none focus:border-terracotta"
          />
          <button
            id="comment-submit"
            type="submit"
            disabled={posting || !body.trim()}
            className="rounded-lg bg-terracotta px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
          >
            {posting ? '…' : 'Post'}
          </button>
        </form>
      ) : (
        <p className="mt-6 text-sm text-stone-500">
          <a href="/auth" className="font-semibold text-terracotta underline">Sign in</a> to leave a comment.
        </p>
      )}

      {postError && <p className="mt-2 text-xs text-red-600">{postError}</p>}
    </section>
  );
}
