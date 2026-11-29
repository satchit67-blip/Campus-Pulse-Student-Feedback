import React, { useEffect, useState } from 'react';
import { GraduationCap, LogOut } from 'lucide-react';
import { api, ensureSeededStorage, getAuthToken, setAuthToken } from './api';
import type { UserProfile } from './api';
import Login from './pages/Login';
import StudentDashboard from './pages/StudentDashboard';
import TeacherDashboard from './pages/TeacherDashboard';
import FormReport from './pages/FormReport';

const STORAGE_KEY = 'campuspulse_user';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [hydrating, setHydrating] = useState(true);
  const [selectedReportFormId, setSelectedReportFormId] = useState<number | null>(null);
  const [welcomeBanner, setWelcomeBanner] = useState<string | null>(null);

  useEffect(() => {
    async function restoreSession() {
      ensureSeededStorage();
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) {
          setHydrating(false);
          return;
        }
        const parsed = JSON.parse(stored) as UserProfile;
        if (parsed?.username && parsed?.role) {
          if (!getAuthToken()) {
            const response = await api.post('/login', {
              username: parsed.username,
              name: parsed.name,
              role: parsed.role,
            });
            setAuthToken(response.data.token);
            setUser(response.data.user);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(response.data.user));
          } else {
            setUser(parsed);
          }
        }
      } catch {
        localStorage.removeItem(STORAGE_KEY);
        setAuthToken(null);
      } finally {
        setHydrating(false);
      }
    }
    restoreSession();
  }, []);

  const handleLoginSuccess = (loggedInUser: UserProfile, autoRegistered: boolean) => {
    setUser(loggedInUser);
    setSelectedReportFormId(null);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(loggedInUser));
    if (autoRegistered) {
      setWelcomeBanner(`Welcome, ${loggedInUser.name}. Your account (${loggedInUser.username}) has been registered automatically.`);
    } else {
      setWelcomeBanner(null);
    }
  };

  const handleLogout = () => {
    setUser(null);
    setSelectedReportFormId(null);
    setWelcomeBanner(null);
    setAuthToken(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  if (hydrating) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Loading CampusPulse...
      </div>
    );
  }

  if (!user) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  const roleLabel =
    user.role === 'admin' ? 'Admin' : user.role === 'teacher' ? 'Teacher' : 'Student';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar Contract: 3 clean single-row zones */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setSelectedReportFormId(null)}
            className="inline-flex items-center gap-2.5 text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-700 flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4 text-white" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight">CampusPulse</span>
          </button>

          {/* Zone 2: Primary Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setSelectedReportFormId(null)}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedReportFormId === null
                  ? 'text-slate-900 underline underline-offset-8 decoration-2 decoration-blue-700'
                  : 'hover:text-slate-900'
              }`}
            >
              {user.role === 'student' ? 'Feedback Forms' : 'Manage Forms'}
            </button>
            {selectedReportFormId !== null && (
              <span className="text-slate-900 underline underline-offset-8 decoration-2 decoration-blue-700 whitespace-nowrap shrink-0">
                Analytics Report
              </span>
            )}
          </nav>

          {/* Zone 3: User Identity & Primary Sign-Out Action */}
          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap">
              <span className="font-medium text-slate-900">{user.name}</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-mono text-slate-500">{roleLabel}</span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {welcomeBanner && (
        <div className="bg-blue-50 border-b border-blue-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4 text-xs text-blue-900">
            <span>{welcomeBanner}</span>
            <button
              type="button"
              onClick={() => setWelcomeBanner(null)}
              className="font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {user.role === 'student' ? (
          <StudentDashboard user={user} />
        ) : selectedReportFormId !== null ? (
          <FormReport
            formId={selectedReportFormId}
            onBack={() => setSelectedReportFormId(null)}
          />
        ) : (
          <TeacherDashboard
            user={user}
            onViewReport={(id) => setSelectedReportFormId(id)}
          />
        )}
      </main>
    </div>
  );
}
