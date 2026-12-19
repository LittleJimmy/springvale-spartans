import React, { useState } from 'react';
import { ScheduleGenerator } from './components/ScheduleGenerator';
import { PlayerPortal } from './components/PlayerPortal';
import { CLUB_CONFIG } from './data/clubConfig';
import { PlayerSlot } from './utils/scheduleMatcher';

type Tab = 'hub' | 'schedule' | 'portal';

export function App() {
  const [activeTab, setActiveTab] = useState<Tab>('hub');
  const [schedules, setSchedules] = useState<Record<string, PlayerSlot[]>>({});

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top Navigation Bar */}
      <header className="border-b border-slate-800 bg-slate-950 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-amber-400">
              {CLUB_CONFIG.name}
            </h1>
            <p className="text-xs text-slate-400">{CLUB_CONFIG.venue}</p>
          </div>

          <nav className="flex gap-2">
            <button
              onClick={() => setActiveTab('hub')}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                activeTab === 'hub'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Club Hub
            </button>
            <button
              onClick={() => setActiveTab('schedule')}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                activeTab === 'schedule'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Round Schedule Generator
            </button>
            <button
              onClick={() => setActiveTab('portal')}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                activeTab === 'portal'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Player Login / Portal
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8">
        {activeTab === 'hub' && (
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Left 2 Columns: Announcements, Training & Club Videos */}
            <div className="space-y-6 lg:col-span-2">
              {/* Announcements */}
              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-bold text-slate-900">
                  Club Announcements
                </h2>
                <div className="mt-3 space-y-3">
                  {CLUB_CONFIG.announcements.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-lg border-l-4 border-amber-500 bg-amber-50/50 p-4"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-bold text-slate-900">{a.title}</h3>
                        <span className="text-xs text-slate-500">{a.date}</span>
                      </div>
                      <p className="mt-1 text-sm text-slate-700">{a.body}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Training Schedule */}
              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-bold text-slate-900">
                  Weekly Training Schedule
                </h2>
                <div className="mt-3 divide-y divide-slate-100">
                  {CLUB_CONFIG.training.map((t, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-center justify-between py-3 text-sm"
                    >
                      <div>
                        <span className="font-bold text-slate-900">{t.day}</span>{' '}
                        • <span className="text-slate-700">{t.time}</span>
                        <div className="text-xs text-slate-500">{t.group}</div>
                      </div>
                      <span className="rounded bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        {t.courts}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Featured Club YouTube Videos */}
              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-bold text-slate-900">
                  Club Highlights & Match Footage
                </h2>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  {CLUB_CONFIG.youtubeIds.map((id) => (
                    <iframe
                      key={id}
                      src={`https://youtube.com{id}`}
                      title={`Spartans Video ${id}`}
                      className="aspect-video w-full rounded-lg"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ))}
                </div>
              </section>
            </div>

            {/* Right Column: Embedded Player Portal on Main Page */}
            <div className="lg:col-span-1">
              <PlayerPortal allSchedules={schedules} />
            </div>
          </div>
        )}

        {activeTab === 'schedule' && (
          <ScheduleGenerator onSchedulesGenerated={setSchedules} />
        )}

        {activeTab === 'portal' && <PlayerPortal allSchedules={schedules} />}
      </main>
    </div>
  );
}

export default App;
