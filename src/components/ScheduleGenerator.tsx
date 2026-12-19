'use client';

import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  buildPlayerSchedules,
  exportMasterCsv,
  type FixtureRow,
  type PlayerSlot,
  type RosterRow,
} from '../utils/scheduleMatcher';

interface ScheduleGeneratorProps {
  onSchedulesGenerated?: (schedules: Record<string, PlayerSlot[]>) => void;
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

export const ScheduleGenerator: React.FC<ScheduleGeneratorProps> = ({
  onSchedulesGenerated,
}) => {
  const [rosters, setRosters] = useState<RosterRow[]>([]);
  const [fixtures, setFixtures] = useState<FixtureRow[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<string>('ALL');
  const [uploadError, setUploadError] = useState('');
  const [isParsing, setIsParsing] = useState(false);

  const handleSpreadsheet = async <T,>(
    file: File,
    setter: (rows: T[]) => void,
    requiredColumns: string[],
    requiredValues: string[],
    mapRow: (row: Record<string, unknown>) => T
  ) => {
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

      const worksheet = workbook.Sheets[firstSheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
        defval: '',
        raw: false,
        blankrows: false,
      });
      if (rows.length === 0) throw new Error('The spreadsheet has no data rows.');

      const columns = new Set(Object.keys(rows[0]).map(normalizeColumn));
      const missingColumns = requiredColumns.filter(
        (column) => !columns.has(normalizeColumn(column))
      );
      if (missingColumns.length) {
        throw new Error(`Missing columns: ${missingColumns.join(', ')}.`);
      }

      const parsedRows = rows.map((row, index) => {
        const missingValues = requiredValues.filter((field) => !getCell(row, field));
        if (missingValues.length) {
          throw new Error(
            `Row ${index + 2} is missing: ${missingValues.join(', ')}.`
          );
        }
        return mapRow(row);
      });

      setter(parsedRows);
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
  const visiblePlayers =
    selectedPlayer === 'ALL' ? players : [selectedPlayer];

  return (
    <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Round Day Player Schedule Generator
          </h2>
          <p className="text-sm text-slate-600">
            Upload team roster and fixture data as CSV or Excel spreadsheets.
          </p>
        </div>
        {players.length > 0 && (
          <button
            onClick={() => exportMasterCsv(schedules)}
            className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
          >
            Download Resourcing CSV
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block cursor-pointer rounded-lg border border-dashed border-slate-300 p-4 text-sm hover:border-amber-500">
          <span className="font-semibold text-slate-800">
            1. Club Team Rosters (.csv, .xlsx, .xls)
          </span>
          <span className="mt-1 block text-xs text-slate-500">
            Columns: player, team, role
          </span>
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            disabled={isParsing}
            className="mt-2 block w-full text-xs"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) {
                void handleSpreadsheet<RosterRow>(
                  file,
                  setRosters,
                  ['player', 'team'],
                  ['player', 'team'],
                  (row) => ({
                    player: getCell(row, 'player'),
                    team: getCell(row, 'team'),
                    role: getCell(row, 'role'),
                  })
                );
              }
            }}
          />
        </label>

        <label className="block cursor-pointer rounded-lg border border-dashed border-slate-300 p-4 text-sm hover:border-amber-500">
          <span className="font-semibold text-slate-800">
            2. Round Fixtures (.csv, .xlsx, .xls)
          </span>
          <span className="mt-1 block text-xs text-slate-500">
            Columns: round, block, time, court, division, homeTeam, awayTeam, dutyTeam
          </span>
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            disabled={isParsing}
            className="mt-2 block w-full text-xs"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) {
                void handleSpreadsheet<FixtureRow>(
                  file,
                  setFixtures,
                  ['round', 'time', 'court', 'division', 'homeTeam', 'awayTeam'],
                  ['round', 'time', 'court', 'division', 'homeTeam', 'awayTeam'],
                  (row) => ({
                    round: getCell(row, 'round'),
                    block: getCell(row, 'block'),
                    time: getCell(row, 'time'),
                    court: getCell(row, 'court'),
                    division: getCell(row, 'division'),
                    homeTeam: getCell(row, 'homeTeam'),
                    awayTeam: getCell(row, 'awayTeam'),
                    dutyTeam: getCell(row, 'dutyTeam'),
                  })
                );
              }
            }}
          />
        </label>
      </div>

      {uploadError && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {uploadError}
        </p>
      )}

      {players.length > 0 && (
        <div className="space-y-4">
          <select
            value={selectedPlayer}
            onChange={(e) => setSelectedPlayer(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="ALL">All Players ({players.length})</option>
            {players.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <div className="grid gap-4 md:grid-cols-2">
            {visiblePlayers.map((player) => (
              <div
                key={player}
                className="rounded-lg border border-slate-200 bg-slate-50 p-4"
              >
                <h3 className="font-bold text-slate-900">{player}</h3>
                <ul className="mt-2 space-y-2 text-sm">
                  {schedules[player].map((slot: PlayerSlot, idx: number) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between rounded bg-white px-3 py-2 shadow-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">
                          {slot.time} • {slot.court}
                        </span>
                        <div className="text-xs text-slate-600">
                          {slot.round}
                          {slot.block && ` · Block ${slot.block}`} · {slot.team} (
                          {slot.division}){' '}
                          {slot.type === 'PLAY'
                            ? `— vs ${slot.opponent}`
                            : '— duty'}
                        </div>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-bold ${
                          slot.type === 'PLAY'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {slot.type}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};