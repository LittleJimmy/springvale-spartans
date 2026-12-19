import type { ReboundFixture, RoundSchedule } from '../../../utils/reboundTypes';

const REBOUND_ORIGIN = 'https://reboundvictoria.com.au';

const divisions = [
  { id: 1, name: "Men's D1" },
  { id: 2, name: "Men's D2" },
  { id: 8, name: "Men's D3" },
  { id: 3, name: "Women's D1" },
  { id: 4, name: "Women's D2" },
  { id: 5, name: 'Mixed D1' },
  { id: 6, name: 'Mixed D2' },
  { id: 7, name: 'Mixed D3' },
];

function stripHtml(value: string) {
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&bull;/g, '•')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&#x0*27;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchPage(url: string) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Springvale Spartans Club Portal' },
    next: { revalidate: 900 },
  });
  if (!response.ok) {
    throw new Error(`Rebound Victoria returned ${response.status} for ${url}.`);
  }
  return response.text();
}

function parseFixtures(html: string, division: string): ReboundFixture[] {
  const roundHeaders = Array.from(
    html.matchAll(/<div class="match-round-header">([\s\S]*?)<\/div>/g),
    (match) => ({ index: match.index ?? 0, name: stripHtml(match[1]) })
  );
  const rowStarts = Array.from(
    html.matchAll(/<div class="match-row">/g),
    (match) => match.index ?? 0
  );

  return rowStarts.map((start, index) => {
    const row = html.slice(start, rowStarts[index + 1] ?? html.length);
    let round = '';
    for (const header of roundHeaders) {
      if (header.index > start) break;
      round = header.name;
    }

    const time = row.match(/class="match-time">([\s\S]*?)<\/div>/)?.[1];
    const court = row.match(/class="match-court">([\s\S]*?)<\/div>/)?.[1];
    const scoreMatch = row.match(/<div class="match-score[^"]*">([\s\S]*?)<\/div>/);
    const rowDetails = scoreMatch ? row.slice(0, scoreMatch.index) : row;
    const teams = Array.from(
      rowDetails.matchAll(/<div class="match-team(?: right)?">\s*<a[^>]*>([\s\S]*?)<\/a>/g),
      (match) => stripHtml(match[1])
    );
    const score = scoreMatch?.[1];

    if (!round || !time || !court || teams.length !== 2 || score === undefined) {
      throw new Error(`Could not read a ${division} fixture row from Rebound Victoria.`);
    }

    return {
      round,
      block: '',
      time: stripHtml(time),
      court: stripHtml(court),
      division,
      homeTeam: teams[0],
      awayTeam: teams[1],
      score: stripHtml(score),
    };
  });
}

function parseRoundSchedule(html: string): RoundSchedule[] {
  const cards = Array.from(
    html.matchAll(/<div class="round-card(?: special)?">([\s\S]*?)(?=<div class="round-card|$)/g),
    (match) => match[1]
  );

  return cards.map((card) => {
    const name = stripHtml(card.match(/<h3>([\s\S]*?)<\/h3>/)?.[1] ?? '');
    const month = stripHtml(card.match(/class="month">([\s\S]*?)<\/div>/)?.[1] ?? '');
    const day = stripHtml(card.match(/class="day">([\s\S]*?)<\/div>/)?.[1] ?? '');
    const venue = stripHtml(card.match(/class="venue">([\s\S]*?)<\/div>/)?.[1] ?? '');
    const blocks = Array.from(
      card.matchAll(/<div class="group-block">\s*<div class="group-num">([\s\S]*?)<\/div>\s*<div class="group-divs">([\s\S]*?)<\/div>\s*<\/div>/g),
      (match) => ({
        name: stripHtml(match[1]),
        divisions: Array.from(
          match[2].matchAll(/<span class="div-tag[^"]*">([\s\S]*?)<\/span>/g),
          (division) => stripHtml(division[1])
        ),
      })
    );

    if (!name || !month || !day) {
      throw new Error('Could not read a round from the Rebound Victoria schedule.');
    }

    return {
      name,
      date: `${month} ${day}`,
      venue,
      blocks,
      special: card.includes('round-card special'),
    };
  });
}

export async function GET() {
  try {
    const [scheduleHtml, ...divisionPages] = await Promise.all([
      fetchPage(`${REBOUND_ORIGIN}/`),
      ...divisions.map(({ id }) =>
        fetchPage(`${REBOUND_ORIGIN}/fixtures?divID=${id}&eventID=0`)
      ),
    ]);

    const rounds = parseRoundSchedule(scheduleHtml);
    if (!rounds.length) throw new Error('No round schedule was found.');
    const season = scheduleHtml.match(/<div class="section-label">\s*(\d{4}) Season/)?.[1];
    if (!season) throw new Error('Could not read the season from the Rebound schedule.');

    const fixtures = divisionPages.flatMap((html, index) =>
      parseFixtures(html, divisions[index].name)
    );
    if (!fixtures.length) throw new Error('No fixtures were found.');

    return Response.json({
      season,
      rounds,
      fixtures,
      sources: [
        `${REBOUND_ORIGIN}/#schedule`,
        `${REBOUND_ORIGIN}/fixtures`,
      ],
      fetchedAt: new Date().toISOString(),
    });
  } catch (error: unknown) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Unable to retrieve the Rebound Victoria schedule.',
      },
      { status: 502 }
    );
  }
}
