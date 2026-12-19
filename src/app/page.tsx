import ScheduleGenerator from "@/components/ScheduleGenerator";
import { ANNOUNCEMENTS, TRAINING_SESSIONS, YOUTUBE_VIDEOS } from "@/data/clubData";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl space-y-10 px-4 py-8">
      <header className="rounded-2xl bg-slate-900 p-8 text-white">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
          Rebound IBV • Springvale
        </p>
        <h1 className="mt-2 text-3xl font-extrabold">Springvale Spartans</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-300">
          Training times, Rebound Victoria round schedules, player court allocations, and match highlights.
        </p>
      </header>

      <ScheduleGenerator />

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Training Schedule</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {TRAINING_SESSIONS.map((s, i) => (
              <li key={i} className="rounded-lg bg-slate-50 p-3">
                <div className="font-semibold text-slate-900">{s.day} • {s.time}</div>
                <div className="text-slate-600">{s.group} — {s.venue}</div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Club Announcements</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {ANNOUNCEMENTS.map((a) => (
              <li key={a.id} className="rounded-lg bg-slate-50 p-3">
                <div className="text-xs text-slate-500">{a.date}</div>
                <div className="font-semibold text-slate-900">{a.title}</div>
                <p className="mt-1 text-slate-600">{a.body}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Match & Training Videos</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {YOUTUBE_VIDEOS.map((v) => (
            <div key={v.id} className="overflow-hidden rounded-lg border border-slate-200">
              <div className="aspect-video">
                <iframe
                  className="h-full w-full"
                  src={`https://youtube.com/embed/${v.youtubeId}`}
                  title={v.title}
                  allowFullScreen
                />
              </div>
              <p className="p-3 text-sm font-medium text-slate-800">{v.title}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
