import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, type MouseEvent } from 'react';
import { api, type TavernCharacter } from '../api/client';
import { keys, useCharacters, useMe, useSetRoles } from '../api/hooks';
import { useCharacterSelection } from '../characterSelection';
import { AddCharacterForm } from '../components/AddCharacterForm';
import { CharacterAvatar } from '../components/CharacterAvatar';
import { CharacterLink } from '../components/CharacterLink';
import { CharacterLevel } from '../components/CharacterLevel';
import { ClassName } from '../components/ClassName';
import { ProfessionSlots } from '../components/ProfessionIcons';
import { RolePicker } from '../components/RoleIcons';
import { selectableRowProps } from '../components/selectableRow';

// The row toggles the details pane on click; its controls shouldn't.
const keepClick = (e: MouseEvent) => e.stopPropagation();

function CharacterRow({
  character,
  selectedId,
  onSelect,
}: {
  character: TavernCharacter;
  selectedId: string | null;
  onSelect: (character: TavernCharacter | null) => void;
}) {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: keys.characters });
    qc.invalidateQueries({ queryKey: keys.taverns });
  };
  const refresh = useMutation({ mutationFn: () => api.refreshCharacter(character.id), onSuccess: invalidate });
  const remove = useMutation({ mutationFn: () => api.deleteCharacter(character.id), onSuccess: invalidate });
  const setRoles = useSetRoles(character.id);

  return (
    <tr {...selectableRowProps(character, selectedId, onSelect)}>
      <td data-label="Character">
        <CharacterLink character={character} onDetails={() => onSelect(character)}>
          <span className="char-cell">
            <CharacterAvatar character={character} size="xs" />
            <strong>{character.name} {character.surname}</strong>
          </span>
        </CharacterLink>
      </td>
      <td data-label="Region">{character.region.toUpperCase()}</td>
      <td data-label="Ruleset">{character.ruleset ?? <span className="muted">—</span>}</td>
      <td data-label="Class"><ClassName value={character.class} /></td>
      <td data-label="Race">{character.race ?? <span className="muted">—</span>}</td>
      <td data-label="Level"><CharacterLevel character={character} /></td>
      <td data-label="Professions"><ProfessionSlots professions={character.professions} /></td>
      <td data-label="Roles" onClick={keepClick}>
        <RolePicker roles={character.roles ?? []} onChange={(roles) => setRoles.mutate(roles)} />
        {setRoles.error && <p className="error small-text">{setRoles.error.message}</p>}
      </td>
      <td className="actions" onClick={keepClick}>
        <button className="ghost small" onClick={() => refresh.mutate()} disabled={refresh.isPending}>
          {refresh.isPending ? 'Refreshing…' : 'Refresh'}
        </button>
        <button
          className="ghost small danger"
          disabled={remove.isPending}
          onClick={() => {
            if (confirm(`Remove ${character.name} ${character.surname}? They'll be removed from all your taverns.`)) {
              remove.mutate();
            }
          }}
        >
          Remove
        </button>
      </td>
    </tr>
  );
}

export function MyCharactersPage() {
  const me = useMe();
  const characters = useCharacters();
  const qc = useQueryClient();
  const importChars = useMutation({
    mutationFn: api.importCharacters,
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.characters }),
  });
  // Your characters as the details pane sees them (it shows the owner's role picker when they're yours).
  const owned = useMemo<TavernCharacter[]>(() => {
    const owner = me.data;
    if (!owner) return [];
    return (characters.data ?? []).map((c) => ({ ...c, ownerId: owner.id, ownerName: owner.displayName }));
  }, [characters.data, me.data]);
  const { details, selectedId, onSelect } = useCharacterSelection(undefined, owned);

  return (
    <div className="stack">
      <section>
        <h1>My characters</h1>
        <p className="muted">
          Characters are identified by first name and surname. Character data updates when you log out of the game,
          and low-level characters may show as <span className="badge pending">pending</span> until Blizzard's API
          picks them up.
        </p>
      </section>

      <div className="two-col">
        <section className="card">
          <h2>Add by name</h2>
          <AddCharacterForm />
        </section>
        <section className="card">
          <h2>Import from Battle.net</h2>
          <p className="muted small-text">Pull in the characters on your Battle.net account.</p>
          <button onClick={() => importChars.mutate()} disabled={importChars.isPending || !me.data?.canImport}>
            {importChars.isPending ? 'Importing…' : 'Import characters'}
          </button>
          {!me.data?.canImport && (
            <p className="muted small-text">Sign in with Battle.net again to enable importing.</p>
          )}
          {importChars.data && (
            <p className="small-text">
              Found {importChars.data.found}, imported {importChars.data.imported}
              {importChars.data.skipped > 0 && `, ${importChars.data.skipped} already added`}.
            </p>
          )}
          {importChars.error && <p className="error">{importChars.error.message}</p>}
        </section>
      </div>

      <section className="stack roster">
        {details}
        {characters.isPending && <p className="muted">Loading…</p>}
        {characters.error && <p className="error">{characters.error.message}</p>}
        {characters.data && characters.data.length === 0 && <p className="muted">No characters yet.</p>}
        {characters.data && characters.data.length > 0 && (
          <div className="table-wrap">
            <table className="my-characters">
              <thead>
                <tr>
                  <th>Character</th><th>Region</th><th>Ruleset</th><th>Class</th><th>Race</th><th>Level</th><th>Professions</th><th>Roles</th><th />
                </tr>
              </thead>
              <tbody>
                {owned.map((c) => (
                  <CharacterRow key={c.id} character={c} selectedId={selectedId} onSelect={onSelect} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
