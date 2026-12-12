import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { useAuth } from './AuthContext';
import api, { SERVER_URL } from '../utils/api';
import { getDeviceIdentity } from '../utils/deviceIdentity';
import { isDeveloperOptionsEnabled } from '../utils/developerOptions';

const MockLocation = registerPlugin('MockLocation');
const StudentContext = createContext(null);

export function StudentProvider({ children }) {
  const { refreshUser } = useAuth();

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
  }, []);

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

  return (
    <StudentContext.Provider
      value={{
        activeSessions,
        analytics,
        selectedSession,
        setSelectedSession,
        qrModalOpen,
        setQrModalOpen,
        method,
        setMethod,
        qrInput,
        setQrInput,
        pinInput,
        setPinInput,
        liveDescriptor,
        setLiveDescriptor,
        livenessPhase,
        setLivenessPhase,
        noCameraMode,
        submitting,
        verifyingStep1,
        scanTicket,
        scanRemainingSec,
        modalError,
        setModalError,
        devOptionsBlocked,
        verifiedReceipt,
        setVerifiedReceipt,
        feedback,
        setFeedback,
        step1Done,
        step2Done,
        loadData,
        extractTokenFromInput,
        verifyStep1Scan,
        handleSelectSessionForCheckIn,
        handleSaveFaceProfile,
        submitAttendance,
      }}
    >
      {children}
    </StudentContext.Provider>
  );
}

export function useStudent() {
  return useContext(StudentContext);
}
