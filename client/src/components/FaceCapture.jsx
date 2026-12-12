import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Eye, Loader2, RefreshCw } from 'lucide-react';
import { extractFaceDescriptor, loadFaceModels } from '../utils/faceApi';
import { loadFaceLandmarker, waitForBlink } from '../utils/liveness';

export default function FaceCapture({
  onCapture,
  onPhaseChange,
  buttonLabel = 'Capture Face Descriptor',
  autoStart = true,
  variant = 'rect',
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [modelsReady, setModelsReady] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [statusPhase, setStatusPhase] = useState('idle');
  const [blinkRemainingMs, setBlinkRemainingMs] = useState(5000);
  const [error, setError] = useState('');

  const updatePhase = (phase) => {
    setStatusPhase(phase);
    if (onPhaseChange) onPhaseChange(phase);
  };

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
      setError('Unable to access webcam. Please allow camera permission.');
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

    if (autoStart) {
      startCamera();
    }

    return () => {
      mounted = false;
      stopCamera();
    };
  }, [autoStart]);

  const handleCapture = async () => {
    if (!videoRef.current || !cameraActive) return;
    setError('');
    updatePhase('blink');
    setBlinkRemainingMs(5000);

    try {
      await waitForBlink(videoRef.current, 5000, (rem) => setBlinkRemainingMs(rem));
      updatePhase('extracting');
      const descriptor = await extractFaceDescriptor(videoRef.current);
      updatePhase('done');
      onCapture(descriptor);
    } catch (err) {
      updatePhase('idle');
      setError(err.message || 'Liveness or face detection failed.');
    }
  };

  const busy = statusPhase === 'blink' || statusPhase === 'extracting';

  return (
    <div className="space-y-3 rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] p-4 dark:border-[#28344B] dark:bg-[#1F293D]">
      <div className="flex items-center justify-between font-['DM_Sans'] text-xs text-[#57534E] dark:text-[#94A3B8]">
        <span className="flex items-center gap-1.5 font-medium">
          <Camera className="h-4 w-4 text-[#059669] dark:text-[#10B981]" />
          Blink Liveness + 128-d Face Vector
        </span>
        <span
          className={
            modelsReady
              ? 'font-semibold text-[#059669] dark:text-[#10B981]'
              : 'font-semibold text-[#D97706] dark:text-[#F59E0B]'
          }
        >
          {modelsReady ? 'Models + Liveness Ready' : 'Loading CDN Models...'}
        </span>
      </div>

      {variant === 'circle' ? (
        <div className="relative flex flex-col items-center justify-center py-2">
          <div className="relative mx-auto h-[min(46vh,340px)] w-full max-w-[min(82vw,310px)] overflow-hidden rounded-2xl border-2 border-[#0F766E] bg-[#0F141F] shadow-lg dark:border-[#14B8A6]">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="h-full w-full -scale-x-100 object-cover"
            />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="liveness-ring h-[76%] w-[72%] rounded-[999px] border-2 border-dashed border-[#2DD4BF]/80 opacity-85" />
            </div>
            {!cameraActive && (
              <button
                type="button"
                onClick={startCamera}
                className="absolute inset-0 m-auto h-fit w-fit rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#115E59] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
              >
                Enable Camera
              </button>
            )}
          </div>
          <p className="mt-3 flex items-center gap-1.5 font-['DM_Sans'] text-xs text-[#0F766E] dark:text-[#2DD4BF]">
            <Eye className="h-4 w-4" />
            {statusPhase === 'blink'
              ? `Blink now (${(blinkRemainingMs / 1000).toFixed(1)}s)...`
              : 'Align face inside oval & blink naturally'}
          </p>
        </div>
      ) : (
        <div className="relative mx-auto flex h-[min(46vh,340px)] w-full max-w-[min(82vw,310px)] items-center justify-center overflow-hidden rounded-2xl border border-[#D4CBBF] bg-[#0F141F] dark:border-[#28344B]">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="h-full w-full -scale-x-100 object-cover"
          />

          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-[74%] w-[68%] rounded-[999px] border border-dashed border-[#2DD4BF]/70" />
          </div>

          {statusPhase === 'blink' && (
            <div className="absolute inset-x-4 bottom-4 flex items-center justify-between rounded-lg border border-[#F59E0B]/50 bg-[#161E2E]/95 px-3 py-2 text-xs font-semibold text-[#F59E0B]">
              <span className="flex items-center gap-1.5">
                <Eye className="h-4 w-4 animate-pulse" />
                Please blink now to verify liveness
              </span>
              <span className="font-['JetBrains_Mono'] tabular-nums">
                {(blinkRemainingMs / 1000).toFixed(1)}s
              </span>
            </div>
          )}

          {!cameraActive && (
            <button
              type="button"
              onClick={startCamera}
              className="absolute rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#115E59] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
            >
              Enable Camera
            </button>
          )}
        </div>
      )}

      {error && <p className="text-xs font-medium text-[#E11D48] dark:text-[#F43F5E]">{error}</p>}

      {statusPhase === 'done' && !error && (
        <div className="flex items-center gap-2 rounded-lg border border-[#059669]/30 bg-[#059669]/10 px-3 py-2 text-xs font-medium text-[#059669] dark:border-[#10B981]/30 dark:bg-[#10B981]/10 dark:text-[#10B981]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Blink liveness verified &amp; 128-number face descriptor extracted.
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          disabled={!modelsReady || !cameraActive || busy}
          onClick={handleCapture}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#059669] px-4 py-2 font-['DM_Sans'] text-[14px] font-semibold text-white transition hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#10B981] dark:hover:bg-[#059669]"
        >
          {statusPhase === 'blink' ? (
            <>
              <Eye className="h-4 w-4 animate-pulse" />
              Waiting for Blink ({(blinkRemainingMs / 1000).toFixed(1)}s)...
            </>
          ) : statusPhase === 'extracting' ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Extracting Descriptor...
            </>
          ) : (
            <>
              <Camera className="h-4 w-4" />
              {buttonLabel}
            </>
          )}
        </button>

        {cameraActive && (
          <button
            type="button"
            onClick={() => {
              updatePhase('idle');
              stopCamera();
              startCamera();
            }}
            title="Restart Camera"
            className="rounded-lg border border-[#D4CBBF] bg-[#F7F4EE] p-2 text-[#1C1917] hover:border-[#0F766E] dark:border-[#28344B] dark:bg-[#161E2E] dark:text-[#F3F6FC] dark:hover:border-[#14B8A6]"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
