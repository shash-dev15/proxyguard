import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, RotateCcw, Search, Smartphone } from 'lucide-react';
import { useTeacher } from '../../context/TeacherContext';

const FILTERS = ['All', 'Safe ≥85%', 'Borderline 75–84.9%', 'Critical <75%', 'Present', 'Absent'];

export default function RosterPage() {
  const [searchParams] = useSearchParams();
  const {
    sessions,
    managedSession,
    roster,
    manualOverrideKeys,
    analytics,
    searchQuery,
    loadRoster,
    toggleOverride,
    resetStudentDevice,
    exportOfficialRegisterCsv,
  } = useTeacher();

  const [filterPill, setFilterPill] = useState('All');
  const [localSearch, setLocalSearch] = useState('');
  const [resettingId, setResettingId] = useState(null);

  const paramSessionId = searchParams.get('sessionId');
  useEffect(() => {
    if (paramSessionId && (!managedSession || managedSession._id !== paramSessionId)) {
      loadRoster(paramSessionId);
    }
  }, [paramSessionId, managedSession, loadRoster]);

  const studentStats = analytics?.studentStats || [];
  const rosterStatusMap = new Map(roster.map((r) => [String(r.studentId), r.status]));
  const effectiveSearch = (localSearch || searchQuery).trim().toLowerCase();

  const filtered = studentStats.filter((st) => {
    const isPresent = rosterStatusMap.get(String(st._id)) === 'present';
    if (filterPill === 'Safe ≥85%' && st.percentage < 85) return false;
    if (filterPill === 'Borderline 75–84.9%' && (st.percentage < 75 || st.percentage >= 85)) return false;
    if (filterPill === 'Critical <75%' && st.percentage >= 75) return false;
    if (filterPill === 'Present' && !isPresent) return false;
    if (filterPill === 'Absent' && isPresent) return false;
    if (!effectiveSearch) return true;
    return st.name.toLowerCase().includes(effectiveSearch) || st.usn.toLowerCase().includes(effectiveSearch);
  });

  const subjectKeys = Object.keys(studentStats[0]?.subjectBreakdown || {});

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-['Outfit'] text-[28px] leading-[1.2] font-bold tracking-[-0.025em] text-[#1C1917] dark:text-[#F3F6FC]">
            Student Roster &amp; Official Register
          </h1>
          <p className="mt-1 font-['DM_Sans'] text-[14px] leading-[1.5] text-[#57534E] dark:text-[#94A3B8]">
            Inspect session check-ins, device binding, and apply manual Present/Absent overrides.
          </p>
        </div>

        <button
          type="button"
          onClick={exportOfficialRegisterCsv}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2 font-['DM_Sans'] text-[13px] font-semibold text-white transition hover:bg-[#115E59] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
        >
          <Download className="h-4 w-4" />
          Export Official Register CSV
        </button>
      </div>

      {/* Controls Bar */}
      <section className="arctic-card space-y-4 rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-5 dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
              Session:
            </label>
            <select
              value={managedSession?._id || ''}
              onChange={(e) => loadRoster(e.target.value)}
              className="rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['DM_Sans'] text-[13px] font-semibold text-[#1C1917] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC]"
            >
              {sessions.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.subjectCode} — {new Date(s.startTime).toLocaleDateString()} (
                  {s.isActive ? 'Live' : 'Ended'})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 dark:border-[#28344B] dark:bg-[#1F293D]">
            <Search className="mr-2 h-4 w-4 text-[#57534E] dark:text-[#94A3B8]" />
            <input
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search Name or USN..."
              className="w-56 bg-transparent font-['DM_Sans'] text-[14px] text-[#1C1917] placeholder-[#57534E]/70 focus:outline-none dark:text-[#F3F6FC] dark:placeholder-[#94A3B8]/70"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilterPill(f)}
                className={`rounded-full px-3 py-1 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] transition ${
                  filterPill === f
                    ? 'bg-[#0F766E] text-white dark:bg-[#14B8A6]'
                    : 'bg-[#E2DBD0] text-[#57534E] hover:text-[#1C1917] dark:bg-[#1F293D] dark:text-[#94A3B8] dark:hover:text-[#F3F6FC]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <span className="rounded-full bg-[#0F766E]/10 px-3 py-1 font-['JetBrains_Mono'] text-xs font-semibold tabular-nums text-[#0F766E] dark:bg-[#14B8A6]/15 dark:text-[#14B8A6]">
            Showing {filtered.length} {filtered.length === 1 ? 'student' : 'students'}
          </span>
        </div>
      </section>

      {/* Roster Table */}
      <section className="arctic-card overflow-hidden rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="max-h-[65vh] overflow-auto">
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-10">
              <tr className="border-b border-[#D4CBBF] bg-[#E2DBD0] dark:border-[#28344B] dark:bg-[#1F293D]">
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Student
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  USN
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Subjects %
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Overall %
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Status
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Device
                </th>
                <th className="px-6 py-3 text-right font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Present / Absent
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4CBBF] dark:divide-[#28344B]">
              {filtered.map((st) => {
                const isPresent = rosterStatusMap.get(String(st._id)) === 'present';
                const isOverridden =
                  managedSession && manualOverrideKeys.has(`${managedSession._id}:${st._id}`);
                const initials = st.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();

                const tierBadge =
                  st.percentage < 75
                    ? {
                        label: 'Critical <75%',
                        cls: 'bg-[#E11D48]/15 text-[#E11D48] dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]',
                      }
                    : st.percentage < 85
                    ? {
                        label: 'Borderline',
                        cls: 'bg-[#D97706]/15 text-[#D97706] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B]',
                      }
                    : {
                        label: 'Safe ≥85%',
                        cls: 'bg-[#059669]/15 text-[#059669] dark:bg-[#10B981]/15 dark:text-[#10B981]',
                      };

                return (
                  <tr key={st._id} className="hover:bg-[#E2DBD0]/60 dark:hover:bg-[#1F293D]/60">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0F766E]/15 font-['JetBrains_Mono'] text-xs font-bold text-[#0F766E] dark:bg-[#14B8A6]/20 dark:text-[#14B8A6]">
                          {initials}
                        </div>
                        <div>
                          <p className="font-['DM_Sans'] text-[14px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                            {st.name}
                          </p>
                          <p className="font-['JetBrains_Mono'] text-xs tabular-nums text-[#57534E] dark:text-[#94A3B8]">
                            {st.attendedClasses}/{st.totalClasses} total
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 font-['JetBrains_Mono'] text-xs tabular-nums text-[#57534E] dark:text-[#94A3B8]">
                      #{st.usn}
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex flex-wrap gap-1.5 font-['JetBrains_Mono'] text-[11px] tabular-nums">
                        {subjectKeys.map((code) => (
                          <span
                            key={code}
                            className="rounded border border-[#D4CBBF] bg-[#E2DBD0] px-1.5 py-0.5 dark:border-[#28344B] dark:bg-[#1F293D]"
                          >
                            {code}: {st.subjectBreakdown?.[code] ?? 0}%
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-3.5 font-['JetBrains_Mono'] text-sm font-bold tabular-nums">
                      {st.percentage}%
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] ${tierBadge.cls}`}
                      >
                        {tierBadge.label}
                      </span>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] ${
                            st.deviceBound
                              ? 'bg-[#059669]/15 text-[#059669] dark:bg-[#10B981]/15 dark:text-[#10B981]'
                              : 'bg-[#E2DBD0] text-[#57534E] dark:bg-[#1F293D] dark:text-[#94A3B8]'
                          }`}
                        >
                          <Smartphone className="h-3 w-3" />
                          {st.deviceBound ? 'Bound' : 'Unbound'}
                        </span>
                        {st.deviceBound && (
                          <button
                            type="button"
                            disabled={resettingId === st._id}
                            onClick={async () => {
                              setResettingId(st._id);
                              await resetStudentDevice(st._id);
                              setResettingId(null);
                            }}
                            title="Unbind student's registered device"
                            className="inline-flex items-center gap-1 rounded-md border border-[#D4CBBF] bg-[#E2DBD0] px-2 py-0.5 font-['DM_Sans'] text-[11px] font-semibold text-[#57534E] transition hover:border-[#E11D48] hover:text-[#E11D48] disabled:opacity-50 dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#94A3B8] dark:hover:border-[#F43F5E] dark:hover:text-[#F43F5E]"
                          >
                            <RotateCcw className="h-3 w-3" />
                            {resettingId === st._id ? 'Resetting...' : 'Reset Device'}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {isOverridden && (
                          <span className="rounded bg-[#D97706]/15 px-2 py-0.5 font-['JetBrains_Mono'] text-[10px] font-semibold text-[#D97706] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B]">
                            Manual Override
                          </span>
                        )}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isPresent}
                          disabled={!managedSession}
                          onClick={() =>
                            managedSession &&
                            toggleOverride(
                              managedSession._id,
                              st._id,
                              isPresent ? 'absent' : 'present'
                            )
                          }
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
                            isPresent
                              ? 'bg-[#0F766E] dark:bg-[#14B8A6]'
                              : 'bg-slate-300 dark:bg-[#28344B]'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                              isPresent ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
