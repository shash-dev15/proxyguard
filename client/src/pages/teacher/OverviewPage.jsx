import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  Lock,
  MapPin,
  Play,
  Plus,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import AddClassroomModal from '../../components/AddClassroomModal';
import AddSubjectModal from '../../components/AddSubjectModal';
import AddTimeSlotModal from '../../components/AddTimeSlotModal';
import SpatialRadarCard from '../../components/SpatialRadarCard';
import { getProxyVector, useTeacher } from '../../context/TeacherContext';

export default function OverviewPage() {
  const navigate = useNavigate();
  const [addClassroomOpen, setAddClassroomOpen] = useState(false);
  const [addSubjectOpen, setAddSubjectOpen] = useState(false);
  const [addTimeSlotOpen, setAddTimeSlotOpen] = useState(false);
  const [pickerSessionId, setPickerSessionId] = useState('');
  const {
    classrooms,
    subjects,
    timeSlots,
    historySessions,
    activeSession,
    managedSession,
    records,
    combinedProxyLogs,
    analytics,
    countdownRemaining,
    selectedSubjectId,
    selectedClassroomId,
    selectedTimeSlotId,
    savedClassroom,
    savedTimeSlot,
    isContextSaved,
    activeOrLastSessionId,
    selectSubject,
    selectClassroom,
    selectTimeSlot,
    saveContext,
    loadSessionIntoDashboard,
    clearViewedSession,
    startSession,
  } = useTeacher();

  const showSessionTelemetry = Boolean(activeSession || activeOrLastSessionId);
  const studentStats = analytics?.studentStats || [];
  const totalSessions = analytics?.totalSessions || 0;
  const avgRate =
    totalSessions > 0 && studentStats.length > 0
      ? (studentStats.reduce((sum, s) => sum + s.percentage, 0) / studentStats.length).toFixed(1)
      : '0';

  const criticalCount = studentStats.filter((s) => s.percentage < 75).length;
  const borderlineCount = studentStats.filter((s) => s.percentage >= 75 && s.percentage < 85).length;
  const topAtRisk = studentStats.filter((s) => s.percentage < 85).slice(0, 4);
  const latestProxies = showSessionTelemetry ? combinedProxyLogs.slice(0, 4) : [];

  const formattedPin = activeSession?.currentPin
    ? `${activeSession.currentPin.slice(0, 3)} ${activeSession.currentPin.slice(3)}`
    : '--- ---';
  const qrPayload = activeSession
    ? `${window.location.origin}/student?session=${activeSession._id}&pin=${activeSession.currentPin}&token=${encodeURIComponent(activeSession.currentToken)}`
    : '';
  const barWidthPct = Math.max(0, Math.min(100, (countdownRemaining / 5) * 100));

  const handleQuickStart = async (e) => {
    e.preventDefault();
    await startSession();
  };

  return (
    <div className="space-y-6">
      <AddClassroomModal open={addClassroomOpen} onClose={() => setAddClassroomOpen(false)} />
      <AddSubjectModal open={addSubjectOpen} onClose={() => setAddSubjectOpen(false)} />
      <AddTimeSlotModal open={addTimeSlotOpen} onClose={() => setAddTimeSlotOpen(false)} />
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-['Outfit'] text-[28px] leading-[1.2] font-bold tracking-[-0.025em] text-[#1C1917] dark:text-[#F3F6FC]">
            Command Dashboard
          </h1>
          <p className="mt-1 font-['DM_Sans'] text-[14px] leading-[1.5] text-[#57534E] dark:text-[#94A3B8]">
            Executive telemetry overview • Safe ≥85%, Borderline 75–84.9%, Critical &lt;75%.
          </p>
        </div>
        <span className="arctic-card inline-flex items-center gap-1.5 self-start rounded-full border border-[#D4CBBF] bg-[#F7F4EE] px-3 py-1.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:border-[#28344B] dark:bg-[#161E2E] dark:text-[#94A3B8]">
          <MapPin className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
          {activeSession
            ? `${activeSession.classroomId?.roomNumber} • Geofence Active`
            : isContextSaved && savedClassroom && savedTimeSlot
              ? `${savedClassroom.roomNumber} • ${savedTimeSlot.label} • Locked`
              : 'No Context Saved • Standby'}
        </span>
      </div>

      {/* Live Session Hero Card — Always #161E2E with #28344B border & pure #F7F4EE QR */}
      <section className="rounded-2xl border border-[#28344B] bg-[#161E2E] p-6 text-[#F3F6FC] shadow-lg">
        {activeSession ? (
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#10B981]/40 bg-[#10B981]/15 px-3 py-1 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#10B981]">
                  <span className="animate-pulse-dot h-2 w-2 rounded-full bg-[#10B981]" />
                  LIVE • {activeSession.subjectCode}
                </span>
                <span className="rounded-full border border-[#28344B] bg-[#1F293D] px-3 py-1 font-['JetBrains_Mono'] text-[11.5px] font-semibold tabular-nums text-[#F3F6FC]">
                  {records.length} / {analytics?.totalStudents || 0} Checked In
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <div>
                  <p className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#14B8A6]">
                    Active 6-Digit PIN
                  </p>
                  <p className="font-['JetBrains_Mono'] text-[40px] leading-none font-extrabold tracking-[0.14em] tabular-nums text-[#F3F6FC] sm:text-[52px]">
                    {formattedPin}
                  </p>
                </div>
                <div className="w-48 space-y-1.5">
                  <div className="flex justify-between font-['JetBrains_Mono'] text-xs tabular-nums text-[#94A3B8]">
                    <span>Rotation</span>
                    <span className="font-bold text-[#F3F6FC]">{countdownRemaining.toFixed(1)}s</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#1F293D]">
                    <div
                      className="h-full rounded-full bg-[#14B8A6] transition-all duration-75 ease-linear"
                      style={{ width: `${barWidthPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="rounded-2xl bg-white p-3 shadow-md">
                <QRCodeSVG value={qrPayload} size={88} bgColor="#ffffff" fgColor="#000000" level="H" />
              </div>
              <button
                type="button"
                onClick={() => navigate('/teacher/projector')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#14B8A6] px-4 py-2.5 font-['DM_Sans'] text-[14px] font-semibold text-white transition hover:bg-[#2DD4BF]"
              >
                <Radio className="h-4 w-4" />
                Open Live Projector
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {activeOrLastSessionId && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#14B8A6]/40 bg-[#14B8A6]/15 px-4 py-2.5 text-xs text-[#F3F6FC]">
                <span>
                  Viewing Saved Session:{' '}
                  <strong>
                    {managedSession?.subjectCode || 'Legacy Session'} •{' '}
                    {managedSession?.classroomId?.roomNumber || '-'} •{' '}
                    {managedSession?.timeSlot || 'No Timing'} •{' '}
                    {managedSession?.startTime
                      ? new Date(managedSession.startTime).toLocaleDateString()
                      : ''}
                  </strong>{' '}
                  (<span className="font-['JetBrains_Mono']">{records.length} Present</span> •{' '}
                  <span className="font-['JetBrains_Mono']">{combinedProxyLogs.length} Proxies</span>)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPickerSessionId('');
                    clearViewedSession();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#14B8A6]/50 bg-[#1F293D] px-3 py-1 font-semibold text-[#2DD4BF] transition hover:bg-[#14B8A6]/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear / Return to Live
                </button>
              </div>
            )}
            <form onSubmit={handleQuickStart} className="grid grid-cols-1 items-end gap-3 md:grid-cols-3 xl:grid-cols-[1fr_1fr_1fr_auto_auto]">
              <div>
                <div className="mb-2 flex min-h-[28px] items-center justify-between gap-2">
                  <label className="whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Subject
                  </label>
                  <button
                    type="button"
                    onClick={() => setAddSubjectOpen(true)}
                    className="inline-flex h-7 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[#14B8A6]/15 px-3 text-xs font-semibold text-[#2DD4BF] transition hover:bg-[#14B8A6]/25"
                  >
                    <Plus className="h-3 w-3" />
                    Add Subject
                  </button>
                </div>
                <select
                  required
                  value={selectedSubjectId}
                  onChange={(e) => selectSubject(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#28344B] bg-[#1F293D] px-3.5 font-['DM_Sans'] text-sm font-medium text-[#F3F6FC] focus:border-[#14B8A6] focus:outline-none"
                >
                  {subjects.length === 0 ? (
                    <option value="">No subjects yet — add one</option>
                  ) : (
                    subjects.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.subjectCode} • {s.subjectName}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <div className="mb-2 flex min-h-[28px] items-center justify-between gap-2">
                  <label className="whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Classroom
                  </label>
                  <button
                    type="button"
                    onClick={() => setAddClassroomOpen(true)}
                    className="inline-flex h-7 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[#14B8A6]/15 px-3 text-xs font-semibold text-[#2DD4BF] transition hover:bg-[#14B8A6]/25"
                  >
                    <Plus className="h-3 w-3" />
                    Add Classroom
                  </button>
                </div>
                <select
                  required
                  value={selectedClassroomId}
                  onChange={(e) => selectClassroom(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#28344B] bg-[#1F293D] px-3.5 font-['DM_Sans'] text-sm font-medium text-[#F3F6FC] focus:border-[#14B8A6] focus:outline-none"
                >
                  {classrooms.length === 0 ? (
                    <option value="">No classrooms yet — add one</option>
                  ) : (
                    classrooms.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.roomNumber} ({c.allowedRadiusMeters}m)
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <div className="mb-2 flex min-h-[28px] items-center justify-between gap-2">
                  <label className="whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Timing
                  </label>
                  <button
                    type="button"
                    onClick={() => setAddTimeSlotOpen(true)}
                    className="inline-flex h-7 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[#14B8A6]/15 px-3 text-xs font-semibold text-[#2DD4BF] transition hover:bg-[#14B8A6]/25"
                  >
                    <Plus className="h-3 w-3" />
                    Add Timing
                  </button>
                </div>
                <select
                  required
                  value={selectedTimeSlotId}
                  onChange={(e) => selectTimeSlot(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#28344B] bg-[#1F293D] px-3.5 font-['DM_Sans'] text-sm font-medium text-[#F3F6FC] focus:border-[#14B8A6] focus:outline-none"
                >
                  {timeSlots.length === 0 ? (
                    <option value="">No timings yet — add one</option>
                  ) : (
                    timeSlots.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.label}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <button
                type="button"
                onClick={saveContext}
                disabled={!selectedSubjectId || !selectedClassroomId || !selectedTimeSlotId}
                className={`inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-5 font-['DM_Sans'] text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                  isContextSaved
                    ? 'border-[#10B981]/50 bg-[#10B981]/15 text-[#10B981] hover:bg-[#10B981]/25'
                    : 'border-[#F59E0B]/60 bg-[#F59E0B] text-slate-950 hover:bg-[#FBBF24]'
                }`}
              >
                {isContextSaved ? (
                  <>
                    {activeOrLastSessionId ? <RotateCcw className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                    {activeOrLastSessionId ? 'Save Context (Reset 0)' : 'Context Saved'}
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    Save Context
                  </>
                )}
              </button>

              <button
                type="submit"
                disabled={!isContextSaved || !selectedSubjectId || !selectedClassroomId || !selectedTimeSlotId}
                title={
                  !isContextSaved
                    ? 'Click Save Context first to lock Subject, Classroom & Timing'
                    : undefined
                }
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#14B8A6] px-5 font-['DM_Sans'] text-sm font-semibold text-white transition hover:bg-[#2DD4BF] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Play className="h-4 w-4" />
                Start Live Session
              </button>
            </form>

            {historySessions.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#28344B] pt-3">
                <span className="font-['DM_Sans'] text-[12px] font-semibold uppercase tracking-[0.05em] text-[#94A3B8]">
                  View Saved Session ({historySessions.length} total):
                </span>
                <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                  <select
                    aria-label="View Saved Session"
                    value={pickerSessionId || activeOrLastSessionId || ''}
                    onChange={(e) => setPickerSessionId(e.target.value)}
                    className="min-w-[260px] flex-1 rounded-lg border border-[#28344B] bg-[#1F293D] px-3 py-1.5 font-['DM_Sans'] text-[13px] font-medium text-[#F3F6FC] focus:border-[#14B8A6] focus:outline-none sm:max-w-lg"
                  >
                    <option value="">— Select any saved session to inspect —</option>
                    {historySessions.map((s) => (
                      <option key={s._id} value={s._id}>
                        {new Date(s.startTime).toLocaleDateString()} • {s.subjectCode || 'Legacy Session'} •{' '}
                        {s.classroomId?.roomNumber || '-'} • {s.timeSlot || 'No Timing'} • {s.presentCount ?? 0} Present
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!(pickerSessionId || activeOrLastSessionId)}
                    onClick={() => loadSessionIntoDashboard(pickerSessionId || activeOrLastSessionId)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 font-['DM_Sans'] text-[13px] font-semibold text-white transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Show
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4 KPI Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="arctic-card flex flex-col justify-between gap-3 rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
          <div className="flex items-center justify-between">
            <span className="font-['DM_Sans'] text-[14px] font-medium text-[#57534E] dark:text-[#94A3B8]">
              Class Avg Rate
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#059669]/15 text-[#059669] dark:bg-[#10B981]/15 dark:text-[#10B981]">
              <ShieldCheck className="h-5 w-5" />
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-['Outfit'] text-[32px] leading-[1.1] font-bold tracking-[-0.02em] tabular-nums text-[#1C1917] dark:text-[#F3F6FC]">
              {avgRate}%
            </span>
            <span className="rounded-full bg-[#059669]/15 px-2.5 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#059669] dark:bg-[#10B981]/15 dark:text-[#10B981]">
              {analytics?.totalSessions ?? 0} sessions
            </span>
          </div>
        </div>

        <div className="arctic-card flex flex-col justify-between gap-3 rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
          <div className="flex items-center justify-between">
            <span className="font-['DM_Sans'] text-[14px] font-medium text-[#57534E] dark:text-[#94A3B8]">
              Blocked Proxies
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E11D48]/15 text-[#E11D48] dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]">
              <ShieldAlert className="h-5 w-5" />
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-['Outfit'] text-[32px] leading-[1.1] font-bold tracking-[-0.02em] tabular-nums text-[#1C1917] dark:text-[#F3F6FC]">
              {showSessionTelemetry ? (analytics?.totalProxyAttempts ?? 0) : 0}
            </span>
            <span className="rounded-full bg-[#E11D48]/15 px-2.5 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#E11D48] dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]">
              Auto-flagged
            </span>
          </div>
        </div>

        <div className="arctic-card flex flex-col justify-between gap-3 rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
          <div className="flex items-center justify-between">
            <span className="font-['DM_Sans'] text-[14px] font-medium text-[#57534E] dark:text-[#94A3B8]">
              Critical Shortage
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E11D48]/15 text-[#E11D48] dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]">
              <AlertTriangle className="h-5 w-5" />
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-['Outfit'] text-[32px] leading-[1.1] font-bold tracking-[-0.02em] tabular-nums text-[#1C1917] dark:text-[#F3F6FC]">
              {criticalCount}
            </span>
            <span className="rounded-full bg-[#E11D48]/15 px-2.5 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#E11D48] dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]">
              &lt; 75% cutoff
            </span>
          </div>
        </div>

        <div className="arctic-card flex flex-col justify-between gap-3 rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
          <div className="flex items-center justify-between">
            <span className="font-['DM_Sans'] text-[14px] font-medium text-[#57534E] dark:text-[#94A3B8]">
              Borderline Watchlist
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D97706]/15 text-[#D97706] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B]">
              <Users className="h-5 w-5" />
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-['Outfit'] text-[32px] leading-[1.1] font-bold tracking-[-0.02em] tabular-nums text-[#1C1917] dark:text-[#F3F6FC]">
              {borderlineCount}
            </span>
            <span className="rounded-full bg-[#D97706]/15 px-2.5 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#D97706] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B]">
              75–84.9%
            </span>
          </div>
        </div>
      </section>

      {/* 2-Column Quick Preview Row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="arctic-card flex flex-col justify-between rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
                  At-Risk Students (&lt; 85%)
                </h2>
                <p className="font-['DM_Sans'] text-[13px] text-[#57534E] dark:text-[#94A3B8]">
                  Top 4 students requiring attendance recovery
                </p>
              </div>
              <Link
                to="/teacher/shortage-radar"
                className="inline-flex items-center gap-1 font-['DM_Sans'] text-[13px] font-semibold text-[#0F766E] hover:underline dark:text-[#14B8A6]"
              >
                Open Shortage Radar <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="max-h-80 divide-y divide-[#D4CBBF] overflow-y-auto dark:divide-[#28344B]">
              {topAtRisk.length === 0 ? (
                <p className="py-6 text-sm text-[#059669] dark:text-[#10B981]">
                  All students are in Safe Standing (≥85%).
                </p>
              ) : (
                topAtRisk.map((st) => (
                  <div key={st._id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="font-['DM_Sans'] text-[14px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                        {st.name}
                      </p>
                      <p className="font-['JetBrains_Mono'] text-xs tabular-nums text-[#57534E] dark:text-[#94A3B8]">
                        #{st.usn} • {st.attendedClasses}/{st.totalClasses} classes
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] ${
                          st.percentage < 75
                            ? 'bg-[#E11D48]/15 text-[#E11D48] dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]'
                            : 'bg-[#D97706]/15 text-[#D97706] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B]'
                        }`}
                      >
                        <span className="font-['JetBrains_Mono'] tabular-nums">{st.percentage}%</span> •{' '}
                        {st.percentage < 75 ? 'Critical' : 'Borderline'}
                      </span>
                      <p className="mt-1 text-[12px] text-[#57534E] dark:text-[#94A3B8]">
                        {st.forecastMessage}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="arctic-card flex flex-col justify-between rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
                  Latest Blocked Proxy Alerts
                </h2>
                <p className="font-['DM_Sans'] text-[13px] text-[#57534E] dark:text-[#94A3B8]">
                  Real-time biometric, geofence &amp; token interceptions
                </p>
              </div>
              <Link
                to="/teacher/blocked-proxies"
                className="inline-flex items-center gap-1 font-['DM_Sans'] text-[13px] font-semibold text-[#0F766E] hover:underline dark:text-[#14B8A6]"
              >
                View All Forensics <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="max-h-80 divide-y divide-[#D4CBBF] overflow-y-auto dark:divide-[#28344B]">
              {latestProxies.length === 0 ? (
                <p className="py-6 text-sm text-[#57534E] dark:text-[#94A3B8]">
                  No blocked proxy attempts recorded.
                </p>
              ) : (
                latestProxies.map((log) => (
                  <div key={log._id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-['DM_Sans'] text-[14px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                        {log.studentName}{' '}
                        <span className="font-['JetBrains_Mono'] text-xs tabular-nums text-[#57534E] dark:text-[#94A3B8]">
                          (#{log.usn})
                        </span>
                      </p>
                      <p className="truncate text-[12px] text-[#57534E] dark:text-[#94A3B8]">{log.reason}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="rounded-full bg-[#E11D48]/15 px-2.5 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#E11D48] dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]">
                        {getProxyVector(log.reason)}
                      </span>
                      <p className="mt-1 font-['JetBrains_Mono'] text-[11px] tabular-nums text-[#57534E] dark:text-[#94A3B8]">
                        {new Date(log.attemptedAt || Date.now()).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      <SpatialRadarCard
        spatialRadar={showSessionTelemetry ? analytics?.spatialRadar : null}
        liveRecords={showSessionTelemetry ? records : []}
        proxyLogs={showSessionTelemetry ? combinedProxyLogs : []}
        isLive={Boolean(activeSession)}
      />
    </div>
  );
}
