import { cleanup, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dungeons, dungeonSlug, findDungeonBySlug } from '../dungeons';
import { DungeonPage } from './DungeonPage';

vi.mock('../api/hooks', () => ({
  useCharacters: () => ({
    isPending: false,
    error: null,
    data: [
      {
        id: 'a', region: 'eu', name: 'Lowbie', surname: 'Tester', ruleset: 'Normal', class: 'Warrior', race: 'Human',
        level: 20, status: 'ok', syncError: null, lastSyncedAt: null, roles: [],
        dungeonsCompleted: { 'The Deadmines': '2026-01-01T00:00:00Z' },
      },
      {
        id: 'b', region: 'eu', name: 'Maxed', surname: 'Tester', ruleset: 'Normal', class: 'Mage', race: 'Gnome',
        level: 60, status: 'ok', syncError: null, lastSyncedAt: null, roles: [],
      },
    ],
  }),
}));

afterEach(cleanup);

function open(path: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/dungeons/:slug" element={<DungeonPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('dungeon slugs', () => {
  it('gives every dungeon its own slug that finds it again', () => {
    const slugs = dungeons.map((d) => dungeonSlug(d.name));
    expect(new Set(slugs).size).toBe(dungeons.length);
    for (const d of dungeons) expect(findDungeonBySlug(dungeonSlug(d.name))).toBe(d);
  });
});

describe('DungeonPage', () => {
  it('shows the dungeon, its bosses with loot links, quests and characters in range', () => {
    open('/dungeons/the-deadmines');
    expect(screen.getByRole('heading', { level: 1, name: 'The Deadmines' })).toBeTruthy();
    expect(screen.getByText('17–26')).toBeTruthy();
    expect(document.querySelector('.dungeon-facts')!.textContent).toContain('Westfall');
    expect(screen.getByRole('link', { name: /Full dungeon guide/ }).getAttribute('href')).toBe('https://www.wowhead.com/classic/zone=1581');

    expect(within(document.querySelector('.dungeon-bosses') as HTMLElement).getByText('Edwin VanCleef')).toBeTruthy();
    const loot = screen.getAllByRole('link', { name: 'Loot ↗' });
    expect(loot).toHaveLength(7);
    expect(loot[5].getAttribute('href')).toBe('https://www.wowhead.com/classic/search?q=Edwin%20VanCleef');

    expect(screen.getByRole('heading', { name: 'Quests' })).toBeTruthy();
    expect(screen.getByText('Lowbie Tester')).toBeTruthy();
    expect(screen.queryByText('Maxed Tester')).toBeNull();
    expect(screen.getByText('✔ Done')).toBeTruthy();
  });

  it('points a new WoW Forever dungeon to Wowhead for its bosses', () => {
    open('/dungeons/kroldok-stronghold');
    expect(screen.getByText('New in WoW Forever')).toBeTruthy();
    expect(screen.getByText(/bosses aren’t on record here yet/)).toBeTruthy();
  });

  it('says so for an unknown dungeon', () => {
    open('/dungeons/nowhere');
    expect(screen.getByRole('heading', { name: 'Dungeon not found' })).toBeTruthy();
  });
});
