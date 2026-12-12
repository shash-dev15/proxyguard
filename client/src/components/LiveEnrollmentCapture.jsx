import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Eye, Loader2, RefreshCw } from 'lucide-react';
import { extractFaceDescriptor, loadFaceModels } from '../utils/faceApi';
import { loadFaceLandmarker, waitForBlink } from '../utils/liveness';

const POSES = [
  { id: 1, title: 'Pose 1/5', instruction: 'Look straight ahead & blink' },
  { id: 2, title: 'Pose 2/5', instruction: 'Turn head slightly left & blink' },
  { id: 3, title: 'Pose 3/5', instruction: 'Turn head slightly right & blink' },
  { id: 4, title: 'Pose 4/5', instruction: 'Tilt head slightly up & blink' },
  { id: 5, title: 'Pose 5/5', instruction: 'Neutral smile & blink' },
];

export default function LiveEnrollmentCapture({ onEnrollmentChange }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [modelsReady, setModelsReady] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [statusPhase, setStatusPhase] = useState('idle');
  const [blinkRemainingMs, setBlinkRemainingMs] = useState(5000);
  const [captures, setCaptures] = useState([]);
  const [error, setError] = useState('');

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch {
      setError('Live camera access is required (gallery uploads are disabled).');
    }
  };

  useEffect(() => {
    let mounted = true;
    Promise.all([loadFaceModels(), loadFaceLandmarker()])
      .then(() => {
        if (mounted) setModelsReady(true);
      })
      .catch(() => {
        if (mounted) setError('Failed to load face/liveness models from CDN.');
      });

    startCamera();

    return () => {
      mounted = false;
      stopCamera();
    };
  }, []);

  const currentPoseIndex = captures.length;
  const isComplete = captures.length === POSES.length;
  const activePose = POSES[Math.min(currentPoseIndex, POSES.length - 1)];

  const captureThumbnail = (videoEl) => {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 120;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.75);
    }
    return '';
  };

  const handleCapturePose = async () => {
    if (!videoRef.current || !cameraActive || isComplete) return;
    setError('');
    setStatusPhase('blink');
    setBlinkRemainingMs(5000);

    try {
      await waitForBlink(videoRef.current, 5000, (rem) => setBlinkRemainingMs(rem));
      setStatusPhase('extracting');
      const descriptor = await extractFaceDescriptor(videoRef.current);
      const thumbnail = captureThumbnail(videoRef.current);

      const next = [
        ...captures,
        {
          poseId: activePose.id,
          label: activePose.instruction,
          descriptor,
          thumbnail,
        },
      ];
      setCaptures(next);
      setStatusPhase('idle');

      if (onEnrollmentChange) {
        onEnrollmentChange({
          descriptors: next.map((c) => c.descriptor),
          livenessVerified: next.length === POSES.length,
        });
      }
    } catch (err) {
      setStatusPhase('idle');
      setError(err.message || 'Blink liveness or face extraction failed. Try again.');
    }
  };

  const handleReset = () => {
    setCaptures([]);
    setError('');
    setStatusPhase('idle');
    if (onEnrollmentChange) {
      onEnrollmentChange({ descriptors: [], livenessVerified: false });
    }
  };

  const busy = statusPhase === 'blink' || statusPhase === 'extracting';

  return (
    <div className="space-y-3 rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] p-4 dark:border-[#28344B] dark:bg-[#1F293D]">
      <div className="flex flex-wrap items-center justify-between gap-2 font-['DM_Sans'] text-xs text-[#57534E] dark:text-[#94A3B8]">
        <span className="flex items-center gap-1.5 font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
          <Camera className="h-4 w-4 text-[#0F766E] dark:text-[#14B8A6]" />
          5-Pose Live Camera Enrollment (No Uploads)
        </span>
        <span
          className={
            modelsReady
              ? 'font-semibold text-[#059669] dark:text-[#10B981]'
              : 'font-semibold text-[#D97706] dark:text-[#F59E0B]'
          }
        >
          {modelsReady ? 'MediaPipe + Face-API Ready' : 'Loading CDN Models...'}
        </span>
      </div>

      {/* Progress Dots (1/5 to 5/5) */}
      <div className="flex items-center justify-between gap-2 rounded-lg border border-[#D4CBBF] bg-[#F7F4EE] px-3 py-2 dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="flex items-center gap-2">
          {POSES.map((pose, idx) => {
            const done = idx < captures.length;
            const current = idx === currentPoseIndex && !isComplete;
            return (
              <div
                key={pose.id}
                className={`flex h-6 w-6 items-center justify-center rounded-full font-['JetBrains_Mono'] text-[11px] font-bold transition ${
                  done
                    ? 'bg-[#059669] text-white dark:bg-[#10B981] dark:text-[#0F141F]'
                    : current
                    ? 'border-2 border-[#0F766E] bg-[#0F766E]/15 text-[#0F766E] dark:border-[#14B8A6] dark:bg-[#14B8A6]/20 dark:text-[#14B8A6]'
                    : 'bg-[#E2DBD0] text-[#57534E] dark:bg-[#1F293D] dark:text-[#94A3B8]'
                }`}
              >
                {done ? '✓' : pose.id}
              </div>
            );
          })}
        </div>
        <span className="font-['JetBrains_Mono'] text-xs font-bold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
          {captures.length}/5 Captured
        </span>
      </div>

      {/* Active Pose Instruction Banner */}
      <div className="rounded-lg border border-[#0F766E]/30 bg-[#0F766E]/10 px-3 py-2 text-center font-['DM_Sans'] text-xs font-semibold text-[#0F766E] dark:border-[#14B8A6]/30 dark:bg-[#14B8A6]/15 dark:text-[#2DD4BF]">
        {isComplete
          ? 'All 5 live poses verified! Click "Complete Registration" below.'
          : `${activePose.title}: ${activePose.instruction}`}
      </div>

      {/* Live Video Stream */}
      <div className="relative mx-auto flex h-[min(46vh,340px)] w-full max-w-[min(82vw,310px)] items-center justify-center overflow-hidden rounded-2xl border border-[#D4CBBF] bg-[#0F141F] dark:border-[#28344B]">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="h-full w-full -scale-x-100 object-cover"
        />

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-[74%] w-[68%] rounded-[999px] border-2 border-dashed border-[#2DD4BF]/75" />
        </div>

        {!cameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0F141F]/80">
            <button
              type="button"
              onClick={startCamera}
              className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
            >
              Enable Live Camera
            </button>
          </div>
        )}

        {statusPhase === 'blink' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0F141F]/70 p-4 text-center">
            <Eye className="h-8 w-8 animate-pulse text-[#10B981]" />
            <p className="font-['Outfit'] text-sm font-bold text-[#F3F6FC]">
              Blink now ({(blinkRemainingMs / 1000).toFixed(1)}s)
            </p>
            <p className="font-['DM_Sans'] text-xs text-[#94A3B8]">{activePose.instruction}</p>
          </div>
        )}

        {statusPhase === 'extracting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0F141F]/75">
            <Loader2 className="h-7 w-7 animate-spin text-[#14B8A6]" />
            <p className="text-xs font-medium text-[#F3F6FC]">Extracting 128-D face vector...</p>
          </div>
        )}
      </div>

      {/* 5 Live Angle Thumbnails */}
      <div className="grid grid-cols-5 gap-2">
        {POSES.map((pose, idx) => {
          const item = captures[idx];
          return (
            <div
              key={pose.id}
              className={`relative aspect-[4/3] overflow-hidden rounded-lg border ${
                item
                  ? 'border-[#059669] dark:border-[#10B981]'
                  : 'border-dashed border-[#D4CBBF] bg-[#F7F4EE]/60 dark:border-[#28344B] dark:bg-[#161E2E]/60'
              }`}
            >
              {item?.thumbnail ? (
                <>
                  <img
                    src={item.thumbnail}
                    alt={pose.instruction}
                    className="h-full w-full object-cover"
                  />
                  <CheckCircle2 className="absolute right-1 top-1 h-3.5 w-3.5 rounded-full bg-white text-[#059669] dark:text-[#10B981]" />
                </>
              ) : (
                <div className="flex h-full items-center justify-center font-['JetBrains_Mono'] text-[10px] text-[#57534E] dark:text-[#94A3B8]">
                  #{pose.id}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {error && <p className="text-xs font-medium text-[#E11D48] dark:text-[#F43F5E]">{error}</p>}

      <div className="flex items-center gap-2">
        {!isComplete ? (
          <button
            type="button"
            disabled={!modelsReady || !cameraActive || busy}
            onClick={handleCapturePose}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 font-['DM_Sans'] text-xs font-semibold text-white transition hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy
              ? 'Verifying Blink Liveness...'
              : `Capture ${activePose.title} (Blink to Verify)`}
          </button>
        ) : (
          <div className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-[#059669]/40 bg-[#059669]/15 px-4 py-2 text-xs font-semibold text-[#059669] dark:border-[#10B981]/40 dark:bg-[#10B981]/15 dark:text-[#10B981]">
            <CheckCircle2 className="h-4 w-4" />
            5/5 Live Biometric Poses Enrolled
          </div>
        )}

        <button
          type="button"
          onClick={handleReset}
          disabled={busy || captures.length === 0}
          title="Reset 5-pose enrollment"
          className="rounded-lg border border-[#D4CBBF] bg-[#F7F4EE] p-2.5 text-[#1C1917] hover:border-[#0F766E] disabled:opacity-40 dark:border-[#28344B] dark:bg-[#161E2E] dark:text-[#F3F6FC] dark:hover:border-[#14B8A6]"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
