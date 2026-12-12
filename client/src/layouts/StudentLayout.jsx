import { NavLink, Outlet } from 'react-router-dom';
import { BarChart3, BookOpen, Fingerprint, User as UserIcon } from 'lucide-react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { StudentProvider, useStudent } from '../context/StudentContext';

const TABS = [
  { to: '/student/checkin', label: 'Check-In', Icon: Fingerprint },
  { to: '/student/history', label: 'Courses', Icon: BookOpen },
  { to: '/student/analytics', label: 'Analytics', Icon: BarChart3 },
  { to: '/student/profile', label: 'Profile', Icon: UserIcon },
];

function StudentShell() {
  const { user } = useAuth();
  const { activeSessions } = useStudent();

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#EAE5DC] pb-24 font-['DM_Sans'] text-[14px] leading-[1.5] text-[#1C1917] antialiased dark:bg-[#0F141F] dark:text-[#F3F6FC]">
      <Navbar />

      <div className="mx-auto w-full max-w-2xl space-y-6 px-3.5 pt-5 sm:px-4 sm:pt-6">
        <header className="flex items-start justify-between gap-2">
          <div>
            <p className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
              ProxyGuard • Fall 2026
            </p>
            <h1 className="mt-1 font-['Outfit'] text-[28px] leading-[1.2] font-bold tracking-[-0.025em] text-[#1C1917] dark:text-[#F3F6FC]">
              {new Date().getHours() < 12
                ? 'Good morning'
                : new Date().getHours() < 17
                ? 'Good afternoon'
                : 'Good evening'}
              , {user?.name?.split(' ')[0] || 'Student'}
            </h1>
            <p className="mt-1 font-['JetBrains_Mono'] text-xs tabular-nums text-[#57534E] dark:text-[#94A3B8]">
              ID: {user?.usn || 'STUDENT'} • Sem {user?.semester || '-'} • {user?.department || 'CSE'}
            </p>
          </div>

          <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#059669]/30 bg-[#059669]/15 px-3 py-1.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#059669] dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#10B981]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#059669] dark:bg-[#10B981]" />
            <span className="whitespace-nowrap">
              {activeSessions.length > 0
                ? `Within ${activeSessions[0].classroomId?.allowedRadiusMeters || 150}m • ${
                    activeSessions[0].classroomId?.roomNumber
                  }`
                : 'Geofence Standby'}
            </span>
          </div>
        </header>

        {/* Desktop Tab Pills */}
        <nav className="hidden items-center gap-2 rounded-xl border border-[#D4CBBF] bg-[#F7F4EE] p-1.5 dark:border-[#28344B] dark:bg-[#161E2E] lg:flex">
          {TABS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-[#0F766E] text-white dark:bg-[#14B8A6]'
                    : 'text-[#57534E] hover:bg-[#E2DBD0] hover:text-[#1C1917] dark:text-[#94A3B8] dark:hover:bg-[#1F293D] dark:hover:text-[#F3F6FC]'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <Outlet />
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 z-50 grid w-full grid-cols-4 border-t border-[#D4CBBF] bg-[#F7F4EE]/95 px-1 py-1.5 shadow-lg backdrop-blur-md dark:border-[#28344B] dark:bg-[#161E2E]/95 lg:hidden">
        {TABS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex min-w-0 flex-col items-center justify-center rounded-xl px-1 py-1 transition ${
                isActive
                  ? 'bg-[#0F766E]/15 text-[#0F766E] dark:bg-[#14B8A6]/20 dark:text-[#14B8A6]'
                  : 'text-[#57534E] dark:text-[#94A3B8]'
              }`
            }
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span className="mt-0.5 truncate text-[11px] font-semibold">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default function StudentLayout() {
  return (
    <StudentProvider>
      <StudentShell />
    </StudentProvider>
  );
}
