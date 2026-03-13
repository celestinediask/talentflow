import { useState } from 'react'
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import ChatPage from './pages/ChatPage'
import DashboardPage from './pages/DashboardPage'
import SchedulingPage from './pages/SchedulingPage'
import RolesPage from './pages/RolesPage'
import InterviewConfigPage from './pages/InterviewConfigPage'
import { MessageSquare, LayoutDashboard, Calendar, Briefcase, Settings, Sun, Moon } from 'lucide-react'

function useDarkMode(): [boolean, () => void] {
  const [dark, setDark] = useState(
    () => document.documentElement.classList.contains('dark')
  )

  const toggle = () => {
    // Read directly from DOM so there's no stale-state or StrictMode double-invoke issue
    const next = !document.documentElement.classList.contains('dark')
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
    setDark(next) // direct value, not an updater function
  }

  return [dark, toggle]
}

function NavLink({ to, icon: Icon, label }: { to: string; icon: React.ElementType; label: string }) {
  const location = useLocation()
  const isActive = location.pathname === to || (to !== '/' && location.pathname.startsWith(to))
  return (
    <Link
      to={to}
      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
        isActive
          ? 'bg-gray-200 text-gray-900 dark:bg-gray-600 dark:text-white'
          : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white'
      }`}
    >
      <Icon size={16} />
      {label}
    </Link>
  )
}

function Layout() {
  const [dark, toggleDark] = useDarkMode()

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <nav className="bg-white text-gray-800 dark:bg-gray-800 dark:text-gray-100 shadow-lg sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-6">
          <div className="flex items-center gap-2 mr-4">
            <MessageSquare className="text-gray-400 dark:text-gray-400" size={20} />
            <span className="font-bold text-lg">HR Chatbot</span>
          </div>
          <NavLink to="/" icon={MessageSquare} label="Interview" />
          <NavLink to="/dashboard" icon={LayoutDashboard} label="Dashboard" />
          <NavLink to="/roles" icon={Briefcase} label="Roles" />
          <NavLink to="/interview-config" icon={Settings} label="Interview Setup" />
          <NavLink to="/scheduling" icon={Calendar} label="Scheduling" />
          <div className="ml-auto">
            <button
              onClick={toggleDark}
              className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white transition-colors"
              title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </nav>
      <main className="max-w-7xl mx-auto px-4 py-6">
        <Routes>
          <Route path="/" element={<ChatPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/roles" element={<RolesPage />} />
          <Route path="/interview-config" element={<InterviewConfigPage />} />
          <Route path="/scheduling" element={<SchedulingPage />} />
        </Routes>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Toaster position="top-right" />
      <Layout />
    </BrowserRouter>
  )
}
