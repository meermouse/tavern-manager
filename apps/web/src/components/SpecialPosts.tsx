import { useId, useState } from 'react';
import { useGeneratedImages } from '../api/hooks';
import { SPECIAL_POSTS, type SpecialKey } from '../specialPosts';
import { CommissionDialog } from './TavernFeed';

/** Tavern owner only: the "Special posts" button, which opens a list of themed pictures of the whole tavern. */
export function SpecialPosts({ tavernId }: { tavernId: string }) {
  const { generate } = useGeneratedImages(tavernId);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState<SpecialKey | null>(null);
  const listId = useId();
  const special = SPECIAL_POSTS.find((s) => s.key === creating);
  return (
    <div className="special-posts">
      <button
        type="button"
        className="ghost small"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden="true">✨</span> Special posts <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <ul id={listId} className="special-posts-list">
          {SPECIAL_POSTS.map((s) => (
            <li key={s.key}>
              <button
                type="button"
                className="ghost small"
                onClick={() => {
                  generate.reset();
                  setCreating(s.key);
                }}
              >
                <span aria-hidden="true">{s.icon}</span> {s.name}
              </button>
              <span className="small-text muted">{s.description}</span>
            </li>
          ))}
        </ul>
      )}
      {special && (
        <CommissionDialog
          tavernId={tavernId}
          source={{ special: special.key }}
          title={`Create a ${special.name} post`}
          busy={generate.isPending}
          error={generate.error?.message}
          onCancel={() => setCreating(null)}
          onConfirm={(prompt) =>
            generate.mutate(
              { special: special.key, prompt },
              {
                onSuccess: () => {
                  setCreating(null);
                  setOpen(false);
                },
              },
            )
          }
        />
      )}
    </div>
  );
}
