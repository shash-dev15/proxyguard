import { CheckCircle2, LogOut, Moon, ShieldAlert, Smartphone, Sun, User as UserIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useStudent } from '../../context/StudentContext';

export default function StudentProfilePage() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { devOptionsBlocked } = useStudent();

  return (
    <div className="space-y-5">
      <section className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0F766E]/15 text-[#0F766E] dark:bg-[#14B8A6]/15 dark:text-[#14B8A6]">
            <UserIcon className="h-7 w-7" />
          </div>
          <div>
            <h2 className="font-['Outfit'] text-[20px] font-bold text-[#1C1917] dark:text-[#F3F6FC]">
              {user?.name || 'Student'}
            </h2>
            <p className="font-['JetBrains_Mono'] text-xs text-[#57534E] dark:text-[#94A3B8]">
              {user?.email}
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] p-4 text-xs dark:border-[#28344B] dark:bg-[#1F293D]">
          <div>
            <p className="text-[11px] font-semibold uppercase text-[#57534E] dark:text-[#94A3B8]">USN</p>
            <p className="mt-0.5 font-['JetBrains_Mono'] font-bold text-[#1C1917] dark:text-[#F3F6FC]">
              {user?.usn || 'N/A'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase text-[#57534E] dark:text-[#94A3B8]">
              Department &amp; Sem
            </p>
            <p className="mt-0.5 font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
              {user?.department || 'CSE'} • Sem {user?.semester || '-'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase text-[#57534E] dark:text-[#94A3B8]">
              Biometric Profile
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 font-semibold text-[#059669] dark:text-[#10B981]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {user?.biometricEnrolled || user?.hasFaceSetup ? '5-Pose Enrolled' : 'Incomplete'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase text-[#57534E] dark:text-[#94A3B8]">
              Device Lock
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 font-semibold text-[#0F766E] dark:text-[#14B8A6]">
              <Smartphone className="h-3.5 w-3.5" />
              {user?.deviceId ? 'Hardware Bound' : 'Pending Check-In'}
            </p>
          </div>
        </div>

        {devOptionsBlocked && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#E11D48]/40 bg-[#E11D48]/10 px-3.5 py-2.5 text-xs font-semibold text-[#E11D48] dark:border-[#F43F5E]/40 dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            Developer Options is ON — turn it OFF in phone Settings before checking in.
          </div>
        )}
      </section>

      <section className="arctic-card flex items-center justify-between rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-4 dark:border-[#28344B] dark:bg-[#161E2E]">
        <div>
          <p className="font-['Outfit'] text-[15px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
            Appearance
          </p>
          <p className="text-xs text-[#57534E] dark:text-[#94A3B8]">
            {isDark ? 'Deep Slate & Teal (Dark)' : 'Warm Sand & Forest Teal (Light)'}
          </p>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-2 rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] px-3.5 py-2 text-xs font-semibold text-[#1C1917] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC]"
        >
          {isDark ? <Sun className="h-4 w-4 text-[#F59E0B]" /> : <Moon className="h-4 w-4 text-[#0F766E]" />}
          Switch Theme
        </button>
      </section>

      <button
        type="button"
        onClick={logout}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#E11D48]/40 bg-[#E11D48]/10 py-3 text-sm font-semibold text-[#E11D48] transition hover:bg-[#E11D48]/20 dark:border-[#F43F5E]/40 dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]"
      >
        <LogOut className="h-4 w-4" />
        Sign Out
      </button>
    </div>
  );
}
