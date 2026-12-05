import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dungeons, dungeonSlug, findDungeonBySlug } from '../dungeons';
import { bossLoot } from '../bossLoot';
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

describe('boss loot', () => {
  it('has a loot table for every boss of the original dungeons, except the group events', () => {
    for (const d of dungeons) {
      for (const boss of d.bosses ?? []) {
        if (boss === 'Ring of Law' || boss === 'The Seven') continue;
        expect(bossLoot(d.name, boss), `${d.name}: ${boss}`).toBeDefined();
      }
    }
  });
});

describe('DungeonPage', () => {
  it('shows the dungeon, its bosses with loot links, quests and characters in range', () => {
    open('/dungeons/the-deadmines');
    expect(screen.getByRole('heading', { level: 1, name: 'The Deadmines' })).toBeTruthy();
    expect(screen.getByText('17–26')).toBeTruthy();
    expect(document.querySelector('.dungeon-facts')!.textContent).toContain('Westfall');
    expect(screen.getByRole('link', { name: /Full dungeon guide/ }).getAttribute('href')).toBe('https://www.wowhead.com/classic/zone=1581');

    const panes = document.querySelectorAll<HTMLDetailsElement>('.boss-pane');
    expect(panes).toHaveLength(7);
    const vanCleef = panes[5];
    expect(vanCleef.open).toBe(false);
    expect(within(vanCleef).getByText('Edwin VanCleef')).toBeTruthy();
    // Each drop is a card with its chance per kill and a link to the item.
    const cape = within(vanCleef).getByText('Cape of the Brotherhood').closest('li')!;
    expect(cape.textContent).toContain('30%');
    expect(cape.querySelector('a')!.getAttribute('href')).toBe('https://www.wowhead.com/classic/item=5193');
    expect(within(vanCleef).getByRole('link', { name: 'Edwin VanCleef on Wowhead ↗' }).getAttribute('href'))
      .toBe('https://www.wowhead.com/classic/npc=639');

    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
    expect([...panes].every((p) => p.open)).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Collapse all' }));
    expect([...panes].some((p) => p.open)).toBe(false);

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
