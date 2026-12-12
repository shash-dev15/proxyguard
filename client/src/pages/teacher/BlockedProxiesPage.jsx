import { useEffect, useState } from 'react';
import { Download, EyeOff, MapPin, MonitorX, Search, ShieldAlert, Smartphone } from 'lucide-react';
import api from '../../utils/api';
import { exportRowsToCsv, getProxyVector, useTeacher } from '../../context/TeacherContext';

const VECTORS = ['All', 'GPS Spoof', 'Expired/Replay QR', 'Device Mismatch', 'Liveness Failed'];

export default function BlockedProxiesPage() {
  const { activeSession, proxyLogs, savedSubject, savedClassroom, isContextSaved, searchQuery } = useTeacher();
  const [contextLogs, setContextLogs] = useState([]);
  const [vectorFilter, setVectorFilter] = useState('All');
  const [localSearch, setLocalSearch] = useState('');

  useEffect(() => {
    if (!isContextSaved || !savedSubject?.subjectCode || !savedClassroom?._id) {
      setContextLogs([]);
      return;
    }
    api
      .get(
        `/proxy-logs?subjectCode=${encodeURIComponent(savedSubject.subjectCode)}&classroomId=${encodeURIComponent(savedClassroom._id)}`
      )
      .then((res) => setContextLogs(res.data.proxyLogs || []))
      .catch(() => setContextLogs([]));
  }, [isContextSaved, savedSubject?.subjectCode, savedClassroom?._id, proxyLogs.length]);

  const effectiveLogs = activeSession ? proxyLogs : contextLogs;
  const effectiveSearch = (localSearch || searchQuery).trim().toLowerCase();

  const counts = {
    'GPS Spoof': 0,
    'Expired/Replay QR': 0,
    'Device Mismatch': 0,
    'Liveness Failed': 0,
  };
  for (const log of effectiveLogs) {
    const v = getProxyVector(log.reason);
    counts[v] = (counts[v] || 0) + 1;
  }

  const filtered = effectiveLogs.filter((log) => {
    const vec = getProxyVector(log.reason);
    if (vectorFilter !== 'All' && vec !== vectorFilter) return false;
    if (!effectiveSearch) return true;
    return (
      (log.studentName || '').toLowerCase().includes(effectiveSearch) ||
      (log.usn || '').toLowerCase().includes(effectiveSearch) ||
      (log.reason || '').toLowerCase().includes(effectiveSearch)
    );
  });

  const handleDownloadAudit = () => {
    const headers = ['Timestamp', 'Student Name', 'USN', 'Classroom', 'Attack Vector', 'Telemetry Reason'];
    const rows = filtered.map((l) => [
      new Date(l.attemptedAt || Date.now()).toISOString(),
      l.studentName,
      l.usn,
      l.sessionId?.classroomId?.roomNumber || 'Room 304',
      getProxyVector(l.reason),
      l.reason,
    ]);
    exportRowsToCsv(headers, rows, 'proxyguard-blocked-proxies-audit.csv');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-['Outfit'] text-[28px] leading-[1.2] font-bold tracking-[-0.025em] text-[#1C1917] dark:text-[#F3F6FC]">
            Blocked Proxies Forensics
          </h1>
          <p className="mt-1 font-['DM_Sans'] text-[14px] leading-[1.5] text-[#57534E] dark:text-[#94A3B8]">
            Real-time anomaly audit across GPS, QR token age, FingerprintJS, and Blink Liveness.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadAudit}
          className="inline-flex items-center gap-2 rounded-lg bg-[#E11D48] px-4 py-2 font-['DM_Sans'] text-[13px] font-semibold text-white transition hover:bg-rose-700 dark:bg-[#F43F5E]"
        >
          <Download className="h-4 w-4" />
          Download Incident Audit CSV
        </button>
      </div>

      {/* Attack Vector Breakdown KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'GPS Spoof',
            count: counts['GPS Spoof'],
            Icon: MapPin,
            cls: 'text-[#E11D48] bg-[#E11D48]/15 dark:text-[#F43F5E] dark:bg-[#F43F5E]/15',
          },
          {
            label: 'Expired/Replay QR',
            count: counts['Expired/Replay QR'],
            Icon: MonitorX,
            cls: 'text-[#E11D48] bg-[#E11D48]/15 dark:text-[#F43F5E] dark:bg-[#F43F5E]/15',
          },
          {
            label: 'Device Mismatch',
            count: counts['Device Mismatch'],
            Icon: Smartphone,
            cls: 'text-[#D97706] bg-[#D97706]/15 dark:text-[#F59E0B] dark:bg-[#F59E0B]/15',
          },
          {
            label: 'Liveness Failed',
            count: counts['Liveness Failed'],
            Icon: EyeOff,
            cls: 'text-[#E11D48] bg-[#E11D48]/15 dark:text-[#F43F5E] dark:bg-[#F43F5E]/15',
          },
        ].map(({ label, count, Icon, cls }) => (
          <div
            key={label}
            className="arctic-card flex flex-col justify-between gap-3 rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-5 dark:border-[#28344B] dark:bg-[#161E2E]"
          >
            <div className="flex items-center justify-between">
              <span className="font-['DM_Sans'] text-[13px] font-medium text-[#57534E] dark:text-[#94A3B8]">
                {label}
              </span>
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${cls}`}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <span className="font-['Outfit'] text-[32px] leading-[1.1] font-bold tracking-[-0.02em] tabular-nums text-[#1C1917] dark:text-[#F3F6FC]">
              {count}
            </span>
          </div>
        ))}
      </section>

      {/* Forensic Incident Table */}
      <section className="arctic-card overflow-hidden rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D4CBBF] p-6 dark:border-[#28344B]">
          <div className="flex flex-wrap gap-2">
            {VECTORS.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVectorFilter(v)}
                className={`rounded-full px-3 py-1 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] transition ${
                  vectorFilter === v
                    ? 'bg-[#0F766E] text-white dark:bg-[#14B8A6]'
                    : 'bg-[#E2DBD0] text-[#57534E] hover:text-[#1C1917] dark:bg-[#1F293D] dark:text-[#94A3B8] dark:hover:text-[#F3F6FC]'
                }`}
              >
                {v}
              </button>
            ))}
          </div>

          <div className="flex items-center rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-1.5 dark:border-[#28344B] dark:bg-[#1F293D]">
            <Search className="mr-2 h-4 w-4 text-[#57534E] dark:text-[#94A3B8]" />
            <input
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search student, USN, reason..."
              className="w-52 bg-transparent font-['DM_Sans'] text-[14px] text-[#1C1917] placeholder-[#57534E]/70 focus:outline-none dark:text-[#F3F6FC] dark:placeholder-[#94A3B8]/70"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#D4CBBF] bg-[#E2DBD0] dark:border-[#28344B] dark:bg-[#1F293D]">
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Timestamp
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Student Name &amp; USN
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Classroom
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Attack Vector
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Telemetry Reason
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4CBBF] dark:divide-[#28344B]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-sm text-[#57534E] dark:text-[#94A3B8]">
                    No matching proxy incidents found.
                  </td>
                </tr>
              ) : (
                filtered.map((log) => {
                  const vector = getProxyVector(log.reason);
                  return (
                    <tr key={log._id} className="hover:bg-[#E2DBD0]/60 dark:hover:bg-[#1F293D]/60">
                      <td className="px-6 py-3.5 font-['JetBrains_Mono'] text-xs tabular-nums text-[#57534E] dark:text-[#94A3B8]">
                        {new Date(log.attemptedAt || Date.now()).toLocaleString()}
                      </td>
                      <td className="px-6 py-3.5">
                        <p className="font-['DM_Sans'] text-[14px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                          {log.studentName}
                        </p>
                        <p className="font-['JetBrains_Mono'] text-xs tabular-nums text-[#57534E] dark:text-[#94A3B8]">
                          #{log.usn}
                        </p>
                      </td>
                      <td className="px-6 py-3.5 font-['JetBrains_Mono'] text-xs text-[#57534E] dark:text-[#94A3B8]">
                        {log.sessionId?.classroomId?.roomNumber || 'Room 304'}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#E11D48]/15 px-2.5 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#E11D48] dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]">
                          <ShieldAlert className="h-3 w-3" />
                          {vector}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 font-['DM_Sans'] text-[14px] text-[#57534E] dark:text-[#94A3B8]">
                        {log.reason}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
