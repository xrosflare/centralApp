import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { RequireAdmin } from './auth/RequireAdmin'
import { RequireAuth } from './auth/RequireAuth'
import { AppShell } from './components/AppShell'
import { AuthLayout } from './components/AuthLayout'
import { AdminLayout } from './pages/admin/AdminLayout'
import { SystemsAdminPage } from './pages/admin/SystemsAdminPage'
import { UsersAdminPage } from './pages/admin/UsersAdminPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { LoginProblemPage } from './pages/LoginProblemPage'
import { NoAccessPage } from './pages/NoAccessPage'
import { SignupPage } from './pages/SignupPage'
import { ToastProvider } from './toast/ToastProvider'

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/criar-conta" element={<SignupPage />} />
            {/* O login único para aqui quando não dá para voltar ao app. */}
            <Route path="/sem-acesso" element={<NoAccessPage />} />
            <Route path="/problema-no-login" element={<LoginProblemPage />} />
          </Route>

          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route path="/" element={<HomePage />} />
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <AdminLayout />
                </RequireAdmin>
              }
            >
              <Route index element={<Navigate to="usuarios" replace />} />
              <Route path="usuarios" element={<UsersAdminPage />} />
              <Route path="apps" element={<SystemsAdminPage />} />
              {/* O endereço antigo, de quem o guardou nos favoritos. */}
              <Route path="sistemas" element={<Navigate to="/admin/apps" replace />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  )
}
