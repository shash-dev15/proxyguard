import { TrendingUp } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useStudent } from '../../context/StudentContext';

export default function StudentHistoryPage() {
  const { isDark } = useTheme();
  const { analytics } = useStudent();

  if (!analytics) {
    return (
      <div className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 text-center text-sm text-[#57534E] dark:border-[#28344B] dark:bg-[#161E2E] dark:text-[#94A3B8]">
        No course attendance records yet.
      </div>
    );
  }

  const overallPct = analytics.overall?.percentage ?? 0;
  const overallTier = analytics.overall?.riskTier ?? 'green';
  const ringStrokeColor =
    overallTier === 'red'
      ? isDark
        ? '#F43F5E'
        : '#E11D48'
      : overallTier === 'amber'
      ? isDark
        ? '#F59E0B'
        : '#D97706'
      : isDark
      ? '#10B981'
      : '#059669';

  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, overallPct)) / 100) * circumference;

  return (
    <div className="space-y-6">
      {/* Overall Attendance Ring Summary Card */}
      <section className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
              OVERALL STANDING
            </p>
            <p className="mt-1 font-['Outfit'] text-[32px] leading-[1.1] font-bold tracking-[-0.02em] tabular-nums text-[#1C1917] dark:text-[#F3F6FC]">
              {overallPct}%
            </p>
            <p className="text-xs text-[#57534E] dark:text-[#94A3B8]">
              {analytics.overall.attendedClasses} of {analytics.overall.totalClasses} classes attended
            </p>
          </div>
          <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
            <svg className="h-24 w-24 -rotate-90" viewBox="0 0 112 112">
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke={isDark ? '#28344B' : '#D4CBBF'}
                strokeWidth="9"
              />
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke={ringStrokeColor}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
              />
            </svg>
            <span className="absolute font-['JetBrains_Mono'] text-sm font-bold tabular-nums">
              {overallPct}%
            </span>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-1 font-semibold text-[#0F766E] dark:text-[#14B8A6]">
            <TrendingUp className="h-3.5 w-3.5" />
            Forecast: {analytics.overall.projectedPercentage}% ({analytics.overall.trendDirection})
          </span>
          <span
            className={`font-semibold ${
              overallTier === 'red'
                ? 'text-[#E11D48] dark:text-[#F43F5E]'
                : overallTier === 'amber'
                ? 'text-[#D97706] dark:text-[#F59E0B]'
                : 'text-[#059669] dark:text-[#10B981]'
            }`}
          >
            {analytics.overall.forecastMessage}
          </span>
        </div>
      </section>

      {/* Subject-wise Attendance Cards */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
            Subject Attendance
          </h2>
          <span className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
            {analytics.subjects.length} Active Courses
          </span>
        </div>

        {analytics.subjects.length === 0 ? (
          <div className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 text-center text-xs text-[#57534E] dark:border-[#28344B] dark:bg-[#161E2E] dark:text-[#94A3B8]">
            No sessions have been conducted yet.
          </div>
        ) : (
          analytics.subjects.map((sub) => {
            const badge =
              sub.riskTier === 'red'
                ? {
                    text: `Critical • ${sub.percentage}%`,
                    cls: 'bg-[#E11D48]/15 text-[#E11D48] border-[#E11D48]/30 dark:bg-[#F43F5E]/15 dark:text-[#F43F5E] dark:border-[#F43F5E]/30',
                    dot: 'bg-[#E11D48] dark:bg-[#F43F5E]',
                    stroke: isDark ? '#F43F5E' : '#E11D48',
                    pctCls: 'text-[#E11D48] dark:text-[#F43F5E]',
                  }
                : sub.riskTier === 'amber'
                ? {
                    text: `Borderline • ${sub.percentage}%`,
                    cls: 'bg-[#D97706]/15 text-[#D97706] border-[#D97706]/30 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30',
                    dot: 'bg-[#D97706] dark:bg-[#F59E0B]',
                    stroke: isDark ? '#F59E0B' : '#D97706',
                    pctCls: 'text-[#1C1917] dark:text-[#F3F6FC]',
                  }
                : {
                    text: 'Safe ≥85%',
                    cls: 'bg-[#059669]/15 text-[#059669] border-[#059669]/30 dark:bg-[#10B981]/15 dark:text-[#10B981] dark:border-[#10B981]/30',
                    dot: 'bg-[#059669] dark:bg-[#10B981]',
                    stroke: isDark ? '#10B981' : '#059669',
                    pctCls: 'text-[#1C1917] dark:text-[#F3F6FC]',
                  };

            return (
              <article
                key={sub.subjectCode}
                className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-4 dark:border-[#28344B] dark:bg-[#161E2E]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-['JetBrains_Mono'] text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6]">
                      {sub.subjectCode}
                    </p>
                    <h3 className="font-['Outfit'] text-[16px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                      {sub.subjectName}
                    </h3>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] ${badge.cls}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                    {badge.text}
                  </span>
                </div>

                <div className="mt-4 flex items-end justify-between gap-4">
                  <div>
                    <p
                      className={`font-['Outfit'] text-[32px] leading-[1.1] font-bold tracking-[-0.02em] tabular-nums ${badge.pctCls}`}
                    >
                      {sub.percentage}%
                    </p>
                    <p className="text-xs text-[#57534E] dark:text-[#94A3B8]">
                      {sub.attendedClasses} of {sub.totalClasses} classes attended
                    </p>
                    <p className="mt-1 text-[11px] font-semibold" style={{ color: badge.stroke }}>
                      {sub.forecastMessage}
                    </p>
                  </div>

                  <div className="h-12 w-28 shrink-0">
                    <svg className="h-full w-full overflow-visible" viewBox="0 0 112 48">
                      <path
                        d={
                          sub.riskTier === 'red'
                            ? 'M0 12 L18 18 L36 24 L54 28 L72 32 L90 36 L112 40'
                            : sub.riskTier === 'amber'
                            ? 'M0 16 L18 18 L36 22 L54 20 L72 26 L90 28 L112 30'
                            : 'M0 32 L18 28 L36 30 L54 20 L72 18 L90 12 L112 8'
                        }
                        fill="none"
                        stroke={badge.stroke}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2.5"
                      />
                    </svg>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
