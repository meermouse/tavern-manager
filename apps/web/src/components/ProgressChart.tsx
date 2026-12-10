import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { TavernCharacter } from '../api/client';
import { useTavernProgress } from '../api/hooks';
import {
  assignSlots,
  clipLine,
  dateTicks,
  levelAt,
  levelsGained,
  levelTicks,
  MAX_SERIES,
  RANGES,
  rangeStart,
  spreadLabels,
  toTimed,
  type ProgressRange,
  type TimedPoint,
} from '../progress';
import { CharacterLink } from './CharacterLink';

const HEIGHT = 320;
const MARGIN = { top: 12, right: 16, bottom: 28, left: 40 };
/** Room for names at the ends of the lines, when there are few enough to label directly. */
const LABEL_ROOM = 110;
/** Lines get name labels at their ends only up to this many; past that the legend alone names them. */
const MAX_END_LABELS = 4;

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
const timeFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

interface Series {
  character: TavernCharacter;
  line: TimedPoint[];
}

/** The chart's width, following its container. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.floor(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

const fullName = (c: TavernCharacter) => `${c.name} ${c.surname}`;
const pathOf = (points: [number, number][]) =>
  points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');

/**
 * The tavern's Progress tab: everyone's level over time as a line chart, with the levels each character gained in
 * the chosen range below it (which doubles as the chart's table view).
 */
export function ProgressView({ tavernId, characters }: { tavernId: string; characters: TavernCharacter[] }) {
  const progress = useTavernProgress(tavernId);
  const [range, setRange] = useState<ProgressRange>('30d');
  // Colour slots of the characters picked by hand; null until someone changes the default pick.
  const [picked, setPicked] = useState<Map<string, number> | null>(null);
  const [now] = useState(() => Date.now());

  const series = useMemo<Series[]>(() => {
    const byId = new Map((progress.data?.characters ?? []).map((c) => [c.id, toTimed(c.levels)]));
    return characters
      .map((character) => ({ character, line: byId.get(character.id) ?? [] }))
      .filter((s) => s.line.length);
  }, [progress.data, characters]);

  // By default, the highest-levelled characters get the colours, in name order so a colour sticks to its character.
  const slots = useMemo(() => {
    if (picked) return new Map([...picked].filter(([id]) => series.some((s) => s.character.id === id)));
    const top = [...series]
      .sort((a, b) => (b.character.level ?? 0) - (a.character.level ?? 0))
      .slice(0, MAX_SERIES)
      .sort((a, b) => fullName(a.character).localeCompare(fullName(b.character)));
    return assignSlots(new Map(), top.map((s) => s.character.id));
  }, [picked, series]);

  if (progress.isPending) return <p className="muted">Loading…</p>;
  if (progress.error) return <p className="error">{progress.error.message}</p>;
  if (!series.length) return <p className="muted">No level history yet. It builds up as characters sync.</p>;

  const toggle = (id: string) => {
    const chosen = [...slots.keys()];
    setPicked(assignSlots(slots, slots.has(id) ? chosen.filter((x) => x !== id) : [...chosen, id]));
  };

  return (
    <div className="stack progress-view">
      <div className="faction-picker" role="group" aria-label="Time range">
        <span className="muted small-text">Range</span>
        {RANGES.map(([key, label]) => (
          <button key={key} className={`small${range === key ? ' active' : ''}`} aria-pressed={range === key} onClick={() => setRange(key)}>
            {label}
          </button>
        ))}
      </div>
      <LevelChart series={series} slots={slots} range={range} now={now} />
      <Legend series={series} slots={slots} onToggle={toggle} />
      <GainedTable series={series} slots={slots} range={range} now={now} />
    </div>
  );
}

function LevelChart({
  series,
  slots,
  range,
  now,
}: {
  series: Series[];
  slots: ReadonlyMap<string, number>;
  range: ProgressRange;
  now: number;
}) {
  const [ref, width] = useWidth();
  const [hoverT, setHoverT] = useState<number | null>(null);
  const start = rangeStart(range, series.map((s) => s.line), now);
  const clipped = series.map((s) => ({ ...s, points: clipLine(s.line, start, now) })).filter((s) => s.points.length);
  const shown = clipped.filter((s) => slots.has(s.character.id));
  const labelled = shown.length <= MAX_END_LABELS;
  const right = MARGIN.right + (labelled && shown.length ? LABEL_ROOM : 0);
  const plotW = Math.max(40, width - MARGIN.left - right);
  const plotH = HEIGHT - MARGIN.top - MARGIN.bottom;

  const levels = clipped.flatMap((s) => s.points.map((p) => p.level));
  const { lo, hi, ticks } = levelTicks(Math.min(...levels), Math.max(...levels));
  const x = (t: number) => MARGIN.left + ((t - start) / Math.max(1, now - start)) * plotW;
  const y = (level: number) => MARGIN.top + plotH - ((level - lo) / Math.max(1, hi - lo)) * plotH;
  const path = (points: TimedPoint[]) => pathOf(points.map((p) => [x(p.t), y(p.level)]));

  const onMove = (e: PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    setHoverT(start + fraction * (now - start));
  };

  const hovered =
    hoverT == null
      ? []
      : shown
          .map((s) => ({ s, level: levelAt(s.points, hoverT) }))
          .filter((h): h is { s: (typeof shown)[number]; level: number } => h.level != null)
          .sort((a, b) => b.level - a.level);
  const hoverX = hoverT == null ? 0 : x(hoverT);
  const endYs = labelled ? spreadLabels(shown.map((s) => y(s.points[s.points.length - 1].level)), 16, MARGIN.top + 6, MARGIN.top + plotH) : [];

  return (
    <div className="progress-chart" ref={ref}>
      <svg width={width} height={HEIGHT} role="img" aria-label="Character levels over time. The table below lists the same data.">
        {ticks.map((v) => (
          <g key={v}>
            <line className="grid" x1={MARGIN.left} x2={MARGIN.left + plotW} y1={y(v)} y2={y(v)} />
            <text className="axis" x={MARGIN.left - 8} y={y(v)} dy="0.32em" textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {dateTicks(start, now).map((t) => (
          <text key={t} className="axis" x={x(t)} y={HEIGHT - 8} textAnchor="middle">
            {dateFormat.format(t)}
          </text>
        ))}
        {/* Everyone not picked stays on the chart as faint context. */}
        {clipped
          .filter((s) => !slots.has(s.character.id))
          .map((s) => (
            <path key={s.character.id} className="line other" d={path(s.points)} />
          ))}
        {shown.map((s) => (
          <path key={s.character.id} className={`line series-${slots.get(s.character.id)! + 1}`} d={path(s.points)} />
        ))}
        {shown.map((s, i) => {
          const last = s.points[s.points.length - 1];
          const slot = slots.get(s.character.id)! + 1;
          return (
            <g key={s.character.id}>
              <circle className={`end series-${slot}`} cx={x(last.t)} cy={y(last.level)} r={4} />
              {labelled && (
                <text className="end-label" x={x(last.t) + 10} y={endYs[i]} dy="0.32em">
                  {s.character.name} · {last.level}
                </text>
              )}
            </g>
          );
        })}
        {hoverT != null && (
          <g pointerEvents="none">
            <line className="crosshair" x1={hoverX} x2={hoverX} y1={MARGIN.top} y2={MARGIN.top + plotH} />
            {hovered.map(({ s, level }) => (
              <circle key={s.character.id} className={`dot series-${slots.get(s.character.id)! + 1}`} cx={hoverX} cy={y(level)} r={4} />
            ))}
          </g>
        )}
        <rect
          className="hit"
          x={MARGIN.left}
          y={MARGIN.top}
          width={plotW}
          height={plotH}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHoverT(null)}
        />
      </svg>
      {hoverT != null && hovered.length > 0 && (
        <div
          className="chart-tooltip"
          role="status"
          style={hoverX > width / 2 ? { right: width - hoverX + 12 } : { left: hoverX + 12 }}
        >
          <div className="muted small-text">{timeFormat.format(hoverT)}</div>
          {hovered.map(({ s, level }) => (
            <div key={s.character.id} className="tooltip-row">
              <span className={`swatch series-${slots.get(s.character.id)! + 1}`} />
              <span>{s.character.name}</span>
              <strong>{level}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Who's on the chart: click a name to add or remove their line (up to eight at once). */
function Legend({
  series,
  slots,
  onToggle,
}: {
  series: Series[];
  slots: ReadonlyMap<string, number>;
  onToggle: (id: string) => void;
}) {
  const full = slots.size >= MAX_SERIES;
  const sorted = [...series].sort(
    (a, b) => (b.character.level ?? 0) - (a.character.level ?? 0) || fullName(a.character).localeCompare(fullName(b.character)),
  );
  return (
    <div className="chart-legend" role="group" aria-label="Characters on the chart">
      {sorted.map(({ character: c }) => {
        const slot = slots.get(c.id);
        const on = slot != null;
        return (
          <button
            key={c.id}
            className={`small legend-chip${on ? ` active series-${slot + 1}` : ''}`}
            aria-pressed={on}
            disabled={!on && full}
            title={!on && full ? `Up to ${MAX_SERIES} at once: remove someone first` : undefined}
            onClick={() => onToggle(c.id)}
          >
            <span className={`swatch${on ? ` series-${slot + 1}` : ''}`} />
            {c.name}
            <span className="muted"> {c.level ?? '?'}</span>
          </button>
        );
      })}
    </div>
  );
}

const MEDALS = ['🥇', '🥈', '🥉'];

/** Levels gained in the range, most first: a little race, and the chart's data as a table. */
function GainedTable({
  series,
  slots,
  range,
  now,
}: {
  series: Series[];
  slots: ReadonlyMap<string, number>;
  range: ProgressRange;
  now: number;
}) {
  const start = rangeStart(range, series.map((s) => s.line), now);
  const rows = series
    .map((s) => ({ ...s, ...levelsGained(s.line, start, now) }))
    .sort((a, b) => b.gained - a.gained || (b.to ?? 0) - (a.to ?? 0));
  const label = RANGES.find(([key]) => key === range)?.[1].toLowerCase();
  return (
    <div className="stack">
      <h2>Levels gained ({label})</h2>
      <div className="table-wrap leaderboard">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Character</th>
            <th>Player</th>
            <th className="num">From</th>
            <th className="num">Now</th>
            <th className="num">Gained</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const slot = slots.get(r.character.id);
            // Ties share a place (1, 1, 3...).
            const place = rows.findIndex((o) => o.gained === r.gained);
            return (
              <tr key={r.character.id}>
                <td data-label="Place">{r.gained > 0 ? (MEDALS[place] ?? place + 1) : '–'}</td>
                <td data-label="Character">
                  <span className={`swatch${slot != null ? ` series-${slot + 1}` : ''}`} />{' '}
                  <CharacterLink character={r.character}>{fullName(r.character)}</CharacterLink>
                </td>
                <td data-label="Player">{r.character.ownerName}</td>
                <td data-label="From" className="num">{r.from ?? '–'}</td>
                <td data-label="Now" className="num">{r.to ?? '–'}</td>
                <td data-label="Gained" className="num">{r.gained > 0 ? `+${r.gained}` : '0'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </div>
  );
}
