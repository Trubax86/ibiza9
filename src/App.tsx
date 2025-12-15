import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import Orders from './pages/Orders'
import Restaurants from './pages/Restaurants'
import Riders from './pages/Riders'
import AuthPage from './pages/AuthPage'
import UserSetup from './pages/UserSetup'
import SuperUserDashboard from './pages/SuperUserDashboard'
import SuperUserSettings from './pages/SuperUserSettings'
import ZoneManagerDashboard from './pages/ZoneManagerDashboard'
import ZoneManagerSetup from './pages/ZoneManagerSetup'
import RiderSetup from './pages/RiderSetup'
import RestaurantSetup from './pages/RestaurantSetup'
import UserApp from './pages/UserApp'
import RestaurantMenu from './pages/RestaurantMenu'
import OrderTracking from './pages/OrderTracking'
import OrdersPage from './pages/OrdersPage'
import OrdersReceived from './pages/OrdersReceived'
import OrdersZone from './pages/OrdersZone'
import OrdersPlatform from './pages/OrdersPlatform'
import ProfilePage from './pages/ProfilePage'
import RestaurantDashboard from './pages/RestaurantDashboard'
import RestaurantSettings from './pages/RestaurantSettings'
import ServiceProviderSetup from './pages/ServiceProviderSetup'
import ServiceProviderDashboard from './pages/ServiceProviderDashboard'
import ServiceDetail from './pages/ServiceDetail'
import WorkWithUs from './pages/WorkWithUs'
import WorkRequests from './pages/WorkRequests'
import DeliveryNavigator from './pages/DeliveryNavigator'
import SubscriptionPage from './pages/SubscriptionPage'
import WelcomeStandalone from './pages/WelcomeStandalone'
import Layout from './components/Layout'
import RoleChangeWatcher from './components/RoleChangeWatcher'
import NetworkStatus from './components/NetworkStatus'
import { CartProvider } from './context/CartContext'
import { ThemeProvider } from './context/ThemeContext'
import { LanguageProvider } from './i18n'

function App() {
  return (
    <LanguageProvider>
    <ThemeProvider>
    <BrowserRouter>
      <CartProvider>
      <NetworkStatus />
      <RoleChangeWatcher>
      <Routes>
        {/* Welcome Page - Landing */}
        <Route path="/welcome" element={<WelcomeStandalone />} />
        
        {/* Auth Routes */}
        <Route path="/login" element={<AuthPage />} />
        <Route path="/auth" element={<AuthPage />} />
        
        {/* Setup Routes */}
        <Route path="/setup/user" element={<UserSetup />} />
        <Route path="/setup/zone-manager" element={<ZoneManagerSetup />} />
        <Route path="/setup/rider" element={<RiderSetup />} />
        <Route path="/setup/restaurant" element={<RestaurantSetup />} />
        
        {/* User App Routes */}
        <Route path="/app" element={<UserApp />} />
        <Route path="/app/restaurant/:id" element={<RestaurantMenu />} />
        <Route path="/app/service/:id" element={<ServiceDetail />} />
        <Route path="/app/rental/:id" element={<ServiceDetail />} />
        <Route path="/order/:orderId" element={<OrderTracking />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/orders/received" element={<OrdersReceived />} />
        <Route path="/orders/zone" element={<OrdersZone />} />
        <Route path="/orders/platform" element={<OrdersPlatform />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/work-with-us" element={<WorkWithUs />} />
        <Route path="/work-requests" element={<WorkRequests />} />
        
        {/* Rider Dashboard Routes */}
        <Route path="/rider" element={<Riders />} />
        
        {/* Restaurant Dashboard Routes */}
        <Route path="/restaurant" element={<RestaurantDashboard />} />
        <Route path="/restaurant/settings" element={<RestaurantSettings />} />
        
        {/* Service Provider Routes */}
        <Route path="/setup/service-provider" element={<ServiceProviderSetup />} />
        <Route path="/service-provider" element={<ServiceProviderDashboard />} />
        
        {/* SuperUser Routes */}
        <Route path="/superuser" element={<SuperUserDashboard />} />
        <Route path="/superuser/settings" element={<SuperUserSettings />} />
        
        {/* Zone Manager Routes */}
        <Route path="/zone-manager" element={<ZoneManagerDashboard />} />
        <Route path="/zone-orders" element={<OrdersZone />} />
        
        {/* Delivery Navigator */}
        <Route path="/navigate/:orderId" element={<DeliveryNavigator />} />
        
        {/* Subscription Routes */}
        <Route path="/subscription" element={<SubscriptionPage />} />
        <Route path="/subscription/checkout" element={<SubscriptionPage />} />
        
        {/* Standard Dashboard Routes */}
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/welcome" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="orders" element={<Orders />} />
          <Route path="restaurants" element={<Restaurants />} />
          <Route path="riders" element={<Riders />} />
        </Route>
      </Routes>
      </RoleChangeWatcher>
      </CartProvider>
    </BrowserRouter>
    </ThemeProvider>
    </LanguageProvider>
  )
}

export default App
