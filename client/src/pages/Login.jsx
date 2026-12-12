import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Loader2, Sun, Moon } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getDeviceIdentity } from '../utils/deviceIdentity';

export default function Login() {
  const { login, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const deviceId = await getDeviceIdentity();
      const user = await login(email, password, deviceId);
      if (Capacitor.isNativePlatform() && user.role === 'teacher') {
        logout();
        setError('ProxyGuard Student APK is for students only. Please use the web dashboard for faculty access.');
        return;
      }
      navigate(user.role === 'teacher' ? '/teacher/dashboard' : '/student/checkin', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#EAE5DC] px-4 dark:bg-[#0F141F]">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle Theme"
        className="arctic-card absolute right-6 top-6 flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4CBBF] bg-[#F7F4EE] text-[#1C1917] dark:border-[#28344B] dark:bg-[#161E2E] dark:text-[#F3F6FC]"
      >
        {isDark ? <Sun className="h-4 w-4 text-[#F59E0B]" /> : <Moon className="h-4 w-4 text-[#0F766E]" />}
      </button>

      <div className="arctic-card w-full max-w-md rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-8 dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[#0F766E]/30 bg-[#0F766E]/10 dark:border-[#14B8A6]/30 dark:bg-[#14B8A6]/15">
            <ShieldCheck className="h-7 w-7 text-[#0F766E] dark:text-[#14B8A6]" />
          </div>
          <h1 className="font-['Outfit'] text-[28px] leading-[1.2] font-bold tracking-[-0.025em] text-[#1C1917] dark:text-[#F3F6FC]">
            ProxyGuard
          </h1>
          <p className="mt-1 font-['DM_Sans'] text-[14px] text-[#57534E] dark:text-[#94A3B8]">
            Anti-Proxy Smart Attendance &amp; Shortage Analytics
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-[#E11D48]/35 bg-[#E11D48]/10 px-4 py-2.5 text-sm text-[#E11D48] dark:border-[#F43F5E]/40 dark:bg-[#F43F5E]/10 dark:text-[#F43F5E]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@atria.edu"
              className="w-full rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3.5 py-2.5 font-['DM_Sans'] text-[14px] text-[#1C1917] placeholder-[#57534E]/60 focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:placeholder-[#94A3B8]/60 dark:focus:border-[#14B8A6]"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3.5 py-2.5 font-['DM_Sans'] text-[14px] text-[#1C1917] placeholder-[#57534E]/60 focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:placeholder-[#94A3B8]/60 dark:focus:border-[#14B8A6]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 font-['DM_Sans'] text-[14px] font-semibold text-white transition hover:bg-[#115E59] disabled:opacity-50 dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign In
          </button>
        </form>

        <p className="mt-6 text-center font-['DM_Sans'] text-[14px] text-[#57534E] dark:text-[#94A3B8]">
          New to ProxyGuard?{' '}
          <Link to="/register" className="font-semibold text-[#0F766E] hover:underline dark:text-[#14B8A6]">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
