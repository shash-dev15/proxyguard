import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { CheckCircle2, Lock, Maximize2, Minimize2, Play, Plus, RotateCcw, ShieldCheck, Square, UserCheck } from 'lucide-react';
import { useTeacher } from '../../context/TeacherContext';
import SpatialRadarCard from '../../components/SpatialRadarCard';
import AddClassroomModal from '../../components/AddClassroomModal';
import AddSubjectModal from '../../components/AddSubjectModal';
import AddTimeSlotModal from '../../components/AddTimeSlotModal';

export default function ProjectorPage() {
  const {
    classrooms,
    subjects,
    timeSlots,
    activeSession,
    records,
    combinedProxyLogs,
    analytics,
    countdownRemaining,
    selectedSubjectId,
    selectedClassroomId,
    selectedTimeSlotId,
    isContextSaved,
    activeOrLastSessionId,
    selectSubject,
    selectClassroom,
    selectTimeSlot,
    saveContext,
    startSession,
    endSession,
  } = useTeacher();
  const showSessionTelemetry = Boolean(activeSession || activeOrLastSessionId);

  const [fullscreen, setFullscreen] = useState(false);
  const [addClassroomOpen, setAddClassroomOpen] = useState(false);
  const [addSubjectOpen, setAddSubjectOpen] = useState(false);
  const [addTimeSlotOpen, setAddTimeSlotOpen] = useState(false);

  const totalRosterCount = analytics?.totalStudents || 0;
  const formattedPin = activeSession?.currentPin
    ? `${activeSession.currentPin.slice(0, 3)} ${activeSession.currentPin.slice(3)}`
    : '--- ---';
  const qrPayload = activeSession
    ? `${window.location.origin}/student?session=${activeSession._id}&pin=${activeSession.currentPin}&token=${encodeURIComponent(activeSession.currentToken)}`
    : '';
  const barWidthPct = Math.max(0, Math.min(100, (countdownRemaining / 5) * 100));

  const stageContent = activeSession && (
    <div
      className={
        fullscreen
          ? 'fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto bg-[#0F141F] p-6 text-[#F3F6FC] sm:p-10'
          : 'rounded-2xl border border-[#28344B] bg-[#161E2E] p-6 text-[#F3F6FC] shadow-xl md:p-8'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#28344B] pb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#28344B] bg-[#1F293D]">
            <ShieldCheck className="h-5 w-5 text-[#14B8A6]" />
          </div>
          <div>
            <p className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#14B8A6]">
              Live Projector Stage
            </p>
            <h2 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#F3F6FC]">
              {activeSession.subjectCode}: {activeSession.subjectName} •{' '}
              {activeSession.classroomId?.roomNumber}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#10B981]/30 bg-[#10B981]/15 px-3.5 py-1.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#10B981]">
            <span className="animate-pulse-dot h-2.5 w-2.5 rounded-full bg-[#10B981]" />
            LIVE SESSION • TOKEN ROTATING
          </span>
          <div className="flex items-center gap-2 rounded-xl border border-[#28344B] bg-[#1F293D] px-3.5 py-1.5">
            <UserCheck className="h-4 w-4 text-[#10B981]" />
            <span className="font-['JetBrains_Mono'] text-sm font-bold tabular-nums text-[#F3F6FC]">
              {records.length} / {totalRosterCount} Present
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#28344B] bg-[#1F293D] px-3.5 py-2 text-[13px] font-semibold text-[#F3F6FC] transition hover:border-[#14B8A6]"
          >
            {fullscreen ? (
              <>
                <Minimize2 className="h-4 w-4 text-[#14B8A6]" />
                Exit Fullscreen
              </>
            ) : (
              <>
                <Maximize2 className="h-4 w-4 text-[#14B8A6]" />
                Fullscreen Mode
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setFullscreen(false);
              endSession();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F43F5E] px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-rose-600"
          >
            <Square className="h-3.5 w-3.5" />
            End Session
          </button>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-10 py-8 lg:flex-row">
        {/* Always Pure #F7F4EE QR Container */}
        <div className="inline-flex flex-col items-center gap-3 rounded-2xl bg-white p-4 shadow-2xl">
          <QRCodeSVG
            value={qrPayload}
            size={fullscreen ? 320 : 256}
            bgColor="#ffffff"
            fgColor="#000000"
            level="H"
          />
          <span className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E]">
            SCAN TO CHECK IN
          </span>
        </div>

        <div className="w-full max-w-xl space-y-6 rounded-2xl border border-[#28344B] bg-[#1F293D]/60 p-8 text-center shadow-2xl">
          <p className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#14B8A6]">
            Active Verification PIN
          </p>
          <p
            className={
              fullscreen
                ? "select-all font-['JetBrains_Mono'] text-[64px] leading-none font-extrabold tracking-[0.16em] tabular-nums text-[#F3F6FC] sm:text-[96px]"
                : "select-all font-['JetBrains_Mono'] text-[44px] leading-none font-extrabold tracking-[0.14em] tabular-nums text-[#F3F6FC] sm:text-[52px]"
            }
          >
            {formattedPin}
          </p>
          <div className="space-y-2">
            <div className="flex items-center justify-between font-['DM_Sans'] text-xs text-[#94A3B8]">
              <span>Dynamic cryptographic token rotation</span>
              <span className="font-['JetBrains_Mono'] font-bold tabular-nums text-[#F3F6FC]">
                {countdownRemaining.toFixed(1)}s
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-[#28344B]">
              <div
                className="h-full rounded-full bg-[#14B8A6] transition-all duration-75 ease-linear"
                style={{ width: `${barWidthPct}%` }}
              />
            </div>
            <p className="text-xs text-[#94A3B8]">5.0s rotation • 2.5s mobile lag grace buffer</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <AddClassroomModal open={addClassroomOpen} onClose={() => setAddClassroomOpen(false)} />
      <AddSubjectModal open={addSubjectOpen} onClose={() => setAddSubjectOpen(false)} />
      <AddTimeSlotModal open={addTimeSlotOpen} onClose={() => setAddTimeSlotOpen(false)} />
      <div>
        <h1 className="font-['Outfit'] text-[28px] leading-[1.2] font-bold tracking-[-0.025em] text-[#1C1917] dark:text-[#F3F6FC]">
          Live Classroom Projector
        </h1>
        <p className="mt-1 font-['DM_Sans'] text-[14px] leading-[1.5] text-[#57534E] dark:text-[#94A3B8]">
          High-contrast classroom projection with 5.0-second rotating cryptographic QR &amp; PIN.
        </p>
      </div>

      {activeSession ? (
        stageContent
      ) : (
        <div className="rounded-2xl border border-[#28344B] bg-[#161E2E] p-8 text-[#F3F6FC] shadow-xl">
          <h2 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em]">
            Start a Live Projector Session
          </h2>
          <p className="mt-1 text-[14px] text-[#94A3B8]">
            Choose a subject and calibrated classroom to project the live QR code and 6-digit PIN.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startSession();
            }}
            className="mt-6 grid grid-cols-1 items-end gap-3 md:grid-cols-3 xl:grid-cols-[1fr_1fr_1fr_auto_auto]"
          >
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
                className="h-11 w-full rounded-xl border border-[#28344B] bg-[#1F293D] px-3.5 font-['DM_Sans'] text-sm font-medium text-[#F3F6FC]"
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
                className="h-11 w-full rounded-xl border border-[#28344B] bg-[#1F293D] px-3.5 font-['DM_Sans'] text-sm font-medium text-[#F3F6FC]"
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
                className="h-11 w-full rounded-xl border border-[#28344B] bg-[#1F293D] px-3.5 font-['DM_Sans'] text-sm font-medium text-[#F3F6FC]"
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
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#14B8A6] px-5 font-['DM_Sans'] text-sm font-semibold text-white hover:bg-[#2DD4BF] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Play className="h-4 w-4" />
              Launch Projector
            </button>
          </form>
        </div>
      )}

      {/* Live Verified Check-In Feed */}
      <section className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
            <CheckCircle2 className="h-5 w-5 text-[#059669] dark:text-[#10B981]" />
            Live Verified Check-In Feed
          </h3>
          <span className="rounded-full bg-[#059669]/15 px-3 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] tabular-nums text-[#059669] dark:bg-[#10B981]/15 dark:text-[#10B981]">
            {records.length} Verified
          </span>
        </div>

        {records.length === 0 ? (
          <p className="text-[14px] text-[#57534E] dark:text-[#94A3B8]">
            {activeSession
              ? 'Waiting for students to scan QR or enter 6-digit PIN...'
              : 'Start a session to stream live check-ins.'}
          </p>
        ) : (
          <div className="grid max-h-80 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {records.map((r) => (
              <div
                key={r._id}
                className="flex items-center justify-between rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] px-4 py-3 dark:border-[#28344B] dark:bg-[#1F293D]"
              >
                <div>
                  <p className="font-['DM_Sans'] text-[14px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                    {r.studentId?.name}
                  </p>
                  <p className="font-['JetBrains_Mono'] text-xs tabular-nums text-[#57534E] dark:text-[#94A3B8]">
                    #{r.studentId?.usn || 'STUDENT'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="rounded-full bg-[#059669]/15 px-2.5 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#059669] dark:bg-[#10B981]/15 dark:text-[#10B981]">
                    {r.verificationMethod}
                  </span>
                  <p className="mt-1 font-['JetBrains_Mono'] text-[11px] tabular-nums text-[#57534E] dark:text-[#94A3B8]">
                    {r.distanceFromCenter}m • {new Date(r.markedAt).toLocaleTimeString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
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
