import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dungeons, dungeonSlug, findDungeonBySlug } from '../dungeons';
import { bossLoot, dungeonLoot } from '../bossLoot';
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
  it('has bosses and loot for every dungeon, the new Forever ones included', () => {
    for (const d of dungeons) {
      expect(d.bosses?.length, d.name).toBeGreaterThan(0);
      expect(dungeonLoot(d.name).some((b) => b.loot.length), d.name).toBe(true);
    }
  });

  it('uses the Forever qualities and new drops, keeping the Classic odds where the item is the same', () => {
    const taragaman = bossLoot('Ragefire Chasm', 'Taragaman the Hungerer')!;
    const felblade = taragaman.loot.find((d) => d.name === 'Cursed Felblade')!;
    expect(felblade.quality).toBe(3);
    expect(felblade.chance).toBe(20);
    const scepter = bossLoot('Ragefire Chasm', 'Oggleflint')!.loot.find((d) => d.name === 'Trogg Scepter')!;
    expect(scepter.quality).toBe(3);
    expect(scepter.chance).toBeUndefined();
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
    // The seven bosses, then Miner Johnson, a rare spawn with loot.
    expect(panes).toHaveLength(8);
    expect(within(panes[7]).getByText('Rare spawn')).toBeTruthy();
    const vanCleef = panes[5];
    expect(vanCleef.open).toBe(false);
    expect(within(vanCleef).getByText('Edwin VanCleef')).toBeTruthy();
    // Each drop is a card with its chance per kill and a link to the item.
    const cape = within(vanCleef).getByText('Cape of the Brotherhood').closest('li')!;
    expect(cape.textContent).toContain('30%');
    expect(cape.querySelector('a')!.getAttribute('href')).toBe('https://www.wowhead.com/forever/item=5193');
    expect(within(vanCleef).getByRole('link', { name: 'Edwin VanCleef on Wowhead ↗' }).getAttribute('href'))
      .toBe('https://www.wowhead.com/forever/npc=639');

    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
    expect([...panes].every((p) => p.open)).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Collapse all' }));
    expect([...panes].some((p) => p.open)).toBe(false);

    expect(screen.getByRole('heading', { name: 'Quests' })).toBeTruthy();
    expect(screen.getByText('Lowbie Tester')).toBeTruthy();
    expect(screen.queryByText('Maxed Tester')).toBeNull();
    expect(screen.getByText('✔ Done')).toBeTruthy();
  });

  it('shows a new WoW Forever dungeon’s bosses and loot, with unknown odds as a question mark', () => {
    open('/dungeons/kroldok-stronghold');
    expect(screen.getByText('New in WoW Forever')).toBeTruthy();
    const panes = document.querySelectorAll<HTMLDetailsElement>('.boss-pane');
    expect(panes).toHaveLength(5);
    expect(within(panes[0]).getByText('Slavecrusher Grox')).toBeTruthy();
    expect(panes[0].querySelector('.boss-drop-chance.unknown')!.textContent).toBe('?');
  });

  it('says so for an unknown dungeon', () => {
    open('/dungeons/nowhere');
    expect(screen.getByRole('heading', { name: 'Dungeon not found' })).toBeTruthy();
  });
});
