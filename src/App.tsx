import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useLanguageStore } from './lib/i18n';
import { AuthGuard } from './components/auth/auth-guard';
import Layout from './routes/_layout';
import Login from './routes/auth/login';
import Dashboard from './routes/dashboard/index';
import ContactsIndex from './routes/contacts/index';
import ContactDetail from './routes/contacts/$id';
import CompaniesIndex from './routes/companies/index';
import CompanyDetail from './routes/companies/$id';
import PipelineIndex from './routes/pipeline/index';
import ActivitiesIndex from './routes/activities/index';
import TasksIndex from './routes/tasks/index';
import TillPage from './routes/till/index';
import DocumentsPage from './routes/documents/index';
import NewDocumentPage from './routes/documents/new';
import DocumentPage from './routes/documents/$id';
import ProductsPage from './routes/products/index';
import SettingsIndex from './routes/settings/index';

export default function App() {
  // Changing language redraws everything, so every t() call picks it up.
  const language = useLanguageStore((state) => state.language);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <Router key={language}>
      <Routes>
        <Route path="/login" element={<Login />} />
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
