export interface RosterRow {
  player: string;
  team: string;
  role: string;
}

export interface FixtureRow {
  round: string;
  block: string;
  time: string;
  court: string;
  division: string;
  homeTeam: string;
  awayTeam: string;
  dutyTeam?: string;
  score?: string;
}

export interface PlayerSlot {
  round: string;
  block: string;
  time: string;
  court: string;
  division: string;
  team: string;
  opponent: string;
  type: 'PLAY' | 'DUTY';
}

interface PlayerSchedule {
  name: string;
  teams: string[];
  slots: PlayerSlot[];
}

function normalize(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function buildPlayerSchedules(
  rosters: RosterRow[],
  fixtures: FixtureRow[]
): Record<string, PlayerSlot[]> {
  const players = new Map<string, PlayerSchedule>();

  for (const roster of rosters) {
    const name = roster.player.trim();
    const team = roster.team.trim();
    if (!name || !team) continue;

    const playerKey = normalize(name);
    const player = players.get(playerKey) ?? { name, teams: [], slots: [] };
    if (!player.teams.some((existingTeam) => normalize(existingTeam) === normalize(team))) {
      player.teams.push(team);
    }
    players.set(playerKey, player);
  }

  const orderedFixtures = [...fixtures].sort(
    (left, right) =>
      left.round.localeCompare(right.round, undefined, { numeric: true }) ||
      left.block.localeCompare(right.block, undefined, { numeric: true }) ||
      left.time.localeCompare(right.time, undefined, { numeric: true })
  );

  for (const fixture of orderedFixtures) {
    const homeTeam = fixture.homeTeam.trim();
    const awayTeam = fixture.awayTeam.trim();
    const dutyTeam = normalize(fixture.dutyTeam ?? '');

    for (const player of players.values()) {
      for (const team of player.teams) {
        const teamKey = normalize(team);
        const sharedSlot = {
          round: fixture.round.trim(),
          block: fixture.block.trim(),
          time: fixture.time.trim(),
          court: fixture.court.trim(),
          division: fixture.division.trim(),
          team,
        };

        if (normalize(homeTeam) === teamKey) {
          player.slots.push({
            ...sharedSlot,
            opponent: awayTeam,
            type: 'PLAY',
          });
        } else if (normalize(awayTeam) === teamKey) {
          player.slots.push({
            ...sharedSlot,
            opponent: homeTeam,
            type: 'PLAY',
          });
        }

        if (dutyTeam && dutyTeam === teamKey) {
          player.slots.push({
            ...sharedSlot,
            opponent: '',
            type: 'DUTY',
          });
        }
      }
    }
  }

  return Object.fromEntries(
    [...players.values()].map(({ name, slots }) => [name, slots])
  );
}

function escapeCsv(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

export function exportMasterCsv(schedules: Record<string, PlayerSlot[]>) {
  const rows = [
    ['player', 'round', 'block', 'time', 'court', 'team', 'division', 'opponent', 'type'],
    ...Object.entries(schedules).flatMap(([player, slots]) =>
      slots.map((slot) => [
        player,
        slot.round,
        slot.block,
        slot.time,
        slot.court,
        slot.team,
        slot.division,
        slot.opponent,
        slot.type,
      ])
    ),
  ];
  const csv = rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n');
  const file = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');

  link.href = url;
  link.download = 'player-resourcing.csv';
  link.click();
  URL.revokeObjectURL(url);
}
