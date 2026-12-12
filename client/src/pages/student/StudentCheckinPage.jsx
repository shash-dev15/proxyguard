import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  Flashlight,
  KeyRound,
  Loader2,
  QrCode,
  Radio,
  RefreshCw,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import FaceCapture from '../../components/FaceCapture';
import QrCameraScanner from '../../components/QrCameraScanner';
import { useAuth } from '../../context/AuthContext';
import { useStudent } from '../../context/StudentContext';
import { openDeveloperSettings } from '../../utils/developerOptions';

export default function StudentCheckinPage() {
  const { user } = useAuth();
  const {
    activeSessions,
    selectedSession,
    setSelectedSession,
    qrModalOpen,
    setQrModalOpen,
    method,
    setMethod,
    qrInput,
    setQrInput,
    pinInput,
    setPinInput,
    liveDescriptor,
    setLiveDescriptor,
    setLivenessPhase,
    noCameraMode,
    submitting,
    verifyingStep1,
    scanRemainingSec,
    modalError,
    setModalError,
    devOptionsBlocked,
    verifiedReceipt,
    setVerifiedReceipt,
    feedback,
    step1Done,
    step2Done,
    loadData,
    extractTokenFromInput,
    verifyStep1Scan,
    handleSelectSessionForCheckIn,
    handleSaveFaceProfile,
    submitAttendance,
  } = useStudent();

  return (
    <div className="space-y-6">
      {/* QR Scanner Modal */}
      {qrModalOpen && selectedSession && (
        <div
          aria-labelledby="qr-modal-title"
          aria-modal="true"
          role="dialog"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-sm"
        >
          <div className="arctic-card flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] dark:border-[#28344B] dark:bg-[#161E2E]">
            <div className="flex items-center justify-between border-b border-[#D4CBBF] px-5 py-4 dark:border-[#28344B]">
              <div>
                <h2
                  id="qr-modal-title"
                  className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]"
                >
                  Scan Projector QR
                </h2>
                <span className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-[#0F766E]/30 bg-[#0F766E]/10 px-2.5 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0F766E] dark:border-[#14B8A6]/30 dark:bg-[#14B8A6]/15 dark:text-[#14B8A6]">
                  {selectedSession.subjectCode} • {selectedSession.classroomId?.roomNumber}
                </span>
              </div>
              <button
                type="button"
                aria-label="Close scanner"
                onClick={() => setQrModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E2DBD0] text-[#57534E] transition-colors hover:text-[#1C1917] dark:bg-[#1F293D] dark:text-[#94A3B8] dark:hover:text-[#F3F6FC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col items-center justify-center gap-3 bg-[#0F141F] px-4 py-5">
              <div className="mx-auto flex aspect-square w-full max-w-[min(80vw,280px)] items-center justify-center overflow-hidden rounded-2xl border border-[#28344B]">
                <QrCameraScanner
                  onDetected={async ({ token, sessionId, pin }) => {
                    if (token) setQrInput(token);
                    if (pin) setPinInput(pin);
                    const matched = sessionId ? activeSessions.find((s) => s._id === sessionId) : null;
                    if (matched) setSelectedSession(matched);
                    setMethod('face_qr');
                    await verifyStep1Scan({
                      verificationMethod: 'face_qr',
                      token,
                      sessionOverride: matched || (sessionId ? { _id: sessionId } : selectedSession),
                    });
                  }}
                />
              </div>

              <div className="w-full">
                {modalError && (
                  <p className="mb-2 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/15 px-3 py-1.5 text-center text-xs font-semibold text-[#F43F5E]">
                    {modalError}
                  </p>
                )}
                <input
                  value={qrInput}
                  onChange={(e) => {
                    setModalError('');
                    setQrInput(e.target.value);
                  }}
                  placeholder="Or paste QR token / deep-link URL manually"
                  className="w-full rounded-lg border border-[#28344B] bg-[#161E2E]/95 px-3 py-2 font-['JetBrains_Mono'] text-xs text-[#F3F6FC] placeholder-[#94A3B8]/60 focus:border-[#10B981] focus:outline-none"
                />
                <p className="mt-1.5 text-center text-[11px] text-[#94A3B8]">
                  {verifyingStep1
                    ? 'Verifying projector QR & issuing 120s check-in ticket...'
                    : 'Point rear camera at the classroom projector QR code'}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-[#D4CBBF] bg-[#F7F4EE] px-5 py-4 dark:border-[#28344B] dark:bg-[#161E2E]">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={!qrInput.trim() || verifyingStep1}
                  onClick={async () => {
                    setMethod('face_qr');
                    await verifyStep1Scan({
                      verificationMethod: 'face_qr',
                      token: extractTokenFromInput(qrInput),
                    });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
                >
                  {verifyingStep1 ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flashlight className="h-4 w-4" />}
                  <span>{verifyingStep1 ? 'Verifying...' : 'Confirm Token'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMethod('pin_laptop');
                    setQrModalOpen(false);
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] px-4 py-2.5 text-xs font-semibold text-[#1C1917] transition hover:border-[#0F766E] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:hover:border-[#14B8A6]"
                >
                  <KeyRound className="h-4 w-4 text-[#0F766E] dark:text-[#14B8A6]" />
                  <span>Switch to 6-Digit PIN</span>
                </button>
              </div>
              <div className="flex items-center justify-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#059669]/30 bg-[#059669]/15 px-3 py-1 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#059669] dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#10B981]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#059669] dark:bg-[#10B981]" />
                  Step 1 of 3 • Scan QR/PIN
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {devOptionsBlocked && (
        <div className="rounded-2xl border border-[#E11D48]/50 bg-[#E11D48]/10 p-4 dark:border-[#F43F5E]/50 dark:bg-[#F43F5E]/15">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#E11D48] dark:text-[#F43F5E]" />
              <div>
                <p className="font-['Outfit'] text-sm font-bold text-[#E11D48] dark:text-[#F43F5E]">
                  Attendance Blocked: Developer Options Enabled
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#1C1917] dark:text-[#F3F6FC]">
                  Developer Options is ON. Please turn OFF Developer Options in your phone Settings to continue attendance.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openDeveloperSettings}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E11D48] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 dark:bg-[#F43F5E]"
            >
              <Settings className="h-3.5 w-3.5" />
              Open Settings
            </button>
          </div>
        </div>
      )}

      {feedback.message && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'border-[#059669]/40 bg-[#059669]/10 text-[#059669] dark:border-[#10B981]/40 dark:bg-[#10B981]/10 dark:text-[#10B981]'
              : 'border-[#E11D48]/40 bg-[#E11D48]/10 text-[#E11D48] dark:border-[#F43F5E]/40 dark:bg-[#F43F5E]/10 dark:text-[#F43F5E]'
          }`}
        >
          <ShieldAlert className="h-4 w-4 shrink-0" />
          {feedback.message}
        </div>
      )}

      {!user?.hasFaceSetup && (
        <div className="space-y-3 rounded-2xl border border-[#D97706]/40 bg-[#D97706]/10 p-5 dark:border-[#F59E0B]/40 dark:bg-[#F59E0B]/10">
          <div className="flex items-center gap-2 font-['Outfit'] text-[17px] font-semibold text-[#D97706] dark:text-[#F59E0B]">
            <AlertTriangle className="h-5 w-5" />
            Face Biometric Setup Required
          </div>
          <FaceCapture buttonLabel="Save My 128-d Face Descriptor" onCapture={handleSaveFaceProfile} />
        </div>
      )}

      {/* Active Live Sessions List */}
      <section className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-5 dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-[#059669] dark:text-[#10B981]" />
            <h2 className="font-['Outfit'] text-[16px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
              Active Sessions
            </h2>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-2.5 py-1 text-xs font-semibold text-[#1C1917] hover:border-[#0F766E] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:hover:border-[#14B8A6]"
          >
            <RefreshCw className="h-3 w-3" />
            Refresh
          </button>
        </div>

        {activeSessions.length === 0 ? (
          <p className="text-xs text-[#57534E] dark:text-[#94A3B8]">
            No active classes right now. New sessions appear automatically when your teacher starts class.
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {activeSessions.map((sess) => {
              const isSelected = selectedSession?._id === sess._id;
              const isMarked = Boolean(sess.alreadyMarked);
              return (
                <button
                  key={sess._id}
                  type="button"
                  disabled={isMarked}
                  onClick={() => handleSelectSessionForCheckIn(sess)}
                  className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
                    isMarked
                      ? 'cursor-default border-[#059669]/40 bg-[#059669]/10 dark:border-[#10B981]/40 dark:bg-[#10B981]/10'
                      : isSelected
                      ? 'border-[#0F766E] bg-[#0F766E]/10 dark:border-[#14B8A6] dark:bg-[#14B8A6]/15'
                      : 'border-[#D4CBBF] bg-[#E2DBD0]/70 hover:border-[#0F766E] dark:border-[#28344B] dark:bg-[#1F293D]/70 dark:hover:border-[#14B8A6]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#059669] dark:bg-[#10B981]" />
                      <span className="font-['JetBrains_Mono'] text-xs font-bold text-[#0F766E] dark:text-[#14B8A6]">
                        {sess.subjectCode}
                      </span>
                      <span className="text-[11px] text-[#57534E] dark:text-[#94A3B8]">
                        • {sess.classroomId?.roomNumber || 'Room'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-['DM_Sans'] text-[13px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                      {sess.subjectName}
                    </p>
                  </div>
                  {isMarked ? (
                    <span className="ml-2 shrink-0 rounded-lg bg-[#059669] px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-[#10B981]">
                      Already Marked ✓
                    </span>
                  ) : (
                    <span className="ml-2 shrink-0 rounded-lg bg-[#0F766E] px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-[#14B8A6]">
                      Scan QR
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Biometric Check-In Card */}
      <section
        id="checkin-card"
        className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <span className="rounded-full border border-[#0F766E]/30 bg-[#0F766E]/10 px-2.5 py-1 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0F766E] dark:border-[#14B8A6]/30 dark:bg-[#14B8A6]/15 dark:text-[#14B8A6]">
              {selectedSession ? `Live Session • ${selectedSession.subjectCode}` : 'No Active Session'}
            </span>
            <h2 className="mt-2 font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
              Biometric Check-In
            </h2>
          </div>

          {activeSessions.length > 0 && (
            <select
              value={selectedSession?._id || ''}
              onChange={(e) => {
                const found = activeSessions.find((s) => s._id === e.target.value);
                if (found) setSelectedSession(found);
              }}
              className="rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-2.5 py-1.5 text-xs font-semibold text-[#1C1917] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC]"
            >
              {activeSessions.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.subjectCode} ({s.classroomId?.roomNumber})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Step Progress Pills */}
        <div className="mb-6 grid w-full grid-cols-3 gap-1.5">
          <div
            className={`flex min-w-0 items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 font-['DM_Sans'] text-[10.5px] font-semibold uppercase tracking-[0.04em] ${
              verifiedReceipt || step1Done
                ? 'border border-[#059669]/30 bg-[#059669]/15 text-[#059669] dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#10B981]'
                : 'bg-[#0F766E] text-white dark:bg-[#14B8A6]'
            }`}
          >
            <CheckCircle2 className="h-3 w-3 shrink-0" />
            <span className="truncate">1. QR/PIN</span>
          </div>
          <div
            className={`flex min-w-0 items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 font-['DM_Sans'] text-[10.5px] font-semibold uppercase tracking-[0.04em] ${
              verifiedReceipt || step2Done
                ? 'border border-[#059669]/30 bg-[#059669]/15 text-[#059669] dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#10B981]'
                : step1Done
                ? 'bg-[#0F766E] text-white dark:bg-[#14B8A6]'
                : 'bg-[#E2DBD0] text-[#57534E] dark:bg-[#1F293D] dark:text-[#94A3B8]'
            }`}
          >
            <Eye className="h-3 w-3 shrink-0" />
            <span className="truncate">{noCameraMode ? '2. GPS' : '2. Liveness'}</span>
          </div>
          <div
            className={`flex min-w-0 items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 font-['DM_Sans'] text-[10.5px] font-semibold uppercase tracking-[0.04em] ${
              verifiedReceipt
                ? 'bg-[#059669] text-white dark:bg-[#10B981]'
                : 'bg-[#E2DBD0] text-[#57534E] dark:bg-[#1F293D] dark:text-[#94A3B8]'
            }`}
          >
            <CheckCircle2 className="h-3 w-3 shrink-0" />
            <span className="truncate">3. Verified</span>
          </div>
        </div>

        {verifiedReceipt ? (
          <div className="my-4 flex flex-col items-center justify-center text-center">
            <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#059669] bg-[#059669]/15 shadow-lg dark:border-[#10B981] dark:bg-[#10B981]/15">
              <CheckCircle2 className="h-10 w-10 text-[#059669] dark:text-[#10B981]" />
            </div>
            <h3 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
              Attendance Verified
            </h3>
            <p className="mt-1 text-xs text-[#57534E] dark:text-[#94A3B8]">
              {verifiedReceipt.subjectCode} • {verifiedReceipt.subjectName} • {verifiedReceipt.roomNumber}
            </p>

            <div className="mt-6 grid w-full grid-cols-2 gap-3 rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] p-4 text-left font-['JetBrains_Mono'] text-[12px] dark:border-[#28344B] dark:bg-[#1F293D]">
              <div>
                <p className="text-[11px] text-[#57534E] dark:text-[#94A3B8]">TIMESTAMP</p>
                <p className="mt-0.5 tabular-nums text-[#1C1917] dark:text-[#F3F6FC]">
                  {new Date(verifiedReceipt.markedAt).toLocaleTimeString()}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#57534E] dark:text-[#94A3B8]">METHOD</p>
                <p className="mt-0.5 text-[#059669] dark:text-[#10B981]">{verifiedReceipt.methodLabel}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#57534E] dark:text-[#94A3B8]">GEOFENCE</p>
                <p className="mt-0.5 text-[#1C1917] dark:text-[#F3F6FC]">
                  Within {verifiedReceipt.distanceFromCenter}m • Verified
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#57534E] dark:text-[#94A3B8]">UPDATED %</p>
                <p className="mt-0.5 font-bold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                  {verifiedReceipt.updatedPercentage}%
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setVerifiedReceipt(null)}
              className="mt-4 w-full rounded-xl border border-[#059669]/30 bg-[#059669]/15 px-4 py-2.5 text-[14px] font-semibold text-[#059669] transition hover:bg-[#059669]/25 dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#10B981]"
            >
              Done
            </button>
          </div>
        ) : !selectedSession ? (
          <div className="rounded-xl border border-dashed border-[#D4CBBF] bg-[#E2DBD0] p-6 text-center dark:border-[#28344B] dark:bg-[#1F293D]">
            <p className="text-[14px] text-[#57534E] dark:text-[#94A3B8]">
              No live session running right now. Click Refresh when your teacher starts a session.
            </p>
            <button
              type="button"
              onClick={loadData}
              className="mt-3 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
            >
              Refresh Sessions
            </button>
          </div>
        ) : selectedSession.alreadyMarked ? (
          <div className="rounded-xl border border-[#059669]/40 bg-[#059669]/10 p-6 text-center dark:border-[#10B981]/40 dark:bg-[#10B981]/15">
            <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-[#059669] dark:text-[#10B981]" />
            <h3 className="font-['Outfit'] text-[17px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
              Your attendance is already marked
            </h3>
            <p className="mt-1 font-['DM_Sans'] text-xs text-[#57534E] dark:text-[#94A3B8]">
              {selectedSession.subjectCode} • {selectedSession.subjectName}
              {selectedSession.markedAt
                ? ` • Recorded at ${new Date(selectedSession.markedAt).toLocaleTimeString()}`
                : ''}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {noCameraMode ? (
              <div className="rounded-xl border border-[#D97706]/40 bg-[#D97706]/10 p-3 text-xs font-medium text-[#D97706] dark:border-[#F59E0B]/40 dark:bg-[#F59E0B]/10 dark:text-[#F59E0B]">
                Laptop No-Camera Mode: No webcam detected. Enter the live 5s 6-digit PIN below.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] p-3 dark:border-[#28344B] dark:bg-[#1F293D]">
                  <div className="min-w-0 flex-1">
                    <p className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                      Step 1: Projector QR Verification
                    </p>
                    <p className="truncate font-['JetBrains_Mono'] text-xs text-[#1C1917] dark:text-[#F3F6FC]">
                      {step1Done
                        ? `QR Verified ✓ (${scanRemainingSec}s window)`
                        : 'Scan live projector QR to unlock 120s window'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setModalError('');
                      setMethod('face_qr');
                      setQrModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#115E59] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
                  >
                    <QrCode className="h-4 w-4" />
                    {step1Done ? 'Rescan QR' : 'Scan Projector QR'}
                  </button>
                </div>

                {step1Done && !qrModalOpen && method === 'face_qr' ? (
                  <>
                    <div
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                        scanRemainingSec <= 20
                          ? 'border-[#E11D48]/40 bg-[#E11D48]/10 text-[#E11D48] dark:border-[#F43F5E]/40 dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]'
                          : 'border-[#059669]/30 bg-[#059669]/10 text-[#059669] dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#10B981]'
                      }`}
                    >
                      <span>Step 2 Unlocked • Complete Blink &amp; GPS</span>
                      <span className="font-['JetBrains_Mono'] tabular-nums">{scanRemainingSec}s left</span>
                    </div>

                    <FaceCapture
                      variant="circle"
                      buttonLabel="Step 2: Verify Blink & Live Face"
                      onPhaseChange={setLivenessPhase}
                      onCapture={(desc) => setLiveDescriptor(desc)}
                    />

                    <button
                      type="button"
                      disabled={submitting || !step1Done || !liveDescriptor}
                      onClick={() => submitAttendance('face_qr')}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#10B981] dark:hover:bg-[#059669]"
                    >
                      {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                      Submit Face + QR Attendance
                    </button>
                  </>
                ) : (
                  <div className="rounded-xl border border-dashed border-[#D4CBBF] bg-[#E2DBD0]/60 p-4 text-center text-xs text-[#57534E] dark:border-[#28344B] dark:bg-[#1F293D]/60 dark:text-[#94A3B8]">
                    Complete <strong className="text-[#1C1917] dark:text-[#F3F6FC]">Step 1 (Scan Projector QR or enter 6-Digit PIN)</strong> first to unlock Step 2 Blink Liveness.
                  </div>
                )}
              </>
            )}

            <div className="border-t border-[#D4CBBF] pt-4 dark:border-[#28344B]">
              <label
                htmlFor="quick-pin"
                className="mb-2 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]"
              >
                {noCameraMode ? 'Laptop No-Camera 6-Digit PIN' : 'Camera unavailable? Quick PIN Fallback'}
              </label>
              <div className="flex gap-2">
                <input
                  id="quick-pin"
                  maxLength={6}
                  value={pinInput}
                  onChange={(e) => {
                    setMethod('pin_laptop');
                    setPinInput(e.target.value);
                  }}
                  placeholder="Enter 6-digit projector PIN"
                  type="text"
                  className="flex-1 rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['JetBrains_Mono'] text-[14px] tabular-nums text-[#1C1917] placeholder-[#57534E]/70 focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:placeholder-[#94A3B8]/70 dark:focus:border-[#14B8A6]"
                />
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitAttendance('pin_laptop')}
                  className="shrink-0 rounded-lg bg-[#0F766E] px-4 py-2 text-[14px] font-semibold text-white transition hover:bg-[#115E59] disabled:opacity-50 dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
                >
                  {submitting ? 'Verifying...' : 'Verify'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
