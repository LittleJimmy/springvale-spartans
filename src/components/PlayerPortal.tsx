import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const SPARTANS_TEAMS = [
  'Spartans Olympus', 'Spartans Zeus', 'Spartans Ares', 'Spartans Hades',
  'Spartans Medusa', 'Spartans Demeter', 'Spartans Athena', 'Spartans Cerberus',
  'Spartans Hydra', 'Spartans Minotaur', 'Spartans Chimera', 'Spartans Satyr', 'Spartans Centaur'
];

export const PlayerPortal: React.FC = () => {
  const [session, setSession] = useState<any>(null);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [teamName, setTeamName] = useState(SPARTANS_TEAMS[0]);
  const [error, setError] = useState('');

  const [profile, setProfile] = useState<any>(null);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [playlistId, setPlaylistId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<any[]>([]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.user) return;

    const loadPlayerData = async () => {
      const { data: prof } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

      if (!prof) return;
      setProfile(prof);

      const [{ data: sched }, { data: plist }, { data: fb }] = await Promise.all([
        supabase.from('player_schedules').select('*').ilike('player_name', prof.full_name),
        supabase.from('team_playlists').select('playlist_id').eq('team_name', prof.team_name).single(),
        supabase.from('coach_feedback').select('*').eq('player_id', prof.id).order('created_at', { ascending: false }),
      ]);

      setSchedules(sched || []);
      setPlaylistId(plist?.playlist_id || null);
      setFeedback(fb || []);
    };

    loadPlayerData();
  }, [session]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isSignUp) {
      const { data, error: signUpErr } = await supabase.auth.signUp({ email, password });
      if (signUpErr) return setError(signUpErr.message);
      if (data.user) {
        await supabase.from('profiles').insert({
          id: data.user.id,
          full_name: fullName.trim(),
          team_name: teamName,
        });
      }
    } else {
      const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
      if (signInErr) setError(signInErr.message);
    }
  };

  if (!session) {
    return (
      <form onSubmit={handleAuth} className="mx-auto max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">
          {isSignUp ? 'Spartans Player Sign Up' : 'Spartans Player Login'}
        </h2>
        {error && <p className="rounded bg-red-50 p-2 text-xs text-red-600">{error}</p>}

        {isSignUp && (
          <>
            <input
              type="text"
              placeholder="Full Name (must match roster sheet)"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {SPARTANS_TEAMS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </>
        )}

        <input
          type="email"
          placeholder="Email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="password"
          placeholder="Password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />

        <button type="submit" className="w-full rounded-lg bg-amber-500 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400">
          {isSignUp ? 'Create Account' : 'Log In'}
        </button>

        <button type="button" onClick={() => setIsSignUp(!isSignUp)} className="w-full text-center text-xs text-slate-600 underline">
          {isSignUp ? 'Already have an account? Log in' : 'New player? Sign up here'}
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between rounded-xl bg-slate-900 p-5 text-white">
        <div>
          <h2 className="text-lg font-bold">{profile?.full_name}</h2>
          <p className="text-xs text-amber-400">{profile?.team_name}</p>
        </div>
        <button
          onClick={() => supabase.auth.signOut()}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs hover:bg-slate-800"
        >
          Sign Out
        </button>
      </div>

      {/* 1. Match Day Game & Duty Schedule */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="mb-3 font-bold text-slate-900">Your Match Day Schedule</h3>
        {schedules.length === 0 ? (
          <p className="text-sm text-slate-500">No upcoming court times assigned yet.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {schedules.map((s) => (
              <li key={s.id} className="flex items-center justify-between rounded-lg bg-slate-50 p-3">
                <div>
                  <span className="font-semibold">{s.round_label} • {s.match_time} • {s.court}</span>
                  <div className="text-xs text-slate-600">{s.division} — vs {s.opponent}</div>
                </div>
                <span className={`rounded px-2 py-0.5 text-xs font-bold ${s.slot_type === 'PLAY' ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800'}`}>
                  {s.slot_type}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 2. Team YouTube Playlist */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="mb-3 font-bold text-slate-900">{profile?.team_name} — Match Recordings</h3>
        {playlistId ? (
          <iframe
            src={`https://youtube.com{playlistId}`}
            title={`${profile?.team_name} Playlist`}
            className="aspect-video w-full rounded-lg"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <p className="text-sm text-slate-500">No YouTube playlist linked for this team yet.</p>
        )}
      </section>

      {/* 3. Coach Feedback */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="mb-3 font-bold text-slate-900">Coach Feedback</h3>
        {feedback.length === 0 ? (
          <p className="text-sm text-slate-500">No coach notes posted yet.</p>
        ) : (
          <div className="space-y-3">
            {feedback.map((item) => (
              <div key={item.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold text-amber-700">{item.focus_area}</span>
                  <span>Coach {item.coach_name} • {new Date(item.created_at).toLocaleDateString()}</span>
                </div>
                <p className="mt-1 text-slate-800">{item.notes}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
