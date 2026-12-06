import { Suspense, lazy, useEffect, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { IconContext } from '@phosphor-icons/react'
import { DEFAULT_COMPONENT_STYLES, useBoutiqueStore } from '@/store/useBoutiqueStore'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { MainLayout } from '@/components/MainLayout'

const AuthPage = lazy(() => import('@/pages/AuthPage').then((m) => ({ default: m.AuthPage })))
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
)
const POSPage = lazy(() => import('@/pages/POSPage').then((m) => ({ default: m.POSPage })))
const CatalogPage = lazy(() =>
  import('@/pages/CatalogPage').then((m) => ({ default: m.CatalogPage }))
)
const CashRegisterPage = lazy(() =>
  import('@/pages/CashRegisterPage').then((m) => ({ default: m.CashRegisterPage }))
)
const SalesPage = lazy(() => import('@/pages/SalesPage').then((m) => ({ default: m.SalesPage })))
const CustomersPage = lazy(() =>
  import('@/pages/CustomersPage').then((m) => ({ default: m.CustomersPage }))
)
const ReportsPage = lazy(() =>
  import('@/pages/ReportsPage').then((m) => ({ default: m.ReportsPage }))
)
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
)
const ComponentStudioPage = lazy(() =>
  import('@/pages/ComponentStudioPage').then((m) => ({ default: m.ComponentStudioPage }))
)
const LayawaysPage = lazy(() =>
  import('@/pages/LayawaysPage').then((m) => ({ default: m.LayawaysPage }))
)
const SuppliersPage = lazy(() =>
  import('@/pages/SuppliersPage').then((m) => ({ default: m.SuppliersPage }))
)
const KardexPage = lazy(() =>
  import('@/pages/KardexPage').then((m) => ({ default: m.KardexPage }))
)
const ReturnsPage = lazy(() =>
  import('@/pages/ReturnsPage').then((m) => ({ default: m.ReturnsPage }))
)

function RouteFallback() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center text-xs" style={{ color: 'var(--text-muted)' }}>
      Cargando vista...
    </div>
  )
}

function Protected({ children }: { children: ReactNode }) {
  const isAuthenticated = useBoutiqueStore((s) => s.isAuthenticated)
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }
  return <MainLayout>{children}</MainLayout>
}

export function App() {
  const palette = useBoutiqueStore((s) => s.settings.palette)
  const componentStyles = useBoutiqueStore((s) => s.settings.componentStyles)
  const authMode = useBoutiqueStore((s) => s.authMode)
  const isAuthenticated = useBoutiqueStore((s) => s.isAuthenticated)
  const fetchInitialData = useBoutiqueStore((s) => s.fetchInitialData)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    if (isAuthenticated && authMode === 'supabase') {
      void fetchInitialData()
    }
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' && useBoutiqueStore.getState().authMode === 'supabase') {
        useBoutiqueStore.setState({ isAuthenticated: false, userEmail: '' })
      } else if (
        event === 'SIGNED_IN' &&
        session?.user &&
        useBoutiqueStore.getState().authMode === 'supabase'
      ) {
        void fetchInitialData()
      }
    })
    return () => data.subscription.unsubscribe()
  }, [isAuthenticated, authMode, fetchInitialData])

  useEffect(() => {
    document.documentElement.dataset.palette = palette
  }, [palette])

  useEffect(() => {
    const merged = { ...DEFAULT_COMPONENT_STYLES, ...(componentStyles ?? {}) }
    const ds = document.documentElement.dataset
    ds.btnFinish = merged.buttonFinish
    ds.surfaceDepth = merged.surfaceDepth
    ds.radiusScale = merged.radiusScale
    ds.inputStyle = merged.inputStyle
    ds.tableStyle = merged.tableStyle
    ds.modalStyle = merged.modalStyle
    ds.paginationStyle = merged.paginationStyle
  }, [componentStyles])

  return (
    <IconContext.Provider value={{ weight: 'regular' }}>
      <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/login" element={<AuthPage />} />
          <Route
            path="/dashboard"
            element={
              <Protected>
                <DashboardPage />
              </Protected>
            }
          />
          <Route
            path="/pos"
            element={
              <Protected>
                <POSPage />
              </Protected>
            }
          />
          <Route
            path="/inventario"
            element={
              <Protected>
                <CatalogPage />
              </Protected>
            }
          />
          <Route
            path="/caja"
            element={
              <Protected>
                <CashRegisterPage />
              </Protected>
            }
          />
          <Route
            path="/ventas"
            element={
              <Protected>
                <SalesPage />
              </Protected>
            }
          />
          <Route
            path="/clientes"
            element={
              <Protected>
                <CustomersPage />
              </Protected>
            }
          />
          <Route
            path="/reportes"
            element={
              <Protected>
                <ReportsPage />
              </Protected>
            }
          />
          <Route
            path="/ajustes"
            element={
              <Protected>
                <SettingsPage />
              </Protected>
            }
          />
          <Route
            path="/componentes"
            element={
              <Protected>
                <ComponentStudioPage />
              </Protected>
            }
          />
          <Route
            path="/separados"
            element={
              <Protected>
                <LayawaysPage />
              </Protected>
            }
          />
          <Route
            path="/proveedores"
            element={
              <Protected>
                <SuppliersPage />
              </Protected>
            }
          />
          <Route
            path="/kardex"
            element={
              <Protected>
                <KardexPage />
              </Protected>
            }
          />
          <Route
            path="/devoluciones"
            element={
              <Protected>
                <ReturnsPage />
              </Protected>
            }
          />
          <Route path="*" element={<Navigate to="/pos" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
    </IconContext.Provider>
  )
}
