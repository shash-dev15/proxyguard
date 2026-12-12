import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Eye,
  Fingerprint,
  Flashlight,
  KeyRound,
  Loader2,
  QrCode,
  Radio,
  RefreshCw,
  Settings,
  ShieldAlert,
  TrendingUp,
  User as UserIcon,
  X,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import FaceCapture from '../components/FaceCapture';
import QrCameraScanner from '../components/QrCameraScanner';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import api, { SERVER_URL } from '../utils/api';
import { getDeviceIdentity } from '../utils/deviceIdentity';
import { isDeveloperOptionsEnabled, openDeveloperSettings } from '../utils/developerOptions';

const MockLocation = registerPlugin('MockLocation');

export default function StudentDashboard() {
  const { user, refreshUser } = useAuth();
  const { isDark } = useTheme();

  const [activeSessions, setActiveSessions] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [selectedSession, setSelectedSession] = useState(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const [method, setMethod] = useState('face_qr');
  const [qrInput, setQrInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [liveDescriptor, setLiveDescriptor] = useState(null);
  const [livenessPhase, setLivenessPhase] = useState('idle');
  const [noCameraMode, setNoCameraMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [verifyingStep1, setVerifyingStep1] = useState(false);
  const [scanTicket, setScanTicket] = useState(null);
  const [scanRemainingSec, setScanRemainingSec] = useState(0);
  const [modalError, setModalError] = useState('');
  const [devOptionsBlocked, setDevOptionsBlocked] = useState(false);
  const [verifiedReceipt, setVerifiedReceipt] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const deepLinkHandledRef = useRef(false);

  // Live 120-second post-scan countdown timer
  useEffect(() => {
    if (!scanTicket?.expiresAt) {
      setScanRemainingSec(0);
      return;
    }
    const updateRemaining = () => {
      const rem = Math.max(0, Math.ceil((new Date(scanTicket.expiresAt).getTime() - Date.now()) / 1000));
      setScanRemainingSec(rem);
      if (rem <= 0) {
        setScanTicket(null);
        setLiveDescriptor(null);
        setFeedback({
          type: 'error',
          message: '120-second post-scan verification window expired. Please scan the live QR code again.',
        });
      }
    };
    updateRemaining();
    const timer = setInterval(updateRemaining, 1000);
    return () => clearInterval(timer);
  }, [scanTicket]);

  useEffect(() => {
    if (deepLinkHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const sessionParam = params.get('session');
    const pinParam = params.get('pin');
    const tokenParam = params.get('token');
    if (!sessionParam && !pinParam && !tokenParam) return;

    deepLinkHandledRef.current = true;
    const matched =
      (sessionParam && activeSessions.find((s) => s._id === sessionParam)) ||
      activeSessions[0] ||
      (sessionParam
        ? {
            _id: sessionParam,
            subjectCode: 'LIVE',
            subjectName: 'QR Check-In Session',
            classroomId: { roomNumber: 'Classroom' },
          }
        : null);

    if (matched) setSelectedSession(matched);
    if (tokenParam) setQrInput(tokenParam);
    else if (pinParam) setQrInput(pinParam);
    if (pinParam) setPinInput(pinParam);
    setMethod(noCameraMode && pinParam ? 'pin_laptop' : 'face_qr');
    setQrModalOpen(true);
  }, [activeSessions, noCameraMode]);

  useEffect(() => {
    async function detectCamera() {
      if (!navigator.mediaDevices?.enumerateDevices) {
        setNoCameraMode(true);
        setMethod('pin_laptop');
        return;
      }
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const hasVideoInput = devices.some((d) => d.kind === 'videoinput');
        if (!hasVideoInput) {
          setNoCameraMode(true);
          setMethod('pin_laptop');
        }
      } catch {
        setNoCameraMode(true);
        setMethod('pin_laptop');
      }
    }
    detectCamera();
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [sessRes, anaRes] = await Promise.all([
        api.get('/sessions/active'),
        api.get('/analytics/student'),
      ]);
      setActiveSessions(sessRes.data.sessions);
      setAnalytics(anaRes.data);
      if (sessRes.data.sessions.length > 0) {
        setSelectedSession((prev) => {
          if (!prev) return sessRes.data.sessions[0];
          const refreshed = sessRes.data.sessions.find((s) => s._id === prev._id);
          return refreshed || prev;
        });
      }
      return anaRes.data;
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to load data' });
      return null;
    }
  }, [selectedSession]);

  const refreshDevOptionsStatus = useCallback(async () => {
    const enabled = await isDeveloperOptionsEnabled();
    setDevOptionsBlocked(enabled);
    return enabled;
  }, []);

  useEffect(() => {
    loadData();
    refreshDevOptionsStatus();
    const handleFocus = () => {
      loadData();
      refreshDevOptionsStatus();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadData();
        refreshDevOptionsStatus();
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadData, refreshDevOptionsStatus]);

  // Real-time session:started & session:ended Socket.io updates
  useEffect(() => {
    const socket = io(
      SERVER_URL,
      Capacitor.isNativePlatform()
        ? { extraHeaders: { 'X-Client-Platform': 'android-apk' } }
        : undefined
    );

    socket.on('session:started', ({ session }) => {
      if (!session?._id) return;
      setActiveSessions((prev) => {
        if (prev.some((s) => s._id === session._id)) return prev;
        return [session, ...prev];
      });
      setSelectedSession((prev) => prev || session);
    });

    socket.on('session:ended', ({ sessionId }) => {
      if (!sessionId) return;
      setActiveSessions((prev) => prev.filter((s) => s._id !== sessionId));
      setSelectedSession((prev) => (prev?._id === sessionId ? null : prev));
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const extractTokenFromInput = (raw) => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return '';
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed?.token) return parsed.token;
    } catch {
      // Not JSON
    }
    if (trimmed.includes('token=')) {
      try {
        const url = new URL(trimmed);
        return url.searchParams.get('token') || '';
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  };

  const verifyStep1Scan = async ({
    verificationMethod = 'face_qr',
    token,
    pin,
    sessionOverride,
  }) => {
    const targetSession = sessionOverride || selectedSession;
    if (!targetSession?._id) return null;
    setModalError('');
    setFeedback({ type: '', message: '' });
    setVerifyingStep1(true);
    try {
      const devEnabled = await refreshDevOptionsStatus();
      if (devEnabled) {
        const msg =
          'Developer Options is ON. Please turn OFF Developer Options in your phone Settings to continue attendance.';
        setModalError(msg);
        setFeedback({ type: 'error', message: msg });
        return null;
      }
      const deviceId = await getDeviceIdentity();
      const { data } = await api.post('/attendance/verify-qr', {
        sessionId: targetSession._id,
        verificationMethod,
        token: verificationMethod === 'face_qr' ? token : undefined,
        pin: verificationMethod === 'pin_laptop' ? pin : undefined,
        deviceId,
        developerOptionsEnabled: devEnabled,
      });
      setScanTicket({
        scanToken: data.scanToken,
        expiresAt: data.expiresAt,
        sessionId: data.sessionId,
        verificationMethod,
      });
      setScanRemainingSec(data.expiresInSeconds || 120);
      setQrModalOpen(false);
      return data.scanToken;
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'QR verification failed';
      setModalError(msg);
      setFeedback({ type: 'error', message: msg });
      return null;
    } finally {
      setVerifyingStep1(false);
    }
  };

  const handleSelectSessionForCheckIn = async (session) => {
    setSelectedSession(session);
    setQrInput('');
    setPinInput('');
    setScanTicket(null);
    setScanRemainingSec(0);
    setModalError('');
    setLiveDescriptor(null);
    setLivenessPhase('idle');
    setVerifiedReceipt(null);
    setFeedback({ type: '', message: '' });

    if (session?.alreadyMarked) {
      setQrModalOpen(false);
      setFeedback({
        type: 'success',
        message: 'Your attendance is already marked for this session.',
      });
      return;
    }

    const devEnabled = await refreshDevOptionsStatus();
    if (devEnabled) {
      setQrModalOpen(false);
      setFeedback({
        type: 'error',
        message:
          'Developer Options is ON. Please turn OFF Developer Options in your phone Settings to continue attendance.',
      });
      return;
    }

    if (noCameraMode) {
      setMethod('pin_laptop');
      setQrModalOpen(false);
      document.getElementById('checkin-card')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      setMethod('face_qr');
      setQrModalOpen(true);
    }
  };

  const handleSaveFaceProfile = async (descriptor) => {
    setFeedback({ type: '', message: '' });
    try {
      const deviceId = await getDeviceIdentity();
      await api.put('/auth/face-setup', {
        faceDescriptor: descriptor,
        registeredDeviceId: deviceId,
      });
      await refreshUser();
      setFeedback({ type: 'success', message: '128-d face descriptor saved to MongoDB!' });
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Face setup failed' });
    }
  };

  const getCurrentCoords = async () => {
    let mockLocation = false;
    if (Capacitor.isNativePlatform()) {
      const perm = await Geolocation.requestPermissions();
      if (perm.location === 'denied') {
        throw new Error('Location permission denied. Enable GPS to mark attendance.');
      }
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
      });
      const mockInfo = await MockLocation.checkMockLocation().catch(() => ({
        isMock: false,
        provider: '',
      }));
      mockLocation = Boolean(mockInfo?.isMock);
      return {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        isMock: mockLocation,
        isMockLocation: mockLocation,
        locationMeta: {
          provider: mockInfo?.provider || 'capacitor-gps',
          altitude: pos.coords.altitude ?? null,
          speed: pos.coords.speed ?? null,
          heading: pos.coords.heading ?? null,
        },
      };
    }

    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation not supported by this browser.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            isMock: mockLocation,
            isMockLocation: mockLocation,
            locationMeta: {
              provider: 'browser-geolocation',
              altitude: pos.coords.altitude ?? null,
              speed: pos.coords.speed ?? null,
            },
          }),
        () => reject(new Error('Location permission denied. Enable GPS to mark attendance.')),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  };

  const submitAttendance = async (overrideMethod) => {
    const activeMethod = overrideMethod || method;
    if (!selectedSession) return;
    setFeedback({ type: '', message: '' });
    setSubmitting(true);

    try {
      const devEnabled = await refreshDevOptionsStatus();
      if (devEnabled) {
        throw new Error(
          'Developer Options is ON. Please turn OFF Developer Options in your phone Settings to continue attendance.'
        );
      }
      const coords = await getCurrentCoords();
      const mockLocation = Boolean(coords.isMockLocation || coords.isMock);
      if (mockLocation === true) {
        throw new Error('Mock/fake GPS location detected. Please disable mock location apps.');
      }
      const deviceId = await getDeviceIdentity();
      let activeScanToken = null;

      if (activeMethod === 'face_qr') {
        if (!scanTicket?.scanToken || scanRemainingSec <= 0) {
          throw new Error('Please scan the live projector QR code first (or your 120s window expired).');
        }
        if (!liveDescriptor || liveDescriptor.length !== 128) {
          throw new Error('Please complete Blink Liveness & Face Verification first.');
        }
        activeScanToken = scanTicket.scanToken;
      } else {
        if (!pinInput || pinInput.trim().length !== 6) {
          throw new Error('Please enter a valid 6-digit projector PIN.');
        }
        if (
          scanTicket?.scanToken &&
          scanTicket.verificationMethod === 'pin_laptop' &&
          scanTicket.sessionId === selectedSession._id &&
          scanRemainingSec > 0
        ) {
          activeScanToken = scanTicket.scanToken;
        } else {
          activeScanToken = await verifyStep1Scan({
            verificationMethod: 'pin_laptop',
            pin: pinInput.trim(),
          });
          if (!activeScanToken) {
            setSubmitting(false);
            return;
          }
        }
      }

      const { data } = await api.post('/attendance/mark', {
        sessionId: selectedSession._id,
        verificationMethod: activeMethod,
        scanToken: activeScanToken,
        coords,
        isMockLocation: mockLocation,
        locationMeta: coords.locationMeta,
        developerOptionsEnabled: devEnabled,
        deviceId,
        livenessVerified: activeMethod === 'face_qr',
        faceDescriptor: activeMethod === 'face_qr' ? liveDescriptor : undefined,
      });

      const updatedAnalytics = await loadData();
      setVerifiedReceipt({
        subjectCode: selectedSession.subjectCode,
        subjectName: selectedSession.subjectName,
        roomNumber: selectedSession.classroomId?.roomNumber || 'Hall',
        markedAt: data.record.markedAt || new Date().toISOString(),
        methodLabel: activeMethod === 'face_qr' ? 'QR + Blink Liveness' : '6-Digit PIN + GPS',
        distanceFromCenter: data.record.distanceFromCenter,
        updatedPercentage: updatedAnalytics?.overall?.percentage ?? analytics?.overall?.percentage ?? 100,
      });
      setScanTicket(null);
      setScanRemainingSec(0);
      setPinInput('');
      setQrInput('');
      setLiveDescriptor(null);
      setLivenessPhase('idle');
      setQrModalOpen(false);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Check-in failed',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const step1Done = Boolean(
    scanTicket?.scanToken &&
      scanTicket.sessionId === selectedSession?._id &&
      scanRemainingSec > 0
  );
  const step2Done = method === 'face_qr' ? Boolean(liveDescriptor) : step1Done;

  const overallPct = analytics?.overall?.percentage ?? 0;
  const overallTier = analytics?.overall?.riskTier ?? 'green';
  const ringStrokeColor =
    overallTier === 'red'
      ? isDark
        ? '#F43F5E'
        : '#E11D48'
      : overallTier === 'amber'
      ? isDark
        ? '#F59E0B'
        : '#D97706'
      : isDark
      ? '#10B981'
      : '#059669';
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, overallPct)) / 100) * circumference;

  const chartGridColor = isDark ? '#28344B' : '#D4CBBF';
  const chartTickColor = isDark ? '#94A3B8' : '#57534E';
  const tooltipStyle = {
    backgroundColor: isDark ? '#161E2E' : '#F7F4EE',
    borderColor: isDark ? '#28344B' : '#D4CBBF',
    color: isDark ? '#F3F6FC' : '#1C1917',
    borderRadius: '10px',
    fontSize: '12px',
  };

  return (
    <div className="min-h-screen bg-[#EAE5DC] pb-24 font-['DM_Sans'] text-[14px] leading-[1.5] text-[#1C1917] antialiased dark:bg-[#0F141F] dark:text-[#F3F6FC]">
      <Navbar />

      {/* QR Scanner Modal */}
      {qrModalOpen && selectedSession && (
        <div
          aria-labelledby="qr-modal-title"
          aria-modal="true"
          role="dialog"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-sm"
        >
          <div className="arctic-card flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] dark:border-[#28344B] dark:bg-[#161E2E]">
            <div className="flex items-center justify-between border-b border-[#D4CBBF] px-5 py-4 dark:border-[#28344B]">
              <div>
                <h2
                  id="qr-modal-title"
                  className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]"
                >
                  Scan Projector QR
                </h2>
                <span className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-[#0F766E]/30 bg-[#0F766E]/10 px-2.5 py-0.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0F766E] dark:border-[#14B8A6]/30 dark:bg-[#14B8A6]/15 dark:text-[#14B8A6]">
                  {selectedSession.subjectCode} • {selectedSession.classroomId?.roomNumber}
                </span>
              </div>
              <button
                type="button"
                aria-label="Close scanner"
                onClick={() => setQrModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E2DBD0] text-[#57534E] transition-colors hover:text-[#1C1917] dark:bg-[#1F293D] dark:text-[#94A3B8] dark:hover:text-[#F3F6FC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative flex aspect-square w-full flex-col items-center justify-center overflow-hidden bg-[#0F141F]">
              <QrCameraScanner
                onDetected={async ({ token, sessionId, pin }) => {
                  if (token) setQrInput(token);
                  if (pin) setPinInput(pin);
                  const matched = sessionId
                    ? activeSessions.find((s) => s._id === sessionId)
                    : null;
                  if (matched) setSelectedSession(matched);
                  setMethod('face_qr');
                  await verifyStep1Scan({
                    verificationMethod: 'face_qr',
                    token,
                    sessionOverride:
                      matched || (sessionId ? { _id: sessionId } : selectedSession),
                  });
                }}
              />

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F141F] via-[#0F141F]/90 to-transparent px-5 pb-4 pt-8">
                {modalError && (
                  <p className="mb-2 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/15 px-3 py-1.5 text-center text-xs font-semibold text-[#F43F5E]">
                    {modalError}
                  </p>
                )}
                <input
                  value={qrInput}
                  onChange={(e) => {
                    setModalError('');
                    setQrInput(e.target.value);
                  }}
                  placeholder="Or paste QR token / deep-link URL manually"
                  className="w-full rounded-lg border border-[#28344B] bg-[#161E2E]/95 px-3 py-2 font-['JetBrains_Mono'] text-xs text-[#F3F6FC] placeholder-[#94A3B8]/60 focus:border-[#10B981] focus:outline-none"
                />
                <p className="mt-1.5 text-center text-[11px] text-[#94A3B8]">
                  {verifyingStep1
                    ? 'Verifying projector QR & issuing 120s check-in ticket...'
                    : 'Point rear camera at the classroom projector QR code'}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-[#D4CBBF] bg-[#F7F4EE] px-5 py-4 dark:border-[#28344B] dark:bg-[#161E2E]">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={!qrInput.trim() || verifyingStep1}
                  onClick={async () => {
                    setMethod('face_qr');
                    await verifyStep1Scan({
                      verificationMethod: 'face_qr',
                      token: extractTokenFromInput(qrInput),
                    });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
                >
                  {verifyingStep1 ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Flashlight className="h-4 w-4" />
                  )}
                  <span>{verifyingStep1 ? 'Verifying...' : 'Confirm Token'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMethod('pin_laptop');
                    setQrModalOpen(false);
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] px-4 py-2.5 text-xs font-semibold text-[#1C1917] transition hover:border-[#0F766E] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:hover:border-[#14B8A6]"
                >
                  <KeyRound className="h-4 w-4 text-[#0F766E] dark:text-[#14B8A6]" />
                  <span>Switch to 6-Digit PIN</span>
                </button>
              </div>
              <div className="flex items-center justify-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#059669]/30 bg-[#059669]/15 px-3 py-1 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#059669] dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#10B981]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#059669] dark:bg-[#10B981]" />
                  Step 1 of 3 • Scan QR/PIN
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile-First Container */}
      <div className="mx-auto max-w-2xl space-y-6 px-4 pt-6">
        {/* Top Student Greeting & GPS Geofence Header */}
        <header className="flex items-start justify-between gap-2">
          <div>
            <p className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
              ProxyGuard • Fall 2026
            </p>
            <h1 className="mt-1 font-['Outfit'] text-[28px] leading-[1.2] font-bold tracking-[-0.025em] text-[#1C1917] dark:text-[#F3F6FC]">
              {new Date().getHours() < 12
                ? 'Good morning'
                : new Date().getHours() < 17
                ? 'Good afternoon'
                : 'Good evening'}
              , {user?.name?.split(' ')[0] || 'Student'}
            </h1>
            <p className="mt-1 font-['JetBrains_Mono'] text-xs tabular-nums text-[#57534E] dark:text-[#94A3B8]">
              ID: {user?.usn || 'STUDENT'} • Sem {user?.semester || '-'} • {user?.department || 'CSE'}
            </p>
          </div>

          <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#059669]/30 bg-[#059669]/15 px-3 py-1.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#059669] dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#10B981]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#059669] dark:bg-[#10B981]" />
            <span className="whitespace-nowrap">
              {activeSessions.length > 0
                ? `Within ${activeSessions[0].classroomId?.allowedRadiusMeters || 25}m • ${
                    activeSessions[0].classroomId?.roomNumber
                  }`
                : 'Geofence Standby'}
            </span>
          </div>
        </header>

        {devOptionsBlocked && (
          <div className="rounded-2xl border border-[#E11D48]/50 bg-[#E11D48]/10 p-4 dark:border-[#F43F5E]/50 dark:bg-[#F43F5E]/15">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#E11D48] dark:text-[#F43F5E]" />
                <div>
                  <p className="font-['Outfit'] text-sm font-bold text-[#E11D48] dark:text-[#F43F5E]">
                    Attendance Blocked: Developer Options Enabled
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-[#1C1917] dark:text-[#F3F6FC]">
                    Developer Options is ON. Please turn OFF Developer Options in your phone Settings to continue attendance.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={openDeveloperSettings}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E11D48] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 dark:bg-[#F43F5E]"
              >
                <Settings className="h-3.5 w-3.5" />
                Open Settings
              </button>
            </div>
          </div>
        )}

        {feedback.message && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
              feedback.type === 'success'
                ? 'border-[#059669]/40 bg-[#059669]/10 text-[#059669] dark:border-[#10B981]/40 dark:bg-[#10B981]/10 dark:text-[#10B981]'
                : 'border-[#E11D48]/40 bg-[#E11D48]/10 text-[#E11D48] dark:border-[#F43F5E]/40 dark:bg-[#F43F5E]/10 dark:text-[#F43F5E]'
            }`}
          >
            <ShieldAlert className="h-4 w-4 shrink-0" />
            {feedback.message}
          </div>
        )}

        {!user?.hasFaceSetup && (
          <div className="space-y-3 rounded-2xl border border-[#D97706]/40 bg-[#D97706]/10 p-5 dark:border-[#F59E0B]/40 dark:bg-[#F59E0B]/10">
            <div className="flex items-center gap-2 font-['Outfit'] text-[17px] font-semibold text-[#D97706] dark:text-[#F59E0B]">
              <AlertTriangle className="h-5 w-5" />
              Face Biometric Setup Required
            </div>
            <FaceCapture
              buttonLabel="Save My 128-d Face Descriptor"
              onCapture={handleSaveFaceProfile}
            />
          </div>
        )}

        {/* Active Live Sessions List */}
        <section className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-5 dark:border-[#28344B] dark:bg-[#161E2E]">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-[#059669] dark:text-[#10B981]" />
              <h2 className="font-['Outfit'] text-[16px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                Active Sessions
              </h2>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-2.5 py-1 text-xs font-semibold text-[#1C1917] hover:border-[#0F766E] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:hover:border-[#14B8A6]"
            >
              <RefreshCw className="h-3 w-3" />
              Refresh
            </button>
          </div>

          {activeSessions.length === 0 ? (
            <p className="text-xs text-[#57534E] dark:text-[#94A3B8]">
              No active classes right now. New sessions appear automatically when your teacher starts class.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {activeSessions.map((sess) => {
                const isSelected = selectedSession?._id === sess._id;
                const isMarked = Boolean(sess.alreadyMarked);
                return (
                  <button
                    key={sess._id}
                    type="button"
                    disabled={isMarked}
                    onClick={() => handleSelectSessionForCheckIn(sess)}
                    className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
                      isMarked
                        ? 'cursor-default border-[#059669]/40 bg-[#059669]/10 dark:border-[#10B981]/40 dark:bg-[#10B981]/10'
                        : isSelected
                        ? 'border-[#0F766E] bg-[#0F766E]/10 dark:border-[#14B8A6] dark:bg-[#14B8A6]/15'
                        : 'border-[#D4CBBF] bg-[#E2DBD0]/70 hover:border-[#0F766E] dark:border-[#28344B] dark:bg-[#1F293D]/70 dark:hover:border-[#14B8A6]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-[#059669] dark:bg-[#10B981]" />
                        <span className="font-['JetBrains_Mono'] text-xs font-bold text-[#0F766E] dark:text-[#14B8A6]">
                          {sess.subjectCode}
                        </span>
                        <span className="text-[11px] text-[#57534E] dark:text-[#94A3B8]">
                          • {sess.classroomId?.roomNumber || 'Room'}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate font-['DM_Sans'] text-[13px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                        {sess.subjectName}
                      </p>
                    </div>
                    {isMarked ? (
                      <span className="ml-2 shrink-0 rounded-lg bg-[#059669] px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-[#10B981]">
                        Already Marked ✓
                      </span>
                    ) : (
                      <span className="ml-2 shrink-0 rounded-lg bg-[#0F766E] px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-[#14B8A6]">
                        Scan QR
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Prominent Biometric Check-In Card */}
        <section
          id="checkin-card"
          className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <span className="rounded-full border border-[#0F766E]/30 bg-[#0F766E]/10 px-2.5 py-1 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0F766E] dark:border-[#14B8A6]/30 dark:bg-[#14B8A6]/15 dark:text-[#14B8A6]">
                {selectedSession ? `Live Session • ${selectedSession.subjectCode}` : 'No Active Session'}
              </span>
              <h2 className="mt-2 font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
                Biometric Check-In
              </h2>
            </div>

            {activeSessions.length > 0 && (
              <select
                value={selectedSession?._id || ''}
                onChange={(e) => {
                  const found = activeSessions.find((s) => s._id === e.target.value);
                  if (found) setSelectedSession(found);
                }}
                className="rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-2.5 py-1.5 text-xs font-semibold text-[#1C1917] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC]"
              >
                {activeSessions.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.subjectCode} ({s.classroomId?.roomNumber})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Step Progress Pills */}
          <div className="mb-6 flex items-center justify-between gap-1.5">
            <div
              className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] ${
                verifiedReceipt || step1Done
                  ? 'border border-[#059669]/30 bg-[#059669]/15 text-[#059669] dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#10B981]'
                  : 'bg-[#0F766E] text-white dark:bg-[#14B8A6]'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">1. Scan QR/PIN</span>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#57534E] dark:text-[#94A3B8]" />
            <div
              className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] ${
                verifiedReceipt || step2Done
                  ? 'border border-[#059669]/30 bg-[#059669]/15 text-[#059669] dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#10B981]'
                  : step1Done || livenessPhase === 'blink'
                  ? 'bg-[#0F766E] text-white dark:bg-[#14B8A6]'
                  : 'bg-[#E2DBD0] text-[#57534E] dark:bg-[#1F293D] dark:text-[#94A3B8]'
              }`}
            >
              <Eye className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{noCameraMode ? '2. GPS & Device' : '2. Blink Liveness'}</span>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#57534E] dark:text-[#94A3B8]" />
            <div
              className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] ${
                verifiedReceipt
                  ? 'bg-[#059669] text-white dark:bg-[#10B981]'
                  : 'bg-[#E2DBD0] text-[#57534E] dark:bg-[#1F293D] dark:text-[#94A3B8]'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">3. Verified</span>
            </div>
          </div>

          {verifiedReceipt ? (
            <div className="my-4 flex flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#059669] bg-[#059669]/15 shadow-lg dark:border-[#10B981] dark:bg-[#10B981]/15">
                <CheckCircle2 className="h-10 w-10 text-[#059669] dark:text-[#10B981]" />
              </div>
              <h3 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                Attendance Verified
              </h3>
              <p className="mt-1 text-xs text-[#57534E] dark:text-[#94A3B8]">
                {verifiedReceipt.subjectCode} • {verifiedReceipt.subjectName} • {verifiedReceipt.roomNumber}
              </p>

              <div className="mt-6 grid w-full grid-cols-2 gap-3 rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] p-4 text-left font-['JetBrains_Mono'] text-[12px] dark:border-[#28344B] dark:bg-[#1F293D]">
                <div>
                  <p className="text-[11px] text-[#57534E] dark:text-[#94A3B8]">TIMESTAMP</p>
                  <p className="mt-0.5 tabular-nums text-[#1C1917] dark:text-[#F3F6FC]">
                    {new Date(verifiedReceipt.markedAt).toLocaleTimeString()}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#57534E] dark:text-[#94A3B8]">METHOD</p>
                  <p className="mt-0.5 text-[#059669] dark:text-[#10B981]">{verifiedReceipt.methodLabel}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#57534E] dark:text-[#94A3B8]">GEOFENCE</p>
                  <p className="mt-0.5 text-[#1C1917] dark:text-[#F3F6FC]">
                    Within {verifiedReceipt.distanceFromCenter}m • Verified
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#57534E] dark:text-[#94A3B8]">UPDATED %</p>
                  <p className="mt-0.5 font-bold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                    {verifiedReceipt.updatedPercentage}%
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setVerifiedReceipt(null)}
                className="mt-4 w-full rounded-xl border border-[#059669]/30 bg-[#059669]/15 px-4 py-2.5 text-[14px] font-semibold text-[#059669] transition hover:bg-[#059669]/25 dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#10B981]"
              >
                Done
              </button>
            </div>
          ) : !selectedSession ? (
            <div className="rounded-xl border border-dashed border-[#D4CBBF] bg-[#E2DBD0] p-6 text-center dark:border-[#28344B] dark:bg-[#1F293D]">
              <p className="text-[14px] text-[#57534E] dark:text-[#94A3B8]">
                No live session running right now. Click Refresh when your teacher starts a session.
              </p>
              <button
                type="button"
                onClick={loadData}
                className="mt-3 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
              >
                Refresh Sessions
              </button>
            </div>
          ) : selectedSession.alreadyMarked ? (
            <div className="rounded-xl border border-[#059669]/40 bg-[#059669]/10 p-6 text-center dark:border-[#10B981]/40 dark:bg-[#10B981]/15">
              <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-[#059669] dark:text-[#10B981]" />
              <h3 className="font-['Outfit'] text-[17px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                Your attendance is already marked
              </h3>
              <p className="mt-1 font-['DM_Sans'] text-xs text-[#57534E] dark:text-[#94A3B8]">
                {selectedSession.subjectCode} • {selectedSession.subjectName}
                {selectedSession.markedAt
                  ? ` • Recorded at ${new Date(selectedSession.markedAt).toLocaleTimeString()}`
                  : ''}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {noCameraMode ? (
                <div className="rounded-xl border border-[#D97706]/40 bg-[#D97706]/10 p-3 text-xs font-medium text-[#D97706] dark:border-[#F59E0B]/40 dark:bg-[#F59E0B]/10 dark:text-[#F59E0B]">
                  Laptop No-Camera Mode: No webcam detected. Enter the live 5s 6-digit PIN below.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4CBBF] bg-[#E2DBD0] p-3 dark:border-[#28344B] dark:bg-[#1F293D]">
                    <div className="min-w-0 flex-1">
                      <p className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                        Step 1: Projector QR Verification
                      </p>
                      <p className="truncate font-['JetBrains_Mono'] text-xs text-[#1C1917] dark:text-[#F3F6FC]">
                        {step1Done
                          ? `QR Verified ✓ (${scanRemainingSec}s window)`
                          : 'Scan live projector QR to unlock 120s window'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setModalError('');
                        setMethod('face_qr');
                        setQrModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#115E59] dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
                    >
                      <QrCode className="h-4 w-4" />
                      {step1Done ? 'Rescan QR' : 'Scan Projector QR'}
                    </button>
                  </div>

                  {step1Done && !qrModalOpen && method === 'face_qr' ? (
                    <>
                      <div
                        className={`flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                          scanRemainingSec <= 20
                            ? 'border-[#E11D48]/40 bg-[#E11D48]/10 text-[#E11D48] dark:border-[#F43F5E]/40 dark:bg-[#F43F5E]/15 dark:text-[#F43F5E]'
                            : 'border-[#059669]/30 bg-[#059669]/10 text-[#059669] dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#10B981]'
                        }`}
                      >
                        <span>Step 2 Unlocked • Complete Blink &amp; GPS</span>
                        <span className="font-['JetBrains_Mono'] tabular-nums">
                          {scanRemainingSec}s left
                        </span>
                      </div>

                      <FaceCapture
                        variant="circle"
                        buttonLabel="Step 2: Verify Blink & Live Face"
                        onPhaseChange={setLivenessPhase}
                        onCapture={(desc) => setLiveDescriptor(desc)}
                      />

                      <button
                        type="button"
                        disabled={submitting || !step1Done || !liveDescriptor}
                        onClick={() => submitAttendance('face_qr')}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#10B981] dark:hover:bg-[#059669]"
                      >
                        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                        Submit Face + QR Attendance
                      </button>
                    </>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[#D4CBBF] bg-[#E2DBD0]/60 p-4 text-center text-xs text-[#57534E] dark:border-[#28344B] dark:bg-[#1F293D]/60 dark:text-[#94A3B8]">
                      Complete <strong className="text-[#1C1917] dark:text-[#F3F6FC]">Step 1 (Scan Projector QR or enter 6-Digit PIN)</strong> first to unlock Step 2 Blink Liveness.
                    </div>
                  )}
                </>
              )}

              <div className="border-t border-[#D4CBBF] pt-4 dark:border-[#28344B]">
                <label
                  htmlFor="quick-pin"
                  className="mb-2 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]"
                >
                  {noCameraMode ? 'Laptop No-Camera 6-Digit PIN' : 'Camera unavailable? Quick PIN Fallback'}
                </label>
                <div className="flex gap-2">
                  <input
                    id="quick-pin"
                    maxLength={6}
                    value={pinInput}
                    onChange={(e) => {
                      setMethod('pin_laptop');
                      setPinInput(e.target.value);
                    }}
                    placeholder="Enter 6-digit projector PIN"
                    type="text"
                    className="flex-1 rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['JetBrains_Mono'] text-[14px] tabular-nums text-[#1C1917] placeholder-[#57534E]/70 focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:placeholder-[#94A3B8]/70 dark:focus:border-[#14B8A6]"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitAttendance('pin_laptop')}
                    className="shrink-0 rounded-lg bg-[#0F766E] px-4 py-2 text-[14px] font-semibold text-white transition hover:bg-[#115E59] disabled:opacity-50 dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
                  >
                    {submitting ? 'Verifying...' : 'Verify'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Overall Attendance Ring Summary Card */}
        {analytics && (
          <section className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 dark:border-[#28344B] dark:bg-[#161E2E]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                  OVERALL STANDING
                </p>
                <p className="mt-1 font-['Outfit'] text-[32px] leading-[1.1] font-bold tracking-[-0.02em] tabular-nums text-[#1C1917] dark:text-[#F3F6FC]">
                  {overallPct}%
                </p>
                <p className="text-xs text-[#57534E] dark:text-[#94A3B8]">
                  {analytics.overall.attendedClasses} of {analytics.overall.totalClasses} classes attended
                </p>
              </div>
              <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
                <svg className="h-24 w-24 -rotate-90" viewBox="0 0 112 112">
                  <circle
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke={isDark ? '#28344B' : '#D4CBBF'}
                    strokeWidth="9"
                  />
                  <circle
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke={ringStrokeColor}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                  />
                </svg>
                <span className="absolute font-['JetBrains_Mono'] text-sm font-bold tabular-nums">
                  {overallPct}%
                </span>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1 font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                <TrendingUp className="h-3.5 w-3.5" />
                Forecast: {analytics.overall.projectedPercentage}% ({analytics.overall.trendDirection})
              </span>
              <span
                className={`font-semibold ${
                  overallTier === 'red'
                    ? 'text-[#E11D48] dark:text-[#F43F5E]'
                    : overallTier === 'amber'
                    ? 'text-[#D97706] dark:text-[#F59E0B]'
                    : 'text-[#059669] dark:text-[#10B981]'
                }`}
              >
                {analytics.overall.forecastMessage}
              </span>
            </div>
          </section>
        )}

        {/* Subject-wise Attendance Cards */}
        {analytics && (
          <section id="courses-section" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
                Subject Attendance
              </h2>
              <span className="font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
                {analytics.subjects.length} Active Courses
              </span>
            </div>

            {analytics.subjects.map((sub) => {
              const badge =
                sub.riskTier === 'red'
                  ? {
                      text: `Critical • ${sub.percentage}%`,
                      cls: 'bg-[#E11D48]/15 text-[#E11D48] border-[#E11D48]/30 dark:bg-[#F43F5E]/15 dark:text-[#F43F5E] dark:border-[#F43F5E]/30',
                      dot: 'bg-[#E11D48] dark:bg-[#F43F5E]',
                      stroke: isDark ? '#F43F5E' : '#E11D48',
                      pctCls: 'text-[#E11D48] dark:text-[#F43F5E]',
                    }
                  : sub.riskTier === 'amber'
                  ? {
                      text: `Borderline • ${sub.percentage}%`,
                      cls: 'bg-[#D97706]/15 text-[#D97706] border-[#D97706]/30 dark:bg-[#F59E0B]/15 dark:text-[#F59E0B] dark:border-[#F59E0B]/30',
                      dot: 'bg-[#D97706] dark:bg-[#F59E0B]',
                      stroke: isDark ? '#F59E0B' : '#D97706',
                      pctCls: 'text-[#1C1917] dark:text-[#F3F6FC]',
                    }
                  : {
                      text: 'Safe ≥85%',
                      cls: 'bg-[#059669]/15 text-[#059669] border-[#059669]/30 dark:bg-[#10B981]/15 dark:text-[#10B981] dark:border-[#10B981]/30',
                      dot: 'bg-[#059669] dark:bg-[#10B981]',
                      stroke: isDark ? '#10B981' : '#059669',
                      pctCls: 'text-[#1C1917] dark:text-[#F3F6FC]',
                    };

              return (
                <article
                  key={sub.subjectCode}
                  className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-4 dark:border-[#28344B] dark:bg-[#161E2E]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-['JetBrains_Mono'] text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6]">
                        {sub.subjectCode}
                      </p>
                      <h3 className="font-['Outfit'] text-[16px] font-semibold text-[#1C1917] dark:text-[#F3F6FC]">
                        {sub.subjectName}
                      </h3>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] ${badge.cls}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                      {badge.text}
                    </span>
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-4">
                    <div>
                      <p
                        className={`font-['Outfit'] text-[32px] leading-[1.1] font-bold tracking-[-0.02em] tabular-nums ${badge.pctCls}`}
                      >
                        {sub.percentage}%
                      </p>
                      <p className="text-xs text-[#57534E] dark:text-[#94A3B8]">
                        {sub.attendedClasses} of {sub.totalClasses} classes attended
                      </p>
                      <p className="mt-1 text-[11px] font-semibold" style={{ color: badge.stroke }}>
                        {sub.forecastMessage}
                      </p>
                    </div>

                    <div className="h-12 w-28 shrink-0">
                      <svg className="h-full w-full overflow-visible" viewBox="0 0 112 48">
                        <path
                          d={
                            sub.riskTier === 'red'
                              ? 'M0 12 L18 18 L36 24 L54 28 L72 32 L90 36 L112 40'
                              : sub.riskTier === 'amber'
                              ? 'M0 16 L18 18 L36 22 L54 20 L72 26 L90 28 L112 30'
                              : 'M0 32 L18 28 L36 30 L54 20 L72 18 L90 12 L112 8'
                          }
                          fill="none"
                          stroke={badge.stroke}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2.5"
                        />
                      </svg>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {/* Recharts Linear-Regression Trend & Subject Breakdown */}
        {analytics && (
          <section id="shortage-charts" className="space-y-4">
            <div className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-5 dark:border-[#28344B] dark:bg-[#161E2E]">
              <h3 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
                Linear-Regression Trend &amp; Forecast
              </h3>
              <p className="mb-3 text-xs text-[#57534E] dark:text-[#94A3B8]">
                Cumulative attendance % vs. 3-session regression projection (75% &amp; 85% thresholds)
              </p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={analytics.overall.trendSeries || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                    <XAxis dataKey="label" tick={{ fill: chartTickColor, fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: chartTickColor, fontSize: 11 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <ReferenceLine y={75} stroke={isDark ? '#F43F5E' : '#E11D48'} strokeDasharray="4 4" />
                    <ReferenceLine y={85} stroke={isDark ? '#F59E0B' : '#D97706'} strokeDasharray="4 4" />
                    <Area
                      type="monotone"
                      dataKey="actualPercentage"
                      name="Actual %"
                      stroke={isDark ? '#10B981' : '#059669'}
                      fill={isDark ? '#10B981' : '#059669'}
                      fillOpacity={0.2}
                      connectNulls={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="projectedPercentage"
                      name="Regression Trend %"
                      stroke={isDark ? '#14B8A6' : '#0F766E'}
                      strokeDasharray="5 5"
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="arctic-card rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-5 dark:border-[#28344B] dark:bg-[#161E2E]">
              <h3 className="font-['Outfit'] text-[17px] leading-[1.35] font-semibold tracking-[-0.01em] text-[#1C1917] dark:text-[#F3F6FC]">
                Subject-Wise Standing
              </h3>
              <div className="mt-3 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.subjects}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                    <XAxis dataKey="subjectCode" tick={{ fill: chartTickColor, fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: chartTickColor, fontSize: 11 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <ReferenceLine y={75} stroke={isDark ? '#F43F5E' : '#E11D48'} strokeDasharray="4 4" />
                    <ReferenceLine y={85} stroke={isDark ? '#F59E0B' : '#D97706'} strokeDasharray="4 4" />
                    <Bar dataKey="percentage" name="Attendance %" radius={[6, 6, 0, 0]}>
                      {analytics.subjects.map((sub) => (
                        <Cell
                          key={sub.subjectCode}
                          fill={
                            sub.riskTier === 'red'
                              ? isDark
                                ? '#F43F5E'
                                : '#E11D48'
                              : sub.riskTier === 'amber'
                              ? isDark
                                ? '#F59E0B'
                                : '#D97706'
                              : isDark
                              ? '#10B981'
                              : '#059669'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-[#D4CBBF] bg-[#F7F4EE]/95 px-2 py-1 shadow-lg backdrop-blur-md dark:border-[#28344B] dark:bg-[#161E2E]/95 lg:hidden">
        <a
          href="#checkin-card"
          className="flex flex-col items-center justify-center rounded-xl bg-[#0F766E]/15 px-4 py-1 text-[#0F766E] dark:bg-[#14B8A6]/20 dark:text-[#14B8A6]"
        >
          <Fingerprint className="h-5 w-5" />
          <span className="mt-0.5 text-[11px] font-semibold">Check-In</span>
        </a>
        <a
          href="#courses-section"
          className="flex flex-col items-center justify-center rounded-xl px-4 py-1 text-[#57534E] dark:text-[#94A3B8]"
        >
          <BookOpen className="h-5 w-5" />
          <span className="mt-0.5 text-[11px] font-semibold">Courses</span>
        </a>
        <a
          href="#shortage-charts"
          className="flex flex-col items-center justify-center rounded-xl px-4 py-1 text-[#57534E] dark:text-[#94A3B8]"
        >
          <BarChart3 className="h-5 w-5" />
          <span className="mt-0.5 text-[11px] font-semibold">Shortage</span>
        </a>
        <a
          href="#top"
          className="flex flex-col items-center justify-center rounded-xl px-4 py-1 text-[#57534E] dark:text-[#94A3B8]"
        >
          <UserIcon className="h-5 w-5" />
          <span className="mt-0.5 text-[11px] font-semibold">Profile</span>
        </a>
      </nav>
    </div>
  );
}
