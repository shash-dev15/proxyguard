import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookOpen, Download, Radar, Search } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { exportRowsToCsv, useTeacher } from '../../context/TeacherContext';

function formatActionableStatus(st) {
  const pct = st.currentPct ?? st.percentage ?? 0;
  const conducted = st.conducted ?? st.totalClasses ?? 0;
  if (conducted === 0) return 'No classes conducted yet';
  const to75 = st.classesTo75 ?? st.classesNeededFor75 ?? 0;
  const skips = st.safeSkips75 ?? st.safeSkipBuffer75 ?? st.classesCanSkip ?? 0;
  if (pct < 75) {
    return `Attend next ${to75} ${to75 === 1 ? 'class' : 'classes'} for 75%`;
  }
  return `Buffer: ${skips} ${skips === 1 ? 'class' : 'classes'}`;
}

export default function ShortageRadarPage() {
  const { isDark } = useTheme();
  const { analytics, subjects, sessions } = useTeacher();
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [watchlistSearch, setWatchlistSearch] = useState('');
  const [watchlistFilter, setWatchlistFilter] = useState('All');

  const subjectOptions = useMemo(() => {
    const map = new Map();
    for (const s of subjects || []) {
      map.set(s.subjectCode, s.subjectName);
    }
    for (const sess of sessions || []) {
      if (sess.subjectCode && !map.has(sess.subjectCode)) {
        map.set(sess.subjectCode, sess.subjectName || sess.subjectCode);
      }
    }
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [subjects, sessions]);

  const studentStats = analytics?.studentStats || [];
  const cohortHistogram = analytics?.cohortHistogram || [];
  const rawSessionTrend = analytics?.sessionTrend || [];
  const sessionTrend = useMemo(() => {
    if (subjectFilter === 'ALL') return rawSessionTrend;
    return rawSessionTrend.filter((pt) => pt.subjectCode === subjectFilter);
  }, [rawSessionTrend, subjectFilter]);
  const conductedTotal = analytics?.conductedClasses ?? analytics?.totalSessions ?? 0;

  const safeCount = studentStats.filter((s) => s.percentage >= 85).length;
  const borderlineCount = studentStats.filter((s) => s.percentage >= 75 && s.percentage < 85).length;
  const criticalCount = studentStats.filter((s) => s.percentage < 75).length;
  const total = studentStats.length || 1;

  const safePct = Math.round((safeCount / total) * 1000) / 10;
  const borderlinePct = Math.round((borderlineCount / total) * 1000) / 10;
  const criticalPct = Math.round((criticalCount / total) * 1000) / 10;

  const handleExportShortageCsv = () => {
    const shortageRows = studentStats.filter((s) => s.percentage < 85);
    const headers = [
      'USN',
      'Name',
      'Conducted',
      'Present',
      'Absent',
      'Current %',
      'Trend Slope (%/cls)',
      '+5 Class OLS Forecast',
      '+10 Class OLS Forecast',
      'Standing',
      'Actionable Status',
    ];
    const rows = shortageRows.map((st) => {
      const conducted = st.conducted ?? st.totalClasses ?? 0;
      const present = st.present ?? st.attendedClasses ?? 0;
      const absent = st.absent ?? Math.max(0, conducted - present);
      const pct = st.currentPct ?? st.percentage ?? 0;
      const slope = st.trendSlope ?? 0;
      const proj5 = st.projected5Pct ?? st.projectedPct ?? pct;
      const proj10 = st.projected10Pct ?? proj5;
      return [
        st.usn,
        st.name,
        conducted,
        present,
        absent,
        `${pct}%`,
        `${slope >= 0 ? '+' : ''}${slope}`,
        `${proj5}%`,
        `${proj10}%`,
        pct < 75 ? 'Critical (<75%)' : 'Borderline (75-84.9%)',
        formatActionableStatus(st),
      ];
    });
    exportRowsToCsv(headers, rows, 'proxyguard-shortage-list.csv');
  };

  const chartGrid = isDark ? '#28344B' : '#D4CBBF';
  const chartTick = isDark ? '#94A3B8' : '#57534E';
  const tooltipStyle = {
    backgroundColor: isDark ? '#161E2E' : '#F7F4EE',
    borderColor: isDark ? '#28344B' : '#D4CBBF',
    color: isDark ? '#F3F6FC' : '#1C1917',
    borderRadius: '10px',
    fontSize: '12px',
  };

  const getTierFill = (tier) => {
    if (tier === 'critical') return isDark ? '#F43F5E' : '#E11D48';
    if (tier === 'borderline') return isDark ? '#F59E0B' : '#D97706';
    return isDark ? '#10B981' : '#059669';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-['Outfit'] text-[28px] leading-[1.2] font-bold tracking-[-0.025em] text-[#1C1917] dark:text-[#F3F6FC]">
            Shortage Radar &amp; Forecast
          </h1>
          <p className="mt-1 font-['DM_Sans'] text-[14px] leading-[1.5] text-[#57534E] dark:text-[#94A3B8]">
            Dynamic conduct tracker • {conductedTotal} {conductedTotal === 1 ? 'class' : 'classes'} conducted so far • Safe ≥85% • Borderline 75–84.9% • Critical &lt;75%.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-lg border border-[#D4CBBF] bg-[#F7F4EE] px-3 py-2 dark:border-[#28344B] dark:bg-[#161E2E]">
            <BookOpen className="h-4 w-4 text-[#0F766E] dark:text-[#14B8A6]" />
            <select
              aria-label="Filter shortage radar by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="cursor-pointer bg-transparent font-['DM_Sans'] text-[13px] font-semibold text-[#1C1917] focus:outline-none dark:text-[#F3F6FC]"
            >
              <option value="ALL" className="bg-[#F7F4EE] text-[#1C1917] dark:bg-[#161E2E] dark:text-[#F3F6FC]">
                All Subjects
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
          <button
            type="button"
            onClick={handleExportShortageCsv}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2 font-['DM_Sans'] text-[13px] font-semibold text-white transition hover:bg-[#115E59] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
          >
            <Download className="h-4 w-4" />
            Export Shortage List CSV
          </button>
        </div>
      </div>

      {/* Horizontal Tier Distribution Bars */}
      <section className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
              Class Tier Distribution
            </h2>
            <p className="font-['DM_Sans'] text-[13px] text-[#57534E] dark:text-[#94A3B8]">
              {studentStats.length} enrolled students across 75% and 85% cutoffs
            </p>
          </div>
          <Radar className="h-5 w-5 text-[#0F766E] dark:text-[#14B8A6]" />
        </div>

        <div className="mb-4 flex flex-wrap gap-3 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em]">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#059669]/30 bg-[#059669]/10 px-2.5 py-1 text-[#059669] dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#10B981]">
            <span className="h-2 w-2 rounded-full bg-[#059669] dark:bg-[#10B981]" />
            Safe ≥ 85%
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#D97706]/30 bg-[#D97706]/10 px-2.5 py-1 text-[#D97706] dark:border-[#F59E0B]/30 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B]">
            <span className="h-2 w-2 rounded-full bg-[#D97706] dark:bg-[#F59E0B]" />
            Borderline 75–84.9%
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E11D48]/30 bg-[#E11D48]/10 px-2.5 py-1 text-[#E11D48] dark:border-[#F43F5E]/30 dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]">
            <span className="h-2 w-2 rounded-full bg-[#E11D48] dark:bg-[#F43F5E]" />
            Critical &lt; 75%
          </span>
        </div>

        <div className="space-y-4">
          {[
            {
              label: 'Safe Standing (≥ 85%)',
              count: safeCount,
              pct: safePct,
              bar: 'bg-[#059669] dark:bg-[#10B981]',
              txt: 'text-[#059669] dark:text-[#10B981]',
            },
            {
              label: 'Borderline (75% – 84.9%)',
              count: borderlineCount,
              pct: borderlinePct,
              bar: 'bg-[#D97706] dark:bg-[#F59E0B]',
              txt: 'text-[#D97706] dark:text-[#F59E0B]',
            },
            {
              label: 'Critical Shortage (< 75%)',
              count: criticalCount,
              pct: criticalPct,
              bar: 'bg-[#E11D48] dark:bg-[#F43F5E]',
              txt: 'text-[#E11D48] dark:text-[#F43F5E]',
            },
          ].map((tier) => (
            <div key={tier.label} className="space-y-1.5">
              <div className="flex justify-between text-[13px] font-semibold">
                <span className="text-[#1C1917] dark:text-[#F3F6FC]">{tier.label}</span>
                <span className={`font-['JetBrains_Mono'] tabular-nums ${tier.txt}`}>
                  {tier.count} {tier.count === 1 ? 'student' : 'students'} ({tier.pct}%)
                </span>
              </div>
              <div className="h-6 w-full overflow-hidden rounded-lg bg-[#E2DBD0] dark:bg-[#1F293D]">
                <div
                  className={`h-full rounded-lg ${tier.bar} transition-all duration-300`}
                  style={{ width: `${tier.count > 0 ? Math.min(100, tier.pct) : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Proportional Share of Enrolled Students Axis */}
        <div className="relative mt-4 h-5 border-t border-[#D4CBBF] font-['JetBrains_Mono'] text-[11px] text-[#57534E] dark:border-[#28344B] dark:text-[#94A3B8]">
          {[0, 25, 50, 75, 100].map((tick) => (
            <span
              key={tick}
              className={`absolute top-1.5 ${
                tick === 0
                  ? 'left-0'
                  : tick === 100
                  ? 'right-0'
                  : '-translate-x-1/2'
              }`}
              style={tick > 0 && tick < 100 ? { left: `${tick}%` } : undefined}
            >
              {tick}%
            </span>
          ))}
        </div>
      </section>

      {/* Scalable Cohort Histogram + Session-by-Session Attendance Trend */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
          <h3 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
            5-Bracket Cohort Distribution
          </h3>
          <p className="mb-3 font-['DM_Sans'] text-xs text-[#57534E] dark:text-[#94A3B8]">
            Student headcount per attendance tier (scales cleanly to 70+ students)
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cohortHistogram}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} />
                <XAxis dataKey="bracket" tick={{ fill: chartTick, fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: chartTick, fontSize: 11 }} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [`${value} students`, 'Cohort Count']}
                  labelFormatter={(label, payload) => payload?.[0]?.payload?.rangeLabel || label}
                />
                <Bar dataKey="count" name="Students" radius={[6, 6, 0, 0]}>
                  {cohortHistogram.map((bucket) => (
                    <Cell key={bucket.bracket} fill={getTierFill(bucket.tier)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
          <h3 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
            Session-by-Session Attendance Trend
          </h3>
          <p className="mb-3 font-['DM_Sans'] text-xs text-[#57534E] dark:text-[#94A3B8]">
            Per-lecture class turnout vs 75% Critical and 85% Safe benchmarks
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sessionTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} />
                <XAxis dataKey="label" tick={{ fill: chartTick, fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: chartTick, fontSize: 11 }} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value, _name, item) => [
                    `${value}% (${item?.payload?.presentCount ?? 0}/${item?.payload?.totalStudents ?? 0})`,
                    'Turnout',
                  ]}
                  labelFormatter={(label, payload) => payload?.[0]?.payload?.fullLabel || label}
                />
                <ReferenceLine y={75} stroke={isDark ? '#F43F5E' : '#E11D48'} strokeDasharray="4 4" />
                <ReferenceLine y={85} stroke={isDark ? '#F59E0B' : '#D97706'} strokeDasharray="4 4" />
                <Line
                  type="monotone"
                  dataKey="attendancePct"
                  name="Turnout %"
                  stroke={isDark ? '#14B8A6' : '#0F766E'}
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: isDark ? '#14B8A6' : '#0F766E' }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Full Shortage Watchlist Table */}
      <section className="arctic-card overflow-hidden rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="space-y-3 border-b border-[#D4CBBF] p-6 dark:border-[#28344B]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h3 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
                Shortage Watchlist &amp; Recovery Forecast
              </h3>
              <span className="rounded-full bg-[#0F766E]/10 px-3 py-0.5 font-['JetBrains_Mono'] text-xs font-semibold tabular-nums text-[#0F766E] dark:bg-[#14B8A6]/15 dark:text-[#14B8A6]">
                Showing{' '}
                {
                  studentStats.filter((st) => {
                    if (watchlistFilter === 'Critical <75%' && st.percentage >= 75) return false;
                    if (watchlistFilter === 'Borderline 75–84.9%' && (st.percentage < 75 || st.percentage >= 85)) return false;
                    if (watchlistFilter === 'Safe ≥85%' && st.percentage < 85) return false;
                    const q = watchlistSearch.trim().toLowerCase();
                    if (!q) return true;
                    return st.name.toLowerCase().includes(q) || (st.usn || '').toLowerCase().includes(q);
                  }).length
                }{' '}
                students
              </span>
            </div>
            <div className="flex items-center rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-1.5 dark:border-[#28344B] dark:bg-[#1F293D]">
              <Search className="mr-2 h-4 w-4 text-[#57534E] dark:text-[#94A3B8]" />
              <input
                value={watchlistSearch}
                onChange={(e) => setWatchlistSearch(e.target.value)}
                placeholder="Search Name or USN..."
                className="w-48 bg-transparent font-['DM_Sans'] text-[13px] text-[#1C1917] placeholder-[#57534E]/70 focus:outline-none dark:text-[#F3F6FC] dark:placeholder-[#94A3B8]/70"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {['All', 'Critical <75%', 'Borderline 75–84.9%', 'Safe ≥85%'].map((pill) => (
              <button
                key={pill}
                type="button"
                onClick={() => setWatchlistFilter(pill)}
                className={`rounded-full px-3 py-1 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] transition ${
                  watchlistFilter === pill
                    ? 'bg-[#0F766E] text-white dark:bg-[#14B8A6]'
                    : 'bg-[#E2DBD0] text-[#57534E] hover:text-[#1C1917] dark:bg-[#1F293D] dark:text-[#94A3B8] dark:hover:text-[#F3F6FC]'
                }`}
              >
                {pill}
              </button>
            ))}
          </div>
        </div>
        <div className="max-h-[65vh] overflow-auto">
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-10">
              <tr className="border-b border-[#D4CBBF] bg-[#E2DBD0] dark:border-[#28344B] dark:bg-[#1F293D]">
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Student
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Conducted
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Current %
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  OLS Trend &amp; +5 Forecast
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Standing
                </th>
                <th className="px-6 py-3 font-['DM_Sans'] text-[11.5px] leading-[1.2] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Actionable Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4CBBF] dark:divide-[#28344B]">
              {studentStats
                .filter((st) => {
                  if (watchlistFilter === 'Critical <75%' && st.percentage >= 75) return false;
                  if (watchlistFilter === 'Borderline 75–84.9%' && (st.percentage < 75 || st.percentage >= 85)) return false;
                  if (watchlistFilter === 'Safe ≥85%' && st.percentage < 85) return false;
                  const q = watchlistSearch.trim().toLowerCase();
                  if (!q) return true;
                  return st.name.toLowerCase().includes(q) || (st.usn || '').toLowerCase().includes(q);
                })
                .map((st) => {
                const conducted = st.conducted ?? st.totalClasses ?? 0;
                const present = st.present ?? st.attendedClasses ?? 0;
                const absent = st.absent ?? Math.max(0, conducted - present);
                const pct = st.currentPct ?? st.percentage ?? 0;
                const slope = st.trendSlope ?? 0;
                const proj5 = st.projected5Pct ?? st.projectedPct ?? pct;
                const to85 = st.classesTo85 ?? st.classesNeededFor85 ?? 0;
                const actionText = formatActionableStatus(st);

                return (
                  <tr key={st._id} className="hover:bg-[#E2DBD0]/60 dark:hover:bg-[#1F293D]/60">
                    <td className="px-6 py-3.5">
                      <p className="font-['DM_Sans'] text-[14px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                        {st.name}
                      </p>
                      <p className="font-['JetBrains_Mono'] text-xs tabular-nums text-[#57534E] dark:text-[#94A3B8]">
                        #{st.usn}
                      </p>
                    </td>
                    <td className="px-6 py-3.5 font-['JetBrains_Mono'] text-xs tabular-nums">
                      <p className="font-bold text-[#1C1917] dark:text-[#F3F6FC]">
                        {present} / {conducted}
                      </p>
                      <p className="text-[#57534E] dark:text-[#94A3B8]">Absent: {absent}</p>
                    </td>
                    <td className="px-6 py-3.5 font-['JetBrains_Mono'] text-sm font-bold tabular-nums">
                      {pct}%
                    </td>
                    <td className="px-6 py-3.5 font-['JetBrains_Mono'] text-xs tabular-nums">
                      <p className="text-sm font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                        {proj5}% (+5 cls)
                      </p>
                      <p className="text-[#57534E] dark:text-[#94A3B8]">
                        Slope: {slope >= 0 ? '+' : ''}{slope}%/cls
                      </p>
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] ${
                          pct < 75
                            ? 'bg-[#E11D48]/15 text-[#E11D48] dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]'
                            : pct < 85
                            ? 'bg-[#D97706]/15 text-[#D97706] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B]'
                            : 'bg-[#059669]/15 text-[#059669] dark:bg-[#10B981]/15 dark:text-[#10B981]'
                        }`}
                      >
                        {pct < 75
                          ? 'Critical (<75%)'
                          : pct < 85
                          ? 'Borderline (75–84.9%)'
                          : 'Safe (≥85%)'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 font-['JetBrains_Mono'] text-xs tabular-nums text-[#57534E] dark:text-[#94A3B8]">
                      <div className="font-semibold text-[#1C1917] dark:text-[#F3F6FC]">{actionText}</div>
                      {pct >= 75 && pct < 85 && (
                        <div className="mt-0.5 text-[11px] opacity-85">
                          Attend {to85} {to85 === 1 ? 'class' : 'classes'} for 85%
                        </div>
                      )}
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
