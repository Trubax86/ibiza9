import { Outlet, Link, useLocation } from 'react-router-dom'
import { LayoutDashboard, ShoppingBag, Store, Bike } from 'lucide-react'
import { useLanguage } from '../i18n'

export default function Layout() {
  const location = useLocation()
  const { t } = useLanguage()

  const navigation = [
    { name: t.nav.dashboard, href: '/dashboard', icon: LayoutDashboard },
    { name: t.nav.orders, href: '/orders', icon: ShoppingBag },
    { name: t.nav.restaurants, href: '/restaurants', icon: Store },
    { name: t.nav.riders, href: '/riders', icon: Bike },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
      <div className="fixed inset-y-0 left-0 w-64 bg-white border-r border-gray-200">
        <div className="flex h-16 items-center px-6 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <img src="/icon.png" alt="Ibiza" className="w-8 h-8" />
            <h1 className="text-2xl font-bold text-primary">Ibiza</h1>
          </div>
        </div>
        <nav className="mt-6 px-3">
          {navigation.map((item) => {
            const isActive = location.pathname === item.href
            return (
              <Link
                key={item.name}
                to={item.href}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg mb-1 transition-colors ${
                  isActive
                    ? 'bg-primary text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <item.icon className="h-5 w-5" />
                <span className="font-medium">{item.name}</span>
              </Link>
            )
          })}
        </nav>
      </div>

      {/* Main content */}
      <div className="pl-64">
        <div className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-8">
          <h2 className="text-xl font-semibold text-gray-900">
            {t.nav.adminDashboard}
          </h2>
          <div className="flex items-center gap-4">
            <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center text-white font-semibold">
              A
            </div>
          </div>
        </div>
        <main className="p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
