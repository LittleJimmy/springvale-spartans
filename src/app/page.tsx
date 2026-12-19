'use client';

import { useCallback, useState } from 'react';
import { ArrowRight, LogOut, Volleyball } from 'lucide-react';
import { ClubBoard } from '../components/ClubBoard';
import { PlayerPortal } from '../components/PlayerPortal';
import { ScheduleGenerator } from '../components/ScheduleGenerator';
import { YOUTUBE_VIDEOS } from '../data/clubData';
import { supabase } from '../lib/supabase';
import type { AccountSummary } from '../utils/account';

type PageTab = 'hub' | 'schedule' | 'portal' | 'coaches' | 'admin';

export default function Home() {
  const [activeTab, setActiveTab] = useState<PageTab>('hub');
  const [account, setAccount] = useState<AccountSummary | null>(null);
  const [accountError, setAccountError] = useState('');
  const accountRole = account?.role ?? null;
  const hasCoachAccess = accountRole === 'admin' || accountRole === 'coach';

  const handleAccountChange = useCallback((nextAccount: AccountSummary | null) => {
    setAccount(nextAccount);
    const role = nextAccount?.role ?? null;
    setActiveTab((currentTab) => {
      if (role === 'admin') return currentTab;
      if (role === 'coach') return currentTab === 'admin' ? 'coaches' : currentTab;
      return currentTab === 'admin' || currentTab === 'coaches' ? 'hub' : currentTab;
    });
  }, []);

  const handleSignOut = async () => {
    if (!supabase) return;
    setAccountError('');
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAccountError(error.message);
      return;
    }
    handleAccountChange(null);
  };

  return (
    <div className="min-h-screen bg-[#f7f7f4] text-slate-950">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <button
            type="button"
            onClick={() => setActiveTab('hub')}
            className="flex items-center gap-3 text-left"
            aria-label="Spartans home"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-slate-950 text-amber-400">
              <Volleyball size={22} strokeWidth={2.2} />
            </span>
            <span>
              <span className="block text-sm font-black tracking-[0.12em]">
                SPRINGVALE
              </span>
              <span className="block text-[10px] font-bold tracking-[0.26em] text-slate-500">
                SPARTANS ·{' '}
                {activeTab === 'hub'
                  ? 'CLUB HUB'
                  : activeTab === 'schedule'
                    ? 'ROUND SCHEDULE'
                  : activeTab === 'coaches'
                      ? 'COACHES'
                    : activeTab === 'admin'
                      ? 'ADMIN'
                      : 'PLAYER HUB'}
              </span>
            </span>
          </button>
          <nav aria-label="Main navigation" className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('hub')}
              aria-current={activeTab === 'hub' ? 'page' : undefined}
              className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                activeTab === 'hub'
                  ? 'bg-slate-950 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Club Hub
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('schedule')}
              aria-current={activeTab === 'schedule' ? 'page' : undefined}
              className={`rounded-full px-3 py-2 text-sm font-bold transition ${
                activeTab === 'schedule'
                  ? 'bg-slate-950 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Round Schedule
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('portal')}
              aria-current={activeTab === 'portal' ? 'page' : undefined}
              className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                activeTab === 'portal'
                  ? 'bg-slate-950 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Player Portal
            </button>
            {hasCoachAccess && (
              <button
                type="button"
                onClick={() => setActiveTab('coaches')}
                aria-current={activeTab === 'coaches' ? 'page' : undefined}
                className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                  activeTab === 'coaches'
                    ? 'bg-slate-950 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Coaches
              </button>
            )}
            {accountRole === 'admin' && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                aria-current={activeTab === 'admin' ? 'page' : undefined}
                className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                  activeTab === 'admin'
                    ? 'bg-slate-950 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Admin
              </button>
            )}
          </nav>
          {account && (
            <aside
              aria-label="Account details"
              className="flex min-w-0 max-w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 sm:max-w-sm"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900">
                  {account.fullName}
                </p>
                <p className="truncate text-xs text-slate-500">{account.email}</p>
                <p
                  className="truncate text-xs font-medium text-slate-600"
                  title={account.teamNames.join(', ')}
                >
                  {account.role === 'admin'
                    ? 'Admin'
                    : account.role === 'coach'
                      ? 'Coach'
                      : 'Player'}
                  {' · '}
                  {account.teamNames.length
                    ? account.teamNames.join(', ')
                    : 'No teams assigned'}
                </p>
                {accountError && (
                  <p role="alert" className="mt-1 text-xs text-rose-700">
                    Sign out failed: {accountError}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                aria-label="Sign out"
                title="Sign out"
                className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              >
                <LogOut size={16} />
              </button>
            </aside>
          )}
        </div>
      </header>

      {activeTab === 'portal' ? (
        <PlayerPortal onAccountChange={handleAccountChange} />
      ) : activeTab === 'schedule' ? (
        <main className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12">
          <ScheduleGenerator />
        </main>
      ) : (
        <main className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12">
          {activeTab === 'hub' && (
            <section className="relative overflow-hidden rounded-3xl bg-slate-950 px-6 py-10 text-white sm:px-10 sm:py-14">
              <div className="absolute -right-10 -top-20 size-72 rounded-full border-40p border-white/5" />
              <div className="relative max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
                  Springvale Spartans
                </p>
                <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">
                  Play together.
                  <span className="block text-amber-400">Rise together.</span>
                </h1>
                <p className="mt-4 max-w-xl leading-7 text-slate-300">
                  Club updates, training times, and match highlights — all in one
                  place. Players can sign in for their personal game schedule and
                  team resources.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('portal')}
                  className="mt-7 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-amber-300"
                >
                  Open player portal
                  <ArrowRight size={17} />
                </button>
              </div>
            </section>
          )}

          <div className="mt-7">
            <ClubBoard
              mode={
                activeTab === 'coaches'
                  ? 'coaches'
                  : activeTab === 'admin'
                    ? 'admin'
                    : 'hub'
              }
              onAccountChange={handleAccountChange}
            />
          </div>

          {activeTab === 'hub' && (
            <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700">
                  From the court
                </p>
                <h2 className="mt-1 text-xl font-extrabold tracking-tight">
                  Club highlights & match footage
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('portal')}
                className="text-sm font-bold text-slate-700 underline decoration-amber-500 decoration-2 underline-offset-4 hover:text-amber-800"
              >
                Your team recordings
              </button>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {YOUTUBE_VIDEOS.map((video) => (
                <div key={video.youtubeId}>
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtubeId)}`}
                    title={video.title}
                    className="aspect-video w-full rounded-xl bg-slate-100"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    {video.title}
                  </p>
                </div>
              ))}
            </div>
            </section>
          )}
        </main>
      )}
    </div>
  );
}
