import React from 'react'
import { Outlet } from 'react-router-dom'
import { GlobalNavbar } from '../components/navigation/GlobalNavbar'
import { MobileBottomNav } from '../components/navigation/MobileBottomNav'

export const AppLayout: React.FC = () => {
  return (
    <div className="min-h-screen bg-brand-cream flex flex-col">
      <GlobalNavbar />
      <main className="flex-1 pb-20 md:pb-12">
        <Outlet />
      </main>
      <MobileBottomNav />
      <footer className="w-full bg-white border-t border-brand-border py-8 hidden md:block">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-brand-muted">
          <div className="flex items-center gap-2">
            <span className="font-heading font-bold text-sm text-brand-teal">Handit</span>
            <span>• Delhi NCR Student Peer-to-Peer Marketplace</span>
          </div>
          <p>© 2026 Handit. Borrow, don't buy.</p>
        </div>
      </footer>
    </div>
  )
}
