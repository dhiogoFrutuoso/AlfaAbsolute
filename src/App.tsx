import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminRoute } from './components/auth/AdminRoute';
import { LandingPage } from './pages/LandingPage';
import { LegalPage } from './pages/LegalPage';
import { LoginPage } from './pages/LoginPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { RegisterPage } from './pages/RegisterPage';
import './App.css';

// Code-split the entire admin module so visitors/non-admins never download it
const EscritorioPage = lazy(() => import('./pages/EscritorioPage'));

function AdminLoadingFallback() {
  return (
    <div className="alfa-route-guard" role="status" aria-live="polite">
      <span className="alfa-route-guard__eyebrow">ALFA ABSOLUTE • ESCRITÓRIO</span>
      <p className="alfa-route-guard__copy">Carregando painel administrativo…</p>
    </div>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/produto/:id" element={<ProductDetailPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/termos-de-uso" element={<LegalPage docKey="terms" />} />
      <Route path="/politica-de-privacidade" element={<LegalPage docKey="privacy" />} />
      <Route
        path="/escritorio"
        element={
          <AdminRoute>
            <Suspense fallback={<AdminLoadingFallback />}>
              <EscritorioPage />
            </Suspense>
          </AdminRoute>
        }
      />
      <Route path="/admin" element={<Navigate to="/escritorio" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
