import { useState } from 'react';
import { useLeaderboard } from '../api/hooks';
import { ordinal, radarPoint, radarScores, RADAR_AXES, type AxisScore } from '../radar';

const SIZE = 300;
const RADIUS = 92;
const RINGS = [25, 50, 75, 100];

const polygon = (scores: AxisScore[]) =>
  scores
    .map((s, i) => radarPoint(i, scores.length, s.score ?? 0, RADIUS).map((v) => v.toFixed(1)).join(','))
    .join(' ');

function Shape({ scores, slot, name }: { scores: AxisScore[]; slot: number; name: string }) {
  return (
    <g className={`radar-shape series-${slot}`}>
      <polygon points={polygon(scores)} />
      {scores.map((s, i) => {
        const [x, y] = radarPoint(i, scores.length, s.score ?? 0, RADIUS);
        return (
          <circle key={s.axis.key} cx={x} cy={y} r={4} className={s.score == null ? 'no-data' : undefined}>
            <title>
              {s.score == null
                ? `${name} · ${s.axis.label}: no data`
                : `${name} · ${s.axis.label}: ${s.display}${s.rank != null ? ` (${ordinal(s.rank)} of ${s.of})` : ''}`}
            </title>
          </circle>
        );
      })}
    </g>
  );
}

function Radar({ shapes }: { shapes: { name: string; slot: number; scores: AxisScore[] }[] }) {
  const count = RADAR_AXES.length;
  const half = SIZE / 2;
  return (
    <svg
      className="radar"
      viewBox={`${-half} ${-half} ${SIZE} ${SIZE}`}
      width={SIZE}
      height={SIZE}
      role="img"
      aria-label={`Profile of ${shapes.map((s) => s.name).join(' and ')} on ${RADAR_AXES.map((a) => a.label).join(', ')}. The table beside it lists the values.`}
    >
      {RINGS.map((ring) => (
        <polygon
          key={ring}
          className="ring"
          points={RADAR_AXES.map((_, i) => radarPoint(i, count, ring, RADIUS).join(',')).join(' ')}
        />
      ))}
      {RADAR_AXES.map((axis, i) => {
        const [x, y] = radarPoint(i, count, 100, RADIUS);
        const [lx, ly] = radarPoint(i, count, 100, RADIUS + 16);
        const anchor = Math.abs(lx) < 1 ? 'middle' : lx > 0 ? 'start' : 'end';
        return (
          <g key={axis.key}>
            <line className="spoke" x1={0} y1={0} x2={x} y2={y} />
            <text className="axis-label" x={lx} y={ly} dy={ly < -1 ? '-0.1em' : ly > 1 ? '0.8em' : '0.32em'} textAnchor={anchor}>
              {axis.label}
            </text>
          </g>
        );
      })}
      {shapes.map((s) => (
        <Shape key={s.slot} {...s} />
      ))}
    </svg>
  );
}

function Cell({ score }: { score: AxisScore | undefined }) {
  if (!score) return null;
  if (score.score == null) return <td className="num muted">–</td>;
  return (
    <td className="num">
      {score.display} {score.rank != null && <span className="muted small-text">{ordinal(score.rank)}</span>}
    </td>
  );
}

/**
 * The details pane's Profile: a radar of where the character ranks on six stats among `scope` (a tavern, or the
 * global leaderboard), with a picker to lay another character's shape over it, and the values as a table.
 */
export function ProfileRadar({ tavernId, characterId }: { tavernId?: string; characterId: string }) {
  const board = useLeaderboard(tavernId);
  const [compareId, setCompareId] = useState('');
  // Nothing to compare against until the leaderboard loads (or if it fails).
  const peers = Array.isArray(board.data) ? board.data : [];
  const entry = peers.find((e) => e.id === characterId);
  if (!entry) return null;
  const other = peers.find((e) => e.id === compareId && e.id !== characterId);
  const mine = radarScores(entry, peers);
  if (mine.every((s) => s.score == null)) return null;
  const theirs = other ? radarScores(other, peers) : null;
  const shapes = [{ name: entry.name, slot: 1, scores: mine }];
  if (other && theirs) shapes.push({ name: other.name, slot: 2, scores: theirs });
  const options = peers
    .filter((e) => e.id !== characterId)
    .sort((a, b) => `${a.name} ${a.surname}`.localeCompare(`${b.name} ${b.surname}`));
  const scope = tavernId ? 'the tavern' : 'everyone in your taverns';

  return (
    <div className="profile-radar">
      <div className="profile-radar-head">
        <h3>Profile</h3>
        {options.length > 0 && (
          <label className="small-text">
            <span className="muted">Compare with </span>
            <select value={other ? other.id : ''} onChange={(e) => setCompareId(e.target.value)}>
              <option value="">Nobody</option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} {o.surname}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="profile-radar-body">
        <Radar shapes={shapes} />
        <div>
          <table className="radar-table">
            <thead>
              <tr>
                <th />
                {shapes.map((s) => (
                  <th key={s.slot} className="num">
                    <span className={`swatch series-${s.slot}`} /> {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {RADAR_AXES.map((axis, i) => (
                <tr key={axis.key}>
                  <th scope="row" title={axis.hint}>
                    {axis.label}
                  </th>
                  {shapes.map((s) => (
                    <Cell key={s.slot} score={s.scores[i]} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small-text">
            Each point is where they rank among {scope}: the edge is 1st, the middle is last. Hover over an axis name
            for what it measures.
          </p>
        </div>
      </div>
    </div>
  );
}
