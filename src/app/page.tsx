'use client';

import { useState } from 'react';
import { ArrowRight, CalendarDays, Volleyball } from 'lucide-react';
import { PlayerPortal } from '../components/PlayerPortal';
import { ScheduleGenerator } from '../components/ScheduleGenerator';
import {
  ANNOUNCEMENTS,
  TRAINING_SESSIONS,
  YOUTUBE_VIDEOS,
} from '../data/clubData';

type PageTab = 'hub' | 'schedule' | 'portal';

export default function Home() {
  const [activeTab, setActiveTab] = useState<PageTab>('hub');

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
          </nav>
        </div>
      </header>

      {activeTab === 'portal' ? (
        <PlayerPortal />
      ) : activeTab === 'schedule' ? (
        <main className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12">
          <ScheduleGenerator />
        </main>
      ) : (
        <main className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12">
          <section className="relative overflow-hidden rounded-3xl bg-slate-950 px-6 py-10 text-white sm:px-10 sm:py-14">
            <div className="absolute -right-10 -top-20 size-72 rounded-full border-[40px] border-white/5" />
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

          <div className="mt-7 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
              <h2 className="text-xl font-extrabold tracking-tight">
                Club announcements
              </h2>
              <div className="mt-4 space-y-3">
                {ANNOUNCEMENTS.map((announcement) => (
                  <article
                    key={announcement.id}
                    className="rounded-xl border-l-4 border-amber-400 bg-amber-50/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-bold">{announcement.title}</h3>
                      <time
                        dateTime={announcement.date}
                        className="text-xs font-medium text-slate-500"
                      >
                        {announcement.date}
                      </time>
                    </div>
                    <p className="mt-1 text-sm leading-6 text-slate-700">
                      {announcement.body}
                    </p>
                  </article>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                  <CalendarDays size={20} />
                </span>
                <h2 className="text-xl font-extrabold tracking-tight">
                  Weekly training
                </h2>
              </div>
              <div className="mt-4 divide-y divide-slate-100">
                {TRAINING_SESSIONS.map((session) => (
                  <div
                    key={`${session.day}-${session.group}`}
                    className="py-4 first:pt-1"
                  >
                    <p className="font-bold">
                      {session.day}
                      <span className="ml-2 font-medium text-slate-600">
                        {session.time}
                      </span>
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {session.group} · {session.venue}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>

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
        </main>
      )}
    </div>
  );
}
