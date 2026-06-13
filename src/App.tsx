import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import LoginPage from './pages/LoginPage';
import SignUpPage from './pages/SignUpPage';
import AuthCallback from './pages/AuthCallback';
import DashboardPage from './pages/DashboardPage';
import UploadTenderPage from './pages/UploadTenderPage';
import TenderAnalysisPage from './pages/TenderAnalysisPage';
import CapabilityMatchingPage from './pages/CapabilityMatchingPage';
import ComplianceMatrixPage from './pages/ComplianceMatrixPage';
import ProposalGeneratorPage from './pages/ProposalGeneratorPage';
import WinProbabilityPage from './pages/WinProbabilityPage';
import SettingsPage from './pages/SettingsPage';
import type { ReactNode } from 'react';

function PrivateRoute({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) return null;
  return session ? <>{children}</> : <Navigate to="/login" replace />;
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AnimatePresence mode="wait">
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignUpPage />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/dashboard" element={<PrivateRoute><DashboardPage /></PrivateRoute>} />
              <Route path="/upload" element={<PrivateRoute><UploadTenderPage /></PrivateRoute>} />
              <Route path="/analysis" element={<PrivateRoute><TenderAnalysisPage /></PrivateRoute>} />
              <Route path="/capabilities" element={<PrivateRoute><CapabilityMatchingPage /></PrivateRoute>} />
              <Route path="/compliance" element={<PrivateRoute><ComplianceMatrixPage /></PrivateRoute>} />
              <Route path="/proposal" element={<PrivateRoute><ProposalGeneratorPage /></PrivateRoute>} />
              <Route path="/probability" element={<PrivateRoute><WinProbabilityPage /></PrivateRoute>} />
              <Route path="/settings" element={<PrivateRoute><SettingsPage /></PrivateRoute>} />
              <Route path="/" element={<Navigate to="/login" replace />} />
              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </AnimatePresence>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
