import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Loader2, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getDeviceIdentity } from '../utils/deviceIdentity';
import LiveEnrollmentCapture from '../components/LiveEnrollmentCapture';

const ATRIA_EMAIL_REGEX = /^[a-z0-9._%+-]+@atria\.edu(\.in)?$/i;

export default function Register() {
  const { register } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
    usn: '',
    department: 'CSE',
    semester: 5,
  });
  const [faceDescriptors, setFaceDescriptors] = useState([]);
  const [livenessVerified, setLivenessVerified] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === 'usn' ? value.toUpperCase() : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!ATRIA_EMAIL_REGEX.test(form.email.trim())) {
      setError('Only official @atria.edu college email IDs are allowed.');
      return;
    }

    if (form.role === 'student' && (faceDescriptors.length !== 5 || !livenessVerified)) {
      setError('Please complete all 5 live blink-verified camera poses before registering.');
      return;
    }

    setSubmitting(true);
    try {
      const deviceId = await getDeviceIdentity();
      const payload = {
        ...form,
        email: form.email.trim().toLowerCase(),
        semester: form.role === 'student' ? Number(form.semester) : undefined,
        usn: form.role === 'student' ? form.usn.trim().toUpperCase() : undefined,
        faceDescriptors: form.role === 'student' ? faceDescriptors : [],
        livenessVerified: form.role === 'student' ? livenessVerified : undefined,
        deviceId,
      };
      const user = await register(payload);
      navigate(user.role === 'teacher' ? '/teacher/dashboard' : '/student/checkin', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#EAE5DC] px-4 py-10 dark:bg-[#0F141F]">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle Theme"
        className="arctic-card absolute right-6 top-6 flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4CBBF] bg-[#F7F4EE] text-[#1C1917] dark:border-[#28344B] dark:bg-[#161E2E] dark:text-[#F3F6FC]"
      >
        {isDark ? <Sun className="h-4 w-4 text-[#F59E0B]" /> : <Moon className="h-4 w-4 text-[#0F766E]" />}
      </button>

      <div className="arctic-card w-full max-w-2xl rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-8 dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#0F766E]/30 bg-[#0F766E]/10 dark:border-[#14B8A6]/30 dark:bg-[#14B8A6]/15">
            <ShieldCheck className="h-6 w-6 text-[#0F766E] dark:text-[#14B8A6]" />
          </div>
          <div>
            <h1 className="font-['Outfit'] text-[24px] leading-[1.2] font-bold tracking-[-0.02em] text-[#1C1917] dark:text-[#F3F6FC]">
              Create ProxyGuard Account
            </h1>
            <p className="font-['DM_Sans'] text-[13px] text-[#57534E] dark:text-[#94A3B8]">
              Register as a student (with blink-verified face setup) or teacher
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-[#E11D48]/40 bg-[#E11D48]/10 px-4 py-2.5 text-sm text-[#E11D48] dark:border-[#F43F5E]/40 dark:bg-[#F43F5E]/10 dark:text-[#F43F5E]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {['student', 'teacher'].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, role: r }))}
                className={`rounded-lg border py-2.5 font-['DM_Sans'] text-[14px] font-semibold capitalize transition ${
                  form.role === r
                    ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-[#14B8A6] dark:bg-[#14B8A6]/15 dark:text-[#14B8A6]'
                    : 'border-[#D4CBBF] bg-[#E2DBD0] text-[#57534E] hover:text-[#1C1917] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#94A3B8] dark:hover:text-[#F3F6FC]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                Full Name
              </label>
              <input
                name="name"
                required
                value={form.name}
                onChange={handleChange}
                placeholder="Aarav Nair"
                className="w-full rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['DM_Sans'] text-[14px] text-[#1C1917] focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:focus:border-[#14B8A6]"
              />
            </div>
            <div>
              <label className="mb-1 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                Email
              </label>
              <input
                name="email"
                type="email"
                required
                value={form.email}
                onChange={handleChange}
                placeholder="aarav@atria.edu"
                className="w-full rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['DM_Sans'] text-[14px] text-[#1C1917] focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:focus:border-[#14B8A6]"
              />
              <p className="mt-1 font-['DM_Sans'] text-[11.5px] text-[#57534E] dark:text-[#94A3B8]">
                Official @atria.edu email required — personal emails blocked
              </p>
            </div>
            <div>
              <label className="mb-1 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                Password
              </label>
              <input
                name="password"
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={handleChange}
                placeholder="Min 6 characters"
                className="w-full rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['DM_Sans'] text-[14px] text-[#1C1917] focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:focus:border-[#14B8A6]"
              />
            </div>
            <div>
              <label className="mb-1 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                Department
              </label>
              <input
                name="department"
                required
                value={form.department}
                onChange={handleChange}
                placeholder="CSE"
                className="w-full rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['DM_Sans'] text-[14px] text-[#1C1917] focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:focus:border-[#14B8A6]"
              />
            </div>
          </div>

          {form.role === 'student' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                    USN / Roll Number
                  </label>
                  <input
                    name="usn"
                    required
                    value={form.usn}
                    onChange={handleChange}
                    placeholder="1AT23CS001"
                    className="w-full rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['JetBrains_Mono'] text-[14px] uppercase tabular-nums text-[#1C1917] focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:focus:border-[#14B8A6]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                    Semester
                  </label>
                  <select
                    name="semester"
                    value={form.semester}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['DM_Sans'] text-[14px] text-[#1C1917] focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:focus:border-[#14B8A6]"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <LiveEnrollmentCapture
                onEnrollmentChange={({ descriptors, livenessVerified: verified }) => {
                  setFaceDescriptors(descriptors);
                  setLivenessVerified(verified);
                }}
              />
            </>
          )}

          <button
            type="submit"
            disabled={submitting || (form.role === 'student' && (faceDescriptors.length !== 5 || !livenessVerified))}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 font-['DM_Sans'] text-[14px] font-semibold text-white transition hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Complete Registration
          </button>
        </form>

        <p className="mt-5 text-center font-['DM_Sans'] text-[14px] text-[#57534E] dark:text-[#94A3B8]">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#0F766E] hover:underline dark:text-[#14B8A6]">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
