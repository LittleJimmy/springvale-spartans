'use client';

import React, { useEffect, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { PlayerSlot } from '../utils/scheduleMatcher';

interface PlayerPortalProps {
  allSchedules: Record<string, PlayerSlot[]>;
}

interface PlayerProfile {
  id: string;
  full_name: string;
  team_name: string;
  role: 'player' | 'coach';
}

interface FeedbackItem {
  id: string;
  session_date: string;
  coach_name: string;
  notes: string;
}

const SPARTAN_TEAMS = [
  { name: 'Spartans Olympus', div: "Men's D1" },
  { name: 'Spartans Zeus', div: "Men's D1" },
  { name: 'Spartans Ares', div: "Men's D2" },
  { name: 'Spartans Hades', div: "Men's D3" },
  { name: 'Spartans Medusa', div: "Women's D1" },
  { name: 'Spartans Demeter', div: "Women's D2" },
  { name: 'Spartans Athena', div: "Women's D2" },
  { name: 'Spartans Cerberus', div: 'Mixed D1' },
  { name: 'Spartans Hydra', div: 'Mixed D1' },
  { name: 'Spartans Minotaur', div: 'Mixed D2' },
  { name: 'Spartans Chimera', div: 'Mixed D2' },
  { name: 'Spartans Satyr', div: 'Mixed D3' },
  { name: 'Spartans Centaur', div: 'Mixed D3' },
];

export const PlayerPortal: React.FC<PlayerPortalProps> = ({ allSchedules }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [teamName, setTeamName] = useState('Spartans Olympus');
  const [authMsg, setAuthMsg] = useState('');

  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [playlistId, setPlaylistId] = useState<string>('');
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
    });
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

      if (prof) {
        setProfile(prof);
        const { data: teamData } = await supabase
          .from('teams')
          .select('youtube_playlist_id')
          .eq('team_name', prof.team_name)
          .single();
        if (teamData?.youtube_playlist_id) {
          setPlaylistId(teamData.youtube_playlist_id);
        }
      }

      const { data: fb } = await supabase
        .from('coach_feedback')
        .select('*')
        .eq('player_id', session.user.id)
        .order('session_date', { ascending: false });
      if (fb) setFeedback(fb);
    };
    loadPlayerData();
  }, [session]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg('');
    if (isSignUp) {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) return setAuthMsg(error.message);
      if (data.user) {
        await supabase.from('profiles').insert({
          id: data.user.id,
          full_name: fullName.trim(),
          team_name: teamName,
          role: 'player',
        });
      }
      setAuthMsg('Account created! Check your email to confirm or sign in.');
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) setAuthMsg(error.message);
    }
  };

  if (!session) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">
          {isSignUp ? 'Spartans Player Sign Up' : 'Spartans Player Login'}
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Sign in to view your court schedule, team playlist, and coach feedback.
        </p>

        <form onSubmit={handleAuth} className="mt-4 space-y-3">
          {isSignUp && (
            <>
              <input
                type="text"
                placeholder="Full Name (must match roster sheet)"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {SPARTAN_TEAMS.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name} ({t.div})
                  </option>
                ))}
              </select>
            </>
          )}
          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {authMsg && <p className="text-xs text-amber-700">{authMsg}</p>}
          <button
            type="submit"
            className="w-full rounded-lg bg-slate-900 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            {isSignUp ? 'Create Player Account' : 'Log In'}
          </button>
        </form>

        <button
          onClick={() => setIsSignUp(!isSignUp)}
          className="mt-3 text-xs font-medium text-slate-600 underline"
        >
          {isSignUp
            ? 'Already have an account? Log in'
            : 'New player? Sign up here'}
        </button>
      </div>
    );
  }

  const mySlots = profile ? allSchedules[profile.full_name] || [] : [];

  return (
    <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Welcome, {profile?.full_name || session.user.email}
          </h2>
          <p className="text-sm text-slate-600">Team: {profile?.team_name}</p>
        </div>
        <button
          onClick={() => supabase.auth.signOut()}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Sign Out
        </button>
      </div>

      {/* 1. Personal Round-Day Court Schedule */}
      <div>
        <h3 className="text-base font-bold text-slate-900">
          My Round-Day Game & Duty Times
        </h3>
        {mySlots.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">
            No matches loaded yet for {profile?.full_name}. Check back once the
            round CSV is uploaded.
          </p>
        ) : (
          <ul className="mt-2 space-y-2 text-sm">
            {mySlots.map((slot, i) => (
              <li
                key={i}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
              >
                <span>
                  <strong>{slot.time}</strong> • {slot.court} — {slot.team} vs{' '}
                  {slot.opponent}
                </span>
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
        )}
      </div>

      {/* 2. Team YouTube Match Playlist */}
      <div>
        <h3 className="text-base font-bold text-slate-900">
          {profile?.team_name} Match Recordings
        </h3>
        {playlistId ? (
          <iframe
            src={`https://youtube.com{playlistId}`}
            title={`${profile?.team_name} Playlist`}
            className="mt-2 aspect-video w-full rounded-lg"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <p className="mt-1 text-sm text-slate-500">
            No YouTube playlist linked for {profile?.team_name} yet.
          </p>
        )}
      </div>

      {/* 3. Coach Feedback Notes */}
      <div>
        <h3 className="text-base font-bold text-slate-900">
          Coach Feedback & Critiques
        </h3>
        {feedback.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">
            No coach notes posted yet.
          </p>
        ) : (
          <div className="mt-2 space-y-3">
            {feedback.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-slate-200 bg-amber-50/40 p-3 text-sm"
              >
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Coach {item.coach_name}</span>
                  <span>{item.session_date}</span>
                </div>
                <p className="mt-1 text-slate-800">{item.notes}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
