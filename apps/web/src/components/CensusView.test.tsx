import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { TavernCharacter } from '../api/client';
import { CensusView } from './CensusView';

afterEach(cleanup);

const hero = (id: string, name: string, cls: string, race: string, level: number): TavernCharacter => ({
  id, region: 'eu', name, surname: 'Test', ruleset: 'Normal', class: cls, race, level, status: 'ok', syncError: null,
  lastSyncedAt: null, ownerId: id, ownerName: 'Player', roles: [], professions: null,
});

describe('CensusView', () => {
  it('shows headline numbers, gaps, roles by level and class counts', () => {
    render(
      <CensusView
        characters={[hero('a', 'Judy', 'Warrior', 'Human', 32), hero('b', 'Grim', 'Mage', 'Orc', 35)]}
        factions={['Alliance', 'Horde']}
      />,
    );
    expect(screen.getByText('Average level').nextElementSibling!.textContent).toBe('34');
    expect(screen.getByText('No healer at levels 30–39')).toBeTruthy();
    const thirties = screen.getByRole('rowheader', { name: '30–39' }).closest('tr')!;
    expect(within(thirties).getByText('⚠ Nobody')).toBeTruthy(); // No healer.
    const classes = screen.getByRole('heading', { name: 'Classes' }).closest('section')!;
    const warrior = within(classes).getByRole('rowheader', { name: 'Warrior' }).closest('tr')!;
    expect(within(warrior).getByText('Judy')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Horde races' })).toBeTruthy();
  });

  it('shows only the filtered faction’s races', () => {
    render(<CensusView characters={[hero('b', 'Grim', 'Mage', 'Orc', 35)]} factions={['Horde']} />);
    expect(screen.queryByRole('heading', { name: 'Alliance races' })).toBeNull();
    expect(screen.queryByText('Horde · Alliance')).toBeNull();
  });
});
