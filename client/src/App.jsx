import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Login from './pages/Login';
import Register from './pages/Register';
import StudentLayout from './layouts/StudentLayout';
import StudentCheckinPage from './pages/student/StudentCheckinPage';
import StudentHistoryPage from './pages/student/StudentHistoryPage';
import StudentAnalyticsPage from './pages/student/StudentAnalyticsPage';
import StudentProfilePage from './pages/student/StudentProfilePage';
import TeacherLayout from './layouts/TeacherLayout';
import OverviewPage from './pages/teacher/OverviewPage';
import ProjectorPage from './pages/teacher/ProjectorPage';
import ShortageRadarPage from './pages/teacher/ShortageRadarPage';
import BlockedProxiesPage from './pages/teacher/BlockedProxiesPage';
import RosterPage from './pages/teacher/RosterPage';
import SessionsPage from './pages/teacher/SessionsPage';
import GeofencingPage from './pages/teacher/GeofencingPage';

const isNativeApk = Capacitor.isNativePlatform();
const AppRouter = isNativeApk ? HashRouter : BrowserRouter;

function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#EAE5DC] font-['DM_Sans'] text-[14px] text-[#57534E] dark:bg-[#0F141F] dark:text-[#94A3B8]">
        Loading ProxyGuard...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (isNativeApk && user.role === 'teacher') {
    return <Navigate to="/login" replace />;
  }
  if (role && user.role !== role) {
    return <Navigate to={user.role === 'teacher' && !isNativeApk ? '/teacher/dashboard' : '/student/checkin'} replace />;
  }
  return children;
}

function StudentCheckinRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/student/checkin${search}`} replace />;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (isNativeApk && user.role === 'teacher') return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'teacher' && !isNativeApk ? '/teacher/dashboard' : '/student/checkin'} replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRouter>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            {!isNativeApk && (
              <Route
                path="/teacher"
                element={
                  <ProtectedRoute role="teacher">
                    <TeacherLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<OverviewPage />} />
                <Route path="projector" element={<ProjectorPage />} />
                <Route path="shortage-radar" element={<ShortageRadarPage />} />
                <Route path="blocked-proxies" element={<BlockedProxiesPage />} />
                <Route path="roster" element={<RosterPage />} />
                <Route path="sessions" element={<SessionsPage />} />
                <Route path="geofencing" element={<GeofencingPage />} />
              </Route>
            )}
            <Route
              path="/student"
              element={
                <ProtectedRoute role="student">
                  <StudentLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<StudentCheckinRedirect />} />
              <Route path="dashboard" element={<StudentCheckinRedirect />} />
              <Route path="checkin" element={<StudentCheckinPage />} />
              <Route path="history" element={<StudentHistoryPage />} />
              <Route path="analytics" element={<StudentAnalyticsPage />} />
              <Route path="profile" element={<StudentProfilePage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
