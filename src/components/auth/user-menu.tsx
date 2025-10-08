'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAuth } from './auth-provider'
import { User, LogOut, Settings, LogIn, UserPlus } from 'lucide-react'

interface UserMenuProps {
  onAuthClick: () => void
}

export function UserMenu({ onAuthClick }: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const { user, signOut, isAuthenticated } = useAuth()

  const handleSignOut = async () => {
    await signOut()
    setIsOpen(false)
  }

  const handleAuthClick = () => {
    onAuthClick()
    setIsOpen(false)
  }

  // Show auth button when not authenticated
  if (!isAuthenticated || !user) {
    return (
      <Button
        onClick={handleAuthClick}
        className="p-2 bg-white/90 hover:bg-white border border-gray-200 rounded-md transition-colors shadow-sm"
        title="Sign In / Sign Up"
      >
        <LogIn className="w-5 h-5 text-gray-900" />
      </Button>
    )
  }

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 bg-white/90 hover:bg-white border border-gray-200 rounded-md transition-colors shadow-sm"
        title={user.user_metadata?.name || user.email || 'User'}
      >
        <User className="w-5 h-5 text-gray-900" />
      </Button>

      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-10"
            onClick={() => setIsOpen(false)}
          />
          
          {/* Menu */}
          <Card className="absolute left-0 top-full mt-2 w-48 bg-white border border-gray-200 shadow-lg z-20">
            <div className="p-2">
              {/* User Info */}
              <div className="px-3 py-2 border-b border-gray-100">
                <p className="text-sm font-medium text-gray-900">
                  {user.user_metadata?.name || user.email || 'User'}
                </p>
                {user.email && (
                  <p className="text-xs text-gray-500 truncate">
                    {user.email}
                  </p>
                )}
              </div>

              {/* Menu Items */}
              <div className="py-1">
                <button
                  onClick={() => setIsOpen(false)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded"
                >
                  <Settings className="w-4 h-4" />
                  Settings
                </button>

                <button
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
