import React, { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../ui/Button'
import { useAuth } from '../../hooks/useAuth'
import { NotificationBell } from '../notifications/NotificationBell'

export const GlobalNavbar: React.FC = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const currentPath = location.pathname
  const { user, profile } = useAuth()
  const [navSearch, setNavSearch] = useState('')

  const handleNavSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (navSearch.trim()) {
      navigate(`/?q=${encodeURIComponent(navSearch.trim())}`)
    } else {
      navigate('/')
    }
  }

  const navLinks = [
    { label: 'Explore', path: '/' },
    { label: 'My Borrows', path: '/activity' },
    { label: 'Wishlist', path: '/wishlist' },
    { label: 'Messages', path: '/messages' },
  ]

  const isActive = (path: string) => {
    if (path === '/') return currentPath === '/'
    return currentPath.startsWith(path)
  }

  return (
    <header className="sticky top-0 left-0 right-0 w-full z-40 bg-white/95 backdrop-blur-md border-b border-brand-border">
      <div className="h-[72px] max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        {/* Brand & Slogan */}
        <div className="flex items-center gap-4 shrink-0">
          <Link to="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-lg bg-brand-teal text-white flex items-center justify-center font-heading font-extrabold text-lg shadow-xs group-hover:scale-105 transition-transform">
              H
            </div>
            <span className="font-heading font-bold text-2xl tracking-tight text-brand-teal">
              Handit
            </span>
          </Link>
          <span className="font-sans text-xs text-brand-muted hidden lg:inline-block border-l border-brand-border pl-3">
            Borrow, don't buy.
          </span>
        </div>

        {/* Global Search Bar */}
        <form
          onSubmit={handleNavSearch}
          className="hidden md:flex flex-1 max-w-[420px] items-center bg-[#F8F6F4] border border-brand-border rounded-full px-3.5 py-1.5 gap-2 shadow-subtle focus-within:border-brand-teal focus-within:bg-white transition-all"
        >
          <span className="material-symbols-outlined text-brand-muted text-[20px]">search</span>
          <input
            type="text"
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
            placeholder="Search cameras, gear, tools..."
            className="w-full bg-transparent border-none outline-none font-sans text-xs text-brand-dark placeholder:text-brand-muted"
          />
          <div className="flex items-center gap-1 font-heading text-[11px] font-semibold text-brand-teal bg-brand-teal-soft px-2.5 py-1 rounded-full shrink-0">
            <span className="material-symbols-outlined text-[13px]">location_on</span>
            <span>Campus Hub</span>
          </div>
        </form>

        {/* Navigation Links & Actions */}
        <div className="flex items-center gap-3 shrink-0">
          <nav className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`px-3.5 py-2 rounded-full font-heading text-xs font-semibold transition-colors ${
                  isActive(link.path)
                    ? 'bg-brand-teal-soft text-brand-teal'
                    : 'text-brand-muted hover:text-brand-dark hover:bg-brand-cream'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <Link to="/listings/new/step-1" className="hidden sm:inline-block">
            <Button
              variant="coral"
              size="sm"
              pill
              className="text-xs font-bold px-4 py-2"
            >
              + Lend an Item
            </Button>
          </Link>

          {/* In-App Notifications for Authenticated Users */}
          {user && <NotificationBell />}

          {/* User Profile / Auth State Link */}
          {user ? (
            <Link
              to="/profile"
              className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full bg-[#F8F6F4] border border-brand-border hover:bg-[#F0EDED] transition-colors"
            >
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name || 'Profile'}
                  className="w-7 h-7 rounded-full object-cover"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-brand-teal text-white flex items-center justify-center font-bold text-xs">
                  {profile?.display_name?.charAt(0).toUpperCase() || user.email?.charAt(0).toUpperCase() || 'U'}
                </div>
              )}
              <span className="font-heading text-xs font-medium text-brand-dark hidden sm:inline select-none">
                {profile?.display_name?.split(' ')[0] || 'Account'}
              </span>
            </Link>
          ) : (
            <Link
              to="/login"
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F8F6F4] border border-brand-border hover:bg-[#F0EDED] transition-colors text-xs font-heading font-semibold text-brand-dark"
            >
              <span className="material-symbols-outlined text-[16px] text-brand-teal">login</span>
              <span>Sign In</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}
