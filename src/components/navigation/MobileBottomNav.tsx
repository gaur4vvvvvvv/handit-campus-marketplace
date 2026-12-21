import React from 'react'
import { Link, useLocation } from 'react-router-dom'

export const MobileBottomNav: React.FC = () => {
  const location = useLocation()
  const currentPath = location.pathname

  const items = [
    { label: 'Explore', path: '/', icon: 'explore' },
    { label: 'Borrows', path: '/activity', icon: 'sync_alt' },
    { label: 'Lend', path: '/listings/new/step-1', icon: 'add_circle', isAction: true },
    { label: 'Wishlist', path: '/wishlist', icon: 'favorite' },
    { label: 'Messages', path: '/messages', icon: 'chat' },
  ]

  const isActive = (path: string) => {
    if (path === '/') return currentPath === '/'
    return currentPath.startsWith(path)
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-lg border-t border-brand-border md:hidden px-2 py-1.5 shadow-[0_-2px_10px_rgba(0,0,0,0.04)]">
      <div className="flex items-center justify-around max-w-md mx-auto">
        {items.map((item) => {
          if (item.isAction) {
            return (
              <Link
                key={item.path}
                to={item.path}
                className="flex flex-col items-center justify-center -mt-5"
              >
                <div className="w-12 h-12 rounded-full bg-brand-coral hover:bg-brand-coral-hover text-white flex items-center justify-center shadow-md active:scale-95 transition-all">
                  <span className="material-symbols-outlined text-2xl font-bold">add</span>
                </div>
                <span className="text-[10px] font-heading font-bold text-brand-coral mt-0.5">
                  Lend
                </span>
              </Link>
            )
          }

          const active = isActive(item.path)
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center justify-center py-1 px-2 min-w-[56px] transition-colors ${
                active ? 'text-brand-teal' : 'text-brand-muted hover:text-brand-dark'
              }`}
            >
              <span
                className={`material-symbols-outlined text-[22px] ${
                  active ? 'font-bold' : ''
                }`}
              >
                {item.icon}
              </span>
              <span
                className={`text-[10px] font-heading ${
                  active ? 'font-bold text-brand-teal' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
