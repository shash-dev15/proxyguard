import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Download,
  HelpCircle,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Radar,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  Square,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { TeacherProvider, useTeacher } from '../context/TeacherContext';

const NAV_ITEMS = [
  { to: '/teacher/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/teacher/projector', label: 'Live Projector', Icon: Radio },
  { to: '/teacher/shortage-radar', label: 'Shortage Radar', Icon: Radar },
  { to: '/teacher/blocked-proxies', label: 'Blocked Proxies', Icon: ShieldAlert },
  { to: '/teacher/roster', label: 'Student Roster', Icon: Users },
  { to: '/teacher/sessions', label: 'Session History', Icon: History },
  { to: '/teacher/geofencing', label: 'Geofencing', Icon: MapPin },
];

function TeacherShell() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const {
    activeSession,
    subjects,
    selectedSubjectId,
    savedSubject,
    savedClassroom,
    savedTimeSlot,
    isContextSaved,
    selectSubject,
    combinedProxyLogs,
    searchQuery,
    setSearchQuery,
    endSession,
    exportOfficialRegisterCsv,
    error,
    setError,
  } = useTeacher();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-[#EAE5DC] font-['DM_Sans'] text-[14px] leading-[1.5] text-[#1C1917] antialiased dark:bg-[#0F141F] dark:text-[#F3F6FC]">
      {helpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm">
          <div className="arctic-card w-full max-w-md rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
                ProxyGuard Anti-Proxy Guide
              </h3>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="text-[#57534E] hover:text-[#E11D48] dark:text-[#94A3B8] dark:hover:text-[#F43F5E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ul className="space-y-2 text-[14px] text-[#57534E] dark:text-[#94A3B8]">
              <li>• Rotating QR &amp; 6-digit PIN cycle every 5.0s with a 2.5s mobile lag grace buffer.</li>
              <li>• Attendance tiers: Safe (≥85%), Borderline (75%–84.9%), Critical (&lt;75%).</li>
              <li>• Student Roster pill toggles apply manual Present/Absent overrides for any session.</li>
            </ul>
          </div>
        </div>
      )}

      {/* TOP GLOBAL HEADER BAR */}
      <header className="sticky top-0 z-40 border-b border-[#D4CBBF] bg-[#F7F4EE] dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-lg p-1.5 text-[#57534E] hover:bg-[#E2DBD0] dark:text-[#94A3B8] dark:hover:bg-[#1F293D] lg:hidden"
              aria-label="Toggle Sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>

            <NavLink to="/teacher/dashboard" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F766E] text-white shadow-sm dark:bg-[#14B8A6]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <span className="font-['Outfit'] text-[20px] font-bold tracking-[-0.02em] text-[#1C1917] dark:text-[#F3F6FC]">
                ProxyGuard
              </span>
            </NavLink>

            <div className="hidden w-60 items-center rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-1.5 focus-within:border-[#0F766E] dark:border-[#28344B] dark:bg-[#1F293D] dark:focus-within:border-[#14B8A6] md:flex">
              <Search className="mr-2 h-4 w-4 text-[#57534E] dark:text-[#94A3B8]" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search students, USNs..."
                type="text"
                className="w-full border-none bg-transparent p-0 font-['DM_Sans'] text-[14px] text-[#1C1917] placeholder-[#57534E]/70 focus:outline-none dark:text-[#F3F6FC] dark:placeholder-[#94A3B8]/70"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.05em] md:inline-flex ${
                isContextSaved && savedSubject && savedClassroom && savedTimeSlot
                  ? 'border-[#059669]/30 bg-[#059669]/10 text-[#059669] dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#10B981]'
                  : 'border-[#D97706]/30 bg-[#D97706]/10 text-[#D97706] dark:border-[#F59E0B]/30 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isContextSaved && savedSubject && savedClassroom && savedTimeSlot
                    ? 'bg-[#059669] dark:bg-[#10B981]'
                    : 'bg-[#D97706] dark:bg-[#F59E0B]'
                }`}
              />
              {isContextSaved && savedSubject && savedClassroom && savedTimeSlot
                ? `${savedSubject.subjectCode} • ${savedClassroom.roomNumber} • ${savedTimeSlot.label} • CONTEXT LOCKED`
                : 'Select & Save Subject + Room + Timing'}
            </div>

            <div className="hidden items-center rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-1.5 dark:border-[#28344B] dark:bg-[#1F293D] xl:flex">
              <BookOpen className="mr-1.5 h-4 w-4 text-[#0F766E] dark:text-[#14B8A6]" />
              <select
                aria-label="Subject Selector"
                value={selectedSubjectId || ''}
                onChange={(e) => selectSubject(e.target.value)}
                className="cursor-pointer border-none bg-transparent p-0 pr-3 font-['DM_Sans'] text-[13px] font-semibold text-[#1C1917] focus:outline-none dark:text-[#F3F6FC]"
              >
                {subjects.length === 0 ? (
                  <option
                    value=""
                    className="bg-[#F7F4EE] text-[#1C1917] dark:bg-[#161E2E] dark:text-[#F3F6FC]"
                  >
                    No subjects yet
                  </option>
                ) : (
                  subjects.map((s) => (
                    <option
                      key={s._id}
                      value={s._id}
                      className="bg-[#F7F4EE] text-[#1C1917] dark:bg-[#161E2E] dark:text-[#F3F6FC]"
                    >
                      {s.subjectCode}: {s.subjectName}
                    </option>
                  ))
                )}
              </select>
            </div>

            {activeSession && (
              <button
                type="button"
                onClick={endSession}
                className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-500"
              >
                <Square className="h-3.5 w-3.5" />
                <span>End Session</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Light/Dark Mode"
              className="rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] p-2 text-[#1C1917] transition hover:border-[#0F766E] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:hover:border-[#14B8A6]"
            >
              {isDark ? <Sun className="h-4 w-4 text-[#F59E0B]" /> : <Moon className="h-4 w-4 text-[#0F766E]" />}
            </button>

            <button
              type="button"
              onClick={() => navigate('/teacher/blocked-proxies')}
              aria-label="Proxy Alerts"
              className="relative rounded-lg p-2 text-[#57534E] transition hover:bg-[#E2DBD0] hover:text-[#1C1917] dark:text-[#94A3B8] dark:hover:bg-[#1F293D] dark:hover:text-[#F3F6FC]"
            >
              <Bell className="h-5 w-5" />
              {combinedProxyLogs.length > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#E11D48] dark:bg-[#F43F5E]" />
              )}
            </button>

            <button
              type="button"
              onClick={logout}
              title={`Logout ${user?.name || ''}`}
              className="flex items-center gap-1.5 rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-1.5 text-[12px] font-semibold text-[#1C1917] transition hover:border-[#E11D48] hover:text-[#E11D48] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:hover:border-[#F43F5E] dark:hover:text-[#F43F5E]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace with Persistent Left Sidebar */}
      <div className="mx-auto flex w-full max-w-7xl flex-1">
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-0 left-0 top-16 z-30 flex shadow-2xl' : 'hidden'
          } w-64 shrink-0 flex-col justify-between border-r border-[#D4CBBF] bg-[#F7F4EE] px-4 py-6 dark:border-[#28344B] dark:bg-[#161E2E] lg:flex`}
        >
          <div className="space-y-6">
            <div className="flex items-center gap-3 rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] p-3 dark:border-[#28344B] dark:bg-[#1F293D]">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F766E]/15 dark:bg-[#14B8A6]/20">
                <ShieldCheck className="h-5 w-5 text-[#0F766E] dark:text-[#14B8A6]" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-['Outfit'] text-[14px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                  {activeSession?.subjectCode || savedSubject?.subjectCode
                    ? `${activeSession?.subjectCode || savedSubject?.subjectCode}: ${
                        activeSession?.subjectName || savedSubject?.subjectName
                      }`
                    : 'No Subject Selected'}
                </p>
                <p className="truncate text-[12px] text-[#57534E] dark:text-[#94A3B8]">
                  {savedClassroom && savedTimeSlot
                    ? `${savedClassroom.roomNumber} • ${savedTimeSlot.label}`
                    : 'Save Subject + Room + Timing'}
                </p>
              </div>
            </div>

            <nav className="space-y-1">
              {NAV_ITEMS.map(({ to, label, Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 py-2.5 font-['DM_Sans'] text-[14px] font-medium transition-all duration-150 ${
                      isActive
                        ? 'rounded-r-lg border-l-4 border-[#0F766E] bg-[#0F766E]/10 pl-3 font-semibold text-[#0F766E] dark:border-[#14B8A6] dark:bg-[#14B8A6]/15 dark:text-[#14B8A6]'
                        : 'rounded-lg pl-4 text-[#57534E] hover:bg-[#E2DBD0] hover:text-[#1C1917] dark:text-[#94A3B8] dark:hover:bg-[#1F293D] dark:hover:text-[#F3F6FC]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>

            <div className="pt-2">
              <button
                type="button"
                onClick={exportOfficialRegisterCsv}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-4 py-2.5 text-[13px] font-semibold text-[#1C1917] transition hover:border-[#0F766E] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:hover:border-[#14B8A6]"
              >
                <Download className="h-4 w-4 text-[#0F766E] dark:text-[#14B8A6]" />
                <span>Export Audit</span>
              </button>
            </div>
          </div>

          <div className="space-y-1 border-t border-[#D4CBBF] pt-4 dark:border-[#28344B]">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setHelpOpen(true);
              }}
              className="flex w-full items-center gap-3 rounded-lg py-2 pl-4 text-[14px] font-medium text-[#57534E] transition hover:bg-[#E2DBD0] hover:text-[#1C1917] dark:text-[#94A3B8] dark:hover:bg-[#1F293D] dark:hover:text-[#F3F6FC]"
            >
              <HelpCircle className="h-4 w-4" />
              <span>Help Center</span>
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1 space-y-6 p-4 pb-20 md:p-8 lg:pb-12">
          {error && (
            <div className="flex items-center justify-between rounded-xl border border-[#E11D48]/35 bg-[#E11D48]/10 px-4 py-3 text-sm font-medium text-[#E11D48] dark:border-[#F43F5E]/40 dark:bg-[#F43F5E]/10 dark:text-[#F43F5E]">
              <span>{error}</span>
              <button type="button" onClick={() => setError('')} className="ml-4 text-xs underline">
                Dismiss
              </button>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default function TeacherLayout() {
  return (
    <TeacherProvider>
      <TeacherShell />
    </TeacherProvider>
  );
}
