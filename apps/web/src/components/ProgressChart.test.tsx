import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TavernCharacter, TavernProgress } from '../api/client';
import { keys } from '../api/hooks';
import { ProgressView } from './ProgressChart';

const day = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * day).toISOString();

function character(id: string, name: string, level: number): TavernCharacter {
  return {
    id, region: 'eu', name, surname: 'Test', ruleset: 'Normal', class: 'Warrior', race: 'Orc', level,
    status: 'ok', syncError: null, lastSyncedAt: null, ownerId: 'u1', ownerName: `${name}'s player`,
  };
}

beforeEach(() => vi.stubGlobal('fetch', vi.fn(async () => new Response('{}'))));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderView(characters: TavernCharacter[], progress: TavernProgress) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(keys.tavernProgress('t1'), progress);
  render(
    <QueryClientProvider client={qc}>
      <ProgressView tavernId="t1" characters={characters} />
    </QueryClientProvider>,
  );
}

describe('ProgressView', () => {
  it('charts levels and ranks levels gained in the range', () => {
    renderView([character('a', 'Judy', 30), character('b', 'Grim', 27)], {
      characters: [
        { id: 'a', levels: [{ at: ago(40), level: 10 }, { at: ago(20), level: 28 }, { at: ago(1), level: 30 }] },
        { id: 'b', levels: [{ at: ago(5), level: 15 }, { at: ago(0), level: 27 }] },
      ],
    });
    expect(screen.getByRole('img', { name: /levels over time/i })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Levels gained (30 days)' })).toBeTruthy();
    const rows = screen.getAllByRole('row').slice(1);
    // Grim gained 12 since being added five days ago; Judy was halfway from 10 to 28 (19) a month ago, so +11.
    expect(within(rows[0]).getByText('Grim Test')).toBeTruthy();
    expect(within(rows[0]).getByText('+12')).toBeTruthy();
    expect(within(rows[0]).getByText('🥇')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'All time' }));
    expect(screen.getByRole('heading', { name: 'Levels gained (all time)' })).toBeTruthy();
    expect(within(screen.getAllByRole('row')[1]).getByText('+20')).toBeTruthy();
  });

  it('gives tied gains the same place', () => {
    renderView([character('a', 'Judy', 20), character('b', 'Grim', 25), character('c', 'Pip', 9)], {
      characters: [
        { id: 'a', levels: [{ at: ago(3), level: 15 }, { at: ago(0), level: 20 }] },
        { id: 'b', levels: [{ at: ago(3), level: 20 }, { at: ago(0), level: 25 }] },
        { id: 'c', levels: [{ at: ago(3), level: 8 }, { at: ago(0), level: 9 }] },
      ],
    });
    const places = screen.getAllByRole('row').slice(1).map((r) => r.querySelector('td')!.textContent);
    expect(places).toEqual(['🥇', '🥇', '🥉']);
  });

  it('colours at most eight characters, picked from the legend', () => {
    const characters = Array.from({ length: 9 }, (_, i) => character(`c${i}`, `Hero${i}`, 10 + i));
    renderView(characters, {
      characters: characters.map((c) => ({ id: c.id, levels: [{ at: ago(3), level: 5 }, { at: ago(0), level: c.level! }] })),
    });
    const legend = screen.getByRole('group', { name: 'Characters on the chart' });
    // The highest eight start picked; the lowest can't join until someone leaves.
    const lowest = within(legend).getByRole('button', { name: /Hero0/ });
    expect(lowest.getAttribute('aria-pressed')).toBe('false');
    expect((lowest as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(legend).getByRole('button', { name: /Hero8/ }));
    expect((lowest as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(lowest);
    expect(lowest.getAttribute('aria-pressed')).toBe('true');
  });

  it('says so when there is no history yet', () => {
    renderView([character('a', 'Judy', 30)], { characters: [] });
    expect(screen.getByText(/No level history yet/)).toBeTruthy();
  });
});
