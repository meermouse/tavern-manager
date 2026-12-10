import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keys } from '../api/hooks';
import type { LeaderboardEntry } from '../api/client';
import { ProfileRadar } from './ProfileRadar';

beforeEach(() => vi.stubGlobal('fetch', vi.fn(async () => new Response('[]'))));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function entry(id: string, stats: Record<string, number>, extra: Partial<LeaderboardEntry>): LeaderboardEntry {
  return {
    id, region: 'eu', name: id, surname: 'Test', ruleset: 'Normal', class: 'Warrior', race: 'Orc', level: 30,
    status: 'ok', syncError: null, lastSyncedAt: null, ownerId: id, ownerName: 'Player', gearItemLevel: 300,
    gearQualities: null, achievementsEarned: 0, notableItems: 0, cheers: 0, cheersGiven: 0, feedPosts: 0,
    statistics: stats, characterStats: null, statisticsSyncedAt: null, ...extra,
  };
}

const judy = entry('judy', { 'Total kills': 500, 'Total deaths': 10 }, { name: 'Judy', gearItemLevel: 400 });
const grim = entry('grim', { 'Total kills': 100, 'Total deaths': 50 }, { name: 'Grim', gearItemLevel: 300 });

function renderRadar(data: unknown) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(keys.tavernLeaderboard('t1'), data);
  return render(
    <QueryClientProvider client={qc}>
      <ProfileRadar tavernId="t1" characterId="judy" />
    </QueryClientProvider>,
  );
}

describe('ProfileRadar', () => {
  it('draws the character’s shape with a table of values and ranks, and overlays a comparison', () => {
    renderRadar([judy, grim]);
    expect(screen.getByRole('img', { name: /Profile of Judy on Gear, Combat/ })).toBeTruthy();
    const combat = screen.getByRole('rowheader', { name: 'Combat' }).closest('tr')!;
    expect(combat.textContent).toContain('500');
    expect(combat.textContent).toContain('1st');

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'grim' } });
    expect(screen.getByRole('img', { name: /Profile of Judy and Grim/ })).toBeTruthy();
    expect(within(combat).getAllByRole('cell')[1].textContent).toContain('2nd');
  });

  it('shows nothing until the leaderboard has the character', () => {
    const { container } = renderRadar([grim]);
    expect(container.textContent).toBe('');
  });
});
