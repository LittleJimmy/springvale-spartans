export interface ReboundFixture {
  round: string;
  block: string;
  time: string;
  court: string;
  division: string;
  homeTeam: string;
  awayTeam: string;
  score: string;
}

export interface RoundBlock {
  name: string;
  divisions: string[];
}

export interface RoundSchedule {
  name: string;
  date: string;
  venue: string;
  blocks: RoundBlock[];
  special: boolean;
}

export interface ReboundData {
  season: string;
  rounds: RoundSchedule[];
  fixtures: ReboundFixture[];
  sources: string[];
  fetchedAt: string;
}
