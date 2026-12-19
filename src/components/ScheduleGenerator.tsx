"use client";

import React, { useState, useMemo } from "react";
import * as XLSX from "xlsx";

interface FixtureRow {
  Time: string;
  Court: string;
  Division: string;
  HomeTeam: string;
  AwayTeam: string;
  DutyTeam?: string;
}

interface RosterRow {
  Player: string;
  Division: string;
  Team: string;
}

interface PlayerEvent {
  player: string;
  time: string;
  court: string;
  division: string;
  team: string;
  role: "Playing" | "Duty";
  opponent: string;
}

const normalize = (val: string) =>
  String(val || "")
    .toLowerCase()
    .replace(/spartans/g, "")
    .trim();

export default function ScheduleGenerator() {
  const [fixtures, setFixtures] = useState<FixtureRow[]>([]);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<string>("ALL");

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: "fixtures" | "roster"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const wb = XLSX.read(evt.target?.result, { type: "binary" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, string>>(sheet);

      if (target === "fixtures") {
        setFixtures(
          rows.map((r) => ({
            Time: r.Time || r.time || "",
            Court: r.Court || r.court || "",
            Division: r.Division || r.division || "",
            HomeTeam: r.HomeTeam || r["Home Team"] || r.Home || "",
            AwayTeam: r.AwayTeam || r["Away Team"] || r.Away || "",
            DutyTeam: r.DutyTeam || r["Duty Team"] || r.Duty || "",
          }))
        );
      } else {
        setRoster(
          rows.map((r) => ({
            Player: r.Player || r.Name || "",
            Division: r.Division || "",
            Team: r.Team || "",
          }))
        );
      }
    };
    reader.readAsBinaryString(file);
  };

  const playerEvents = useMemo<PlayerEvent[]>(() => {
    const events: PlayerEvent[] = [];

    roster.forEach((entry) => {
      const targetTeam = normalize(entry.Team);
      if (!targetTeam) return;

      fixtures.forEach((match) => {
        const home = normalize(match.HomeTeam);
        const away = normalize(match.AwayTeam);
        const duty = normalize(match.DutyTeam || "");

        if (home === targetTeam || away === targetTeam) {
          events.push({
            player: entry.Player,
            time: match.Time,
            court: match.Court,
            division: match.Division || entry.Division,
            team: entry.Team,
            role: "Playing",
            opponent: home === targetTeam ? match.AwayTeam : match.HomeTeam,
          });
        } else if (duty && duty === targetTeam) {
          events.push({
            player: entry.Player,
            time: match.Time,
            court: match.Court,
            division: match.Division || entry.Division,
            team: entry.Team,
            role: "Duty",
            opponent: `${match.HomeTeam} vs ${match.AwayTeam}`,
          });
        }
      });
    });

    return events.sort((a, b) => a.time.localeCompare(b.time));
  }, [fixtures, roster]);

  const uniquePlayers = useMemo(
    () => Array.from(new Set(roster.map((r) => r.Player).filter(Boolean))).sort(),
    [roster]
  );

  const filteredEvents = useMemo(
    () =>
      selectedPlayer === "ALL"
        ? playerEvents
        : playerEvents.filter((e) => e.player === selectedPlayer),
    [playerEvents, selectedPlayer]
  );

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(filteredEvents);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Player Schedule");
    XLSX.writeFile(wb, "Spartans_Round_Schedule.xlsx");
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-xl font-bold text-slate-900">Round Court & Player Schedule Generator</h2>
      <p className="mt-1 text-sm text-slate-600">
        Upload the Rebound Victoria round fixtures and your Spartans team sheet (.xlsx or .csv).
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block rounded-lg border border-dashed border-slate-300 p-4 text-sm">
          <span className="font-semibold text-slate-800">1. Upload RV Fixtures (.xlsx / .csv)</span>
          <span className="block text-xs text-slate-500">
            Columns: Time, Court, Division, HomeTeam, AwayTeam, DutyTeam
          </span>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => handleFileUpload(e, "fixtures")}
            className="mt-2 block w-full text-xs"
          />
        </label>

        <label className="block rounded-lg border border-dashed border-slate-300 p-4 text-sm">
          <span className="font-semibold text-slate-800">2. Upload Spartans Roster (.xlsx / .csv)</span>
          <span className="block text-xs text-slate-500">
            Columns: Player, Division, Team
          </span>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => handleFileUpload(e, "roster")}
            className="mt-2 block w-full text-xs"
          />
        </label>
      </div>

      {playerEvents.length > 0 && (
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={selectedPlayer}
              onChange={(e) => setSelectedPlayer(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="ALL">All Players ({uniquePlayers.length})</option>
              {uniquePlayers.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <button
              onClick={exportExcel}
              className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            >
              Download Resourcing Spreadsheet (.xlsx)
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="p-3">Player</th>
                  <th className="p-3">Time</th>
                  <th className="p-3">Court</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Team</th>
                  <th className="p-3">Matchup</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredEvents.map((ev, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="p-3 font-medium">{ev.player}</td>
                    <td className="p-3">{ev.time}</td>
                    <td className="p-3 font-semibold">{ev.court}</td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          ev.role === "Playing"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {ev.role}
                      </span>
                    </td>
                    <td className="p-3">{ev.team}</td>
                    <td className="p-3 text-slate-600">{ev.opponent}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
