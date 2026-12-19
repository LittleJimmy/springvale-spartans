'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  BadgeCheck,
  CalendarDays,
  CalendarPlus,
  FileText,
  LogIn,
  LogOut,
  MessageSquareText,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { ANNOUNCEMENTS, TRAINING_SESSIONS } from '../data/clubData';
import { supabase } from '../lib/supabase';

type AccountRole = 'admin' | 'coach' | 'player';

interface Announcement {
  id: string;
  title: string;
  body: string;
  author_name: string;
  created_at: string;
}

interface Drill {
  id: string;
  training_session_id: string;
  start_time: string;
  end_time: string;
  title: string;
  details: string;
}

interface TrainingSession {
  id: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  group_name: string;
  venue: string;
  drill_sheet_url?: string | null;
  drill_sheet_path?: string | null;
  drill_sheet_name?: string | null;
  drill_sheet_signed_url?: string;
  drills: Drill[];
}

interface TeamSheet {
  id: string;
  round_label: string;
  team_name: string;
  file_name: string;
  file_path: string;
  created_at: string;
  signed_url?: string;
}

interface TeamOption {
  team_name: string;
}

interface DirectoryPlayer {
  id: string;
  full_name: string;
  team_names: string[];
  role: AccountRole;
}

const days = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const spreadsheetMimeTypes: Record<string, string> = {
  csv: 'text/csv',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

interface ClubBoardProps {
  mode?: 'hub' | 'coaches' | 'admin';
  onRoleChange?: (role: AccountRole | null) => void;
}

function displayTime(value: string) {
  return value.slice(0, 5);
}

function displayDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('en-AU', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(date);
}

function getHttpsUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function messageFromError(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function ClubBoard({ mode = 'hub', onRoleChange }: ClubBoardProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [accountProfile, setAccountProfile] = useState<{
    userId: string;
    role: AccountRole | null;
    fullName: string;
  } | null>(null);
  const [showSignIn, setShowSignIn] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [announcements, setAnnouncements] = useState<Announcement[]>(() =>
    supabase
      ? []
      : ANNOUNCEMENTS.map((item) => ({
          ...item,
          author_name: 'Club Admin',
          created_at: `${item.date}T12:00:00`,
        }))
  );
  const [trainingSessions, setTrainingSessions] = useState<TrainingSession[]>(() =>
    supabase
      ? []
      : TRAINING_SESSIONS.map((item, index) => ({
          id: `sample-${index}`,
          day_of_week: item.day,
          start_time: index === 0 ? '19:00' : '17:00',
          end_time: index === 0 ? '21:30' : '19:00',
          group_name: item.group,
          venue: item.venue,
          drills: [],
        }))
  );
  const [teamSheets, setTeamSheets] = useState<TeamSheet[]>([]);
  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [directory, setDirectory] = useState<DirectoryPlayer[]>([]);
  const [isLoading, setIsLoading] = useState(Boolean(supabase));
  const [dataError, setDataError] = useState('');
  const [actionError, setActionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const activeProfile =
    session && accountProfile?.userId === session.user.id ? accountProfile : null;
  const role = activeProfile?.role ?? null;
  const adminName = activeProfile?.fullName ?? 'Club Admin';
  const isCheckingRole = Boolean(session && !activeProfile);
  const isRoleReady = isAuthReady && (!session || !isCheckingRole);

  useEffect(() => {
    if (!isRoleReady) return;
    onRoleChange?.(role);
  }, [isRoleReady, onRoleChange, role]);

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    const client = supabase;
    const { data: authListener } = client.auth.onAuthStateChange(
      (_event, currentSession) => {
        setSession(currentSession);
        setIsAuthReady(true);
      }
    );

    client.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setAuthError(error.message);
        setSession(data.session);
        setIsAuthReady(true);
      })
      .catch((error: unknown) => {
        if (active) {
          setAuthError(messageFromError(error, 'Unable to check your session.'));
          setIsAuthReady(true);
        }
      });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !session) return;

    let active = true;
    const client = supabase;
    const loadRole = async () => {
      try {
        const { data, error } = await client
          .from('profiles')
          .select('role, full_name')
          .eq('id', session.user.id)
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (!active) return;
        setAccountProfile({
          userId: session.user.id,
          role:
            data?.role === 'admin' || data?.role === 'coach' || data?.role === 'player'
              ? data.role
              : null,
          fullName: data?.full_name?.trim() || 'Club Admin',
        });
      } catch (error: unknown) {
        if (active) {
          setAuthError(messageFromError(error, 'Unable to verify this account.'));
          setAccountProfile({
            userId: session.user.id,
            role: null,
            fullName: 'Club Admin',
          });
        }
      }
    };

    void loadRole();
    return () => {
      active = false;
    };
  }, [session]);

  const loadClubData = useCallback(async () => {
    if (!supabase) {
      return;
    }

    const client = supabase;
    try {
      const [announcementResult, sessionResult, drillResult, teamsResult] = await Promise.all([
        client
          .from('club_announcements')
          .select('id, title, body, author_name, created_at')
          .order('created_at', { ascending: false }),
        client
          .from('training_sessions')
          .select(
            'id, day_of_week, start_time, end_time, group_name, venue, drill_sheet_url, drill_sheet_path, drill_sheet_name'
          ),
        client
          .from('training_drills')
          .select('id, training_session_id, start_time, end_time, title, details')
          .order('start_time'),
        client.from('teams').select('team_name').order('team_name'),
      ]);
      const errors = [
        announcementResult.error,
        sessionResult.error,
        drillResult.error,
        teamsResult.error,
      ]
        .filter((error) => error !== null)
        .map((error) => error.message);
      if (errors.length) throw new Error(errors.join(' '));
      setDataError('');

      const loadedDrills = drillResult.data ?? [];
      const loadedSessions = await Promise.all(
        (sessionResult.data ?? []).map(async (training) => {
          let drillSheetSignedUrl: string | undefined;
          if (session && training.drill_sheet_path) {
            const { data, error } = await client.storage
              .from('training-schedules')
              .createSignedUrl(training.drill_sheet_path, 60 * 60);
            if (error) throw new Error(error.message);
            drillSheetSignedUrl = data.signedUrl;
          }
          return {
            ...training,
            drill_sheet_signed_url: drillSheetSignedUrl,
            drills: loadedDrills.filter(
              (drill) => drill.training_session_id === training.id
            ),
          };
        })
      );
      loadedSessions.sort(
          (left, right) =>
            days.indexOf(left.day_of_week) - days.indexOf(right.day_of_week) ||
            left.start_time.localeCompare(right.start_time)
      );

      setAnnouncements(announcementResult.data ?? []);
      setTrainingSessions(loadedSessions);
      setTeams(teamsResult.data ?? []);

      if (session && (role === 'admin' || role === 'coach')) {
        const { data, error } = await client
          .from('staff_player_directory')
          .select('id, full_name, team_names, role')
          .order('full_name');
        if (error) throw new Error(error.message);
        setDirectory(data ?? []);
      } else {
        setDirectory([]);
      }

      if (session) {
        const { data, error } = await client
          .from('team_sheets')
          .select('id, round_label, team_name, file_name, file_path, created_at')
          .order('created_at', { ascending: false });
        if (error) throw new Error(error.message);

        const sheets = await Promise.all(
          (data ?? []).map(async (sheet) => {
            const { data: link, error: linkError } = await client.storage
              .from('team-sheets')
              .createSignedUrl(sheet.file_path, 60 * 60);
            if (linkError) throw new Error(linkError.message);
            return { ...sheet, signed_url: link.signedUrl };
          })
        );
        setTeamSheets(sheets);
      } else {
        setTeamSheets([]);
      }
    } catch (error: unknown) {
      setDataError(messageFromError(error, 'Unable to load club updates.'));
    } finally {
      setIsLoading(false);
    }
  }, [role, session]);

  useEffect(() => {
    void Promise.resolve().then(loadClubData);
  }, [loadClubData]);

  const handleSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;

    setAuthError('');
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw new Error(error.message);
      setPassword('');
      setShowSignIn(false);
    } catch (error: unknown) {
      setAuthError(messageFromError(error, 'Unable to sign in.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setAuthError(error.message);
  };

  const runStaffAction = async (
    event: FormEvent<HTMLFormElement>,
    action: () => Promise<void>,
    success: string
  ) => {
    event.preventDefault();
    if (role !== 'admin' && role !== 'coach') return;

    setActionError('');
    setSuccessMessage('');
    setIsSubmitting(true);
    try {
      await action();
      await loadClubData();
      setSuccessMessage(success);
    } catch (error: unknown) {
      setActionError(messageFromError(error, 'Unable to save this update.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAnnouncement = (event: FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget;
    const formData = new FormData(form);
    return runStaffAction(
      event,
      async () => {
        if (!supabase || !session) throw new Error('Sign in as club staff first.');
        const title = String(formData.get('title') ?? '').trim();
        const body = String(formData.get('body') ?? '').trim();
        if (!title || !body) throw new Error('Add both a title and announcement.');
        const { error } = await supabase.from('club_announcements').insert({
          title,
          body,
          author_id: session.user.id,
          author_name: adminName,
        });
        if (error) throw new Error(error.message);
        form.reset();
      },
      'Announcement published.'
    );
  };

  const handleTrainingSession = (event: FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget;
    const formData = new FormData(form);
    return runStaffAction(
      event,
      async () => {
        if (!supabase || !session) throw new Error('Sign in as club staff first.');
        const sheetUrlInput = String(formData.get('drill_sheet_url') ?? '').trim();
        const uploadedFileValue = formData.get('drill_sheet_file');
        const sheetFile =
          uploadedFileValue instanceof File && uploadedFileValue.size > 0
            ? uploadedFileValue
            : null;
        if (Boolean(sheetUrlInput) === Boolean(sheetFile)) {
          throw new Error('Add either a spreadsheet link or upload a spreadsheet.');
        }

        const sheetUrl = sheetUrlInput ? getHttpsUrl(sheetUrlInput) : null;
        if (sheetUrlInput && !sheetUrl) {
          throw new Error('Spreadsheet links must use HTTPS.');
        }

        let filePath: string | null = null;
        if (sheetFile) {
          const extension = sheetFile.name.split('.').pop()?.toLowerCase() ?? '';
          const allowedExtensions = ['csv', 'xlsx', 'xls'];
          if (!allowedExtensions.includes(extension)) {
            throw new Error('Upload a CSV or Excel spreadsheet.');
          }
          if (sheetFile.size > 10 * 1024 * 1024) {
            throw new Error('Drill spreadsheets must be 10 MB or smaller.');
          }

          filePath = `${crypto.randomUUID()}.${extension}`;
          const bucket = supabase.storage.from('training-schedules');
          const { error: uploadError } = await bucket.upload(filePath, sheetFile, {
            contentType: spreadsheetMimeTypes[extension],
            upsert: false,
          });
          if (uploadError) throw new Error(uploadError.message);
        }

        const { error } = await supabase.from('training_sessions').insert({
          day_of_week: String(formData.get('day_of_week') ?? ''),
          start_time: String(formData.get('start_time') ?? ''),
          end_time: String(formData.get('end_time') ?? ''),
          group_name: String(formData.get('group_name') ?? '').trim(),
          venue: String(formData.get('venue') ?? '').trim(),
          drill_sheet_url: sheetUrl,
          drill_sheet_path: filePath,
          drill_sheet_name: sheetFile?.name ?? null,
        });
        if (error) {
          if (filePath) {
            const { error: cleanupError } = await supabase.storage
              .from('training-schedules')
              .remove([filePath]);
            throw new Error(
              cleanupError
                ? `${error.message} The uploaded spreadsheet could not be removed: ${cleanupError.message}`
                : error.message
            );
          }
          throw new Error(error.message);
        }
        form.reset();
      },
      'Training session added.'
    );
  };

  const handleDrill = (event: FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget;
    const formData = new FormData(form);
    return runStaffAction(
      event,
      async () => {
        if (!supabase || !session) throw new Error('Sign in as club staff first.');
        const { error } = await supabase.from('training_drills').insert({
          training_session_id: String(formData.get('training_session_id') ?? ''),
          start_time: String(formData.get('start_time') ?? ''),
          end_time: String(formData.get('end_time') ?? ''),
          title: String(formData.get('title') ?? '').trim(),
          details: String(formData.get('details') ?? '').trim(),
        });
        if (error) throw new Error(error.message);
        form.reset();
      },
      'Drill added to the timetable.'
    );
  };

  const handleTeamSheet = (event: FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget;
    const formData = new FormData(form);
    const file = formData.get('file');
    return runStaffAction(
      event,
      async () => {
        if (!supabase || !session) throw new Error('Sign in as club staff first.');
        if (!(file instanceof File) || file.size === 0) {
          throw new Error('Choose a team sheet to upload.');
        }
        const allowedExtensions = ['pdf', 'csv', 'xlsx', 'xls'];
        const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
        if (!allowedExtensions.includes(extension)) {
          throw new Error('Upload a PDF, CSV, or Excel team sheet.');
        }
        if (file.size > 10 * 1024 * 1024) {
          throw new Error('Team sheets must be 10 MB or smaller.');
        }
        const roundLabel = String(formData.get('round_label') ?? '').trim();
        const teamName = String(formData.get('team_name') ?? '').trim();
        if (!roundLabel || !teamName) {
          throw new Error('Add both a round and a team.');
        }

        const filePath = `${crypto.randomUUID()}.${extension}`;
        const bucket = supabase.storage.from('team-sheets');
        const { error: uploadError } = await bucket.upload(filePath, file, {
          contentType: file.type || 'application/octet-stream',
          upsert: false,
        });
        if (uploadError) throw new Error(uploadError.message);

        const { error: insertError } = await supabase.from('team_sheets').insert({
          round_label: roundLabel,
          team_name: teamName,
          file_name: file.name,
          file_path: filePath,
          uploaded_by: session.user.id,
        });
        if (insertError) {
          const { error: cleanupError } = await bucket.remove([filePath]);
          throw new Error(
            cleanupError
              ? `${insertError.message} The uploaded file could not be removed: ${cleanupError.message}`
              : insertError.message
          );
        }
        form.reset();
      },
      'Team sheet uploaded.'
    );
  };

  const handleFeedback = (event: FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget;
    const formData = new FormData(form);
    return runStaffAction(
      event,
      async () => {
        if (!supabase || !session) throw new Error('Sign in as club staff first.');
        const { error } = await supabase.from('coach_feedback').insert({
          player_id: String(formData.get('player_id') ?? ''),
          session_date: String(formData.get('session_date') ?? ''),
          coach_name: adminName,
          notes: String(formData.get('notes') ?? '').trim(),
        });
        if (error) throw new Error(error.message);
        form.reset();
      },
      'Player feedback saved.'
    );
  };

  const changeAccountRole = async (player: DirectoryPlayer) => {
    if (!supabase || role !== 'admin' || player.role === 'admin') return;

    const newRole = player.role === 'player' ? 'coach' : 'player';
    setActionError('');
    setSuccessMessage('');
    setIsSubmitting(true);
    try {
      const { error } = await supabase.rpc('set_player_role', {
        target_user_id: player.id,
        new_role: newRole,
      });
      if (error) throw new Error(error.message);
      await loadClubData();
      setSuccessMessage(
        `${player.full_name} is now a ${newRole === 'coach' ? 'coach' : 'player'}.`
      );
    } catch (error: unknown) {
      setActionError(messageFromError(error, 'Unable to change this account role.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const changeAccountTeams = async (
    event: FormEvent<HTMLFormElement>,
    player: DirectoryPlayer
  ) => {
    event.preventDefault();
    if (!supabase || role !== 'admin') return;

    const assignedTeamNames = new FormData(event.currentTarget)
      .getAll('team_names')
      .map(String);
    if (!assignedTeamNames.length) {
      setActionError('Choose at least one team for this account.');
      return;
    }

    setActionError('');
    setSuccessMessage('');
    setIsSubmitting(true);
    try {
      const { error } = await supabase.rpc('set_player_teams', {
        target_user_id: player.id,
        assigned_team_names: assignedTeamNames,
      });
      if (error) throw new Error(error.message);
      await loadClubData();
      setSuccessMessage(`${player.full_name}'s team assignments were updated.`);
    } catch (error: unknown) {
      setActionError(messageFromError(error, 'Unable to update team assignments.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteRecord = async (
    table: 'club_announcements' | 'training_sessions' | 'training_drills' | 'team_sheets',
    id: string,
    success: string,
    filePath?: string | null,
    fileBucket: 'team-sheets' | 'training-schedules' = 'team-sheets'
  ) => {
    if (!supabase || (role !== 'admin' && role !== 'coach')) return;
    setActionError('');
    setSuccessMessage('');
    try {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw new Error(error.message);
      if (filePath) {
        await loadClubData();
        const { error: storageError } = await supabase.storage
          .from(fileBucket)
          .remove([filePath]);
        if (storageError) throw new Error(`Record removed, but file cleanup failed: ${storageError.message}`);
      } else {
        await loadClubData();
      }
      setSuccessMessage(success);
    } catch (error: unknown) {
      setActionError(messageFromError(error, 'Unable to remove this item.'));
    }
  };

  const isAdmin = role === 'admin';
  const isStaff = isAdmin || role === 'coach';
  const canReadSheets = Boolean(session);

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:px-7">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
            {isAdmin ? <Shield size={21} /> : <BadgeCheck size={21} />}
          </span>
          <div>
            <p className="font-extrabold">
              {isAdmin
                ? 'Administrator workspace'
                : role === 'coach'
                  ? 'Coach workspace'
                  : 'Club updates'}
            </p>
            <p className="text-sm text-slate-500">
              {isStaff
                ? `Signed in as ${adminName}`
                : 'Announcements, training plans, and round team sheets'}
            </p>
          </div>
        </div>
        {session ? (
          <div className="flex flex-wrap items-center gap-3">
            {role === 'player' && (
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
                Player · view only
              </span>
            )}
            {role === null && !isCheckingRole && (
              <span role="alert" className="text-sm font-medium text-rose-700">
                This account has no player, coach, or admin profile.
              </span>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              <LogOut size={15} />
              Sign out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setShowSignIn(!showSignIn);
              setAuthError('');
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
          >
            <LogIn size={16} />
            Staff sign in
          </button>
        )}
      </section>

      {!session && showSignIn && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 sm:p-6">
          <div className="grid gap-5 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <h2 className="font-extrabold">Staff sign in</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Player accounts can view club information. Coaches and the
                administrator can sign in to publish and manage it.
              </p>
            </div>
            <form onSubmit={handleSignIn} className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold text-slate-700">
                Email
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal"
                />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Password
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal"
                />
              </label>
              <button
                type="submit"
                disabled={!supabase || isSubmitting}
                className="rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2"
              >
                {isSubmitting ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </div>
          {!supabase && (
            <p role="status" className="mt-3 text-sm text-amber-950">
              Add the Supabase environment variables to enable account access.
            </p>
          )}
          {authError && (
            <p role="alert" className="mt-3 text-sm font-medium text-rose-700">
              {authError}
            </p>
          )}
        </section>
      )}

      {session && authError && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {authError}
        </p>
      )}
      {dataError && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
          Club updates could not be fully loaded: {dataError}
        </p>
      )}

      {isStaff && mode === 'coaches' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700">
              {isAdmin ? 'Coach and admin tools' : 'Coach tools'}
            </p>
            <h2 className="mt-1 text-xl font-extrabold">Manage club information</h2>
          </div>
          <div className="grid gap-5 xl:grid-cols-3">
            <form
              onSubmit={handleAnnouncement}
              className="space-y-3 rounded-xl bg-[#f7f7f4] p-4"
            >
              <h3 className="flex items-center gap-2 font-bold">
                <MessageSquareText size={17} /> Announcement post
              </h3>
              <label className="block text-sm font-semibold text-slate-700">
                Title
                <input
                  name="title"
                  required
                  maxLength={120}
                  placeholder="Post headline"
                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal"
                />
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                Message
                <textarea
                  name="body"
                  required
                  maxLength={3000}
                  rows={4}
                  placeholder="Share an update with the club…"
                  className="mt-1 block w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal"
                />
              </label>
              <button
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                <MessageSquareText size={15} /> Publish post
              </button>
            </form>

            <form
              onSubmit={handleTrainingSession}
              className="space-y-3 rounded-xl bg-[#f7f7f4] p-4"
            >
              <h3 className="flex items-center gap-2 font-bold">
                <CalendarPlus size={17} /> Weekly training
              </h3>
              <label className="block text-sm font-semibold text-slate-700">
                Day
                <select
                  name="day_of_week"
                  required
                  className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal"
                >
                  {days.map((day) => <option key={day}>{day}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm font-semibold text-slate-700">
                  Starts
                  <input name="start_time" type="time" required className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal" />
                </label>
                <label className="text-sm font-semibold text-slate-700">
                  Ends
                  <input name="end_time" type="time" required className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal" />
                </label>
              </div>
              <label className="block text-sm font-semibold text-slate-700">
                Team or group
                <input name="group_name" required maxLength={100} placeholder="Women's Division 1" className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                Venue
                <input name="venue" required maxLength={200} placeholder="Training venue" className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal" />
              </label>
              <fieldset className="space-y-3 rounded-lg border border-slate-200 bg-white p-3">
                <legend className="px-1 text-sm font-semibold text-slate-700">
                  Drill timetable spreadsheet (choose one)
                </legend>
                <label className="block text-sm font-medium text-slate-700">
                  Google Sheets or spreadsheet link
                  <input
                    name="drill_sheet_url"
                    type="url"
                    placeholder="https://docs.google.com/spreadsheets/…"
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 font-normal"
                  />
                </label>
                <p className="text-center text-xs font-semibold uppercase tracking-wide text-slate-400">
                  or upload
                </p>
                <label className="block text-sm font-medium text-slate-700">
                  Spreadsheet file
                  <input
                    name="drill_sheet_file"
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    className="mt-1 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:font-semibold"
                  />
                </label>
                <p className="text-xs text-slate-500">
                  CSV or Excel · 10 MB maximum. For Google Sheets, ensure players have view access.
                </p>
              </fieldset>
              <button disabled={isSubmitting} className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                <CalendarPlus size={15} /> Add training
              </button>
            </form>

            <div className="space-y-4 rounded-xl bg-[#f7f7f4] p-4">
              <form onSubmit={handleDrill} className="space-y-3">
                <h3 className="flex items-center gap-2 font-bold">
                  <CalendarDays size={17} /> Drill timetable
                </h3>
                <label className="block text-sm font-semibold text-slate-700">
                  Training session
                  <select
                    name="training_session_id"
                    required
                    disabled={!trainingSessions.some((item) => !item.id.startsWith('sample-'))}
                    className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal disabled:bg-slate-100"
                  >
                    {trainingSessions.filter((item) => !item.id.startsWith('sample-')).map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.day_of_week} · {item.group_name}
                      </option>
                    ))}
                    {!trainingSessions.some((item) => !item.id.startsWith('sample-')) && (
                      <option value="">Add a training session first</option>
                    )}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-sm font-semibold text-slate-700">
                    Starts
                    <input name="start_time" type="time" required className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal" />
                  </label>
                  <label className="text-sm font-semibold text-slate-700">
                    Ends
                    <input name="end_time" type="time" required className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal" />
                  </label>
                </div>
                <label className="block text-sm font-semibold text-slate-700">
                  Drill
                  <input name="title" required maxLength={120} placeholder="Warm-up and movement" className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal" />
                </label>
                <label className="block text-sm font-semibold text-slate-700">
                  Notes
                  <textarea name="details" maxLength={1000} rows={2} placeholder="Focus or equipment needed" className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal" />
                </label>
                <button disabled={isSubmitting || !trainingSessions.some((item) => !item.id.startsWith('sample-'))} className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                  <CalendarPlus size={15} /> Add drill
                </button>
              </form>

              <form onSubmit={handleTeamSheet} className="space-y-3 border-t border-slate-200 pt-4">
                <h3 className="flex items-center gap-2 font-bold">
                  <Upload size={17} /> Team sheet
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-sm font-semibold text-slate-700">
                    Round
                    <input name="round_label" required maxLength={80} placeholder="Round 1" className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal" />
                  </label>
                  <label className="text-sm font-semibold text-slate-700">
                    Team
                    <select name="team_name" required disabled={!teams.length} defaultValue="" className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal disabled:bg-slate-100">
                      <option value="" disabled>{teams.length ? 'Select team' : 'No teams available'}</option>
                      {teams.map((team) => <option key={team.team_name} value={team.team_name}>{team.team_name}</option>)}
                    </select>
                  </label>
                </div>
                <input
                  name="file"
                  type="file"
                  accept=".pdf,.csv,.xlsx,.xls"
                  required
                  className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:font-semibold"
                />
                <p className="text-xs text-slate-500">PDF, CSV, or Excel · 10 MB maximum</p>
                <button disabled={isSubmitting} className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                  <Upload size={15} /> Upload sheet
                </button>
              </form>
            </div>
          </div>
          <form
            onSubmit={handleFeedback}
            className="mt-5 grid gap-3 rounded-xl bg-[#f7f7f4] p-4 md:grid-cols-[1fr_1fr_2fr_auto] md:items-end"
          >
            <label className="text-sm font-semibold text-slate-700">
              Player
              <select
                name="player_id"
                required
                defaultValue=""
                disabled={!directory.some((player) => player.role === 'player')}
                className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal disabled:bg-slate-100"
              >
                <option value="" disabled>
                  {directory.some((player) => player.role === 'player')
                    ? 'Select player'
                    : 'No player accounts found'}
                </option>
                {directory
                  .filter((player) => player.role === 'player')
                  .map((player) => (
                    <option key={player.id} value={player.id}>
                      {player.full_name} · {player.team_names.join(', ')}
                    </option>
                  ))}
              </select>
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Session date
              <input
                name="session_date"
                type="date"
                required
                className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal"
              />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Feedback
              <textarea
                name="notes"
                required
                maxLength={3000}
                rows={2}
                placeholder="Share coaching notes and next steps"
                className="mt-1 block w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal"
              />
            </label>
            <button
              disabled={isSubmitting || !directory.some((player) => player.role === 'player')}
              className="rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              Save feedback
            </button>
          </form>
          {actionError && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-800">{actionError}</p>}
          {successMessage && <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">{successMessage}</p>}
        </section>
      )}

      {isAdmin && mode === 'admin' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700">
              Administrator only
            </p>
            <h2 className="mt-1 text-xl font-extrabold">Manage accounts</h2>
            <p className="mt-1 text-sm text-slate-500">
              Promote players to coaches, return coaches to player accounts, and update team assignments.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {directory
              .filter((player) => player.role !== 'admin')
              .map((player) => (
                <div
                  key={player.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <p className="text-sm font-semibold text-slate-800">
                    {player.full_name}
                    <span className="ml-2 font-normal text-slate-500">
                      {player.team_names.join(', ') || 'No teams'} · {player.role}
                    </span>
                  </p>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void changeAccountRole(player)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {player.role === 'player' ? 'Promote to coach' : 'Make player'}
                  </button>
                  <details
                    key={`${player.id}-${player.team_names.join('|')}`}
                    className="basis-full rounded-lg border border-slate-200 bg-slate-50 p-3"
                  >
                    <summary className="cursor-pointer text-sm font-bold text-slate-700">
                      Assign teams
                    </summary>
                    <form
                      onSubmit={(event) => void changeAccountTeams(event, player)}
                      className="mt-3 space-y-3"
                    >
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {teams.map((team) => (
                          <label
                            key={team.team_name}
                            className="flex items-center gap-2 text-sm text-slate-700"
                          >
                            <input
                              type="checkbox"
                              name="team_names"
                              value={team.team_name}
                              defaultChecked={player.team_names.includes(team.team_name)}
                              className="size-4 rounded border-slate-300 accent-amber-600"
                            />
                            {team.team_name}
                          </label>
                        ))}
                      </div>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="rounded-lg bg-slate-950 px-3 py-2 text-sm font-bold text-white disabled:opacity-50"
                      >
                        Save team assignments
                      </button>
                    </form>
                  </details>
                </div>
              ))}
            {directory.filter((player) => player.role !== 'admin').length === 0 && (
              <p className="py-3 text-sm text-slate-500">No player or coach accounts are available yet.</p>
            )}
          </div>
          {actionError && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-800">{actionError}</p>}
          {successMessage && <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">{successMessage}</p>}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <MessageSquareText size={19} />
            </span>
            <div>
              <h2 className="text-xl font-extrabold tracking-tight">Club announcements</h2>
              <p className="text-sm text-slate-500">Updates from your club</p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            {isLoading ? (
              <p className="text-sm text-slate-500">Loading announcements…</p>
            ) : announcements.length ? announcements.map((announcement) => (
              <article key={announcement.id} className="rounded-xl border border-slate-100 border-l-4 border-l-amber-400 bg-amber-50/50 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold">{announcement.title}</h3>
                    <p className="mt-1 text-xs font-medium text-slate-500">
                      {announcement.author_name} · {displayDate(announcement.created_at)}
                    </p>
                  </div>
                  {isStaff && mode === 'coaches' && (
                    <button type="button" aria-label={`Delete ${announcement.title}`} onClick={() => void deleteRecord('club_announcements', announcement.id, 'Announcement removed.')} className="rounded-md p-1.5 text-slate-400 hover:bg-white hover:text-rose-700">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{announcement.body}</p>
              </article>
            )) : (
              <p className="rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-500">No announcements have been posted yet.</p>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-sky-100 text-sky-800">
              <CalendarDays size={19} />
            </span>
            <div>
              <h2 className="text-xl font-extrabold tracking-tight">Weekly training</h2>
              <p className="text-sm text-slate-500">Session details and drill plans</p>
            </div>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {isLoading ? (
              <p className="py-4 text-sm text-slate-500">Loading training schedule…</p>
            ) : trainingSessions.length ? trainingSessions.map((training) => (
              <article key={training.id} className="py-4 first:pt-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">
                      {training.day_of_week}
                      <span className="ml-2 font-medium text-slate-600">
                        {displayTime(training.start_time)}–{displayTime(training.end_time)}
                      </span>
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {training.group_name} · {training.venue}
                    </p>
                  </div>
                  {isStaff && mode === 'coaches' && !training.id.startsWith('sample-') && (
                    <button type="button" aria-label={`Delete ${training.day_of_week} training`} onClick={() => void deleteRecord('training_sessions', training.id, 'Training session removed.', training.drill_sheet_path, 'training-schedules')} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-50 hover:text-rose-700">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                {training.drill_sheet_url && getHttpsUrl(training.drill_sheet_url) && (
                  <a
                    href={getHttpsUrl(training.drill_sheet_url) ?? undefined}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex text-sm font-bold text-slate-700 underline decoration-amber-500 decoration-2 underline-offset-4"
                  >
                    View drill timetable spreadsheet
                  </a>
                )}
                {training.drill_sheet_path && training.drill_sheet_signed_url && (
                  <a
                    href={training.drill_sheet_signed_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex text-sm font-bold text-slate-700 underline decoration-amber-500 decoration-2 underline-offset-4"
                  >
                    View {training.drill_sheet_name ?? 'drill timetable spreadsheet'}
                  </a>
                )}
                {training.drill_sheet_path && !training.drill_sheet_signed_url && (
                  <p className="mt-2 text-sm text-slate-500">
                    Sign in to view {training.drill_sheet_name ?? 'the drill timetable spreadsheet'}.
                  </p>
                )}
                {training.drills.length > 0 && (
                  <div className="mt-3 space-y-2 border-l-2 border-amber-300 pl-3">
                    {training.drills.map((drill) => (
                      <div key={drill.id} className="flex items-start justify-between gap-2 text-sm">
                        <div>
                          <p className="font-semibold text-slate-800">
                            <span className="mr-2 text-xs font-medium text-slate-500">
                              {displayTime(drill.start_time)}–{displayTime(drill.end_time)}
                            </span>
                            {drill.title}
                          </p>
                          {drill.details && <p className="mt-0.5 text-slate-600">{drill.details}</p>}
                        </div>
                        {isStaff && mode === 'coaches' && (
                          <button type="button" aria-label={`Delete drill ${drill.title}`} onClick={() => void deleteRecord('training_drills', drill.id, 'Drill removed.')} className="rounded-md p-1 text-slate-400 hover:text-rose-700">
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </article>
            )) : (
              <p className="py-4 text-sm text-slate-500">No training sessions have been added yet.</p>
            )}
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
            <FileText size={19} />
          </span>
          <div>
            <h2 className="text-xl font-extrabold tracking-tight">Team sheets by round</h2>
            <p className="text-sm text-slate-500">{isStaff ? 'Line-ups and round information for all teams' : 'Line-ups and round information for your team'}</p>
          </div>
        </div>
        {!canReadSheets ? (
          <p className="mt-4 rounded-xl bg-slate-50 px-4 py-4 text-sm leading-6 text-slate-600">
            Sign in through the Player Portal to view your team sheet. Coaches and the administrator can upload or manage team sheets.
          </p>
        ) : isLoading || isCheckingRole ? (
          <p className="mt-4 text-sm text-slate-500">Loading team sheets…</p>
        ) : teamSheets.length ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {teamSheets.map((sheet) => (
              <article key={sheet.id} className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-4">
                <div className="min-w-0">
                  <p className="font-bold">{sheet.team_name} · {sheet.round_label}</p>
                  <p className="mt-1 truncate text-sm text-slate-500">{sheet.file_name}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {sheet.signed_url && (
                    <a href={sheet.signed_url} target="_blank" rel="noreferrer" className="rounded-lg bg-slate-950 px-3 py-2 text-sm font-bold text-white hover:bg-slate-800">
                      View
                    </a>
                  )}
                  {isStaff && mode === 'coaches' && (
                    <button type="button" aria-label={`Delete ${sheet.file_name}`} onClick={() => void deleteRecord('team_sheets', sheet.id, 'Team sheet removed.', sheet.file_path)} className="rounded-md p-1.5 text-slate-400 hover:text-rose-700">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-xl bg-slate-50 px-4 py-4 text-sm text-slate-500">No team sheets have been shared yet.</p>
        )}
      </section>
    </div>
  );
}
