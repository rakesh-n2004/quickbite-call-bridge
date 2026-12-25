import { useState, type ReactNode } from 'react'
import { NavLink, Link } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  Bell,
  Bike,
  BookOpen,
  Building2,
  Check,
  ChevronDown,
  Code2,
  CreditCard,
  KeyRound,
  LayoutDashboard,
  LogIn,
  Menu,
  PhoneCall,
  ScrollText,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Webhook,
  X,
} from 'lucide-react'
import type { EnvironmentMode, OrganizationItem } from '../types'

interface NavItem {
  label: string
  to: string
  icon: typeof LayoutDashboard
}

interface NavGroup {
  title: string
  items: NavItem[]
}

const navGroups: NavGroup[] = [
  {
    title: 'Business Console',
    items: [
      { label: 'Overview', to: '/', icon: LayoutDashboard },
      { label: 'Live Call Simulator', to: '/simulator', icon: PhoneCall },
      { label: 'Sessions', to: '/sessions', icon: Activity },
      { label: 'Analytics', to: '/analytics', icon: BarChart3 },
      { label: 'AI Intelligence', to: '/ai', icon: Sparkles },
      { label: 'Billing', to: '/billing', icon: CreditCard },
      { label: 'Company Settings', to: '/settings', icon: Settings },
    ],
  },
  {
    title: 'QuickBite Apps',
    items: [
      { label: 'QuickBite Login', to: '/quickbite', icon: Store },
      { label: 'Customer App', to: '/customer-app', icon: ShoppingBag },
      { label: 'Delivery Partner App', to: '/delivery-app', icon: Bike },
    ],
  },
  {
    title: 'Developer Portal',
    items: [
      { label: 'API Docs', to: '/developers', icon: BookOpen },
      { label: 'API Keys', to: '/developers/keys', icon: KeyRound },
      { label: 'Webhooks', to: '/developers/webhooks', icon: Webhook },
      { label: 'Request Logs', to: '/developers/logs', icon: ScrollText },
    ],
  },
  {
    title: 'Platform Admin',
    items: [{ label: 'Super Admin', to: '/admin', icon: ShieldCheck }],
  },
]

interface AppShellProps {
  organizations: OrganizationItem[]
  selectedOrg: OrganizationItem | null
  onSelectOrg: (org: OrganizationItem) => void
  environment: EnvironmentMode
  onEnvironmentChange: (env: EnvironmentMode) => void
  children: ReactNode
}

export function AppShell({
  organizations,
  selectedOrg,
  onSelectOrg,
  environment,
  onEnvironmentChange,
  children,
}: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [orgMenuOpen, setOrgMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-white">
            <Code2 className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-900">
            Call Bridge
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Organization Switcher */}
      <div className="relative border-b border-slate-200 p-3">
        <button
          type="button"
          onClick={() => setOrgMenuOpen((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-left transition hover:bg-slate-100"
        >
          <div className="flex min-w-0 items-center gap-2">
            <Building2 className="h-4 w-4 shrink-0 text-slate-500" />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-slate-900">
                {selectedOrg ? selectedOrg.name : 'No organization'}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {selectedOrg ? `${selectedOrg.plan} Plan` : 'Sign in to load'}
              </p>
            </div>
          </div>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        </button>

        {orgMenuOpen && (
          <div className="absolute left-3 right-3 top-full z-40 mt-1 rounded-md border border-slate-200 bg-white py-1 shadow-lg">
            {organizations.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-slate-500">
                No organizations loaded yet.
              </div>
            ) : (
              organizations.map((org) => (
                <button
                  key={org.id}
                  type="button"
                  onClick={() => {
                    onSelectOrg(org)
                    setOrgMenuOpen(false)
                  }}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      {org.name}
                    </p>
                    <p className="truncate text-[11px] capitalize text-slate-500">
                      {org.verificationStatus} · {org.plan}
                    </p>
                  </div>
                  {selectedOrg?.id === org.id && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                  )}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <div className="space-y-5">
          {navGroups.map((group) => (
            <div key={group.title}>
              <p className="mb-1.5 px-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/' || item.to === '/developers'}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition ${
                          isActive
                            ? 'bg-slate-100 font-medium text-slate-900'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </nav>

      <div className="border-t border-slate-200 p-3">
        <Link
          to="/login"
          onClick={() => setSidebarOpen(false)}
          className="flex items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
        >
          <LogIn className="h-3.5 w-3.5" />
          Sign in / Register
        </Link>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#fafafa] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-slate-200 lg:block">
        {sidebarContent}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-slate-200 bg-white">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-h-screen flex-col lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => onEnvironmentChange('sandbox')}
                className={`rounded px-2.5 py-1 font-medium transition ${
                  environment === 'sandbox'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Sandbox
              </button>
              <button
                type="button"
                onClick={() => onEnvironmentChange('live')}
                className={`rounded px-2.5 py-1 font-medium transition ${
                  environment === 'live'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Live
              </button>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-50"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-72 rounded-lg border border-slate-200 bg-white shadow-lg">
                  <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-slate-900">
                      Notifications
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-400 hover:text-slate-600"
                    >
                      Close
                    </button>
                  </div>
                  <div className="px-3.5 py-6 text-center text-xs text-slate-500">
                    No notifications yet.
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/login"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              title="Account"
            >
              --
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  )
}