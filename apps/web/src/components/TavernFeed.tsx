import { useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useId, useState, type ReactNode } from 'react';
import { api, type Cheers, type FeedEvent, type FeedFilters, type FeedPage, type PaintingSource } from '../api/client';
import {
  feedKey,
  keys,
  useDeleteFeedPost,
  useGeneratedImages,
  useImagePrompt,
  useIsTavernAdmin,
  useIsTavernOwner,
  useTavernFeed,
} from '../api/hooks';
import { ConfirmDialog } from './ConfirmDialog';
import { CharacterAvatar } from './CharacterAvatar';
import { CharacterLink } from './CharacterLink';
import { ItemLink } from './ItemLink';
import { Coins } from './Coins';
import type { AuctionItem, AuctionSales } from '../api/client';
import { SPECIAL_POSTS } from '../specialPosts';
import { timeAgo } from '../time';
import { ClassName, classKey } from './ClassName';

const MAX_LEVEL = 60;

export { timeAgo } from '../time';

/** Every 10th level, and max level, deserve a bigger post. */
export function isMilestone(from: number, to: number): boolean {
  return to >= MAX_LEVEL || Math.floor(from / 10) < Math.floor(to / 10);
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function qualityLabel(q: string) {
  return q.charAt(0) + q.slice(1).toLowerCase();
}

function Avatar({ event }: { event: FeedEvent }) {
  if (event.kind === 'auction_daily' || event.kind === 'auction_market') {
    return (
      <div className="feed-avatar auction-avatar" aria-hidden="true">
        💰
      </div>
    );
  }
  if (event.character) {
    return (
      <CharacterLink character={event.character} focusable={false}>
        <CharacterAvatar character={event.character} size="md" className="feed-avatar" />
      </CharacterLink>
    );
  }
  const letter = (event.user?.displayName ?? '?').charAt(0).toUpperCase();
  return (
    <div className="feed-avatar" aria-hidden="true">
      {letter}
    </div>
  );
}

function CharName({ event }: { event: FeedEvent }) {
  const c = event.character;
  if (!c) return <strong>Someone</strong>;
  return (
    <CharacterLink character={c}>
      <strong className={classKey(c.class) ? `class-${classKey(c.class)}` : undefined}>
        {c.name} {c.surname}
      </strong>
    </CharacterLink>
  );
}

type Headline = { icon: string; text: ReactNode; className?: string };

/** The post's one-line summary, or null for a kind this version of the app doesn't know how to show. */
function headline(event: FeedEvent): Headline | null {
  const user = <strong>{event.user?.displayName ?? 'Someone'}</strong>;
  const d = event.data;
  switch (event.kind) {
    case 'level_up': {
      const from = d.from ?? 0;
      const to = d.to ?? 0;
      const gained = to - from;
      if (to >= MAX_LEVEL) {
        return {
          icon: '👑',
          className: 'milestone max',
          text: <><CharName event={event} /> reached <strong>max level {to}</strong>!</>,
        };
      }
      return {
        icon: isMilestone(from, to) ? '🎉' : '⬆️',
        className: isMilestone(from, to) ? 'milestone' : undefined,
        text: (
          <>
            <CharName event={event} /> reached level <strong>{to}</strong>
            {gained > 1 && <span className="muted"> (+{gained} levels)</span>}
          </>
        ),
      };
    }
    case 'loot': {
      const items = d.items ?? [];
      const best = items.some((i) => i.quality === 'LEGENDARY') ? 'legendary' : items.some((i) => i.quality === 'EPIC') ? 'epic' : 'rare';
      return {
        icon: best === 'rare' ? '🛡️' : '💎',
        className: `loot-${best}`,
        text:
          items.length === 1 ? (
            <><CharName event={event} /> equipped {best === 'epic' ? 'an' : 'a'} {best} item</>
          ) : (
            <><CharName event={event} /> equipped {items.length} new items</>
          ),
      };
    }
    case 'achievement': {
      const n = d.achievements?.length ?? 0;
      return {
        icon: '🏆',
        text: <><CharName event={event} /> earned {n === 1 ? 'an achievement' : plural(n, 'achievement')}</>,
      };
    }
    case 'dungeon_cleared':
      return {
        icon: '🗝️',
        className: 'dungeon-cleared',
        text: <><CharName event={event} /> cleared <strong>{d.dungeon ?? 'a dungeon'}</strong></>,
      };
    case 'dungeon_run': {
      const party = d.characters ?? [];
      return {
        icon: d.cleared ? '🗝️' : '⚔️',
        className: d.cleared ? 'dungeon-cleared' : undefined,
        text: (
          <>
            <PartyNames characters={party} /> {d.cleared ? 'cleared' : 'ran'} <strong>{d.dungeon ?? 'a dungeon'}</strong>
            {!d.cleared && d.bosses?.length ? <span className="muted"> ({d.bosses.length === 1 ? '1 boss' : `${d.bosses.length} bosses`} down)</span> : null}
          </>
        ),
      };
    }
    case 'character_joined': {
      const c = event.character;
      return {
        icon: '🍺',
        text: (
          <>
            {user} brought <CharName event={event} /> to the tavern
            {c && (c.level != null || c.class) && (
              <span className="muted">
                {' '}({c.level != null ? `level ${c.level}` : 'pending'}
                {c.class ? <> <ClassName value={c.class} /></> : null})
              </span>
            )}
          </>
        ),
      };
    }
    case 'member_joined':
      return { icon: '👋', text: <>{user} joined the tavern</> };
    case 'tavern_founded':
      return { icon: '🏠', text: <>{user} founded <strong>{d.tavernName ?? 'the tavern'}</strong></> };
    case 'generated_image':
      if (d.special) {
        return {
          icon: SPECIAL_POSTS.find((s) => s.key === d.special)?.icon ?? '✨',
          className: 'generated-image',
          text: <strong>{d.caption ?? 'A special post'}</strong>,
        };
      }
      return {
        icon: '🎨',
        className: 'generated-image',
        text: (
          <>
            {user} commissioned a painting{d.caption ? <>: <strong>{d.caption}</strong></> : null}
          </>
        ),
      };
    case 'title_gained': {
      const title = d.title;
      if (!title) return null;
      const [holder, taken] = d.characters ?? [];
      const prev = d.previous;
      // Character titles tag both characters; player titles (Altaholic) name the players.
      const who = holder ? <PartyNames characters={[holder]} /> : user;
      const from = prev
        ? taken && prev.characterId === taken.id
          ? <PartyNames characters={[taken]} />
          : <strong>{prev.player.displayName}</strong>
        : null;
      return {
        icon: title.icon,
        className: 'title-gained',
        text: from ? (
          <>{who} took <strong>{title.name}</strong> from {from}</>
        ) : (
          <>{who} is now <strong>{title.name}</strong></>
        ),
      };
    }
    case 'auction_daily':
      if (!d.day) return null;
      return {
        icon: '⚖️',
        className: 'auction-daily',
        text: (
          <>
            <strong>{auctionDayLabel(d.day)}</strong> on the auction house
          </>
        ),
      };
    case 'user_post':
      return { icon: '💬', className: 'user-post', text: event.character ? <CharName event={event} /> : user };
    case 'auction_market':
      if (!d.day || !d.groups?.length) return null;
      return {
        icon: '🧭',
        className: 'auction-market',
        text: (
          <>
            Your local market, <strong>{auctionDayLabel(d.day)}</strong>
          </>
        ),
      };
    default:
      return null;
  }
}

/** "Tuesday 17 November", for a UTC day like 2026-11-17. */
export function auctionDayLabel(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return day;
  return date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

function AuctionItemLink({ item }: { item: AuctionItem }) {
  return <ItemLink item={{ ...item, slot: null, itemLevel: null }} />;
}

/** ", avg 5s 20c each" (per unit), for sales that say. */
function AveragePrice({ item }: { item: AuctionSales }) {
  if (!item.average) return null;
  return (
    <>
      , avg <Coins copper={item.average} />
      {item.units > 1 && ' each'}
    </>
  );
}

/** A tavern's local market: where its active characters are probably levelling, and what sold for their level. */
function MarketDetails({ event }: { event: FeedEvent }) {
  const groups = event.data.groups ?? [];
  return (
    <div className="auction-daily-details auction-market-details">
      {groups.map((g, i) => (
        <div key={i} className="auction-market-group">
          <p className="small-text auction-market-who">
            <PartyNames characters={g.characters} />{' '}
            <span className="muted">
              ({g.faction}, level {levelSpan(g.characters)})
            </span>
            {g.zones.length > 0 && (
              <>
                {' '}· probably out in <strong>{listOf(g.zones)}</strong>
              </>
            )}
          </p>
          {g.items.length > 0 ? (
            <ul className="feed-items">
              {g.items.map((item) => (
                <li key={item.id}>
                  <AuctionItemLink item={item} />{' '}
                  <span>
                    avg <Coins copper={item.average ?? 0} />
                    {item.units > item.purchases && <span className="muted small-text"> each</span>}
                  </span>{' '}
                  <span className="muted small-text">
                    · ~{plural(item.purchases, 'sale')}
                    {item.units !== item.purchases && `, ${item.units.toLocaleString()} units`} · level {item.level}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small-text muted">Nothing for their level sold yesterday.</p>
          )}
        </div>
      ))}
      <p className="small-text muted auction-footnote">
        Average prices paid on the {listOf([...new Set(groups.map((g) => g.faction))])} and neutral auction houses
        yesterday, for items within a few levels of the characters with the latest posts.
      </p>
    </div>
  );
}

/** "24" or "21–27", from the characters' levels. */
function levelSpan(characters: { level: number | null }[]): string {
  const levels = characters.map((c) => c.level ?? 0);
  const lo = Math.min(...levels);
  const hi = Math.max(...levels);
  return lo === hi ? String(lo) : `${lo}–${hi}`;
}

/** "a", "a or b", "a, b or c". */
function listOf(items: string[]): string {
  return items.length > 1 ? `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}` : (items[0] ?? '');
}

/** Estimated sales, best sellers and the priciest believable listing. */
function AuctionDetails({ event }: { event: FeedEvent }) {
  const d = event.data;
  const hottest = d.hottest ?? [];
  return (
    <div className="auction-daily-details">
      <ul className="feed-items">
        {hottest.length > 0 && (
          <li>
            <span className="auction-label">🔥 Most in demand</span>
            <span className="auction-ranked">
              {hottest.map((item, i) => (
                <span key={item.id}>
                  {i > 0 && <span className="muted"> · </span>}
                  <AuctionItemLink item={item} />{' '}
                  <span className="muted small-text">
                    ~{plural(item.purchases, 'sale')}
                    {item.units !== item.purchases && `, ${item.units.toLocaleString()} units`}
                    <AveragePrice item={item} />
                  </span>
                </span>
              ))}
            </span>
          </li>
        )}
        {d.bigSpender && d.bigSpender.copper > 0 && (
          <li>
            <span className="auction-label">💸 Most gold spent on</span>
            <span>
              <AuctionItemLink item={d.bigSpender} />{' '}
              <span className="muted small-text">
                ~<Coins copper={d.bigSpender.copper} /> over {plural(d.bigSpender.purchases, 'sale')}
                <AveragePrice item={d.bigSpender} />
              </span>
            </span>
          </li>
        )}
        {d.priciest && (
          <li>
            <span className="auction-label">👑 Priciest listing</span>
            <span>
              <AuctionItemLink item={d.priciest} /> <Coins copper={d.priciest.unit} />
              {d.priciest.quantity > 1 && <span className="muted small-text"> each</span>}
              <span className="muted small-text">
                {' '}(going rate <Coins copper={d.priciest.going} />
                {d.priciest.house ? `, ${d.priciest.house}` : ''})
              </span>
            </span>
          </li>
        )}
      </ul>
      {d.totals && d.totals.purchases > 0 && (
        <p className="small-text muted auction-footnote">
          Roughly {d.totals.purchases.toLocaleString()} sales worth <Coins copper={d.totals.copper} /> across{' '}
          {plural(d.houses ?? 0, 'auction house')}, estimated by comparing hourly snapshots: a listing that vanished
          early probably sold, though some were just cancelled.
        </p>
      )}
    </div>
  );
}

/** "Judy", "Judy and Grim", "Judy, Grim and Thorn", each linked to its hover card. */
function PartyNames({ characters }: { characters: NonNullable<FeedEvent['data']['characters']> }) {
  if (!characters.length) return <strong>Someone</strong>;
  return (
    <>
      {characters.map((c, i) => (
        <span key={c.id}>
          {i > 0 && (i === characters.length - 1 ? ' and ' : ', ')}
          <CharacterLink character={c}>
            <strong className={classKey(c.class) ? `class-${classKey(c.class)}` : undefined}>{c.name}</strong>
          </CharacterLink>
        </span>
      ))}
    </>
  );
}

/** Admin controls for a generated picture that failed. */
export interface ImageActions {
  /** Left out when you can't retry it (special posts are the owner's). */
  retry?: (imageId: string) => void;
  remove: (imageId: string) => void;
  busy?: boolean;
}

function GeneratedPicture({ event, actions }: { event: FeedEvent; actions?: ImageActions }) {
  const image = event.data.image;
  if (!image) return null;
  if (image.status === 'ready' && image.url) {
    return (
      <figure className="feed-picture">
        <a href={image.url} target="_blank" rel="noreferrer" title="Open full size">
          <img src={image.url} alt={event.data.caption ?? 'A painting of the tavern’s adventures'} loading="lazy" />
        </a>
        {actions && (
          <figcaption className="small-text muted">
            <button type="button" className="link small-text" disabled={actions.busy} onClick={() => actions.remove(image.id)}>
              Remove
            </button>
          </figcaption>
        )}
      </figure>
    );
  }
  if (image.status === 'failed') {
    return (
      <div className="feed-picture failed">
        <p className="small-text">
          The painting didn’t work out{image.error ? <span className="muted">: {image.error}</span> : null}. Only admins can see this post.
        </p>
        {actions && (
          <div className="feed-picture-actions">
            {actions.retry && (
              <button type="button" className="ghost small" disabled={actions.busy} onClick={() => actions.retry?.(image.id)}>
                Try again
              </button>
            )}
            <button type="button" className="ghost small" disabled={actions.busy} onClick={() => actions.remove(image.id)}>
              Remove
            </button>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="feed-picture painting" role="status">
      <span className="small-text muted">
        The tavern artist is painting… this usually takes a minute or two. Only admins see this post until the
        picture is finished; then it's posted for everyone.
      </span>
    </div>
  );
}

/** A player's own post: what they wrote and any pictures, each opening full size. */
function UserPostBody({ event }: { event: FeedEvent }) {
  const { text, images = [] } = event.data;
  const author = event.character ? event.character.name : (event.user?.displayName ?? 'someone');
  return (
    <>
      {text && <p className="feed-text">{text}</p>}
      {images.length > 0 && (
        <div className={`feed-gallery${images.length === 1 ? ' single' : ''}`}>
          {images.map((img, i) => (
            <a key={img.id} href={img.url} target="_blank" rel="noreferrer" title="Open full size">
              <img src={img.url} alt={`Picture ${i + 1} posted by ${author}`} loading="lazy" />
            </a>
          ))}
        </div>
      )}
    </>
  );
}

function Details({ event, imageActions }: { event: FeedEvent; imageActions?: ImageActions }) {
  if (event.kind === 'user_post') return <UserPostBody event={event} />;
  if (event.kind === 'generated_image') return <GeneratedPicture event={event} actions={imageActions} />;
  if (event.kind === 'auction_daily') return <AuctionDetails event={event} />;
  if (event.kind === 'auction_market') return <MarketDetails event={event} />;
  if (event.kind === 'title_gained' && event.data.title) {
    const prev = event.data.previous;
    const taken = event.data.characters?.find((c) => c.id === prev?.characterId);
    return (
      <p className="feed-title-score small-text">
        {event.data.title.value}
        {prev && <span className="muted"> · {taken?.name ?? prev.player.displayName}: {prev.value}</span>}
      </p>
    );
  }
  if (event.kind === 'dungeon_run' && event.data.bosses?.length) {
    return <p className="feed-bosses small-text"><span className="muted">Bosses:</span> {event.data.bosses.join(' · ')}</p>;
  }
  if (event.kind === 'loot' && event.data.items?.length) {
    return (
      <ul className="feed-items">
        {event.data.items.map((i) => (
          <li key={i.id}>
            <ItemLink item={i} />
            <span className="muted small-text">
              {[qualityLabel(i.quality), i.slot, i.itemLevel != null ? `item level ${i.itemLevel}` : null]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </li>
        ))}
      </ul>
    );
  }
  if (event.kind === 'achievement' && event.data.achievements?.length) {
    return (
      <ul className="feed-items">
        {event.data.achievements.map((a) => (
          <li key={a.id}>
            <span className="achievement-name">{a.name}</span>
          </li>
        ))}
      </ul>
    );
  }
  return null;
}

export function cheersLabel(cheers: Cheers): string {
  if (!cheers.count) return 'Be the first to raise a glass';
  return `Cheers from ${cheers.names.join(', ')}`;
}

export function CheerButton({ cheers, onToggle, pending }: { cheers: Cheers; onToggle: () => void; pending?: boolean }) {
  return (
    <button
      type="button"
      className={`cheer ghost small${cheers.cheeredByMe ? ' cheered' : ''}`}
      aria-pressed={cheers.cheeredByMe}
      title={cheersLabel(cheers)}
      disabled={pending}
      onClick={onToggle}
    >
      <span aria-hidden="true">🍺</span> Cheers{cheers.count > 0 && <span className="cheer-count">{cheers.count}</span>}
    </button>
  );
}

/** Toggle the viewer's cheer, updating the cached feed immediately and rolling back on error. */
function useCheer(tavernId: string, viewerName: string | undefined, filters: FeedFilters) {
  const qc = useQueryClient();
  const key = feedKey(tavernId, filters);
  const patch = (eventId: string, fn: (c: Cheers) => Cheers) =>
    qc.setQueryData<InfiniteData<FeedPage>>(key, (data) =>
      data && {
        ...data,
        pages: data.pages.map((p) => ({
          ...p,
          events: p.events.map((e) => (e.id === eventId ? { ...e, cheers: fn(e.cheers) } : e)),
        })),
      },
    );
  return useMutation({
    mutationFn: ({ eventId, on }: { eventId: string; on: boolean }) => api.setCheer(tavernId, eventId, on),
    onMutate: async ({ eventId, on }) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<InfiniteData<FeedPage>>(key);
      patch(eventId, (c) => ({
        count: c.count + (on ? 1 : -1),
        cheeredByMe: on,
        names: on ? [...c.names, viewerName ?? 'You'] : c.names.filter((n) => n !== viewerName),
      }));
      return { previous };
    },
    onError: (_err, _vars, ctx) => ctx?.previous && qc.setQueryData(key, ctx.previous),
    onSuccess: (cheers, { eventId }) => patch(eventId, () => cheers),
    // The post may also be cached under other filters; let those catch up when they're next shown.
    onSettled: () => qc.invalidateQueries({ queryKey: keys.feed(tavernId), refetchType: 'none' }),
  });
}

/** Posts worth a painting: the ones with characters in them, bar level-ups (matches the API's PAINTABLE_KINDS). */
export const PAINTABLE_KINDS = new Set<FeedEvent['kind']>([
  'dungeon_run',
  'dungeon_cleared',
  'loot',
  'achievement',
  'character_joined',
  'title_gained',
]);

/** Posts that belong to one tavern (deleting them deletes them outright), even when they're about a character. */
const TAVERN_KINDS = new Set<FeedEvent['kind']>(['character_joined', 'generated_image', 'title_gained', 'user_post']);

/** Admins only: the post's "Commission painting" button. */
export interface Commission {
  onClick: () => void;
  /** Why it can't be pressed right now, if it can't. */
  disabledReason?: string;
}

export function FeedPost({
  event,
  now,
  onCheer,
  imageActions,
  commission,
  onDelete,
}: {
  event: FeedEvent;
  now?: number;
  onCheer?: () => void;
  /** Admins only: retry or remove a generated picture. */
  imageActions?: ImageActions;
  commission?: Commission;
  /** Admins, or the author of a player's post: ask to delete the post (the caller confirms first). */
  onDelete?: () => void;
}) {
  const head = headline(event);
  // A post we can't describe (e.g. one meant only for admins, or a kind newer than this page) shows nothing.
  if (!head) return null;
  const { icon, text, className } = head;
  const showOwner = !!event.character && event.kind !== 'character_joined';
  return (
    <li className={`feed-post card ${className ?? ''}`} data-kind={event.kind}>
      {onDelete && (
        <button type="button" className="feed-delete" aria-label="Delete this post" title="Delete this post" onClick={onDelete}>
          <span aria-hidden="true">×</span>
        </button>
      )}
      <Avatar event={event} />
      <div className="feed-body">
        <div className="feed-meta small-text muted">
          {showOwner && event.user && <span>{event.user.displayName}</span>}
          <time dateTime={event.createdAt} title={new Date(event.createdAt).toLocaleString()}>
            {timeAgo(event.createdAt, now)}
          </time>
        </div>
        <p className="feed-headline">
          <span className="feed-icon" aria-hidden="true">{icon}</span> {text}
        </p>
        <Details event={event} imageActions={imageActions} />
        {((onCheer && event.cheers) || commission) && (
          <div className="feed-actions">
            {onCheer && event.cheers && <CheerButton cheers={event.cheers} onToggle={onCheer} />}
            {commission && (
              <button
                type="button"
                className="ghost small commission"
                disabled={!!commission.disabledReason}
                title={commission.disabledReason ?? 'Have an AI paint this post in the World of Warcraft art style'}
                onClick={commission.onClick}
              >
                <span aria-hidden="true">🎨</span> Commission painting
              </button>
            )}
            {onCheer && event.cheers && event.cheers.count > 0 && (
              <span className="muted small-text cheer-names">{cheersLabel(event.cheers)}</span>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

/**
 * Admins only (special posts: the owner): shows the prompt the painting will be made from, in a box they can edit, before commissioning it.
 * The characters' renders are still sent along as reference images.
 */
export function CommissionDialog({
  tavernId,
  source,
  title = 'Commission a painting',
  busy,
  error,
  onConfirm,
  onCancel,
}: {
  tavernId: string;
  source: PaintingSource;
  title?: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: (prompt: string) => void;
  onCancel: () => void;
}) {
  const preview = useImagePrompt(tavernId, source);
  // null until edited: show the suggested prompt as it loads.
  const [edited, setEdited] = useState<string | null>(null);
  const prompt = edited ?? preview.data?.prompt ?? '';
  const promptId = useId();
  const changed = edited !== null && preview.data && edited !== preview.data.prompt;
  return (
    <ConfirmDialog
      title={title}
      confirmLabel="Paint it"
      className="commission-dialog"
      busy={busy}
      confirmDisabled={!preview.data || !prompt.trim()}
      error={error ?? preview.error?.message}
      onCancel={onCancel}
      onConfirm={() => onConfirm(prompt.trim())}
    >
      <p>Everyone in the tavern will see it once it’s finished.</p>
      <div className="commission-prompt-head">
        <label htmlFor={promptId}>Prompt</label>
        {changed && (
          <button type="button" className="ghost small" onClick={() => setEdited(null)} disabled={busy}>
            Reset
          </button>
        )}
      </div>
      <textarea
        id={promptId}
        className="commission-prompt"
        value={prompt}
        placeholder={preview.isPending ? 'Writing the prompt…' : undefined}
        disabled={!preview.data || busy}
        onChange={(e) => setEdited(e.target.value)}
        rows={14}
        spellCheck
      />
    </ConfirmDialog>
  );
}

const NO_FILTERS: FeedFilters = {};

export function TavernFeed({
  tavernId,
  viewerId,
  viewerName,
  include,
  filters = NO_FILTERS,
}: {
  tavernId: string;
  /** Lets you delete your own posts. */
  viewerId?: string;
  viewerName?: string;
  /** Optional filter, e.g. the tavern's faction filter; posts it rejects are hidden. */
  include?: (event: FeedEvent) => boolean;
  /** Server-side filters (post type, characters, text). */
  filters?: FeedFilters;
}) {
  const feed = useTavernFeed(tavernId, filters);
  const cheer = useCheer(tavernId, viewerName, filters);
  const isAdmin = useIsTavernAdmin(tavernId);
  const isOwner = useIsTavernOwner(tavernId);
  const images = useGeneratedImages(tavernId);
  const deletePost = useDeleteFeedPost(tavernId);
  const [deleting, setDeleting] = useState<FeedEvent | null>(null);
  const [commissioning, setCommissioning] = useState<FeedEvent | null>(null);
  const imageActions: ImageActions | undefined = isAdmin
    ? {
        retry: (id) => images.retry.mutate(id),
        remove: (id) => {
          if (window.confirm('Remove this picture from the feed?')) images.remove.mutate(id);
        },
        busy: images.retry.isPending || images.remove.isPending,
      }
    : undefined;

  if (feed.isPending) return <p className="muted">Loading the feed…</p>;
  if (feed.error) return <p className="error">{feed.error.message}</p>;

  // Only admins see paintings that aren't finished yet (the API already leaves them out for everyone else).
  const all = feed.data.pages
    .flatMap((p) => p.events)
    .filter((e) => isAdmin || !e.data.image || e.data.image.status === 'ready');
  const events = (include ? all.filter(include) : all).filter((e) => headline(e) !== null);

  // Each post gets one painting (a failed one can be commissioned again), and one is painted at a time.
  const painted = new Set(
    all.filter((e) => e.data.image && e.data.image.status !== 'failed').map((e) => e.data.sourceEventId),
  );
  const painting = all.some((e) => e.data.image?.status === 'pending' || e.data.image?.status === 'generating');
  const commissionFor = (e: FeedEvent): Commission | undefined => {
    if (!isAdmin || !PAINTABLE_KINDS.has(e.kind) || painted.has(e.id)) return undefined;
    // Player titles (Altaholic) have no character to paint.
    if (e.kind === 'title_gained' && !e.character) return undefined;
    return {
      onClick: () => {
        images.generate.reset();
        setCommissioning(e);
      },
      disabledReason: images.generate.isPending
        ? 'Starting…'
        : painting
          ? 'A picture is already being painted — wait for it to finish'
          : undefined,
    };
  };
  // The commission dialog shows its own errors while it's open.
  const imageError = (commissioning ? null : images.generate.error) ?? images.retry.error ?? images.remove.error;
  const filtered = !!(filters.kinds || filters.excludeKinds || filters.characterIds || filters.mine || filters.search);
  if (!all.length && !filtered) {
    return (
      <div className="card feed-empty">
        <p>Nothing has happened here yet.</p>
        <p className="muted small-text">
          Write the first post above. Level-ups, new rare and epic gear, and achievements will show up here as
          characters are refreshed. Blizzard only updates a character when they log out.
        </p>
      </div>
    );
  }

  return (
    <div className={`feed${feed.isPlaceholderData ? ' refreshing' : ''}`} aria-busy={feed.isPlaceholderData}>
      {imageError && <p className="error small-text">{imageError.message}</p>}
      {!events.length && !feed.isPlaceholderData && (
        <p className="muted">
          {filtered ? 'No posts match these filters.' : 'No posts from characters of this faction yet.'}
        </p>
      )}
      <ol className="feed-list">
        {events.map((e) => (
          <FeedPost
            key={e.id}
            event={e}
            onCheer={() => cheer.mutate({ eventId: e.id, on: !e.cheers.cheeredByMe })}
            imageActions={imageActions && e.data.special && !isOwner ? { ...imageActions, retry: undefined } : imageActions}
            commission={commissionFor(e)}
            onDelete={
              isAdmin || (e.kind === 'user_post' && !!viewerId && e.user?.id === viewerId)
                ? () => {
                    deletePost.reset();
                    setDeleting(e);
                  }
                : undefined
            }
          />
        ))}
      </ol>
      {commissioning && (
        <CommissionDialog
          tavernId={tavernId}
          source={{ eventId: commissioning.id }}
          busy={images.generate.isPending}
          error={images.generate.error?.message}
          onCancel={() => setCommissioning(null)}
          onConfirm={(prompt) =>
            images.generate.mutate(
              { eventId: commissioning.id, prompt },
              { onSuccess: () => setCommissioning(null) },
            )
          }
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete this post?"
          confirmLabel="Delete post"
          danger
          busy={deletePost.isPending}
          error={deletePost.error?.message}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deletePost.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
        >
          <p>
            <span aria-hidden="true">{headline(deleting)?.icon}</span> {headline(deleting)?.text}
          </p>
          <p className="small-text">
            {deleting.character && !TAVERN_KINDS.has(deleting.kind)
              ? 'It will be removed from this tavern’s feed for everyone. Other taverns this character is in will still see it. This can’t be undone.'
              : 'It will be removed for everyone, along with its cheers. This can’t be undone.'}
          </p>
        </ConfirmDialog>
      )}
      {feed.hasNextPage && (
        <button className="ghost small" onClick={() => feed.fetchNextPage()} disabled={feed.isFetchingNextPage}>
          {feed.isFetchingNextPage ? 'Loading…' : 'Load older posts'}
        </button>
      )}
    </div>
  );
}
