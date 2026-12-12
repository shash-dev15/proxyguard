import { ShieldCheck, LogOut, User, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 border-b border-[#D4CBBF] bg-[#F7F4EE]/95 backdrop-blur dark:border-[#28344B] dark:bg-[#161E2E]/95">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#0F766E]/25 bg-[#0F766E]/10 dark:border-[#14B8A6]/30 dark:bg-[#14B8A6]/15">
            <ShieldCheck className="h-5 w-5 text-[#0F766E] dark:text-[#14B8A6]" />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-['Outfit'] text-[18px] font-bold tracking-[-0.02em] text-[#1C1917] dark:text-[#F3F6FC]">
              ProxyGuard
            </span>
            {user && (
              <span className="hidden rounded-full border border-[#D4CBBF] bg-[#E2DBD0] px-2.5 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0F766E] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#14B8A6] sm:inline-block">
                {user.role}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Light/Dark Theme"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] text-[#1C1917] transition hover:border-[#0F766E] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:hover:border-[#14B8A6]"
          >
            {isDark ? <Sun className="h-4 w-4 text-[#F59E0B]" /> : <Moon className="h-4 w-4 text-[#0F766E]" />}
          </button>

          {user && (
            <>
              <div className="hidden text-right sm:block">
                <p className="font-['DM_Sans'] text-[14px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                  {user.name}
                </p>
                <p className="font-['JetBrains_Mono'] text-xs tabular-nums text-[#57534E] dark:text-[#94A3B8]">
                  {user.role === 'student'
                    ? `${user.usn || 'STUDENT'} • SEM ${user.semester || '-'}`
                    : user.department || 'FACULTY'}
                </p>
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D4CBBF] bg-[#E2DBD0] text-[#1C1917] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#94A3B8] sm:hidden">
                <User className="h-4 w-4" />
              </div>
              <button
                onClick={logout}
                className="flex items-center gap-1.5 rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-1.5 font-['DM_Sans'] text-[12px] font-semibold text-[#1C1917] transition hover:border-[#E11D48]/50 hover:text-[#E11D48] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:hover:border-[#F43F5E]/60 dark:hover:text-[#F43F5E]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
