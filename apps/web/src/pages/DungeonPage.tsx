import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useCharacters } from '../api/hooks';
import type { Character } from '../api/client';
import { CharacterAvatar } from '../components/CharacterAvatar';
import { CharacterLevel } from '../components/CharacterLevel';
import { ClassName } from '../components/ClassName';
import { QuestCard } from '../components/DungeonTable';
import { dungeonPath, dungeons, findDungeonBySlug, type Dungeon } from '../dungeons';
import { questsFor } from '../dungeonQuests';
import { dungeonLoot, formatChance, qualityName, wowheadItemUrl, wowheadNpcUrl, type BossDrop, type BossLoot } from '../bossLoot';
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
  return `https://www.wowhead.com/forever/search?q=${encodeURIComponent(boss)}`;
}

/** Wowhead's page for the dungeon: its zone page for the original ones, a WoW Forever search for the new ones. */
export function wowheadDungeonUrl(dungeon: Dungeon): string {
  if (dungeon.wowheadZone) return `https://www.wowhead.com/classic/zone=${dungeon.wowheadZone}`;
  return `https://www.wowhead.com/forever/search?q=${encodeURIComponent(dungeon.name)}`;
}

function DropCard({ drop }: { drop: BossDrop }) {
  const quality = qualityName(drop.quality);
  return (
    <li className={`boss-drop drop-${quality}`}>
      <a className="boss-drop-link" href={wowheadItemUrl(drop.id)} target="_blank" rel="noreferrer">
        <span className={`boss-drop-name quality q-${quality}`}>{drop.name}</span>
        <span className="boss-drop-kind muted small-text">
          {drop.kind}
          {drop.quest && <span className="badge quest-drop">Quest</span>}
        </span>
      </a>
      <span
        className={`boss-drop-chance${drop.chance == null ? ' unknown' : ''}`}
        title={drop.chance == null
          ? 'New in WoW Forever: its drop chance isn’t known yet'
          : drop.quest ? 'Drop chance while on the quest' : 'Drop chance per kill'}
      >
        {formatChance(drop.chance)}
      </span>
      {drop.chance != null && (
        <span className="boss-drop-bar" aria-hidden="true">
          <span style={{ width: `${Math.max(drop.chance, 2)}%` }} />
        </span>
      )}
    </li>
  );
}

function BossPane({ boss, number, open, onToggle }: {
  boss: BossLoot; number: number | null; open: boolean; onToggle: (open: boolean) => void;
}) {
  const drops = boss.loot;
  return (
    <li>
      <details className="boss-pane" open={open} onToggle={(e) => onToggle(e.currentTarget.open)}>
        <summary>
          <span className="boss-number">{number ?? '★'}</span>
          <strong className="boss-name">{boss.name}</strong>
          {boss.extra && <span className="badge boss-extra">{boss.extra}</span>}
          <span className="muted small-text boss-drop-count">
            {drops.length ? `${drops.length} drop${drops.length === 1 ? '' : 's'}` : 'No loot on record'}
          </span>
        </summary>
        <div className="boss-pane-body">
          {drops.length > 0 ? (
            <ul className="boss-loot">
              {drops.map((drop) => <DropCard key={drop.id} drop={drop} />)}
            </ul>
          ) : (
            <p className="muted small-text">No notable drops on record.</p>
          )}
          <p className="small-text boss-pane-link">
            <a href={boss.npc ? wowheadNpcUrl(boss.npc) : wowheadBossUrl(boss.name)} target="_blank" rel="noreferrer">
              {boss.name} on Wowhead ↗
            </a>
          </p>
        </div>
      </details>
    </li>
  );
}

/** The panes to show: the dungeon's bosses in order (with their loot where it's on record), then any other encounters with loot. */
function bossPanes(dungeon: string, bosses: string[]): BossLoot[] {
  const loot = dungeonLoot(dungeon);
  const listed = bosses.map((name) => loot.find((b) => b.name === name) ?? { name, loot: [] });
  return [...listed, ...loot.filter((b) => !bosses.includes(b.name))];
}

function Bosses({ dungeon, bosses }: { dungeon: string; bosses: string[] }) {
  const panes = bossPanes(dungeon, bosses);
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const allOpen = open.size === panes.length;
  const toggle = (boss: string, isOpen: boolean) =>
    setOpen((prev) => {
      if (prev.has(boss) === isOpen) return prev;
      const next = new Set(prev);
      if (isOpen) next.add(boss); else next.delete(boss);
      return next;
    });
  return (
    <>
      <div className="bosses-header">
        <p className="muted small-text">
          In rough kill order. Open a boss to see what it drops and the chance per kill; click an item for its Wowhead
          page. A <strong>?</strong> is a drop new in WoW Forever whose odds aren’t known yet.
        </p>
        <button className="ghost small" onClick={() => setOpen(allOpen ? new Set() : new Set(panes.map((p) => p.name)))}>
          {allOpen ? 'Collapse all' : 'Expand all'}
        </button>
      </div>
      <ol className="dungeon-bosses">
        {panes.map((boss, i) => (
          <BossPane
            key={boss.name}
            boss={boss}
            number={boss.extra ? null : i + 1}
            open={open.has(boss.name)}
            onToggle={(isOpen) => toggle(boss.name, isOpen)}
          />
        ))}
      </ol>
    </>
  );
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
          <Bosses dungeon={dungeon.name} bosses={dungeon.bosses} />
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
