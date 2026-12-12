import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Download, Eye, LayoutDashboard } from 'lucide-react';
import api from '../../utils/api';
import { exportRowsToCsv, useTeacher } from '../../context/TeacherContext';

export default function SessionsPage() {
  const navigate = useNavigate();
  const { historySessions, subjects, analytics, loadSessionIntoDashboard } = useTeacher();
  const totalStudents = analytics?.totalStudents || 0;
  const [subjectFilter, setSubjectFilter] = useState('ALL');

  const subjectOptions = useMemo(() => {
    const map = new Map();
    for (const s of subjects || []) {
      map.set(s.subjectCode, s.subjectName);
    }
    for (const sess of historySessions || []) {
      if (sess.subjectCode && !map.has(sess.subjectCode)) {
        map.set(sess.subjectCode, sess.subjectName || sess.subjectCode);
      }
    }
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [subjects, historySessions]);

  const filteredSessions = useMemo(() => {
    if (subjectFilter === 'ALL') return historySessions;
    return historySessions.filter((s) => s.subjectCode === subjectFilter);
  }, [historySessions, subjectFilter]);

  const handleExportSessionCsv = async (session) => {
    const { data } = await api.get(`/sessions/${session._id}`);
    const headers = ['Subject', 'Room', 'USN', 'Student Name', 'Status', 'Method'];
    const rows = (data.roster || []).map((r) => [
      session.subjectCode,
      session.classroomId?.roomNumber || '-',
      r.usn,
      r.name,
      r.status,
      r.verificationMethod || 'manual/none',
    ]);
    exportRowsToCsv(headers, rows, `session-${session.subjectCode}-${session._id.slice(-4)}.csv`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-['Outfit'] text-[28px] leading-[1.2] font-bold tracking-[-0.025em] text-[#1C1917] dark:text-[#F3F6FC]">
            Session History &amp; Lecture Logs
          </h1>
          <p className="mt-1 font-['DM_Sans'] text-[14px] leading-[1.5] text-[#57534E] dark:text-[#94A3B8]">
            Review past and active lecture sessions, inspect individual rosters, or export session logs.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[#D4CBBF] bg-[#F7F4EE] px-3 py-2 dark:border-[#28344B] dark:bg-[#161E2E]">
          <BookOpen className="h-4 w-4 text-[#0F766E] dark:text-[#14B8A6]" />
          <select
            aria-label="Filter sessions by subject"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="cursor-pointer bg-transparent font-['DM_Sans'] text-[13px] font-semibold text-[#1C1917] focus:outline-none dark:text-[#F3F6FC]"
          >
            <option value="ALL" className="bg-[#F7F4EE] text-[#1C1917] dark:bg-[#161E2E] dark:text-[#F3F6FC]">
              All Subjects ({historySessions.length})
            </option>
            {subjectOptions.map((opt) => (
              <option
                key={opt.code}
                value={opt.code}
                className="bg-[#F7F4EE] text-[#1C1917] dark:bg-[#161E2E] dark:text-[#F3F6FC]"
              >
                {opt.code} • {opt.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <section className="arctic-card overflow-hidden rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#D4CBBF] bg-[#E2DBD0] dark:border-[#28344B] dark:bg-[#1F293D]">
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Subject
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Room
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Timing
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Date
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Present / Total
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Proxy Alerts
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Status
                </th>
                <th className="px-6 py-3 text-right font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4CBBF] dark:divide-[#28344B]">
              {filteredSessions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-sm text-[#57534E] dark:text-[#94A3B8]">
                    No sessions found for the selected subject.
                  </td>
                </tr>
              ) : (
                filteredSessions.map((s) => (
                <tr key={s._id} className="hover:bg-[#E2DBD0]/60 dark:hover:bg-[#1F293D]/60">
                  <td className="px-6 py-3.5">
                    <span className="font-['JetBrains_Mono'] text-xs font-bold text-[#0F766E] dark:text-[#14B8A6]">
                      {s.subjectCode}
                    </span>
                    <p className="font-['DM_Sans'] text-[14px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                      {s.subjectName}
                    </p>
                  </td>
                  <td className="px-6 py-3.5 font-['JetBrains_Mono'] text-xs">
                    {s.classroomId?.roomNumber || '-'}
                  </td>
                  <td className="px-6 py-3.5 font-['JetBrains_Mono'] text-xs text-[#57534E] dark:text-[#94A3B8]">
                    {s.timeSlot || '—'}
                  </td>
                  <td className="px-6 py-3.5 font-['JetBrains_Mono'] text-xs tabular-nums text-[#57534E] dark:text-[#94A3B8]">
                    {new Date(s.startTime).toLocaleString()}
                  </td>
                  <td className="px-6 py-3.5 font-['JetBrains_Mono'] text-sm font-bold tabular-nums">
                    {s.presentCount ?? 0} / {totalStudents}
                  </td>
                  <td className="px-6 py-3.5 font-['JetBrains_Mono'] text-sm font-bold tabular-nums text-[#E11D48] dark:text-[#F43F5E]">
                    {s.proxyCount ?? 0}
                  </td>
                  <td className="px-6 py-3.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] ${
                        s.isActive
                          ? 'bg-[#059669]/15 text-[#059669] dark:bg-[#10B981]/15 dark:text-[#10B981]'
                          : 'bg-[#E2DBD0] text-[#57534E] dark:bg-[#1F293D] dark:text-[#94A3B8]'
                      }`}
                    >
                      {s.isActive ? 'Active' : 'Completed'}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await loadSessionIntoDashboard(s._id);
                          navigate('/teacher/dashboard');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-2.5 py-1.5 font-['DM_Sans'] text-[12px] font-semibold text-[#0F766E] hover:border-[#0F766E] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#14B8A6] dark:hover:border-[#14B8A6]"
                      >
                        <LayoutDashboard className="h-3.5 w-3.5" />
                        Show in Dashboard
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/teacher/roster?sessionId=${s._id}`)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-2.5 py-1.5 font-['DM_Sans'] text-[12px] font-semibold text-[#1C1917] hover:border-[#0F766E] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:hover:border-[#14B8A6]"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                        Inspect in Roster
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportSessionCsv(s)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-2.5 py-1.5 font-['DM_Sans'] text-[12px] font-semibold text-[#059669] hover:border-[#059669] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#10B981]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        CSV
                      </button>
                    </div>
                  </td>
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
