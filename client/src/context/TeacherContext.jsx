import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Capacitor } from '@capacitor/core';
import api, { SERVER_URL } from '../utils/api';
import { useAuth } from './AuthContext';

const SOCKET_URL = SERVER_URL;

const TeacherContext = createContext(null);

const EMPTY_ANALYTICS = {
  totalSessions: 0,
  conductedClasses: 0,
  totalStudents: 0,
  shortageCount: 0,
  warningCount: 0,
  safeCount: 0,
  totalProxyAttempts: 0,
  sessionPresentCount: 0,
  studentStats: [],
  subjectStats: [],
  cohortHistogram: [
    { bracket: '<65%', rangeLabel: 'Severe (<65%)', count: 0, tier: 'critical' },
    { bracket: '65–74.9%', rangeLabel: 'Critical (65–74.9%)', count: 0, tier: 'critical' },
    { bracket: '75–79.9%', rangeLabel: 'Borderline Low (75–79.9%)', count: 0, tier: 'borderline' },
    { bracket: '80–84.9%', rangeLabel: 'Borderline High (80–84.9%)', count: 0, tier: 'borderline' },
    { bracket: '≥85%', rangeLabel: 'Safe (≥85%)', count: 0, tier: 'safe' },
  ],
  sessionTrend: [],
  spatialRadar: {
    totalPresent: 0,
    front: { label: 'Front Row (0–6m)', presentCount: 0, pct: 0, proxyAttempts: 0 },
    center: { label: 'Center Zone (6–14m)', presentCount: 0, pct: 0, proxyAttempts: 0 },
    back: { label: 'Back Benchers (14m+)', presentCount: 0, pct: 0, proxyAttempts: 0, anomalyFlag: false },
  },
  proxyLogs: [],
};

export function getProxyVector(reason = '') {
  const lower = reason.toLowerCase();
  if (lower.includes('gps') || lower.includes('geofence') || lower.includes('speed') || lower.includes('accuracy') || lower.includes('ip')) {
    return 'GPS Spoof';
  }
  if (lower.includes('device')) {
    return 'Device Mismatch';
  }
  if (lower.includes('face') || lower.includes('liveness') || lower.includes('blink')) {
    return 'Liveness Failed';
  }
  if (lower.includes('token') || lower.includes('pin') || lower.includes('qr') || lower.includes('expired')) {
    return 'Expired/Replay QR';
  }
  return 'GPS Spoof';
}

export function exportRowsToCsv(headers, rows, filename) {
  const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function readStoredContext(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function TeacherProvider({ children }) {
  const { user } = useAuth();
  const storageKey = `proxyguard_teacher_context_${user?._id || 'default'}`;

  const [classrooms, setClassrooms] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [timeSlots, setTimeSlots] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [historySessions, setHistorySessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [records, setRecords] = useState([]);
  const [proxyLogs, setProxyLogs] = useState([]);
  const [managedSession, setManagedSession] = useState(null);
  const [roster, setRoster] = useState([]);
  const [manualOverrideKeys, setManualOverrideKeys] = useState(new Set());
  const [analytics, setAnalytics] = useState(EMPTY_ANALYTICS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [countdownRemaining, setCountdownRemaining] = useState(5.0);
  const rotationStartRef = useRef(Date.now());

  const initialStored = readStoredContext(storageKey);
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    initialStored?.selectedSubjectId && initialStored.selectedSubjectId !== 'ALL'
      ? initialStored.selectedSubjectId
      : ''
  );
  const [selectedClassroomId, setSelectedClassroomId] = useState(initialStored?.selectedClassroomId || '');
  const [selectedTimeSlotId, setSelectedTimeSlotId] = useState(initialStored?.selectedTimeSlotId || '');
  const [isContextSaved, setIsContextSaved] = useState(Boolean(initialStored?.isContextSaved));
  const [activeOrLastSessionId, setActiveOrLastSessionId] = useState(
    initialStored?.activeOrLastSessionId || null
  );

  // Keep localStorage in sync with context lock state
  useEffect(() => {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          selectedSubjectId,
          selectedClassroomId,
          selectedTimeSlotId,
          isContextSaved,
          activeOrLastSessionId,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [storageKey, selectedSubjectId, selectedClassroomId, selectedTimeSlotId, isContextSaved, activeOrLastSessionId]);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s._id === selectedSubjectId) || null,
    [subjects, selectedSubjectId]
  );
  const selectedClassroom = useMemo(
    () => classrooms.find((c) => c._id === selectedClassroomId) || null,
    [classrooms, selectedClassroomId]
  );
  const selectedTimeSlot = useMemo(
    () => timeSlots.find((t) => t._id === selectedTimeSlotId) || null,
    [timeSlots, selectedTimeSlotId]
  );

  const savedSubject = isContextSaved ? selectedSubject : null;
  const savedClassroom = isContextSaved ? selectedClassroom : null;
  const savedTimeSlot = isContextSaved ? selectedTimeSlot : null;

  // Backwards-compatible sessionForm view derived from selectedSubjectId / selectedClassroomId / selectedTimeSlotId
  const sessionForm = useMemo(
    () => ({
      subjectId: selectedSubjectId,
      subjectCode: selectedSubject?.subjectCode || '',
      subjectName: selectedSubject?.subjectName || '',
      classroomId: selectedClassroomId,
      timeSlotId: selectedTimeSlotId,
      timeSlot: selectedTimeSlot?.label || '',
    }),
    [selectedSubjectId, selectedSubject, selectedClassroomId, selectedTimeSlotId, selectedTimeSlot]
  );

  const fetchScopedData = useCallback(
    async ({ subjectCode, classroomId, sessionId = null, saved = true }) => {
      if (!saved || !subjectCode || !classroomId) {
        setSessions([]);
        setAnalytics(EMPTY_ANALYTICS);
        setActiveSession(null);
        setRecords([]);
        setProxyLogs([]);
        setManagedSession(null);
        setRoster([]);
        return;
      }

      const params = new URLSearchParams({ subjectCode, classroomId });
      if (sessionId) params.set('sessionId', sessionId);

      const [sessRes, anaRes] = await Promise.all([
        api.get(`/sessions/teacher?subjectCode=${encodeURIComponent(subjectCode)}&classroomId=${encodeURIComponent(classroomId)}`),
        api.get(`/analytics/teacher?${params.toString()}`),
      ]);

      const fetchedSessions = sessRes.data.sessions || [];
      setSessions(fetchedSessions);
      setAnalytics(anaRes.data || EMPTY_ANALYTICS);

      const running = fetchedSessions.find((s) => s.isActive);
      if (running) {
        const detail = await api.get(`/sessions/${running._id}`);
        setActiveSession(detail.data.session);
        setActiveOrLastSessionId(running._id);
        setRecords(detail.data.records || []);
        setProxyLogs(detail.data.proxyLogs || []);
        setManagedSession(detail.data.session);
        setRoster(detail.data.roster || []);
        rotationStartRef.current = detail.data.session?.tokenUpdatedAt
          ? new Date(detail.data.session.tokenUpdatedAt).getTime()
          : Date.now();
      } else {
        setActiveSession(null);
        if (sessionId) {
          const matched = fetchedSessions.find((s) => String(s._id) === String(sessionId));
          if (matched) {
            const detail = await api.get(`/sessions/${matched._id}`);
            setRecords(detail.data.records || []);
            setProxyLogs(detail.data.proxyLogs || []);
            setManagedSession(detail.data.session);
            setRoster(detail.data.roster || []);
          } else {
            setRecords([]);
            setProxyLogs([]);
          }
        } else {
          // Context saved cleanly with no active/last session -> live cards start at 0
          setRecords([]);
          setProxyLogs([]);
          if (fetchedSessions.length > 0) {
            const detail = await api.get(`/sessions/${fetchedSessions[0]._id}`);
            setManagedSession(detail.data.session);
            setRoster(detail.data.roster || []);
          } else {
            setManagedSession(null);
            setRoster([]);
          }
        }
      }
    },
    []
  );

  const refreshHistorySessions = useCallback(async () => {
    try {
      const histRes = await api.get('/sessions/history');
      setHistorySessions(histRes.data.sessions || []);
    } catch {
      // ignore background refresh errors
    }
  }, []);

  const loadInitialData = useCallback(async () => {
    try {
      const [clsRes, subjRes, slotRes, histRes] = await Promise.all([
        api.get('/classrooms'),
        api.get('/subjects'),
        api.get('/timeslots'),
        api.get('/sessions/history'),
      ]);
      const fetchedClassrooms = clsRes.data.classrooms || [];
      const fetchedSubjects = subjRes.data.subjects || [];
      const fetchedSlots = slotRes.data.timeSlots || [];
      setClassrooms(fetchedClassrooms);
      setSubjects(fetchedSubjects);
      setTimeSlots(fetchedSlots);
      setHistorySessions(histRes.data.sessions || []);

      const resolvedSubj =
        fetchedSubjects.find((s) => s._id === selectedSubjectId) || fetchedSubjects[0] || null;
      const resolvedRoom =
        fetchedClassrooms.find((c) => c._id === selectedClassroomId) || fetchedClassrooms[0] || null;
      const resolvedSlot =
        fetchedSlots.find((t) => t._id === selectedTimeSlotId) || fetchedSlots[0] || null;

      if (resolvedSubj && resolvedSubj._id !== selectedSubjectId) {
        setSelectedSubjectId(resolvedSubj._id);
        setIsContextSaved(false);
        setActiveOrLastSessionId(null);
      }
      if (resolvedRoom && resolvedRoom._id !== selectedClassroomId) {
        setSelectedClassroomId(resolvedRoom._id);
        setIsContextSaved(false);
        setActiveOrLastSessionId(null);
      }
      if (resolvedSlot && resolvedSlot._id !== selectedTimeSlotId) {
        setSelectedTimeSlotId(resolvedSlot._id);
        setIsContextSaved(false);
        setActiveOrLastSessionId(null);
      }

      if (isContextSaved && resolvedSubj && resolvedRoom && resolvedSlot) {
        await fetchScopedData({
          subjectCode: resolvedSubj.subjectCode,
          classroomId: resolvedRoom._id,
          sessionId: activeOrLastSessionId,
          saved: true,
        });
      } else {
        setSessions([]);
        setAnalytics(EMPTY_ANALYTICS);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load teacher workspace');
    } finally {
      setLoading(false);
    }
  }, [selectedSubjectId, selectedClassroomId, selectedTimeSlotId, isContextSaved, activeOrLastSessionId, fetchScopedData]);

  useEffect(() => {
    loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectSubject = (subjectId) => {
    setError('');
    setSelectedSubjectId(subjectId);
    setIsContextSaved(false);
    setActiveOrLastSessionId(null);
    setRecords([]);
    setProxyLogs([]);
    setSessions([]);
    setAnalytics(EMPTY_ANALYTICS);
  };

  const selectClassroom = (classroomId) => {
    setError('');
    setSelectedClassroomId(classroomId);
    setIsContextSaved(false);
    setActiveOrLastSessionId(null);
    setRecords([]);
    setProxyLogs([]);
    setSessions([]);
    setAnalytics(EMPTY_ANALYTICS);
  };

  const selectTimeSlot = (timeSlotId) => {
    setError('');
    setSelectedTimeSlotId(timeSlotId);
    setIsContextSaved(false);
    setActiveOrLastSessionId(null);
    setRecords([]);
    setProxyLogs([]);
    setSessions([]);
    setAnalytics(EMPTY_ANALYTICS);
  };

  const setSessionForm = (updater) => {
    const next = typeof updater === 'function' ? updater(sessionForm) : updater;
    if (next.subjectId !== undefined && next.subjectId !== selectedSubjectId) {
      selectSubject(next.subjectId);
    }
    if (next.classroomId !== undefined && next.classroomId !== selectedClassroomId) {
      selectClassroom(next.classroomId);
    }
    if (next.timeSlotId !== undefined && next.timeSlotId !== selectedTimeSlotId) {
      selectTimeSlot(next.timeSlotId);
    }
  };

  const saveContext = async () => {
    setError('');
    if (!selectedSubject || !selectedClassroom || !selectedTimeSlot) {
      setError('Please select Subject, Classroom, and Class Timing before saving context.');
      return false;
    }
    setIsContextSaved(true);
    setActiveOrLastSessionId(null);
    setActiveSession(null);
    setRecords([]);
    setProxyLogs([]);
    setManagedSession(null);
    setRoster([]);
    try {
      await fetchScopedData({
        subjectCode: selectedSubject.subjectCode,
        classroomId: selectedClassroom._id,
        sessionId: null,
        saved: true,
      });
      return true;
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load saved context');
      return false;
    }
  };

  // Persistent Socket.io connection across all /teacher/* routes
  useEffect(() => {
    if (!activeSession?._id) return;
    const socket = io(
      SOCKET_URL,
      Capacitor.isNativePlatform()
        ? { extraHeaders: { 'X-Client-Platform': 'android-apk' } }
        : undefined
    );
    socket.emit('join:session', activeSession._id);

    const handleTokenRotate = (payload) => {
      if (!payload.sessionId || payload.sessionId === activeSession._id) {
        setActiveSession((prev) =>
          prev
            ? {
                ...prev,
                currentToken: payload.currentToken ?? prev.currentToken,
                currentPin: payload.currentPin ?? prev.currentPin,
                tokenUpdatedAt: payload.tokenUpdatedAt ?? new Date().toISOString(),
              }
            : prev
        );
        rotationStartRef.current = Date.now();
        setCountdownRemaining(5.0);
      }
    };

    socket.on('session:token_updated', handleTokenRotate);
    socket.on('qr_update', handleTokenRotate);

    const pushProxyLog = (log) => {
      setProxyLogs((prev) => (prev.some((p) => p._id === log._id) ? prev : [log, ...prev]));
      setAnalytics((prev) =>
        prev
          ? {
              ...prev,
              totalProxyAttempts: prev.totalProxyAttempts + 1,
              proxyLogs: prev.proxyLogs.some((p) => p._id === log._id)
                ? prev.proxyLogs
                : [log, ...prev.proxyLogs],
            }
          : prev
      );
    };

    socket.on('attendance:marked', (record) => {
      setRecords((prev) => (prev.some((r) => r._id === record._id) ? prev : [record, ...prev]));
      setRoster((prev) =>
        prev.map((r) =>
          String(r.studentId) === String(record.studentId?._id || record.studentId)
            ? { ...r, status: record.status, verificationMethod: record.verificationMethod, markedAt: record.markedAt }
            : r
        )
      );
      if (selectedSubject && selectedClassroom) {
        fetchScopedData({
          subjectCode: selectedSubject.subjectCode,
          classroomId: selectedClassroom._id,
          sessionId: activeSession._id,
          saved: true,
        }).catch(() => {});
      }
    });

    socket.on('attendance:override', (record) => {
      setRoster((prev) =>
        prev.map((r) =>
          String(r.studentId) === String(record.studentId?._id || record.studentId)
            ? { ...r, status: record.status, markedAt: record.markedAt }
            : r
        )
      );
    });

    socket.on('proxy:attempt', pushProxyLog);
    socket.on('proxy_alert', pushProxyLog);

    socket.on('session:ended', () => {
      const endedId = activeSession._id;
      setActiveSession(null);
      setActiveOrLastSessionId(endedId);
      if (selectedSubject && selectedClassroom) {
        fetchScopedData({
          subjectCode: selectedSubject.subjectCode,
          classroomId: selectedClassroom._id,
          sessionId: endedId,
          saved: true,
        }).catch(() => {});
      }
    });

    return () => {
      socket.emit('leave:session', activeSession._id);
      socket.disconnect();
    };
  }, [activeSession?._id, selectedSubject, selectedClassroom, fetchScopedData]);

  // Smooth 50ms interval countdown timer (5.0s -> 0.0s)
  useEffect(() => {
    if (!activeSession) {
      setCountdownRemaining(5.0);
      return;
    }
    const tick = () => {
      const elapsed = Math.max(0, (Date.now() - rotationStartRef.current) / 1000);
      setCountdownRemaining(Math.max(0, 5 - (elapsed % 5)));
    };
    tick();
    const interval = setInterval(tick, 50);
    return () => clearInterval(interval);
  }, [activeSession]);

  const startSession = async () => {
    setError('');
    if (!isContextSaved || !selectedSubject || !selectedClassroom || !selectedTimeSlot) {
      setError('Select Subject, Classroom, and Class Timing and click "Save Context" before starting a live session.');
      return null;
    }
    try {
      const { data } = await api.post('/sessions/start', {
        subjectId: selectedSubject._id,
        classroomId: selectedClassroom._id,
        timeSlotId: selectedTimeSlot._id,
      });
      rotationStartRef.current = Date.now();
      setCountdownRemaining(5.0);
      setActiveSession(data.session);
      setActiveOrLastSessionId(data.session._id);
      setRecords([]);
      setProxyLogs([]);
      await Promise.all([
        fetchScopedData({
          subjectCode: selectedSubject.subjectCode,
          classroomId: selectedClassroom._id,
          sessionId: data.session._id,
          saved: true,
        }),
        refreshHistorySessions(),
      ]);
      return data.session;
    } catch (err) {
      setError(err.response?.data?.message || 'Could not start session');
      return null;
    }
  };

  const endSession = async () => {
    if (!activeSession) return;
    setError('');
    const endedId = activeSession._id;
    try {
      await api.post(`/sessions/${endedId}/end`);
      setActiveSession(null);
      setActiveOrLastSessionId(endedId);
      await refreshHistorySessions();
      if (selectedSubject && selectedClassroom) {
        await fetchScopedData({
          subjectCode: selectedSubject.subjectCode,
          classroomId: selectedClassroom._id,
          sessionId: endedId,
          saved: true,
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not end session');
    }
  };

  const loadRoster = async (sessionId) => {
    if (!sessionId) return;
    setError('');
    try {
      const { data } = await api.get(`/sessions/${sessionId}`);
      setManagedSession(data.session);
      setRoster(data.roster || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load session roster');
    }
  };

  const loadSessionIntoDashboard = async (sessionId) => {
    if (!sessionId) {
      setActiveOrLastSessionId(null);
      setRecords([]);
      setProxyLogs([]);
      return;
    }
    setError('');
    try {
      const { data } = await api.get(`/sessions/${sessionId}`);
      const sess = data.session;
      setActiveOrLastSessionId(sess._id);
      setActiveSession(sess.isActive ? sess : null);
      setRecords(data.records || []);
      setProxyLogs(data.proxyLogs || []);
      setManagedSession(sess);
      setRoster(data.roster || []);

      const code = sess.subjectCode || selectedSubject?.subjectCode;
      const roomId = sess.classroomId?._id || sess.classroomId || selectedClassroom?._id;
      const anaParams = new URLSearchParams({ sessionId: sess._id });
      if (code) anaParams.set('subjectCode', code);
      if (roomId) anaParams.set('classroomId', roomId);
      const anaRes = await api.get(`/analytics/teacher?${anaParams.toString()}`);
      setAnalytics(anaRes.data || EMPTY_ANALYTICS);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load session into dashboard');
    }
  };

  const clearViewedSession = async () => {
    setActiveOrLastSessionId(null);
    setRecords([]);
    setProxyLogs([]);
    if (isContextSaved && selectedSubject && selectedClassroom) {
      await fetchScopedData({
        subjectCode: selectedSubject.subjectCode,
        classroomId: selectedClassroom._id,
        sessionId: null,
        saved: true,
      });
    } else {
      setAnalytics(EMPTY_ANALYTICS);
    }
  };

  const toggleOverride = async (sessionId, studentId, nextStatus) => {
    setError('');
    try {
      await api.put(`/sessions/${sessionId}/override`, { studentId, status: nextStatus });
      setManualOverrideKeys((prev) => {
        const next = new Set(prev);
        next.add(`${sessionId}:${studentId}`);
        return next;
      });
      setRoster((prev) =>
        prev.map((r) => (String(r.studentId) === String(studentId) ? { ...r, status: nextStatus } : r))
      );
      if (isContextSaved && selectedSubject && selectedClassroom) {
        await fetchScopedData({
          subjectCode: selectedSubject.subjectCode,
          classroomId: selectedClassroom._id,
          sessionId: activeOrLastSessionId,
          saved: true,
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to override attendance');
    }
  };

  const createSubject = async (payload, onError) => {
    setError('');
    try {
      const { data } = await api.post('/subjects', payload);
      const subjRes = await api.get('/subjects');
      setSubjects(subjRes.data.subjects || []);
      if (data.subject?._id) {
        setSelectedSubjectId(data.subject._id);
        setIsContextSaved(false);
        setActiveOrLastSessionId(null);
      }
      return data.subject;
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to create subject';
      setError(msg);
      if (onError) onError(msg);
      return null;
    }
  };

  const createTimeSlot = async (payload, onError) => {
    setError('');
    try {
      const { data } = await api.post('/timeslots', payload);
      const slotRes = await api.get('/timeslots');
      setTimeSlots(slotRes.data.timeSlots || []);
      if (data.timeSlot?._id) {
        setSelectedTimeSlotId(data.timeSlot._id);
        setIsContextSaved(false);
        setActiveOrLastSessionId(null);
      }
      return data.timeSlot;
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to create class timing';
      setError(msg);
      if (onError) onError(msg);
      return null;
    }
  };

  const createClassroom = async (payload, onError) => {
    setError('');
    try {
      const { data } = await api.post('/classrooms', payload);
      const clsRes = await api.get('/classrooms');
      setClassrooms(clsRes.data.classrooms || []);
      if (data.classroom?._id) {
        setSelectedClassroomId(data.classroom._id);
        setIsContextSaved(false);
        setActiveOrLastSessionId(null);
      }
      return data.classroom;
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to create classroom';
      setError(msg);
      if (onError) onError(msg);
      return null;
    }
  };

  const updateClassroom = async (id, payload) => {
    setError('');
    try {
      const { data } = await api.put(`/classrooms/${id}`, payload);
      const clsRes = await api.get('/classrooms');
      setClassrooms(clsRes.data.classrooms || []);
      return data.classroom;
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update classroom');
      return null;
    }
  };

  const deleteClassroom = async (id) => {
    setError('');
    try {
      await api.delete(`/classrooms/${id}`);
      const clsRes = await api.get('/classrooms');
      setClassrooms(clsRes.data.classrooms || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete classroom');
    }
  };

  const resetStudentDevice = async (studentId) => {
    setError('');
    try {
      await api.patch(`/students/${studentId}/reset-device`);
      if (isContextSaved && selectedSubject && selectedClassroom) {
        await fetchScopedData({
          subjectCode: selectedSubject.subjectCode,
          classroomId: selectedClassroom._id,
          sessionId: activeOrLastSessionId,
          saved: true,
        });
      }
      return true;
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reset student device binding');
      return false;
    }
  };

  const exportOfficialRegisterCsv = () => {
    if (!analytics?.studentStats) return;
    const headers = ['USN', 'Name', 'Classes Attended', 'Total Classes', 'Percentage', 'Eligibility Status'];
    const rows = analytics.studentStats.map((st) => [
      st.usn,
      st.name,
      st.attendedClasses,
      st.totalClasses,
      `${st.percentage}%`,
      st.eligibilityStatus || (st.percentage < 75 ? 'Ineligible (<75%)' : 'Eligible'),
    ]);
    exportRowsToCsv(headers, rows, 'proxyguard-official-register.csv');
  };

  const combinedProxyLogs = activeSession
    ? proxyLogs
    : activeOrLastSessionId
      ? proxyLogs.length > 0
        ? proxyLogs
        : analytics?.proxyLogs || []
      : [];

  return (
    <TeacherContext.Provider
      value={{
        classrooms,
        subjects,
        timeSlots,
        sessions,
        historySessions,
        activeSession,
        records,
        proxyLogs,
        combinedProxyLogs,
        managedSession,
        roster,
        manualOverrideKeys,
        analytics,
        loading,
        error,
        setError,
        searchQuery,
        setSearchQuery,
        countdownRemaining,
        selectedSubjectId,
        selectedClassroomId,
        selectedTimeSlotId,
        selectedSubject,
        selectedClassroom,
        selectedTimeSlot,
        savedSubject,
        savedClassroom,
        savedTimeSlot,
        isContextSaved,
        activeOrLastSessionId,
        selectSubject,
        selectClassroom,
        selectTimeSlot,
        saveContext,
        sessionForm,
        setSessionForm,
        loadInitialData,
        startSession,
        endSession,
        loadRoster,
        loadSessionIntoDashboard,
        clearViewedSession,
        toggleOverride,
        createSubject,
        createTimeSlot,
        createClassroom,
        updateClassroom,
        deleteClassroom,
        resetStudentDevice,
        exportOfficialRegisterCsv,
      }}
    >
      {children}
    </TeacherContext.Provider>
  );
}

export function useTeacher() {
  const ctx = useContext(TeacherContext);
  if (!ctx) throw new Error('useTeacher must be used inside TeacherProvider');
  return ctx;
}
