import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

interface Props {
  children: React.ReactNode;
  adminOnly?: boolean;
  superAdminOnly?: boolean;
}

export default function ProtectedRoute({ children, adminOnly = false, superAdminOnly = false }: Props) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="ops-shell flex items-center justify-center h-screen bg-ops-950 ops-grid">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-ops-700 border-t-amber-400 rounded-full animate-spin" />
          <p className="text-xs font-mono uppercase tracking-wider text-slate-500">Loading…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (adminOnly && user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
    return <Navigate to="/" replace />;
  }

  if (superAdminOnly && user.role !== 'SUPER_ADMIN') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
