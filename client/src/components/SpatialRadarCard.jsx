import { useMemo, useState } from 'react';
import { AlertTriangle, Monitor, Radar, ShieldAlert, Users } from 'lucide-react';

function buildLiveSpatial(liveRecords = [], proxyLogs = []) {
  const counts = { front: 0, center: 0, back: 0 };
  for (const r of liveRecords) {
    const dist = r.zoneDistanceMeters ?? r.distanceFromCenter ?? 8;
    const zone = r.classroomZone || (dist <= 6 ? 'front' : dist <= 14 ? 'center' : 'back');
    if (counts[zone] !== undefined) counts[zone] += 1;
    else counts.center += 1;
  }

  const proxies = { front: 0, center: 0, back: 0 };
  for (const log of proxyLogs) {
    const reason = (log.reason || '').toLowerCase();
    if (reason.includes('gps') || reason.includes('geofence') || reason.includes('outside')) {
      proxies.back += 1;
    } else if (reason.includes('liveness') || reason.includes('biometric') || reason.includes('face')) {
      proxies.front += 1;
    } else {
      proxies.center += 1;
    }
  }

  const total = liveRecords.length;
  const pct = (n) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);
  const backPct = pct(counts.back);

  return {
    totalPresent: total,
    front: {
      label: 'Front Row (0–6m)',
      presentCount: counts.front,
      pct: pct(counts.front),
      proxyAttempts: proxies.front,
    },
    center: {
      label: 'Center Zone (6–14m)',
      presentCount: counts.center,
      pct: pct(counts.center),
      proxyAttempts: proxies.center,
    },
    back: {
      label: 'Back Benchers (14m+)',
      presentCount: counts.back,
      pct: backPct,
      proxyAttempts: proxies.back,
      anomalyFlag: proxies.back >= 2 || (proxies.back >= 1 && backPct >= 15),
    },
  };
}

export default function SpatialRadarCard({
  spatialRadar,
  liveRecords = [],
  proxyLogs = [],
  isLive = false,
}) {
  const [selectedZone, setSelectedZone] = useState('back');

  const data = useMemo(() => {
    if (isLive) {
      return buildLiveSpatial(liveRecords, proxyLogs);
    }
    return (
      spatialRadar || {
        totalPresent: 0,
        front: { label: 'Front Row (0–6m)', presentCount: 0, pct: 0, proxyAttempts: 0 },
        center: { label: 'Center Zone (6–14m)', presentCount: 0, pct: 0, proxyAttempts: 0 },
        back: {
          label: 'Back Benchers (14m+)',
          presentCount: 0,
          pct: 0,
          proxyAttempts: 0,
          anomalyFlag: false,
        },
      }
    );
  }, [isLive, liveRecords, proxyLogs, spatialRadar]);

  const zones = [
    {
      key: 'front',
      ...data.front,
      accentBar: 'bg-[#059669] dark:bg-[#10B981]',
      badgeCls:
        'bg-[#059669]/15 text-[#059669] dark:bg-[#10B981]/15 dark:text-[#10B981]',
      desc: 'High line-of-sight zone near podium & projector.',
    },
    {
      key: 'center',
      ...data.center,
      accentBar: 'bg-[#0F766E] dark:bg-[#14B8A6]',
      badgeCls:
        'bg-[#0F766E]/15 text-[#0F766E] dark:bg-[#14B8A6]/15 dark:text-[#14B8A6]',
      desc: 'Core seating cluster with stable RSSI & GPS accuracy.',
    },
    {
      key: 'back',
      ...data.back,
      accentBar: data.back?.anomalyFlag
        ? 'bg-[#E11D48] dark:bg-[#F43F5E]'
        : 'bg-[#D97706] dark:bg-[#F59E0B]',
      badgeCls: data.back?.anomalyFlag
        ? 'bg-[#E11D48]/15 text-[#E11D48] dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]'
        : 'bg-[#D97706]/15 text-[#D97706] dark:bg-[#F59E0B]/15 dark:text-[#F59E0B]',
      desc: 'Rear benches & perimeter boundary; monitored for GPS drift & late proxies.',
    },
  ];

  const activeZone = zones.find((z) => z.key === selectedZone) || zones[2];

  return (
    <section className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E]/15 text-[#0F766E] dark:bg-[#14B8A6]/15 dark:text-[#14B8A6]">
            <Radar className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
              Classroom Spatial Composition Radar
            </h3>
            <p className="font-['DM_Sans'] text-xs text-[#57534E] dark:text-[#94A3B8]">
              {isLive ? 'Live session bench telemetry' : 'Cumulative Front / Center / Back bench distribution'} • {data.totalPresent} check-ins
            </p>
          </div>
        </div>

        {data.back?.anomalyFlag ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E11D48]/40 bg-[#E11D48]/15 px-3 py-1 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#E11D48] dark:border-[#F43F5E]/40 dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]">
            <AlertTriangle className="h-3.5 w-3.5" />
            Back-Bench Proxy Anomaly
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#059669]/30 bg-[#059669]/10 px-3 py-1 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#059669] dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#10B981]">
            Spatial Telemetry Nominal
          </span>
        )}
      </div>

      {/* Interactive Seating Zone Map */}
      <div className="space-y-2.5 rounded-xl border border-[#D4CBBF] bg-[#EAE5DC] p-4 dark:border-[#28344B] dark:bg-[#0F141F]">
        <div className="mb-2 flex items-center justify-center gap-2 rounded-lg border border-dashed border-[#0F766E]/40 bg-[#0F766E]/10 py-1.5 font-['DM_Sans'] text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0F766E] dark:border-[#14B8A6]/40 dark:bg-[#14B8A6]/10 dark:text-[#14B8A6]">
          <Monitor className="h-3.5 w-3.5" />
          Podium &amp; Projector Screen (0m Reference)
        </div>

        {zones.map((z) => {
          const isSelected = selectedZone === z.key;
          return (
            <button
              key={z.key}
              type="button"
              onClick={() => setSelectedZone(z.key)}
              className={`w-full rounded-xl border p-3.5 text-left transition ${
                isSelected
                  ? 'border-[#0F766E] bg-[#F7F4EE] shadow-sm dark:border-[#14B8A6] dark:bg-[#161E2E]'
                  : 'border-[#D4CBBF] bg-[#F7F4EE]/70 hover:bg-[#F7F4EE] dark:border-[#28344B] dark:bg-[#161E2E]/60 dark:hover:bg-[#161E2E]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 font-['DM_Sans'] text-[11px] font-semibold uppercase tracking-[0.06em] ${z.badgeCls}`}>
                    {z.label}
                  </span>
                  {z.proxyAttempts > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E11D48]/15 px-2 py-0.5 font-['JetBrains_Mono'] text-[11px] font-semibold text-[#E11D48] dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]">
                      <ShieldAlert className="h-3 w-3" />
                      {z.proxyAttempts} blocked
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 font-['JetBrains_Mono'] text-xs font-bold tabular-nums text-[#1C1917] dark:text-[#F3F6FC]">
                  <Users className="h-3.5 w-3.5 text-[#57534E] dark:text-[#94A3B8]" />
                  <span>{z.presentCount}</span>
                  <span className="text-[#57534E] dark:text-[#94A3B8]">({z.pct}%)</span>
                </div>
              </div>

              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#E2DBD0] dark:bg-[#1F293D]">
                <div
                  className={`h-full rounded-full ${z.accentBar} transition-all duration-300`}
                  style={{ width: `${Math.max(z.presentCount > 0 ? 4 : 0, z.pct)}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Zone Telemetry Footer */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4CBBF] bg-[#E2DBD0]/60 px-4 py-2.5 text-xs dark:border-[#28344B] dark:bg-[#1F293D]/60">
        <span className="font-['DM_Sans'] text-[#57534E] dark:text-[#94A3B8]">
          <strong className="text-[#1C1917] dark:text-[#F3F6FC]">{activeZone.label}:</strong>{' '}
          {activeZone.desc}
        </span>
        <span className="font-['JetBrains_Mono'] font-semibold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
          {activeZone.presentCount} seats • {activeZone.proxyAttempts} proxy flags
        </span>
      </div>
    </section>
  );
}
