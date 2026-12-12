const EARTH_RADIUS_METERS = 6371000;

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Calculates the great-circle distance in meters between two GPS coordinates.
 */
function haversineDistanceMeters(lat1, lng1, lat2, lng2) {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Computes classroom center midpoint and a buffered allowed radius from front & back coordinates.
 */
function computeClassroomGeometry(frontCoords, backCoords, minRadius = 20) {
  const centerCoords = {
    lat: (frontCoords.lat + backCoords.lat) / 2,
    lng: (frontCoords.lng + backCoords.lng) / 2,
  };
  const spanMeters = haversineDistanceMeters(
    frontCoords.lat,
    frontCoords.lng,
    backCoords.lat,
    backCoords.lng
  );
  // Half the front-to-back span plus 10m GPS drift buffer
  const allowedRadiusMeters = Math.max(minRadius, Math.round(spanMeters / 2 + 10));
  return { centerCoords, allowedRadiusMeters };
}

module.exports = { haversineDistanceMeters, computeClassroomGeometry };
