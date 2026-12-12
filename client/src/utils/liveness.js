import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task';

let landmarkerInstance = null;
let landmarkerPromise = null;

/**
 * Loads MediaPipe FaceLandmarker with outputFaceBlendshapes enabled.
 */
export async function loadFaceLandmarker() {
  if (landmarkerInstance) return landmarkerInstance;
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks(WASM_URL);
      landmarkerInstance = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: 'GPU',
        },
        outputFaceBlendshapes: true,
        runningMode: 'VIDEO',
        numFaces: 1,
      });
      return landmarkerInstance;
    })();
  }
  return landmarkerPromise;
}

/**
 * Requires the user to blink (eyeBlinkLeft > 0.5 or eyeBlinkRight > 0.5) within timeoutMs (default 5000ms).
 * Blocks static photo spoofs before extracting the 128-d face descriptor.
 */
export async function waitForBlink(videoElement, timeoutMs = 5000, onRemainingChange) {
  const landmarker = await loadFaceLandmarker();
  const startTime = performance.now();

  return new Promise((resolve, reject) => {
    let rafId = null;

    const checkFrame = () => {
      const now = performance.now();
      const elapsed = now - startTime;
      const remaining = Math.max(0, timeoutMs - elapsed);
      if (onRemainingChange) {
        onRemainingChange(remaining);
      }

      if (elapsed >= timeoutMs) {
        if (rafId) cancelAnimationFrame(rafId);
        reject(new Error('Liveness check failed: blink not detected within 5 seconds (photo spoof blocked).'));
        return;
      }

      if (videoElement.readyState >= 2) {
        const results = landmarker.detectForVideo(videoElement, now);
        const categories = results?.faceBlendshapes?.[0]?.categories || [];
        const leftBlink = categories.find((c) => c.categoryName === 'eyeBlinkLeft')?.score || 0;
        const rightBlink = categories.find((c) => c.categoryName === 'eyeBlinkRight')?.score || 0;

        if (leftBlink > 0.5 || rightBlink > 0.5) {
          if (rafId) cancelAnimationFrame(rafId);
          resolve(true);
          return;
        }
      }

      rafId = requestAnimationFrame(checkFrame);
    };

    rafId = requestAnimationFrame(checkFrame);
  });
}
