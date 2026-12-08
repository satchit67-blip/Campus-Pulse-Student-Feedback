import React, { useState } from 'react';
import { ArrowRight, GraduationCap, ShieldCheck, UserCheck } from 'lucide-react';
import { api, extractApiError, setAuthToken } from '../api';
import type { UserProfile, UserRole } from '../api';

interface LoginProps {
  onLoginSuccess: (user: UserProfile, autoRegistered: boolean) => void;
}

const ROLE_OPTIONS: Array<{ value: UserRole; label: string; hint: string }> = [
  { value: 'student', label: 'Student', hint: 'Enter your USN (e.g. 1TD25CS268)' },
  { value: 'teacher', label: 'Teacher', hint: 'Enter faculty username (e.g. dr_shanthi)' },
  { value: 'admin', label: 'Admin', hint: 'Enter admin username (e.g. admin_bmsit)' },
];

const DEPARTMENTS = ['CSE', 'ISE', 'ECE', 'AIML', 'ME', 'Civil', 'Administration'];

const QUICK_ACCOUNTS: Array<{
  username: string;
  name: string;
  role: UserRole;
  department: string;
  note: string;
}> = [
  { username: '1TD25CS268', name: 'Satchit S', role: 'student', department: 'CSE', note: 'Student · CSE · 1TD25CS268' },
  { username: '1BY25CS059', name: 'Ashish Kumar Tambre', role: 'student', department: 'CSE', note: 'Student · CSE · 1BY25CS059' },
  { username: 'dr_shanthi', name: 'Dr. Shanthi D L', role: 'teacher', department: 'CSE', note: 'Faculty · DSA BCS304' },
  { username: 'admin_bmsit', name: 'Dr. Narasimha Murthy M S', role: 'admin', department: 'Administration', note: 'Administrator' },
];

export default function Login({ onLoginSuccess }: LoginProps) {
  const [role, setRole] = useState<UserRole>('student');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('CSE');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  const selectedRoleMeta = ROLE_OPTIONS.find((item) => item.value === role) ?? ROLE_OPTIONS[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = username.trim();
    if (trimmed.length < 3) {
      setError('Please enter a valid USN or username (at least 3 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const response = await api.post('/login', {
        username: trimmed,
        name: fullName.trim() || undefined,
        role,
        department,
      });
      const { user, token, auto_registered } = response.data;
      setAuthToken(token);
      onLoginSuccess(user, Boolean(auto_registered));
    } catch (err) {
      setError(extractApiError(err, 'Unable to sign in. Please verify your details and retry.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickFill = async (account: {
    username: string;
    name: string;
    role: UserRole;
    department: string;
  }) => {
    setError(null);
    setRole(account.role);
    setUsername(account.username);
    setFullName(account.name);
    setDepartment(account.department);
    setSubmitting(true);
    try {
      const response = await api.post('/login', {
        username: account.username,
        name: account.name,
        role: account.role,
        department: account.department,
      });
      const { user, token, auto_registered } = response.data;
      setAuthToken(token);
      onLoginSuccess(user, Boolean(auto_registered));
    } catch (err) {
      setError(extractApiError(err, 'Unable to sign in with quick account.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left Architectural Editorial Panel */}
      <div className="relative hidden lg:flex lg:col-span-5 xl:col-span-5 flex-col justify-between bg-slate-900 text-white overflow-hidden">
        {!imageError ? (
          <img
            src="/src/assets/images/campus_courtyard_hero_1795697595211.jpg"
            alt="BMSIT engineering university campus courtyard in morning sunlight"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900" />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/35" />

        <div className="relative z-10 p-10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4 text-white" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              CampusPulse
            </span>
          </div>
        </div>

        <div className="relative z-10 p-10 space-y-6">
          <div className="space-y-3 max-w-md">
            <p className="text-xs font-medium tracking-wide text-blue-200">
              Academic Quality &amp; Institutional Insights
            </p>
            <h1
              className="font-display text-3xl xl:text-4xl font-bold leading-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Structured student feedback that drives measurable campus improvement.
            </h1>
            <p className="text-sm leading-relaxed text-slate-200">
              Collect anonymous course, faculty, and facility evaluations with duplicate-submission protection, live rating distributions, and concise AI executive summaries.
            </p>
          </div>

          <div className="pt-6 border-t border-white/15 grid grid-cols-3 gap-6 text-left">
            <div>
              <p className="font-mono text-xl font-semibold tabular-nums text-white">100%</p>
              <p className="text-xs text-slate-300 mt-0.5">Anonymous reports</p>
            </div>
            <div>
              <p className="font-mono text-xl font-semibold tabular-nums text-white">3</p>
              <p className="text-xs text-slate-300 mt-0.5">Evaluation domains</p>
            </div>
            <div>
              <p className="font-mono text-xl font-semibold tabular-nums text-white">1-Click</p>
              <p className="text-xs text-slate-300 mt-0.5">AI summary briefs</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Sign-In Workspace */}
      <div className="lg:col-span-7 xl:col-span-7 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-20">
        <div className="w-full max-w-lg mx-auto space-y-8">
          <div className="space-y-2">
            <div className="flex items-center gap-2 lg:hidden mb-6">
              <div className="w-8 h-8 rounded-lg bg-blue-700 flex items-center justify-center">
                <GraduationCap className="w-4 h-4 text-white" />
              </div>
              <span className="font-display text-lg font-bold tracking-tight text-slate-900">
                CampusPulse
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Sign in to CampusPulse
            </h2>
            <p className="text-sm text-slate-600">
              Select your campus role and enter your USN or faculty ID. New USNs are registered automatically.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
            {/* Role Selector */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700">
                Account Role
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                {ROLE_OPTIONS.map((option) => {
                  const active = role === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        setRole(option.value);
                        setError(null);
                      }}
                      className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Username / USN Input */}
            <div className="space-y-1.5">
              <label htmlFor="campuspulse-username" className="block text-sm font-medium text-slate-700">
                {role === 'student' ? 'University Seat Number (USN)' : 'Username'}
              </label>
              <input
                id="campuspulse-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={selectedRoleMeta.hint}
                autoComplete="username"
                required
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 font-mono focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
              />
            </div>

            {/* Optional Full Name & Department for New Auto-Registrations */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-7 space-y-1.5">
                <label htmlFor="campuspulse-fullname" className="block text-sm font-medium text-slate-700">
                  Full Name <span className="font-normal text-slate-400">(new users)</span>
                </label>
                <input
                  id="campuspulse-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={role === 'student' ? 'e.g. Aarav Mehta' : 'e.g. Prof. Meenakshi'}
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                />
              </div>

              <div className="sm:col-span-5 space-y-1.5">
                <label htmlFor="campuspulse-dept" className="block text-sm font-medium text-slate-700">
                  Department
                </label>
                <select
                  id="campuspulse-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                >
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
            >
              <span>{submitting ? 'Signing in...' : 'Continue to Portal'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Seeded Quick Access Accounts */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">
                Quick Sign-In with Seeded Campus Accounts
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {QUICK_ACCOUNTS.map((acct) => (
                <button
                  key={acct.username}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickFill(acct)}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/40 text-left transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{acct.name}</p>
                    <p className="text-xs text-slate-500 font-mono truncate">{acct.note}</p>
                  </div>
                  {acct.role === 'admin' ? (
                    <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
                  ) : (
                    <UserCheck className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
