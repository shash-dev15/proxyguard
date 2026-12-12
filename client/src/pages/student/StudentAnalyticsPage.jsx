import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import { useStudent } from '../../context/StudentContext';

export default function StudentAnalyticsPage() {
  const { isDark } = useTheme();
  const { analytics } = useStudent();

  const chartGridColor = isDark ? '#28344B' : '#D4CBBF';
  const chartTickColor = isDark ? '#94A3B8' : '#57534E';
  const tooltipStyle = {
    backgroundColor: isDark ? '#161E2E' : '#F7F4EE',
    borderColor: isDark ? '#28344B' : '#D4CBBF',
    color: isDark ? '#F3F6FC' : '#1C1917',
    borderRadius: '10px',
    fontSize: '12px',
  };

  if (!analytics) {
    return (
      <div className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 text-center text-sm text-[#57534E] dark:border-[#28344B] dark:bg-[#161E2E] dark:text-[#94A3B8]">
        No analytics available yet. Attend a session to view your shortage forecast.
      </div>
    );
  }

  const overall = analytics.overall || {};
  const conducted = overall.conducted ?? overall.totalClasses ?? 0;
  const present = overall.present ?? overall.attendedClasses ?? 0;
  const absent = overall.absent ?? Math.max(0, conducted - present);
  const currentPct = overall.currentPct ?? overall.percentage ?? 0;
  const projected5 = overall.projected5Pct ?? overall.projectedPercentage ?? currentPct;
  const slope = overall.trendSlope ?? 0;
  const classesTo75 = overall.classesTo75 ?? overall.classesNeededFor75 ?? 0;
  const safeSkips75 = overall.safeSkips75 ?? overall.safeSkipBuffer75 ?? overall.classesCanSkip ?? 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-4 dark:border-[#28344B] dark:bg-[#161E2E]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
            Conducted
          </p>
          <p className="mt-1 font-['JetBrains_Mono'] text-xl font-bold tabular-nums text-[#1C1917] dark:text-[#F3F6FC]">
            {present}/{conducted}
          </p>
          <p className="text-[11px] text-[#57534E] dark:text-[#94A3B8]">Absent: {absent}</p>
        </div>
        <div className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-4 dark:border-[#28344B] dark:bg-[#161E2E]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
            Current %
          </p>
          <p className="mt-1 font-['JetBrains_Mono'] text-xl font-bold tabular-nums text-[#1C1917] dark:text-[#F3F6FC]">
            {currentPct}%
          </p>
          <p className="text-[11px] text-[#57534E] dark:text-[#94A3B8]">
            Slope: {slope >= 0 ? '+' : ''}{slope}%/cls
          </p>
        </div>
        <div className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-4 dark:border-[#28344B] dark:bg-[#161E2E]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
            +5 Class OLS
          </p>
          <p className="mt-1 font-['JetBrains_Mono'] text-xl font-bold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
            {projected5}%
          </p>
          <p className="text-[11px] text-[#57534E] dark:text-[#94A3B8]">Rolling horizon</p>
        </div>
        <div className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-4 dark:border-[#28344B] dark:bg-[#161E2E]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
            Actionable Status
          </p>
          <p className="mt-1 font-['DM_Sans'] text-sm font-bold text-[#1C1917] dark:text-[#F3F6FC]">
            {conducted === 0
              ? 'No classes yet'
              : currentPct < 75
                ? `Attend next ${classesTo75} for 75%`
                : `Buffer: ${safeSkips75} ${safeSkips75 === 1 ? 'class' : 'classes'}`}
          </p>
        </div>
      </div>

      <div className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-5 dark:border-[#28344B] dark:bg-[#161E2E]">
        <h3 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
          Linear-Regression Trend &amp; Forecast
        </h3>
        <p className="mb-3 text-xs text-[#57534E] dark:text-[#94A3B8]">
          Cumulative attendance % vs. +5-class OLS regression projection (75% &amp; 85% thresholds)
        </p>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={analytics.overall.trendSeries || []}>
              <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
              <XAxis dataKey="label" tick={{ fill: chartTickColor, fontSize: 10 }} />
              <YAxis domain={[0, 100]} tick={{ fill: chartTickColor, fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <ReferenceLine y={75} stroke={isDark ? '#F43F5E' : '#E11D48'} strokeDasharray="4 4" />
              <ReferenceLine y={85} stroke={isDark ? '#F59E0B' : '#D97706'} strokeDasharray="4 4" />
              <Area
                type="monotone"
                dataKey="actualPercentage"
                name="Actual %"
                stroke={isDark ? '#10B981' : '#059669'}
                fill={isDark ? '#10B981' : '#059669'}
                fillOpacity={0.2}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="projectedPercentage"
                name="Regression Trend %"
                stroke={isDark ? '#14B8A6' : '#0F766E'}
                strokeDasharray="5 5"
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-5 dark:border-[#28344B] dark:bg-[#161E2E]">
        <h3 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
          Subject-Wise Standing
        </h3>
        <div className="mt-3 h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics.subjects}>
              <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
              <XAxis dataKey="subjectCode" tick={{ fill: chartTickColor, fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fill: chartTickColor, fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <ReferenceLine y={75} stroke={isDark ? '#F43F5E' : '#E11D48'} strokeDasharray="4 4" />
              <ReferenceLine y={85} stroke={isDark ? '#F59E0B' : '#D97706'} strokeDasharray="4 4" />
              <Bar dataKey="percentage" name="Attendance %" radius={[6, 6, 0, 0]}>
                {analytics.subjects.map((sub) => (
                  <Cell
                    key={sub.subjectCode}
                    fill={
                      sub.riskTier === 'red'
                        ? isDark
                          ? '#F43F5E'
                          : '#E11D48'
                        : sub.riskTier === 'amber'
                        ? isDark
                          ? '#F59E0B'
                          : '#D97706'
                        : isDark
                        ? '#10B981'
                        : '#059669'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
