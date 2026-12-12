import * as faceapi from '@vladmandic/face-api';

const MODEL_URL = 'https://cdn.jsdelivr.net/gh/vladmandic/face-api/model/';

let modelsLoaded = false;
let loadingPromise = null;

/**
 * Loads pre-trained @vladmandic/face-api weights from jsDelivr CDN once.
 */
export async function loadFaceModels() {
  if (modelsLoaded) return;
  if (!loadingPromise) {
    loadingPromise = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]).then(() => {
      modelsLoaded = true;
    });
  }
  return loadingPromise;
}

/**
 * Detects a single face from a <video> element and returns the 128-number descriptor array.
 * Throws a descriptive error if no face is detected.
 */
export async function extractFaceDescriptor(videoElement) {
  await loadFaceModels();
  const detection = await faceapi
    .detectSingleFace(videoElement, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
    .withFaceLandmarks()
    .withFaceDescriptor();

  if (!detection) {
    throw new Error('No face detected. Ensure good lighting and face the camera directly.');
  }

  return Array.from(detection.descriptor);
}
