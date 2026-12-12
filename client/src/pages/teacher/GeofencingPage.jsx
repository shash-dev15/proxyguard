import { useEffect, useState } from 'react';
import { CheckCircle2, MapPin, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useTeacher } from '../../context/TeacherContext';

export default function GeofencingPage() {
  const { classrooms, createClassroom, updateClassroom, deleteClassroom, setError } = useTeacher();
  const [selectedId, setSelectedId] = useState('');
  const [radiusSlider, setRadiusSlider] = useState(30);
  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  const [newRoom, setNewRoom] = useState({
    roomNumber: '',
    frontLat: '',
    frontLng: '',
    backLat: '',
    backLng: '',
    allowedRadiusMeters: 30,
  });

  useEffect(() => {
    if (classrooms.length > 0 && !selectedId) {
      setSelectedId(classrooms[0]._id);
    }
  }, [classrooms, selectedId]);

  const selectedRoom = classrooms.find((c) => c._id === selectedId) || classrooms[0];

  useEffect(() => {
    if (selectedRoom) {
      setRadiusSlider(Math.min(100, Math.max(15, selectedRoom.allowedRadiusMeters || 30)));
      setLatInput(String(selectedRoom.centerCoords?.lat ?? ''));
      setLngInput(String(selectedRoom.centerCoords?.lng ?? ''));
    }
  }, [selectedRoom]);

  const handleSaveCalibration = async (e) => {
    e.preventDefault();
    if (!selectedRoom) return;
    setSavedMsg('');
    const updated = await updateClassroom(selectedRoom._id, {
      centerCoords: { lat: Number(latInput), lng: Number(lngInput) },
      allowedRadiusMeters: Number(radiusSlider),
    });
    if (updated) {
      setSavedMsg(`Saved ${updated.roomNumber} (${updated.allowedRadiusMeters}m radius)`);
    }
  };

  const handleCaptureBrowserGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatInput(pos.coords.latitude.toFixed(6));
        setLngInput(pos.coords.longitude.toFixed(6));
      },
      () => setError('Unable to retrieve GPS coordinates'),
      { enableHighAccuracy: true }
    );
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    const ok = await createClassroom({
      roomNumber: newRoom.roomNumber,
      frontCoords: { lat: Number(newRoom.frontLat), lng: Number(newRoom.frontLng) },
      backCoords: { lat: Number(newRoom.backLat), lng: Number(newRoom.backLng) },
      allowedRadiusMeters: Number(newRoom.allowedRadiusMeters) || 30,
    });
    if (ok) {
      setNewRoom({
        roomNumber: '',
        frontLat: '',
        frontLng: '',
        backLat: '',
        backLng: '',
        allowedRadiusMeters: 30,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-['Outfit'] text-[28px] leading-[1.2] font-bold tracking-[-0.025em] text-[#1C1917] dark:text-[#F3F6FC]">
          Classroom Geofencing &amp; Security Settings
        </h1>
        <p className="mt-1 font-['DM_Sans'] text-[14px] leading-[1.5] text-[#57534E] dark:text-[#94A3B8]">
          Calibrate classroom coordinates, geofence radius (15m–100m), and anti-proxy policies.
        </p>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-[#059669]/40 bg-[#059669]/10 px-4 py-3 text-sm font-semibold text-[#059669] dark:border-[#10B981]/40 dark:bg-[#10B981]/10 dark:text-[#10B981]">
          <CheckCircle2 className="h-4 w-4" />
          {savedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="arctic-card space-y-5 rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
              Active Classroom Calibration
            </h2>
            <select
              value={selectedRoom?._id || ''}
              onChange={(e) => setSelectedId(e.target.value)}
              className="rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-1.5 font-['DM_Sans'] text-[13px] font-semibold text-[#1C1917] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC]"
            >
              {classrooms.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.roomNumber} ({c.allowedRadiusMeters}m)
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={handleSaveCalibration} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Center Latitude
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                  className="w-full rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['JetBrains_Mono'] text-sm tabular-nums text-[#1C1917] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC]"
                />
              </div>
              <div>
                <label className="mb-1 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  Center Longitude
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={lngInput}
                  onChange={(e) => setLngInput(e.target.value)}
                  className="w-full rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['JetBrains_Mono'] text-sm tabular-nums text-[#1C1917] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC]"
                />
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] p-4 dark:border-[#28344B] dark:bg-[#1F293D]">
              <div className="flex items-center justify-between">
                <span className="font-['DM_Sans'] text-[13px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                  Geofence Radius
                </span>
                <span className="font-['JetBrains_Mono'] text-base font-bold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                  {radiusSlider}m
                </span>
              </div>
              <input
                type="range"
                min={15}
                max={100}
                step={1}
                value={radiusSlider}
                onChange={(e) => setRadiusSlider(Number(e.target.value))}
                className="w-full accent-[#0F766E] dark:accent-[#14B8A6]"
              />
              <div className="flex justify-between font-['JetBrains_Mono'] text-[11px] text-[#57534E] dark:text-[#94A3B8]">
                <span>15m (Strict)</span>
                <span>50m</span>
                <span>100m (Hall)</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleCaptureBrowserGps}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-4 py-2 text-[13px] font-semibold text-[#0F766E] hover:border-[#0F766E] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#14B8A6]"
              >
                <MapPin className="h-4 w-4" />
                Capture Browser GPS
              </button>
              <button
                type="submit"
                className="flex-1 rounded-lg bg-[#0F766E] px-4 py-2 text-[14px] font-semibold text-white transition hover:bg-[#115E59] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
              >
                Save Geofence Calibration
              </button>
            </div>
          </form>
        </section>

        <section className="arctic-card space-y-4 rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E] lg:col-span-5">
          <h2 className="flex items-center gap-2 font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
            <ShieldCheck className="h-5 w-5 text-[#059669] dark:text-[#10B981]" />
            Security &amp; Rotation Policy
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] p-3.5 dark:border-[#28344B] dark:bg-[#1F293D]">
              <p className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                QR/PIN Rotation
              </p>
              <p className="mt-1 font-['JetBrains_Mono'] text-xl font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                5.0s
              </p>
            </div>
            <div className="rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] p-3.5 dark:border-[#28344B] dark:bg-[#1F293D]">
              <p className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                Grace Buffer
              </p>
              <p className="mt-1 font-['JetBrains_Mono'] text-xl font-bold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                2.5s
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            {[
              'MediaPipe FaceLandmarker Blink Liveness (5s window)',
              '@vladmandic/face-api 128-d Vector Match (≤ 0.55)',
              'FingerprintJS Single-Device Binding Lock',
              'Fake GPS Forensics (Accuracy 3–60m, Speed ≤150 km/h, GeoIP)',
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-2.5 rounded-xl border border-[#059669]/25 bg-[#059669]/10 px-3 py-2 text-xs font-semibold text-[#059669] dark:border-[#10B981]/25 dark:bg-[#10B981]/10 dark:text-[#10B981]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Add Classroom & All Classrooms */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
          <h3 className="mb-4 font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
            Add New Classroom
          </h3>
          <form onSubmit={handleCreateRoom} className="space-y-3">
            <input
              required
              value={newRoom.roomNumber}
              onChange={(e) => setNewRoom((p) => ({ ...p, roomNumber: e.target.value }))}
              placeholder="Room Number (e.g. LH-205)"
              className="w-full rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 text-[14px] text-[#1C1917] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                type="number"
                step="any"
                placeholder="Front Lat"
                value={newRoom.frontLat}
                onChange={(e) => setNewRoom((p) => ({ ...p, frontLat: e.target.value }))}
                className="rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['JetBrains_Mono'] text-xs dark:border-[#28344B] dark:bg-[#1F293D]"
              />
              <input
                required
                type="number"
                step="any"
                placeholder="Front Lng"
                value={newRoom.frontLng}
                onChange={(e) => setNewRoom((p) => ({ ...p, frontLng: e.target.value }))}
                className="rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['JetBrains_Mono'] text-xs dark:border-[#28344B] dark:bg-[#1F293D]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                type="number"
                step="any"
                placeholder="Back Lat"
                value={newRoom.backLat}
                onChange={(e) => setNewRoom((p) => ({ ...p, backLat: e.target.value }))}
                className="rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['JetBrains_Mono'] text-xs dark:border-[#28344B] dark:bg-[#1F293D]"
              />
              <input
                required
                type="number"
                step="any"
                placeholder="Back Lng"
                value={newRoom.backLng}
                onChange={(e) => setNewRoom((p) => ({ ...p, backLng: e.target.value }))}
                className="rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['JetBrains_Mono'] text-xs dark:border-[#28344B] dark:bg-[#1F293D]"
              />
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0F766E] py-2 text-[14px] font-semibold text-white transition hover:bg-[#115E59] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
            >
              <Plus className="h-4 w-4" />
              Create Classroom
            </button>
          </form>
        </div>

        <div className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
          <h3 className="mb-4 font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
            Configured Classrooms
          </h3>
          <div className="space-y-2.5">
            {classrooms.map((c) => (
              <div
                key={c._id}
                className="flex items-center justify-between rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] px-4 py-3 dark:border-[#28344B] dark:bg-[#1F293D]"
              >
                <div>
                  <p className="font-['DM_Sans'] text-[14px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                    {c.roomNumber}
                  </p>
                  <p className="font-['JetBrains_Mono'] text-xs tabular-nums text-[#57534E] dark:text-[#94A3B8]">
                    {c.centerCoords.lat.toFixed(5)}, {c.centerCoords.lng.toFixed(5)} • {c.allowedRadiusMeters}m
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteClassroom(c._id)}
                  className="rounded-lg p-2 text-[#57534E] hover:bg-[#E11D48]/15 hover:text-[#E11D48] dark:text-[#94A3B8] dark:hover:bg-[#F43F5E]/15 dark:hover:text-[#F43F5E]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
