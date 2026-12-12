import { useState } from 'react';
import { Loader2, MapPin, Navigation, Sparkles, X } from 'lucide-react';
import { useTeacher } from '../context/TeacherContext';

export default function AddClassroomModal({ open, onClose }) {
  const { createClassroom } = useTeacher();

  const [roomNumber, setRoomNumber] = useState('');
  const [frontLat, setFrontLat] = useState('');
  const [frontLng, setFrontLng] = useState('');
  const [backLat, setBackLat] = useState('');
  const [backLng, setBackLng] = useState('');
  const [radiusMeters, setRadiusMeters] = useState('150');
  const [locatingTarget, setLocatingTarget] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  if (!open) return null;

  const fetchPosition = (target) => {
    setFormError('');
    if (!navigator.geolocation) {
      setFormError('Geolocation is not supported by this browser.');
      return;
    }
    setLocatingTarget(target);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        if (target === 'front') {
          setFrontLat(lat);
          setFrontLng(lng);
        } else {
          setBackLat(lat);
          setBackLng(lng);
        }
        setLocatingTarget('');
      },
      () => {
        setFormError('Unable to fetch GPS location. Allow permission or enter coordinates manually.');
        setLocatingTarget('');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleAutoFillBackOffset = () => {
    setFormError('');
    const fLatStr = String(frontLat).trim();
    const fLngStr = String(frontLng).trim();
    if (fLatStr && fLngStr && Number.isFinite(Number(fLatStr)) && Number.isFinite(Number(fLngStr))) {
      // ~15m diagonal offset inside classroom
      setBackLat((Number(fLatStr) + 0.000105).toFixed(6));
      setBackLng((Number(fLngStr) + 0.000105).toFixed(6));
      return;
    }

    if (!navigator.geolocation) {
      setFormError('Enter Front Corner coordinates first or enable geolocation.');
      return;
    }
    setLocatingTarget('both');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const baseLat = pos.coords.latitude;
        const baseLng = pos.coords.longitude;
        setFrontLat(baseLat.toFixed(6));
        setFrontLng(baseLng.toFixed(6));
        setBackLat((baseLat + 0.000105).toFixed(6));
        setBackLng((baseLng + 0.000105).toFixed(6));
        setLocatingTarget('');
      },
      () => {
        setFormError('Unable to fetch GPS location. Enter Front Corner coordinates manually first.');
        setLocatingTarget('');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const isValidCoord = (val) => {
    const s = String(val).trim();
    return s !== '' && Number.isFinite(Number(s));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!roomNumber.trim()) {
      setFormError('Please enter a roomNumber (e.g., "Room 304").');
      return;
    }
    if (!isValidCoord(frontLat) || !isValidCoord(frontLng)) {
      setFormError('Valid finite Front Corner latitude and longitude are required.');
      return;
    }
    if (!isValidCoord(backLat) || !isValidCoord(backLng)) {
      setFormError('Valid finite Back Corner latitude and longitude are required.');
      return;
    }

    setSaving(true);
    let serverErr = '';
    const created = await createClassroom(
      {
        roomNumber: roomNumber.trim(),
        frontCoords: { lat: Number(frontLat), lng: Number(frontLng) },
        backCoords: { lat: Number(backLat), lng: Number(backLng) },
        allowedRadiusMeters: Number(radiusMeters) || 150,
      },
      (msg) => {
        serverErr = msg;
      }
    );
    setSaving(false);

    if (created) {
      setRoomNumber('');
      setFrontLat('');
      setFrontLng('');
      setBackLat('');
      setBackLng('');
      setRadiusMeters('150');
      onClose();
    } else {
      setFormError(serverErr || 'Failed to save classroom.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4 backdrop-blur-sm"
    >
      <div className="arctic-card max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F766E]/15 text-[#0F766E] dark:bg-[#14B8A6]/15 dark:text-[#14B8A6]">
              <MapPin className="h-4 w-4" />
            </div>
            <h3 className="font-['Outfit'] text-[18px] font-bold text-[#1C1917] dark:text-[#F3F6FC]">
              Add Classroom
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-[#57534E] hover:bg-[#E2DBD0] dark:text-[#94A3B8] dark:hover:bg-[#1F293D]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {formError && (
          <div className="mb-4 rounded-lg border border-[#E11D48]/40 bg-[#E11D48]/10 px-3 py-2 text-xs font-medium text-[#E11D48] dark:border-[#F43F5E]/40 dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
              Room Number
            </label>
            <input
              required
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              placeholder="Room 304"
              className="w-full rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 text-[14px] text-[#1C1917] focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:focus:border-[#14B8A6]"
            />
          </div>

          {/* Front Corner */}
          <div className="space-y-2 rounded-xl border border-[#D4CBBF] bg-[#EAE5DC]/70 p-3.5 dark:border-[#28344B] dark:bg-[#0F141F]/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                Front Corner (Podium / Projector)
              </span>
              <button
                type="button"
                disabled={Boolean(locatingTarget)}
                onClick={() => fetchPosition('front')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F766E]/40 bg-[#0F766E]/10 px-2.5 py-1 text-xs font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/20 disabled:opacity-50 dark:border-[#14B8A6]/40 dark:bg-[#14B8A6]/15 dark:text-[#14B8A6]"
              >
                {locatingTarget === 'front' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Navigation className="h-3.5 w-3.5" />
                )}
                Use Current Location
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-['DM_Sans'] text-[11px] font-medium text-[#57534E] dark:text-[#94A3B8]">
                  Front Lat
                </label>
                <input
                  required
                  type="number"
                  step="any"
                  value={frontLat}
                  onChange={(e) => setFrontLat(e.target.value)}
                  placeholder="13.032800"
                  className="w-full rounded-lg border border-[#D4CBBF] bg-[#F7F4EE] px-3 py-2 font-['JetBrains_Mono'] text-[13px] text-[#1C1917] focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:focus:border-[#14B8A6]"
                />
              </div>
              <div>
                <label className="mb-1 block font-['DM_Sans'] text-[11px] font-medium text-[#57534E] dark:text-[#94A3B8]">
                  Front Lng
                </label>
                <input
                  required
                  type="number"
                  step="any"
                  value={frontLng}
                  onChange={(e) => setFrontLng(e.target.value)}
                  placeholder="77.591900"
                  className="w-full rounded-lg border border-[#D4CBBF] bg-[#F7F4EE] px-3 py-2 font-['JetBrains_Mono'] text-[13px] text-[#1C1917] focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:focus:border-[#14B8A6]"
                />
              </div>
            </div>
          </div>

          {/* Back Corner */}
          <div className="space-y-2 rounded-xl border border-[#D4CBBF] bg-[#EAE5DC]/70 p-3.5 dark:border-[#28344B] dark:bg-[#0F141F]/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                Back Corner (Rear Benches)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={Boolean(locatingTarget)}
                  onClick={() => fetchPosition('back')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#0F766E]/40 bg-[#0F766E]/10 px-2 py-1 text-[11px] font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/20 disabled:opacity-50 dark:border-[#14B8A6]/40 dark:bg-[#14B8A6]/15 dark:text-[#14B8A6]"
                >
                  {locatingTarget === 'back' ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Navigation className="h-3 w-3" />
                  )}
                  Use Current Location
                </button>
                <button
                  type="button"
                  disabled={Boolean(locatingTarget)}
                  onClick={handleAutoFillBackOffset}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D97706]/40 bg-[#D97706]/10 px-2 py-1 text-[11px] font-semibold text-[#D97706] transition hover:bg-[#D97706]/20 disabled:opacity-50 dark:border-[#F59E0B]/40 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B]"
                >
                  {locatingTarget === 'both' ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  Auto-fill (+15m offset)
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-['DM_Sans'] text-[11px] font-medium text-[#57534E] dark:text-[#94A3B8]">
                  Back Lat
                </label>
                <input
                  required
                  type="number"
                  step="any"
                  value={backLat}
                  onChange={(e) => setBackLat(e.target.value)}
                  placeholder="13.032905"
                  className="w-full rounded-lg border border-[#D4CBBF] bg-[#F7F4EE] px-3 py-2 font-['JetBrains_Mono'] text-[13px] text-[#1C1917] focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:focus:border-[#14B8A6]"
                />
              </div>
              <div>
                <label className="mb-1 block font-['DM_Sans'] text-[11px] font-medium text-[#57534E] dark:text-[#94A3B8]">
                  Back Lng
                </label>
                <input
                  required
                  type="number"
                  step="any"
                  value={backLng}
                  onChange={(e) => setBackLng(e.target.value)}
                  placeholder="77.592005"
                  className="w-full rounded-lg border border-[#D4CBBF] bg-[#F7F4EE] px-3 py-2 font-['JetBrains_Mono'] text-[13px] text-[#1C1917] focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:focus:border-[#14B8A6]"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
              Allowed Geofence Radius (meters)
            </label>
            <input
              required
              type="number"
              min={10}
              max={1000}
              value={radiusMeters}
              onChange={(e) => setRadiusMeters(e.target.value)}
              className="w-full rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['JetBrains_Mono'] text-[14px] text-[#1C1917] focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:focus:border-[#14B8A6]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-4 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#D4CBBF] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-50 dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Classroom
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
