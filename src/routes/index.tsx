import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '../layouts/AppLayout'
import { AuthLayout } from '../layouts/AuthLayout'
import { ExplorePage } from '../pages/explore/ExplorePage'
import { LoginPage } from '../pages/auth/LoginPage'
import { AuthCallbackPage } from '../pages/auth/AuthCallbackPage'
import { RegisterPage } from '../pages/auth/RegisterPage'
import { VerifyPage } from '../pages/auth/VerifyPage'
import { ItemDetailPage } from '../pages/items/ItemDetailPage'
import { ActivityPage } from '../pages/activity/ActivityPage'
import { WishlistPage } from '../pages/wishlist/WishlistPage'
import { MessagesPage } from '../pages/messages/MessagesPage'
import { ProfilePage } from '../pages/profile/ProfilePage'
import { UserProfilePage } from '../pages/profile/UserProfilePage'
import { CreateListingStep1 } from '../pages/listings/CreateListingStep1'
import { CreateListingStep2 } from '../pages/listings/CreateListingStep2'
import { CreateListingStep3 } from '../pages/listings/CreateListingStep3'
import { CreateListingStep4 } from '../pages/listings/CreateListingStep4'

export const router = createBrowserRouter([
  // Main App Routes (with GlobalNavbar and MobileBottomNav)
  {
    path: '/',
    element: <AppLayout />,
    children: [
      {
        index: true,
        element: <ExplorePage />,
      },
      {
        path: 'items/:id',
        element: <ItemDetailPage />,
      },
      {
        path: 'activity',
        element: <ActivityPage />,
      },
      {
        path: 'wishlist',
        element: <WishlistPage />,
      },
      {
        path: 'messages',
        element: <MessagesPage />,
      },
      {
        path: 'messages/:conversationId',
        element: <MessagesPage />,
      },
      {
        path: 'profile',
        element: <ProfilePage />,
      },
      {
        path: 'users/:id',
        element: <UserProfilePage />,
      },
      {
        path: 'listings/new',
        element: <Navigate to="/listings/new/step-1" replace />,
      },
      {
        path: 'listings/new/step-1',
        element: <CreateListingStep1 />,
      },
      {
        path: 'listings/new/step-2',
        element: <CreateListingStep2 />,
      },
      {
        path: 'listings/new/step-3',
        element: <CreateListingStep3 />,
      },
      {
        path: 'listings/new/step-4',
        element: <CreateListingStep4 />,
      },
    ],
  },
  // Auth Routes (minimal layout without main header/bottom nav)
  {
    element: <AuthLayout />,
    children: [
      {
        path: 'login',
        element: <LoginPage />,
      },
      {
        path: 'register',
        element: <RegisterPage />,
      },
      {
        path: 'verify',
        element: <VerifyPage />,
      },
    ],
  },
  // Dedicated OAuth PKCE callback route
  {
    path: 'auth/callback',
    element: <AuthCallbackPage />,
  },
  // Catch all unknown routes
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
])
