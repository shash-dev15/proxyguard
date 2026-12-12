import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, RefreshCw } from 'lucide-react';

function parseScannedQr(rawText) {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return { token: '' };

  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object') {
      return {
        token: parsed.token || '',
        sessionId: parsed.sessionId || '',
        pin: parsed.pin || '',
      };
    }
  } catch {
    // Not JSON; try deep-link URL
  }

  if (trimmed.includes('token=') || trimmed.startsWith('http')) {
    try {
      const url = new URL(trimmed);
      return {
        token: url.searchParams.get('token') || '',
        sessionId: url.searchParams.get('session') || '',
        pin: url.searchParams.get('pin') || '',
      };
    } catch {
      // Fallback to raw text
    }
  }

  return { token: trimmed };
}

export default function QrCameraScanner({ onDetected }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const detectedRef = useRef(false);

  const [cameraError, setCameraError] = useState('');
  const [cameraActive, setCameraActive] = useState(false);

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const startScanner = async () => {
    stopCamera();
    setCameraError('');
    detectedRef.current = false;

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API unavailable. Paste the QR token or switch to 6-Digit PIN.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 640 },
          height: { ideal: 640 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraActive(true);

      const scanFrame = () => {
        if (detectedRef.current) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas && video.readyState >= 2 && video.videoWidth > 0) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height, {
              inversionAttempts: 'dontInvert',
            });
            if (code?.data) {
              const parsed = parseScannedQr(code.data);
              if (parsed.token) {
                detectedRef.current = true;
                stopCamera();
                onDetected({ ...parsed, raw: code.data });
                return;
              }
            }
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };

      rafRef.current = requestAnimationFrame(scanFrame);
    } catch {
      setCameraError('Could not access rear camera. Allow camera permission or paste token / use PIN.');
    }
  };

  useEffect(() => {
    startScanner();
    return () => stopCamera();
  }, []);

  return (
    <div className="relative mx-auto flex aspect-square w-full max-w-[min(80vw,280px)] items-center justify-center overflow-hidden rounded-2xl bg-[#0F141F]">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="h-full w-full object-cover"
      />
      <canvas ref={canvasRef} className="hidden" />

      {/* Viewfinder brackets */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="relative h-[72%] w-[72%]">
          <div className="absolute left-0 top-0 h-8 w-8 rounded-tl-xl border-l-4 border-t-4 border-[#10B981]" />
          <div className="absolute right-0 top-0 h-8 w-8 rounded-tr-xl border-r-4 border-t-4 border-[#10B981]" />
          <div className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-xl border-b-4 border-l-4 border-[#14B8A6]" />
          <div className="absolute bottom-0 right-0 h-8 w-8 rounded-br-xl border-b-4 border-r-4 border-[#14B8A6]" />
          {cameraActive && (
            <div className="absolute inset-x-3 top-1/2 h-0.5 -translate-y-1/2 animate-pulse bg-gradient-to-r from-transparent via-[#10B981] to-transparent shadow-[0_0_12px_#10B981]" />
          )}
        </div>
      </div>

      {cameraError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0F141F]/90 p-6 text-center">
          <Camera className="h-8 w-8 text-[#F59E0B]" />
          <p className="text-xs font-medium text-[#F3F6FC]">{cameraError}</p>
          <button
            type="button"
            onClick={startScanner}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#14B8A6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2DD4BF]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Camera
          </button>
        </div>
      )}
    </div>
  );
}
