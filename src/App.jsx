import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Suspense, lazy } from 'react'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { CartProvider } from './contexts/CartContext'
import { ToastProvider } from './contexts/ToastContext'
import ProtectedRoute from './components/ProtectedRoute'

// Auth/Public pages (eager)
import Landing from './pages/Landing'
import MerchantLogin from './pages/MerchantLogin'
import MerchantSignup from './pages/MerchantSignup'
import AdminLogin from './pages/AdminLogin'

// Dashboard pages (lazy)
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const AdminAnalytics = lazy(() => import('./pages/admin/AdminAnalytics'))
const MerchantAnalytics = lazy(() => import('./pages/admin/MerchantAnalytics'))
const AdminProducts = lazy(() => import('./pages/admin/AdminProducts'))
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders'))
const AdminStock = lazy(() => import('./pages/admin/AdminStock'))
const AdminGroceries = lazy(() => import('./pages/admin/AdminGroceries'))
const MerchantShop = lazy(() => import('./pages/merchant/MerchantShop'))
const MerchantGroceries = lazy(() => import('./pages/merchant/MerchantGroceries'))
const MerchantOrders = lazy(() => import('./pages/merchant/MerchantOrders'))
const MerchantProfile = lazy(() => import('./pages/merchant/MerchantProfile'))
const AdminProfile = lazy(() => import('./pages/admin/AdminProfile'))
const Checkout = lazy(() => import('./pages/merchant/Checkout'))

const PageLoader = () => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#0a0a0f' }}>
    <div className="spinner" />
  </div>
)

function AppRoutes() {
  const { isAuthenticated, role } = useAuth()

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public Auth Routes */}
        <Route
          path="/"
          element={
            isAuthenticated
              ? <Navigate to={role === 'admin' ? '/dashboard/admin' : '/dashboard/merchant/shop'} replace />
              : <Landing />
          }
        />
        <Route
          path="/login"
          element={
            isAuthenticated
              ? <Navigate to={role === 'admin' ? '/dashboard/admin' : '/dashboard/merchant/shop'} replace />
              : <MerchantLogin />
          }
        />
        <Route
          path="/signup"
          element={
            isAuthenticated
              ? <Navigate to="/dashboard/merchant/shop" replace />
              : <MerchantSignup />
          }
        />
        <Route
          path="/admin"
          element={
            isAuthenticated && role === 'admin'
              ? <Navigate to="/dashboard/admin" replace />
              : <AdminLogin />
          }
        />

        {/* Protected Admin Routes */}
        <Route
          path="/dashboard/admin"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/admin/analytics"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminAnalytics />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/admin/merchants/analytics"
          element={
            <ProtectedRoute allowedRole="admin">
              <MerchantAnalytics />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/admin/products"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminProducts />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/admin/orders"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminOrders />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/admin/stock"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminStock />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/admin/groceries"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminGroceries />
            </ProtectedRoute>
          }
        />

        {/* Protected Merchant Routes */}
        <Route
          path="/dashboard/merchant/shop"
          element={
            <ProtectedRoute allowedRole="merchant">
              <MerchantShop />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/merchant/groceries"
          element={
            <ProtectedRoute allowedRole="merchant">
              <MerchantGroceries />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/merchant/orders"
          element={
            <ProtectedRoute allowedRole="merchant">
              <MerchantOrders />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/merchant/profile"
          element={
            <ProtectedRoute allowedRole="merchant">
              <MerchantProfile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/merchant/checkout"
          element={
            <ProtectedRoute allowedRole="merchant">
              <Checkout />
            </ProtectedRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
        <Route
          path="/dashboard/admin/profile"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminProfile />
            </ProtectedRoute>
          }
        />
      </Routes>
    </Suspense>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <ToastProvider>
            <AppRoutes />
          </ToastProvider>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
