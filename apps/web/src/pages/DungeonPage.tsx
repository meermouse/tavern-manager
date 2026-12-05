import { Link, useNavigate, useParams } from 'react-router';
import { useCharacters } from '../api/hooks';
import type { Character } from '../api/client';
import { CharacterAvatar } from '../components/CharacterAvatar';
import { CharacterLevel } from '../components/CharacterLevel';
import { ClassName } from '../components/ClassName';
import { QuestCard } from '../components/DungeonTable';
import { dungeonPath, dungeons, findDungeonBySlug, type Dungeon } from '../dungeons';
import { questsFor } from '../dungeonQuests';
import { POIS, ZONES } from '../map/azeroth';

/** Where the dungeon's entrance is, from the world map's entrances; null when it isn't on the map yet. */
export function dungeonLocation(name: string): { zone: string; entrance: string; note?: string } | null {
  const poi = POIS.find((p) => p.kind === 'dungeon' && p.dungeons?.includes(name));
  if (!poi) return null;
  const zone = ZONES.find((z) => z.id === poi.zoneId);
  return { zone: zone?.name ?? poi.zoneId, entrance: poi.name, note: poi.note };
}

/** A boss's Wowhead page: a search by name, which goes straight to the NPC (with its loot) when there's one match. */
export function wowheadBossUrl(boss: string): string {
  return `https://www.wowhead.com/classic/search?q=${encodeURIComponent(boss)}`;
}

/** Wowhead's page for the dungeon: its zone page for the original ones, a WoW Forever search for the new ones. */
export function wowheadDungeonUrl(dungeon: Dungeon): string {
  if (dungeon.wowheadZone) return `https://www.wowhead.com/classic/zone=${dungeon.wowheadZone}`;
  return `https://www.wowhead.com/forever/search?q=${encodeURIComponent(dungeon.name)}`;
}

function InRange({ dungeon, characters }: { dungeon: Dungeon; characters: Character[] }) {
  const inRange = characters
    .filter((c) => c.level != null && c.level >= dungeon.minLevel && c.level <= dungeon.maxLevel)
    .sort((a, b) => b.level! - a.level!);
  if (!inRange.length) return <p className="muted">None of your characters are in range.</p>;
  return (
    <ul className="dungeon-characters">
      {inRange.map((c) => (
        <li className="dungeon-character" key={c.id}>
          <CharacterAvatar character={c} size="xs" />
          <strong>{c.name} {c.surname}</strong>
          {c.class && <ClassName value={c.class} />}
          <CharacterLevel character={c} />
          {c.dungeonsCompleted?.[dungeon.name] && <span className="badge dungeon-done">✔ Done</span>}
        </li>
      ))}
    </ul>
  );
}

export function DungeonPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const characters = useCharacters();
  const dungeon = findDungeonBySlug(slug);

  if (!dungeon) {
    return (
      <div className="stack">
        <h1>Dungeon not found</h1>
        <p><Link to="/dungeons">Back to dungeons</Link></p>
      </div>
    );
  }

  const location = dungeonLocation(dungeon.name);
  const quests = questsFor(dungeon.name);
  const index = dungeons.indexOf(dungeon);
  const prev = dungeons[index - 1];
  const next = dungeons[index + 1];
  const isForever = !dungeon.wowheadZone;

  return (
    <div className="stack dungeon-page">
      <section>
        <p className="dungeon-page-nav">
          {/* Back goes wherever the dungeon was opened from (a tavern's finder or My dungeons). */}
          <button className="ghost small" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/dungeons'))}>
            ← Back
          </button>
          {prev && <Link to={dungeonPath(prev.name)}>‹ {prev.name}</Link>}
          {next && <Link to={dungeonPath(next.name)}>{next.name} ›</Link>}
        </p>
        <h1>{dungeon.name}</h1>
        {isForever && <span className="badge new">New in WoW Forever</span>}
        <dl className="dungeon-facts">
          <dt>Recommended level</dt>
          <dd>{dungeon.minLevel}–{dungeon.maxLevel}</dd>
          <dt>Players</dt>
          <dd>{dungeon.players}</dd>
          <dt>Faction</dt>
          <dd>{dungeon.faction}</dd>
          <dt>Location</dt>
          <dd>
            {location ? (
              <>
                {location.zone}
                {location.entrance !== dungeon.name && <> ({location.entrance})</>}
                {location.note && <span className="muted"> · {location.note}</span>}
              </>
            ) : (
              <span className="muted">Not on record yet</span>
            )}
          </dd>
        </dl>
        <p className="dungeon-external">
          <a href={wowheadDungeonUrl(dungeon)} target="_blank" rel="noreferrer">
            {isForever ? 'Search Wowhead (WoW Forever) ↗' : 'Full dungeon guide, loot and NPCs on Wowhead ↗'}
          </a>
        </p>
      </section>

      <section className="card">
        <h2>Bosses</h2>
        {dungeon.bosses ? (
          <>
            <p className="muted small-text">In rough kill order. Each one links to its Wowhead page, which lists what it drops.</p>
            <ol className="dungeon-bosses">
              {dungeon.bosses.map((boss) => (
                <li key={boss}>
                  <strong>{boss}</strong>{' '}
                  <a href={wowheadBossUrl(boss)} target="_blank" rel="noreferrer">Loot ↗</a>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className="muted">
            This dungeon is new in WoW Forever and its bosses aren’t on record here yet.{' '}
            <a href={wowheadDungeonUrl(dungeon)} target="_blank" rel="noreferrer">Look it up on Wowhead ↗</a>
          </p>
        )}
      </section>

      <section className="card">
        <h2>Quests</h2>
        {quests.length ? (
          <ul className="dungeon-quests">
            {quests.map((quest) => (
              <li key={`${quest.name}-${quest.faction}-${quest.giver}`}><QuestCard quest={quest} /></li>
            ))}
          </ul>
        ) : (
          <p className="muted">No quests on record for this dungeon.</p>
        )}
      </section>

      <section className="card">
        <h2>Your characters in range</h2>
        {characters.isPending && <p className="muted">Loading…</p>}
        {characters.error && <p className="error">{characters.error.message}</p>}
        {characters.data && <InRange dungeon={dungeon} characters={characters.data} />}
      </section>
    </div>
  );
}
