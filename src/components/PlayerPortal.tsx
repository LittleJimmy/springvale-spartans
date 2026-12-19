'use client';

import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  CircleUserRound,
  ClipboardList,
  LockKeyhole,
  LogOut,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { ReboundData, ReboundFixture } from '../utils/reboundTypes';

interface PlayerProfile {
  id: string;
  full_name: string;
  resource_spreadsheet_url: string | null;
}

interface Team {
  team_name: string;
  division: string;
  youtube_playlist_id: string | null;
}

interface FeedbackItem {
  id: string;
  session_date: string;
  coach_name: string;
  notes: string;
}

interface TeamPlaylist {
  title: string;
  playlistId: string;
}

interface ApiResponse {
  error?: string;
}

type AccountRole = 'admin' | 'coach' | 'player';

interface PlayerPortalProps {
  onRoleChange?: (role: AccountRole | null) => void;
}

async function fetchApiData<T extends ApiResponse>(path: string): Promise<T> {
  const response = await fetch(path);
  const data = (await response.json()) as T;
  if (!response.ok) {
    throw new Error(data.error ?? `Request failed with status ${response.status}.`);
  }
  return data;
}

function normalizeTeamName(value: string) {
  return value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function getSecureUrl(value: string | null | undefined) {
  if (!value) return null;

  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function formatSessionDate(value: string) {
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('en-AU', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(date);
}

export function PlayerPortal({ onRoleChange }: PlayerPortalProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [teamNames, setTeamNames] = useState<string[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [playerTeams, setPlayerTeams] = useState<Team[]>([]);
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [teamFixtures, setTeamFixtures] = useState<ReboundFixture[]>([]);
  const [teamPlaylistIds, setTeamPlaylistIds] = useState<Record<string, string | null>>({});
  const [authMessage, setAuthMessage] = useState('');
  const [authError, setAuthError] = useState('');
  const [dataError, setDataError] = useState('');
  const [isLoading, setIsLoading] = useState(Boolean(supabase));
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let active = true;
    const client = supabase;
    const { data: authListener } = client.auth.onAuthStateChange(
      (event, currentSession) => {
        setSession(currentSession);
        if (!currentSession) {
          setProfile(null);
          setPlayerTeams([]);
          setFeedback([]);
          if (event === 'SIGNED_OUT') onRoleChange?.(null);
        }
      }
    );

    client.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setAuthError(error.message);
        setSession(data.session);
        if (!data.session) onRoleChange?.(null);
        setIsLoading(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setAuthError(
          error instanceof Error ? error.message : 'Unable to check your session.'
        );
        onRoleChange?.(null);
        setIsLoading(false);
      });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [onRoleChange]);

  useEffect(() => {
    if (!supabase || session) return;

    let active = true;
    const client = supabase;
    const loadTeams = async () => {
      try {
        const { data, error } = await client
          .from('teams')
          .select('team_name, division, youtube_playlist_id')
          .order('team_name');
        if (!active) return;
        if (error) {
          setAuthError(error.message);
          return;
        }
        const availableTeams = data ?? [];
        setTeams(availableTeams);
      } catch (error: unknown) {
        if (!active) return;
        setAuthError(
          error instanceof Error ? error.message : 'Unable to load the team list.'
        );
      }
    };

    void loadTeams();

    return () => {
      active = false;
    };
  }, [session]);

  useEffect(() => {
    if (!supabase || !session?.user) return;

    let active = true;
    const client = supabase;
    const loadPlayerData = async () => {
      setIsLoading(true);
      setDataError('');

      try {
        const { data: player, error: profileError } = await client
          .from('profiles')
          .select('id, full_name, resource_spreadsheet_url, role')
          .eq('id', session.user.id)
          .single();

        if (profileError) {
          if (!active) return;
          onRoleChange?.(null);
          setDataError(profileError.message);
          setIsLoading(false);
          return;
        }

        if (!active) return;
        onRoleChange?.(
          player.role === 'admin' || player.role === 'coach' || player.role === 'player'
            ? player.role
            : null
        );

        const [membershipResult, feedbackResult] = await Promise.all([
          client
            .from('player_teams')
            .select('team_name')
            .eq('player_id', session.user.id)
            .order('team_name'),
          client
            .from('coach_feedback')
            .select('id, session_date, coach_name, notes')
            .eq('player_id', session.user.id)
            .order('session_date', { ascending: false }),
        ]);

        if (membershipResult.error) throw new Error(membershipResult.error.message);
        const assignedTeamNames = (membershipResult.data ?? []).map(
          (membership) => membership.team_name
        );
        if (!assignedTeamNames.length) {
          throw new Error('No teams are assigned to your account. Ask an administrator to add your teams.');
        }

        const { data: assignedTeams, error: teamsError } = await client
          .from('teams')
          .select('team_name, division, youtube_playlist_id')
          .in('team_name', assignedTeamNames)
          .order('team_name');
        if (teamsError) throw new Error(teamsError.message);

        if (!active) return;

        setProfile(player);
        setPlayerTeams(assignedTeams ?? []);
        setFeedback(feedbackResult.data ?? []);

        const errors = [feedbackResult.error]
          .filter((error) => error !== null)
          .map((error) => error.message);

        const [fixturesResult, playlistsResult] = await Promise.allSettled([
          fetchApiData<ReboundData & ApiResponse>('/api/fixtures'),
          fetchApiData<{ playlists: TeamPlaylist[] } & ApiResponse>(
            '/api/team-playlists'
          ),
        ]);
        if (!active) return;

        if (fixturesResult.status === 'fulfilled') {
          const teamKeys = new Set(assignedTeamNames.map(normalizeTeamName));
          setTeamFixtures(
            fixturesResult.value.fixtures.filter(
              (fixture) =>
                teamKeys.has(normalizeTeamName(fixture.homeTeam)) ||
                teamKeys.has(normalizeTeamName(fixture.awayTeam))
            )
          );
        } else {
          errors.push(
            `Could not load Rebound fixtures: ${fixturesResult.reason instanceof Error ? fixturesResult.reason.message : 'request failed.'}`
          );
          setTeamFixtures([]);
        }

        if (playlistsResult.status === 'fulfilled') {
          setTeamPlaylistIds(
            Object.fromEntries(
              (assignedTeams ?? []).map((assignedTeam) => {
                const teamKey = normalizeTeamName(assignedTeam.team_name);
                const playlist = playlistsResult.value.playlists.find((item) =>
                  normalizeTeamName(item.title).includes(teamKey)
                );
                return [
                  assignedTeam.team_name,
                  playlist?.playlistId ?? assignedTeam.youtube_playlist_id,
                ];
              })
            )
          );
        } else {
          errors.push(
            `Could not load team playlists: ${playlistsResult.reason instanceof Error ? playlistsResult.reason.message : 'request failed.'}`
          );
          setTeamPlaylistIds(
            Object.fromEntries(
              (assignedTeams ?? []).map((assignedTeam) => [
                assignedTeam.team_name,
                assignedTeam.youtube_playlist_id,
              ])
            )
          );
        }

        setDataError(errors.join(' '));
      } catch (error: unknown) {
        if (!active) return;
        setDataError(
          error instanceof Error ? error.message : 'Unable to load your player information.'
        );
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void loadPlayerData();

    return () => {
      active = false;
    };
  }, [onRoleChange, session]);

  const handleAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;

    setAuthError('');
    setAuthMessage('');
    setIsSubmitting(true);

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              team_name: teamNames[0],
              team_names: teamNames,
            },
          },
        });

        if (error) {
          setAuthError(error.message);
        } else if (data.session) {
          setAuthMessage('Your player account is ready.');
        } else {
          setAuthMessage(
            'Account created. Check your email to confirm your address, then sign in.'
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) setAuthError(error.message);
      }
    } catch (error: unknown) {
      setAuthError(
        error instanceof Error ? error.message : 'Unable to complete sign in.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setDataError(error.message);
  };

  const resourceUrl = getSecureUrl(profile?.resource_spreadsheet_url);

  return (
    <main className="min-h-screen bg-[#f7f7f4] text-slate-950">
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
        {!session ? (
          <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
            <section className="max-w-2xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-amber-900">
                <ShieldCheck size={15} />
                Your season, in one place
              </div>
              <h1 className="text-4xl font-black leading-[1.08] tracking-tight sm:text-6xl">
                Ready for your
                <span className="block text-amber-600">next match.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
                Sign in to find your game-day schedule, your team&apos;s match
                recordings, and feedback from your coaches.
              </p>

              <div className="mt-9 grid gap-3 sm:grid-cols-3">
                <Feature icon={<CalendarDays size={18} />} label="Game-day times" />
                <Feature icon={<Play size={18} />} label="Team recordings" />
                <Feature icon={<ClipboardList size={18} />} label="Coach feedback" />
              </div>
            </section>

            <section className="mx-auto w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_24px_70px_-35px_rgba(15,23,42,0.3)] sm:p-8">
              <div className="mb-6 flex size-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
                {isSignUp ? (
                  <CircleUserRound size={23} />
                ) : (
                  <LockKeyhole size={22} />
                )}
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight">
                {isSignUp ? 'Join your team' : 'Welcome back'}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {isSignUp
                  ? 'Create your player account to get started.'
                  : 'Sign in to open your player hub.'}
              </p>

              {!supabase && (
                <div
                  role="status"
                  className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950"
                >
                  Player sign-in is not configured yet. Add the Supabase
                  environment variables and run the setup instructions in the
                  README.
                </div>
              )}

              <form onSubmit={handleAuth} className="mt-6 space-y-4">
                {isSignUp && (
                  <>
                    <label className="block text-sm font-semibold text-slate-700">
                      Full name
                      <input
                        type="text"
                        autoComplete="name"
                        value={fullName}
                        onChange={(event) => setFullName(event.target.value)}
                        required
                        maxLength={100}
                        placeholder="Name on the team roster"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 font-normal outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                      />
                    </label>
                    <fieldset disabled={!teams.length} className="space-y-2">
                      <legend className="text-sm font-semibold text-slate-700">
                        Teams (select all that apply)
                      </legend>
                      <div className="max-h-52 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3">
                        {teams.map((availableTeam) => (
                          <label
                            key={availableTeam.team_name}
                            className="flex items-center gap-2 text-sm font-medium text-slate-700"
                          >
                            <input
                              type="checkbox"
                              checked={teamNames.includes(availableTeam.team_name)}
                              onChange={() =>
                                setTeamNames((current) =>
                                  current.includes(availableTeam.team_name)
                                    ? current.filter((name) => name !== availableTeam.team_name)
                                    : [...current, availableTeam.team_name]
                                )
                              }
                              className="size-4 rounded border-slate-300 accent-amber-600"
                            />
                            {availableTeam.team_name} · {availableTeam.division}
                          </label>
                        ))}
                        {!teams.length && (
                          <p className="text-sm text-slate-500">No teams are available.</p>
                        )}
                      </div>
                    </fieldset>
                  </>
                )}
                <label className="block text-sm font-semibold text-slate-700">
                  Email address
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    placeholder="you@example.com"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 font-normal outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                  />
                </label>
                <label className="block text-sm font-semibold text-slate-700">
                  Password
                  <input
                    type="password"
                    autoComplete={isSignUp ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    minLength={8}
                    placeholder="At least 8 characters"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 font-normal outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                  />
                </label>

                {authError && (
                  <p
                    role="alert"
                    className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800"
                  >
                    {authError}
                  </p>
                )}
                {authMessage && (
                  <p
                    role="status"
                    className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
                  >
                    {authMessage}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={
                    !supabase ||
                    isSubmitting ||
                    (isSignUp && (!teams.length || !teamNames.length))
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3.5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting
                    ? 'Please wait…'
                    : isSignUp
                      ? 'Create player account'
                      : 'Sign in'}
                  {!isSubmitting && <ArrowUpRight size={17} />}
                </button>
              </form>

              <p className="mt-5 text-center text-sm text-slate-500">
                {isSignUp ? 'Already have an account?' : 'New to the portal?'}{' '}
                <button
                  type="button"
                  onClick={() => {
                    setIsSignUp(!isSignUp);
                    setAuthError('');
                    setAuthMessage('');
                  }}
                  className="font-bold text-slate-900 underline decoration-amber-500 decoration-2 underline-offset-4 hover:text-amber-800"
                >
                  {isSignUp ? 'Sign in' : 'Create an account'}
                </button>
              </p>
              <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-400">
                <ShieldCheck size={14} />
                Your player information is private to your account.
              </p>
            </section>
          </div>
        ) : (
          <section>
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-amber-700">
                  Player dashboard
                </p>
                <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                  {profile ? `Good to see you, ${profile.full_name.split(' ')[0]}.` : 'Your player hub'}
                </h1>
                <p className="mt-2 text-slate-600">
                  {profile
                    ? playerTeams
                        .map((assignedTeam) => `${assignedTeam.team_name} · ${assignedTeam.division}`)
                        .join(' / ')
                    : 'Loading your team information…'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
                <span>
                  Signed in as{' '}
                  <span className="font-semibold text-slate-900">
                    {session.user.email}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="ml-3 inline-flex items-center gap-1.5 font-bold text-slate-800 underline decoration-amber-500 decoration-2 underline-offset-4 hover:text-amber-800"
                >
                  <LogOut size={14} />
                  Sign out
                </button>
              </div>
            </div>

            {dataError && (
              <p
                role="alert"
                className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                Some player information could not be loaded: {dataError}
              </p>
            )}

            {isLoading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Loading your player information…
              </div>
            ) : profile ? (
              <div className="grid gap-5 lg:grid-cols-2">
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className="flex size-11 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                        <CalendarDays size={21} />
                      </span>
                      <div>
                        <h2 className="font-extrabold">Game-day schedule</h2>
                        <p className="text-sm text-slate-500">
                          Your player resource and match times
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
                      Player resource
                    </span>
                  </div>
                  <div className="mt-6 rounded-xl bg-slate-50 p-5">
                    <p className="text-sm leading-6 text-slate-600">
                      Open your personal resource spreadsheet for your round
                      dates, game times, courts, and team duties.
                    </p>
                    {resourceUrl ? (
                      <a
                        href={resourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800"
                      >
                        View my schedule
                        <ArrowUpRight size={16} />
                      </a>
                    ) : (
                      <p className="mt-4 rounded-lg border border-dashed border-slate-300 px-3 py-3 text-sm text-slate-500">
                        Your coach hasn&apos;t linked your spreadsheet yet.
                      </p>
                    )}
                    {profile.resource_spreadsheet_url && !resourceUrl && (
                      <p className="mt-2 text-xs text-rose-700">
                        The schedule link is invalid. Ask a coach to update it to an HTTPS link.
                      </p>
                    )}
                  </div>
                  <div className="mt-5">
                    <h3 className="font-bold text-slate-900">
                      Rebound round fixtures
                    </h3>
                    {teamFixtures.length ? (
                      <div className="mt-3 space-y-2">
                        {teamFixtures.map((fixture, index) => {
                          const isHome = playerTeams.some(
                            (assignedTeam) =>
                              normalizeTeamName(fixture.homeTeam) ===
                              normalizeTeamName(assignedTeam.team_name)
                          );
                          return (
                            <article
                              key={`${fixture.round}-${fixture.time}-${index}`}
                              className="rounded-lg border border-slate-200 px-3 py-2.5"
                            >
                              <p className="text-xs font-semibold text-slate-500">
                                {fixture.round} · {fixture.division}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm">
                                <span className="font-semibold text-slate-800">
                                  {fixture.time} · {fixture.court} · vs{' '}
                                  {isHome ? fixture.awayTeam : fixture.homeTeam}
                                </span>
                                <span className="font-bold text-slate-700">
                                  {fixture.score || 'Scheduled'}
                                </span>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="mt-2 text-sm text-slate-500">
                        No Rebound fixtures are currently listed for your team.
                      </p>
                    )}
                    <a
                      href="https://reboundvictoria.com.au/fixtures"
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-block text-xs font-bold text-slate-600 underline decoration-amber-500 decoration-2 underline-offset-4"
                    >
                      View all Rebound fixtures
                    </a>
                  </div>
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                      <Play size={20} />
                    </span>
                    <div>
                      <h2 className="font-extrabold">Team match recordings</h2>
                      <p className="text-sm text-slate-500">
                        Playlists for your assigned teams
                      </p>
                    </div>
                  </div>
                  <div className="mt-5 grid gap-5">
                    {playerTeams.map((assignedTeam) => {
                      const playlistId = teamPlaylistIds[assignedTeam.team_name]?.trim();
                      return (
                        <div key={assignedTeam.team_name}>
                          <h3 className="font-bold">
                            {assignedTeam.team_name}
                            <span className="ml-2 text-sm font-medium text-slate-500">
                              {assignedTeam.division}
                            </span>
                          </h3>
                          {playlistId ? (
                            <iframe
                              src={`https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(playlistId)}`}
                              title={`${assignedTeam.team_name} recorded games`}
                              className="mt-3 aspect-video w-full rounded-xl bg-slate-100"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                              referrerPolicy="strict-origin-when-cross-origin"
                              allowFullScreen
                            />
                          ) : (
                            <p className="mt-2 rounded-xl bg-slate-50 px-4 py-4 text-sm text-slate-500">
                              No public playlist matching this team is available on the Spartans channel yet.
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:col-span-2 sm:p-7">
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-sky-100 text-sky-800">
                      <ClipboardList size={21} />
                    </span>
                    <div>
                      <h2 className="font-extrabold">Feedback from your coaches</h2>
                      <p className="text-sm text-slate-500">
                        Notes and pointers shared with you
                      </p>
                    </div>
                  </div>
                  {feedback.length ? (
                    <div className="mt-5 grid gap-3 md:grid-cols-2">
                      {feedback.map((item) => (
                        <article
                          key={item.id}
                          className="rounded-xl border border-slate-200 bg-[#fbfbf9] p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {item.coach_name}
                            </span>
                            <time
                              dateTime={item.session_date}
                              className="text-xs font-medium text-slate-500"
                            >
                              {formatSessionDate(item.session_date)}
                            </time>
                          </div>
                          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                            {item.notes}
                          </p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-5 rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-500">
                      No feedback has been shared with you yet. Check back after
                      your next training session.
                    </p>
                  )}
                </section>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                <p className="font-semibold text-slate-900">
                  Your player profile is not available.
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  Contact a coach to make sure your account is linked to a team.
                </p>
              </div>
            )}
          </section>
        )}

        <footer className="mt-12 flex items-center justify-center gap-2 text-xs text-slate-400">
          <CheckCircle2 size={14} />
          Player information is only available to your signed-in account.
        </footer>
      </div>
    </main>
  );
}

function Feature({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold text-slate-700 shadow-sm">
      <span className="text-amber-700">{icon}</span>
      {label}
    </div>
  );
}
