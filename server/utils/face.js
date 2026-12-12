const FACE_MATCH_THRESHOLD = 0.48;
const DUPLICATE_FACE_THRESHOLD = 0.42;

/**
 * Computes Euclidean distance between two 128-element face descriptor arrays.
 * Returns Infinity if descriptors are invalid.
 */
function euclideanDistance(descA, descB) {
  if (
    !Array.isArray(descA) ||
    !Array.isArray(descB) ||
    descA.length !== 128 ||
    descB.length !== 128
  ) {
    return Infinity;
  }

  let sum = 0;
  for (let i = 0; i < 128; i++) {
    const diff = Number(descA[i]) - Number(descB[i]);
    if (Number.isNaN(diff)) return Infinity;
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

function isValidDescriptor128(desc) {
  return (
    Array.isArray(desc) &&
    desc.length === 128 &&
    desc.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

/**
 * Computes the element-wise mean/centroid 128-D vector from an array of 128-D descriptors.
 */
function averageDescriptors(descriptors) {
  if (!Array.isArray(descriptors) || descriptors.length === 0) return [];
  const mean = new Array(128).fill(0);
  for (const vec of descriptors) {
    for (let i = 0; i < 128; i++) {
      mean[i] += Number(vec[i]);
    }
  }
  return mean.map((v) => v / descriptors.length);
}

/**
 * Computes minimum Euclidean distance between a live descriptor and all stored pose descriptors
 * (falling back to single mean/legacy descriptor if faceDescriptors is empty).
 */
function minEuclideanDistance(liveDesc, storedDescriptors = [], fallbackDesc = []) {
  const candidates =
    Array.isArray(storedDescriptors) && storedDescriptors.length > 0
      ? storedDescriptors
      : isValidDescriptor128(fallbackDesc)
      ? [fallbackDesc]
      : [];

  if (candidates.length === 0) return Infinity;

  let min = Infinity;
  for (const cand of candidates) {
    const d = euclideanDistance(liveDesc, cand);
    if (d < min) min = d;
  }
  return min;
}

module.exports = {
  euclideanDistance,
  isValidDescriptor128,
  averageDescriptors,
  minEuclideanDistance,
  FACE_MATCH_THRESHOLD,
  DUPLICATE_FACE_THRESHOLD,
};
