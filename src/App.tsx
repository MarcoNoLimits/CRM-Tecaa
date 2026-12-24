import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useLanguageStore } from './lib/i18n';
import { AuthGuard } from './components/auth/auth-guard';
import Layout from './routes/_layout';

// Each screen is loaded when it is first opened.
const Login = lazy(() => import('./routes/auth/login'));
const Dashboard = lazy(() => import('./routes/dashboard/index'));
const ContactsIndex = lazy(() => import('./routes/contacts/index'));
const ContactDetail = lazy(() => import('./routes/contacts/$id'));
const CompaniesIndex = lazy(() => import('./routes/companies/index'));
const CompanyDetail = lazy(() => import('./routes/companies/$id'));
const PipelineIndex = lazy(() => import('./routes/pipeline/index'));
const ActivitiesIndex = lazy(() => import('./routes/activities/index'));
const TasksIndex = lazy(() => import('./routes/tasks/index'));
const TillPage = lazy(() => import('./routes/till/index'));
const DocumentsPage = lazy(() => import('./routes/documents/index'));
const NewDocumentPage = lazy(() => import('./routes/documents/new'));
const DocumentPage = lazy(() => import('./routes/documents/$id'));
const ProductsPage = lazy(() => import('./routes/products/index'));
const NewProductPage = lazy(() => import('./routes/products/new'));
const ImportProductsPage = lazy(() => import('./routes/products/import'));
const ProductPage = lazy(() => import('./routes/products/$id'));
const RestockPage = lazy(() => import('./routes/restock/index'));
const ReportsPage = lazy(() => import('./routes/reports/index'));
const SettingsIndex = lazy(() => import('./routes/settings/index'));

export default function App() {
  // Changing language redraws everything, so every t() call picks it up.
  const language = useLanguageStore((state) => state.language);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <Router key={language}>
      <Routes>
        <Route path="/login" element={
            <Suspense>
              <Login />
            </Suspense>
          } />
        <Route path="/demo" element={<Navigate to="/dashboard" replace />} />
        <Route element={<AuthGuard />}>
          <Route path="/" element={<Layout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="till" element={<TillPage />} />
            <Route path="documents" element={<DocumentsPage />} />
            <Route path="documents/new" element={<NewDocumentPage />} />
            <Route path="documents/:id" element={<DocumentPage />} />
            <Route path="products" element={<ProductsPage />} />
            <Route path="products/new" element={<NewProductPage />} />
            <Route path="products/import" element={<ImportProductsPage />} />
            <Route path="products/:id" element={<ProductPage />} />
            <Route path="restock" element={<RestockPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="contacts" element={<ContactsIndex />} />
            <Route path="contacts/:id" element={<ContactDetail />} />
            <Route path="companies" element={<CompaniesIndex />} />
            <Route path="companies/:id" element={<CompanyDetail />} />
            <Route path="pipeline" element={<PipelineIndex />} />
            <Route path="activities" element={<ActivitiesIndex />} />
            <Route path="tasks" element={<TasksIndex />} />
            <Route path="settings" element={<SettingsIndex />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Router>
  );
}
