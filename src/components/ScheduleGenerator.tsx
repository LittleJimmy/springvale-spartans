'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';
import * as XLSX from 'xlsx';
import {
  buildPlayerSchedules,
  exportMasterCsv,
  type PlayerSlot,
  type RosterRow,
} from '../utils/scheduleMatcher';
import type { ReboundData, ReboundFixture, RoundSchedule } from '../utils/reboundTypes';
import { supabase } from '../lib/supabase';

type AccountRole = 'admin' | 'coach' | 'player';

interface ScheduleGeneratorProps {
  onSchedulesGenerated?: (schedules: Record<string, PlayerSlot[]>) => void;
}

interface DirectoryEntry {
  full_name: string;
  team_names: string[];
}

function normalizeColumn(value: string) {
  return value.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[\s_-]+/g, '');
}

function getCell(row: Record<string, unknown>, column: string) {
  const key = Object.keys(row).find(
    (header) => normalizeColumn(header) === normalizeColumn(column)
  );
  const value = key ? row[key] : '';
  return value === null || value === undefined ? '' : String(value).trim();
}

function getRoundName(value: string) {
  return value.match(/^(Round \d+|Finals Day|State Titles)/)?.[0] ?? value;
}

export const ScheduleGenerator = ({
  onSchedulesGenerated,
}: ScheduleGeneratorProps) => {
  const [rosters, setRosters] = useState<RosterRow[]>([]);
  const [fixtures, setFixtures] = useState<ReboundFixture[]>([]);
  const [rounds, setRounds] = useState<RoundSchedule[]>([]);
  const [season, setSeason] = useState('');
  const [accountRole, setAccountRole] = useState<AccountRole | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState('ALL');
  const [selectedRound, setSelectedRound] = useState('ALL');
  const [divisionScope, setDivisionScope] = useState('Spartans');
  const [uploadError, setUploadError] = useState('');
  const [sourceError, setSourceError] = useState('');
  const [roleError, setRoleError] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [isLoadingFixtures, setIsLoadingFixtures] = useState(true);

  useEffect(() => {
    let active = true;

    const loadFixtures = async () => {
      try {
        const response = await fetch('/api/fixtures');
        const data = (await response.json()) as ReboundData & { error?: string };
        if (!response.ok) {
          throw new Error(data.error ?? 'Unable to load Rebound Victoria fixtures.');
        }
        if (active) {
          setSeason(data.season);
          setFixtures(data.fixtures);
          setRounds(data.rounds);
        }
      } catch (error: unknown) {
        if (active) {
          setSourceError(
            error instanceof Error ? error.message : 'Unable to load Rebound Victoria fixtures.'
          );
        }
      } finally {
        if (active) setIsLoadingFixtures(false);
      }
    };

    const loadStaffRoster = async () => {
      if (!supabase) return;

      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();
        if (sessionError) throw new Error(sessionError.message);
        if (!session) return;

        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', session.user.id)
          .maybeSingle();
        if (profileError) throw new Error(profileError.message);
        if (!active) return;

        const role =
          profile?.role === 'admin' || profile?.role === 'coach' || profile?.role === 'player'
            ? profile.role
            : null;
        setAccountRole(role);
        if (role !== 'admin' && role !== 'coach') return;

        const { data, error } = await supabase
          .from('staff_player_directory')
          .select('full_name, team_names')
          .eq('role', 'player')
          .order('full_name');
        if (error) throw new Error(error.message);
        if (active) {
          setRosters(
            (data ?? []).flatMap((player: DirectoryEntry) =>
              player.team_names.map((team) => ({
                player: player.full_name,
                team,
                role: '',
              }))
            )
          );
        }
      } catch (error: unknown) {
        if (active) {
          setRoleError(
            error instanceof Error ? error.message : 'Unable to load the player roster.'
          );
        }
      }
    };

    void loadFixtures();
    void loadStaffRoster();
    return () => {
      active = false;
    };
  }, []);

  const handleRosterSpreadsheet = async (file: File) => {
    setUploadError('');
    setIsParsing(true);

    try {
      const extension = file.name.split('.').pop()?.toLowerCase();
      if (!extension || !['csv', 'xlsx', 'xls'].includes(extension)) {
        throw new Error('Choose a CSV or Excel spreadsheet.');
      }

      const workbook = XLSX.read(await file.arrayBuffer(), {
        type: 'array',
        raw: false,
      });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) throw new Error('The spreadsheet has no worksheets.');

      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        workbook.Sheets[firstSheetName],
        { defval: '', raw: false, blankrows: false }
      );
      if (rows.length === 0) throw new Error('The spreadsheet has no data rows.');

      const columns = new Set(Object.keys(rows[0]).map(normalizeColumn));
      const missingColumns = ['player', 'team'].filter(
        (column) => !columns.has(normalizeColumn(column))
      );
      if (missingColumns.length) {
        throw new Error(`Missing columns: ${missingColumns.join(', ')}.`);
      }

      const parsedRosters = rows.map((row, index) => {
        const player = getCell(row, 'player');
        const team = getCell(row, 'team');
        if (!player || !team) {
          throw new Error(`Row ${index + 2} must include a player and team.`);
        }
        return { player, team, role: getCell(row, 'role') };
      });
      setRosters(parsedRosters);
    } catch (error: unknown) {
      setUploadError(
        `${file.name}: ${
          error instanceof Error ? error.message : 'Unable to read this spreadsheet.'
        }`
      );
    } finally {
      setIsParsing(false);
    }
  };

  const schedules = useMemo(
    () => buildPlayerSchedules(rosters, fixtures),
    [rosters, fixtures]
  );

  useEffect(() => {
    onSchedulesGenerated?.(schedules);
  }, [schedules, onSchedulesGenerated]);

  const players = Object.keys(schedules).sort();
  const visiblePlayers = selectedPlayer === 'ALL' ? players : [selectedPlayer];
  const roundNames = Array.from(new Set(fixtures.map((fixture) => getRoundName(fixture.round))));
  const visibleFixtures = fixtures.filter((fixture) => {
    const belongsToDivision =
      divisionScope === 'ALL' ||
      (divisionScope === 'Spartans'
        ? fixture.homeTeam.startsWith('Spartans ') ||
          fixture.awayTeam.startsWith('Spartans ')
        : fixture.division === divisionScope);
    const belongsToRound =
      selectedRound === 'ALL' || getRoundName(fixture.round) === selectedRound;
    return belongsToDivision && belongsToRound;
  });

  const handleRosterFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (file) void handleRosterSpreadsheet(file);
  };

  return (
    <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Round Schedule &amp; Player Itineraries
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Fixtures are retrieved from Rebound Victoria. Coaches and admins can view
            player itineraries; roster spreadsheets are admin-only.
          </p>
        </div>
        {players.length > 0 && (
          <button
            type="button"
            onClick={() => exportMasterCsv(schedules)}
            className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
          >
            Download Player CSV
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-4 text-sm font-semibold">
        <a
          href="https://reboundvictoria.com.au/#schedule"
          target="_blank"
          rel="noreferrer"
          className="text-slate-700 underline decoration-amber-500 decoration-2 underline-offset-4"
        >
          Rebound season schedule
        </a>
        <a
          href="https://reboundvictoria.com.au/fixtures"
          target="_blank"
          rel="noreferrer"
          className="text-slate-700 underline decoration-amber-500 decoration-2 underline-offset-4"
        >
          Rebound fixtures &amp; results
        </a>
      </div>

      {sourceError && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
          Rebound fixtures could not be loaded: {sourceError}
        </p>
      )}
      {roleError && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
          Player itineraries could not be loaded: {roleError}
        </p>
      )}

      <section>
        <h3 className="text-lg font-bold text-slate-900">
          {season ? `${season} round schedule` : 'Round schedule'}
        </h3>
        {isLoadingFixtures ? (
          <p className="mt-3 text-sm text-slate-500">Loading the Rebound round schedule…</p>
        ) : rounds.length ? (
          <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {rounds.map((round) => (
              <article
                key={`${round.name}-${round.date}`}
                className={`rounded-xl border p-4 ${
                  round.special
                    ? 'border-amber-200 bg-amber-50/60'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-900">{round.name}</p>
                    <p className="text-sm text-slate-600">{round.date}</p>
                  </div>
                  <p className="text-right text-xs font-medium text-slate-500">{round.venue}</p>
                </div>
                {round.blocks.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {round.blocks.map((block) => (
                      <p key={block.name} className="text-xs text-slate-600">
                        <span className="font-bold">{block.name}:</span>{' '}
                        {block.divisions.join(', ')}
                      </p>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          !sourceError && (
            <p className="mt-3 text-sm text-slate-500">No rounds are available.</p>
          )
        )}
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Fixtures &amp; results</h3>
            <p className="text-sm text-slate-500">
              Showing {visibleFixtures.length} matches from the live Rebound fixture list.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="fixture-division">Fixture division</label>
            <select
              id="fixture-division"
              value={divisionScope}
              onChange={(event) => setDivisionScope(event.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="Spartans">Spartans teams</option>
              <option value="ALL">All divisions</option>
              {Array.from(new Set(fixtures.map((fixture) => fixture.division))).map((division) => (
                <option key={division} value={division}>{division}</option>
              ))}
            </select>
            <label className="sr-only" htmlFor="fixture-round">Fixture round</label>
            <select
              id="fixture-round"
              value={selectedRound}
              onChange={(event) => setSelectedRound(event.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="ALL">All rounds</option>
              {roundNames.map((round) => <option key={round} value={round}>{round}</option>)}
            </select>
          </div>
        </div>
        <div className="mt-3 space-y-2">
          {visibleFixtures.map((fixture, index) => (
            <article
              key={`${fixture.division}-${fixture.round}-${fixture.time}-${fixture.court}-${index}`}
              className="grid gap-2 rounded-lg border border-slate-200 px-4 py-3 sm:grid-cols-[1.4fr_1.2fr_auto] sm:items-center"
            >
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {getRoundName(fixture.round)} · {fixture.division}
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {fixture.homeTeam} <span className="font-medium text-slate-500">vs</span>{' '}
                  {fixture.awayTeam}
                </p>
              </div>
              <p className="text-sm text-slate-600">
                {fixture.time} · {fixture.court}
              </p>
              <p className="text-sm font-bold text-slate-700 sm:text-right">
                {fixture.score || 'Scheduled'}
              </p>
            </article>
          ))}
          {!isLoadingFixtures && visibleFixtures.length === 0 && !sourceError && (
            <p className="rounded-lg bg-slate-50 px-4 py-5 text-sm text-slate-500">
              No fixtures match those filters.
            </p>
          )}
        </div>
      </section>

      {accountRole === 'admin' && (
        <label className="block cursor-pointer rounded-lg border border-dashed border-slate-300 p-4 text-sm hover:border-amber-500">
          <span className="font-semibold text-slate-800">
            Admin only · Import player teams (.csv, .xlsx, .xls)
          </span>
          <span className="mt-1 block text-xs text-slate-500">
            Columns: player, team. Use this to build player itineraries from the fixtures above.
          </span>
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            disabled={isParsing}
            className="mt-2 block w-full text-xs"
            onChange={handleRosterFile}
          />
        </label>
      )}

      {uploadError && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {uploadError}
        </p>
      )}

      {accountRole === 'coach' && !rosters.length && (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
          Player itineraries are based on player accounts and their assigned teams.
        </p>
      )}

      {players.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-slate-900">Player itineraries</h3>
            <select
              value={selectedPlayer}
              onChange={(event) => setSelectedPlayer(event.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="ALL">All Players ({players.length})</option>
              {players.map((player) => (
                <option key={player} value={player}>{player}</option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {visiblePlayers.map((player) => (
              <div
                key={player}
                className="rounded-lg border border-slate-200 bg-slate-50 p-4"
              >
                <h4 className="font-bold text-slate-900">{player}</h4>
                <ul className="mt-2 space-y-2 text-sm">
                  {schedules[player].map((slot: PlayerSlot, index: number) => (
                    <li
                      key={`${slot.round}-${slot.time}-${slot.team}-${index}`}
                      className="flex items-center justify-between rounded bg-white px-3 py-2 shadow-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">
                          {slot.time} · {slot.court}
                        </span>
                        <div className="text-xs text-slate-600">
                          {slot.round} · {slot.team} ({slot.division}) — vs {slot.opponent}
                        </div>
                      </div>
                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                        PLAY
                      </span>
                    </li>
                  ))}
                  {schedules[player].length === 0 && (
                    <li className="text-sm text-slate-500">No match fixtures found for this player&apos;s team.</li>
                  )}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {accountRole !== 'admin' && accountRole !== 'coach' && (
        <p className="text-sm text-slate-500">
          Sign in with a coach or administrator account to view player itineraries. Players can
          see their team&apos;s fixtures and playlist in the Player Portal.
        </p>
      )}
    </section>
  );
};
