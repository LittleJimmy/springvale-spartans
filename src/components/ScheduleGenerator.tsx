'use client';

import React, { useEffect, useMemo, useState } from 'react';
import * as XLXS from 'xlsx';
import {
  buildPlayerSchedules,
  exportMasterCsv,
  FixtureRow,
  PlayerSlot,
  RosterRow,
} from '../utils/scheduleMatcher';

interface ScheduleGeneratorProps {
  onSchedulesGenerated?: (schedules: Record<string, PlayerSlot[]>) => void;
}

export const ScheduleGenerator: React.FC<ScheduleGeneratorProps> = ({
  onSchedulesGenerated,
}) => {
  const [rosters, setRosters] = useState<RosterRow[]>([]);
  const [fixtures, setFixtures] = useState<FixtureRow[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<string>('ALL');

  const handleCsv = <T,>(file: File, setter: (rows: T[]) => void) => {
    Papa.parse<T>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => setter(res.data),
    });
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
            Upload your team sheet CSV and the Rebound Victoria fixtures CSV.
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
            1. Club Team Rosters (.csv)
          </span>
          <span className="mt-1 block text-xs text-slate-500">
            Columns: player, team, role
          </span>
          <input
            type="file"
            accept=".csv"
            className="mt-2 block w-full text-xs"
            onChange={(e) =>
              e.target.files?.[0] &&
              handleCsv<RosterRow>(e.target.files[0], setRosters)
            }
          />
        </label>

        <label className="block cursor-pointer rounded-lg border border-dashed border-slate-300 p-4 text-sm hover:border-amber-500">
          <span className="font-semibold text-slate-800">
            2. Round Fixtures (.csv)
          </span>
          <span className="mt-1 block text-xs text-slate-500">
            Columns: round, block, time, court, division, homeTeam, awayTeam, dutyTeam
          </span>
          <input
            type="file"
            accept=".csv"
            className="mt-2 block w-full text-xs"
            onChange={(e) =>
              e.target.files?.[0] &&
              handleCsv<FixtureRow>(e.target.files[0], setFixtures)
            }
          />
        </label>
      </div>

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
                          {slot.team} ({slot.division}) — vs {slot.opponent}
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