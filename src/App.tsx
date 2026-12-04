import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminRoute } from './components/auth/AdminRoute';
import { BenefitsBar } from './components/BenefitsBar';
import { CartDrawer } from './components/CartDrawer';
import { FilterSortBar } from './components/FilterSortBar';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { NavDrawer } from './components/NavDrawer';
import { ProductGrid } from './components/ProductGrid';
import { QuickBuyModal } from './components/QuickBuyModal';
import { AdminPage } from './pages/AdminPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { resetCatalogFilters } from './store/catalogSlice';
import { useAppDispatch } from './store/hooks';
import './App.css';

function CatalogHomePage() {
  const dispatch = useAppDispatch();

  return (
    <div id="top" className="alfa-page">
      <Header />
      <NavDrawer />

      <main className="alfa-main">
        <div className="alfa-page-intro">
          <nav className="alfa-breadcrumb" aria-label="Navegação estrutural">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                dispatch(resetCatalogFilters());
              }}
            >
              Home
            </a>
            <span aria-hidden="true">/</span>
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                dispatch(resetCatalogFilters());
              }}
            >
              Fragrâncias
            </a>
            <span aria-hidden="true">/</span>
            <span className="alfa-breadcrumb__current" aria-current="page">
              Fragrâncias Masculinas
            </span>
          </nav>

          <h1 className="alfa-page-title">Fragrâncias Masculinas</h1>
        </div>

        <FilterSortBar />
        <ProductGrid />
        <BenefitsBar />
      </main>

      <Footer />
      <QuickBuyModal />
      <CartDrawer />
    </div>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<CatalogHomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        path="/admin"
        element={
          <AdminRoute>
            <AdminPage />
          </AdminRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
