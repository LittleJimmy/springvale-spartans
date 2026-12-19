const CHANNEL_PLAYLISTS_URL =
  'https://www.youtube.com/@SpartansRIBV/playlists';

interface TeamPlaylist {
  title: string;
  playlistId: string;
}

export async function GET() {
  try {
    const response = await fetch(CHANNEL_PLAYLISTS_URL, {
      headers: { 'User-Agent': 'Mozilla/5.0 Springvale Spartans Club Portal' },
      next: { revalidate: 3600 },
    });
    if (!response.ok) {
      throw new Error(`YouTube returned ${response.status} for the Spartans playlist page.`);
    }

    const html = await response.text();
    const playlistPattern =
      /"title":\{"content":"([^"\\]*(?:\\.[^"\\]*)*)"\}[\s\S]{0,5000}?\/playlist\?list=([A-Za-z0-9_-]+)/g;
    const playlists = new Map<string, TeamPlaylist>();

    for (const match of html.matchAll(playlistPattern)) {
      const title = JSON.parse(`"${match[1]}"`) as string;
      if (!title.toLowerCase().startsWith('spartans ')) continue;
      playlists.set(match[2], { title, playlistId: match[2] });
    }

    if (!playlists.size) {
      throw new Error('No public Spartans team playlists were found on YouTube.');
    }

    return Response.json({
      playlists: Array.from(playlists.values()),
      source: CHANNEL_PLAYLISTS_URL,
      fetchedAt: new Date().toISOString(),
    });
  } catch (error: unknown) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Unable to retrieve Spartans team playlists.',
      },
      { status: 502 }
    );
  }
}
