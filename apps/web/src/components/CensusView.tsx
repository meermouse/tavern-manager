import type { ReactNode } from 'react';
import type { Role, TavernCharacter } from '../api/client';
import {
  censusGaps,
  censusSummary,
  classBuckets,
  professionBuckets,
  raceBuckets,
  roleBrackets,
  rolesOf,
  secondaryBuckets,
  skillIn,
  type Bucket,
} from '../census';
import type { Faction } from '../faction';
import { CharacterLink } from './CharacterLink';
import { ClassName } from './ClassName';
import { ProfessionGlyph } from './ProfessionIcons';
import { ROLES, ROLE_LABELS, RoleGlyph } from './RoleIcons';

/** Names listed beside a bar before the rest become "+N more". */
const MAX_NAMES = 6;

function Names({ characters, skillFor }: { characters: TavernCharacter[]; skillFor?: string }) {
  const shown = characters.slice(0, MAX_NAMES);
  return (
    <span className="census-names">
      {shown.map((c, i) => {
        const skill = skillFor ? skillIn(c, skillFor) : null;
        return (
          <span key={c.id}>
            {i > 0 && ', '}
            <CharacterLink character={c}>{c.name}</CharacterLink>
            {skill != null && <span className="muted"> {skill}</span>}
          </span>
        );
      })}
      {characters.length > MAX_NAMES && <span className="muted"> +{characters.length - MAX_NAMES} more</span>}
    </span>
  );
}

/**
 * One count per row: label, a bar scaled to the biggest count, the number, and who it is. Empty rows stay in
 * (dimmed), since what's missing is half the point.
 */
function Bars({
  title,
  buckets,
  label,
  skills,
}: {
  title: string;
  buckets: Bucket[];
  label?: (name: string) => ReactNode;
  /** Show each character's skill in the row's profession. */
  skills?: boolean;
}) {
  const max = Math.max(1, ...buckets.map((b) => b.characters.length));
  return (
    <section className="card census-card">
      <h2>{title}</h2>
      <table className="census-bars">
        <tbody>
          {buckets.map((b) => {
            const n = b.characters.length;
            return (
              <tr key={b.name} className={n ? '' : 'empty'}>
                <th scope="row">{label ? label(b.name) : b.name}</th>
                <td className="bar-cell">
                  <span className="census-bar" style={{ width: `${(n / max) * 100}%` }} />
                </td>
                <td className="num">{n}</td>
                <td>{n ? <Names characters={b.characters} skillFor={skills ? b.name : undefined} /> : <span className="muted">none</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function RoleCell({ characters, role }: { characters: TavernCharacter[]; role: Role }) {
  if (!characters.length) return <td className="role-cell missing" data-label={ROLE_LABELS[role]}>⚠ Nobody</td>;
  return (
    <td className="role-cell" data-label={ROLE_LABELS[role]}>
      <span>
      {characters.map((c, i) => (
        <span key={c.id}>
          {i > 0 && ', '}
          <CharacterLink character={c}>{c.name}</CharacterLink>
          {/* Roles guessed from the class rather than picked by the owner. */}
          {!rolesOf(c).picked && <span className="muted" title={`Could ${role === 'damage' ? 'deal damage' : role} as a ${c.class}`}>*</span>}
        </span>
      ))}
      </span>
    </td>
  );
}

/** Who could tank, heal and deal damage at each level, so you can see where a dungeon group falls apart. */
function RoleGrid({ characters }: { characters: TavernCharacter[] }) {
  const brackets = roleBrackets(characters).filter((b) => b.characters.length);
  return (
    <section className="card census-card">
      <h2>Roles by level</h2>
      {brackets.length ? (
        <div className="table-wrap">
          <table className="census-roles">
            <thead>
              <tr>
                <th>Levels</th>
                {ROLES.map((r) => (
                  <th key={r}>
                    <span className={`role-${r}`}>
                      <RoleGlyph role={r} />
                    </span>{' '}
                    {ROLE_LABELS[r]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {brackets.map((b) => (
                <tr key={b.label}>
                  <th scope="row">{b.label}</th>
                  {ROLES.map((r) => (
                    <RoleCell key={r} role={r} characters={b.roles[r]} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">No levels synced yet.</p>
      )}
      <p className="muted small-text">
        * No roles picked, so going by what their class can do. Owners can pick roles on My characters.
      </p>
    </section>
  );
}

const professionLabel = (name: string) => (
  <span className="census-profession">
    <ProfessionGlyph name={name} /> {name}
  </span>
);

/** The tavern's make-up: headline numbers, gaps, roles by level, and counts by class, race and profession. */
export function CensusView({ characters, factions }: { characters: TavernCharacter[]; factions: Faction[] }) {
  if (!characters.length) return <p className="muted">No characters in this tavern yet.</p>;
  const summary = censusSummary(characters);
  const gaps = censusGaps(characters);
  const tiles: [string, string | number][] = [
    ['Characters', summary.characters],
    ['Players', summary.players],
    ['Average level', summary.averageLevel ?? '–'],
    ['Level 60', summary.maxLevel],
  ];
  if (factions.length > 1) tiles.push(['Horde · Alliance', `${summary.horde} · ${summary.alliance}`]);
  return (
    <div className="stack census">
      <div className="census-tiles">
        {tiles.map(([label, value]) => (
          <div key={label} className="card census-tile">
            <div className="muted small-text">{label}</div>
            <div className="census-value">{value}</div>
          </div>
        ))}
      </div>
      {gaps.length > 0 && (
        <section className="card census-gaps" aria-label="Gaps">
          <h2>Gaps</h2>
          <ul>
            {gaps.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </section>
      )}
      <RoleGrid characters={characters} />
      <div className="census-grid">
        <Bars title="Classes" buckets={classBuckets(characters)} label={(name) => <ClassName value={name} />} />
        {factions.map((f) => (
          <Bars key={f} title={`${f} races`} buckets={raceBuckets(characters, f)} />
        ))}
        <Bars title="Professions" buckets={professionBuckets(characters)} label={professionLabel} skills />
        <Bars title="Secondary skills" buckets={secondaryBuckets(characters)} label={professionLabel} skills />
      </div>
    </div>
  );
}
