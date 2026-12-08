import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import Layout from './layouts/Layout';
import Dashboard from './pages/Dashboard';
import MissingPersons from './pages/MissingPersons';
import MissingPersonDetail from './pages/MissingPersonDetail';
import RegisterMissing from './pages/RegisterMissing';
import FoundPersons from './pages/FoundPersons';
import ReportFound from './pages/ReportFound';
import CameraMonitoring from './pages/CameraMonitoring';
import Alerts from './pages/Alerts';
import VerificationCenter from './pages/VerificationCenter';
import AICaseAssistant from './pages/AICaseAssistant';
import Profile from './pages/Profile';
import MyReports from './pages/MyReports';
import Inbox from './pages/Inbox';
import LiveCamera from './pages/LiveCamera';
import PublicComplaint from './pages/PublicComplaint';
import TrackComplaint from './pages/TrackComplaint';
import AdminRequest from './pages/AdminRequest';
import AdminDashboard from './pages/admin/AdminDashboard';
import UserManagement from './pages/admin/UserManagement';
import AdminApprovals from './pages/admin/AdminApprovals';

export default function App() {
  return (
    <Routes>
      {/* Public auth page */}
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      {/* Public citizen services — no account needed (CNIC + phone) */}
      <Route path="/complaint" element={<PublicComplaint />} />
      <Route path="/track" element={<TrackComplaint />} />
      <Route path="/request-admin" element={<AdminRequest />} />

      {/* Protected routes (require auth) */}
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/my-reports" element={<MyReports />} />
        <Route path="/inbox" element={<Inbox />} />
        <Route path="/missing" element={<MissingPersons />} />
        <Route path="/missing/new" element={<RegisterMissing />} />
        <Route path="/missing/:id" element={<MissingPersonDetail />} />
        <Route path="/found" element={<FoundPersons />} />
        <Route path="/found/new" element={<ReportFound />} />
        <Route path="/cameras" element={<CameraMonitoring />} />
        <Route path="/alerts" element={<Alerts />} />
      </Route>

      {/* Admin-only routes */}
      <Route element={<ProtectedRoute adminOnly><Layout /></ProtectedRoute>}>
        <Route path="/verification" element={<VerificationCenter />} />
        <Route path="/ai" element={<AICaseAssistant />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/live-camera" element={<LiveCamera />} />
      </Route>

      {/* Super-admin-only routes (user management + admin approvals) */}
      <Route element={<ProtectedRoute superAdminOnly><Layout /></ProtectedRoute>}>
        <Route path="/admin/users" element={<UserManagement />} />
        <Route path="/admin/approvals" element={<AdminApprovals />} />
      </Route>

      {/* Catch all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
