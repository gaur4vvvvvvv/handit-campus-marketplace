import { RouterProvider } from 'react-router-dom'
import { router } from './routes'
import { AuthProvider } from './context/AuthContext'
import { ListingWizardProvider } from './context/ListingWizardContext'

export default function App() {
  return (
    <AuthProvider>
      <ListingWizardProvider>
        <RouterProvider router={router} />
      </ListingWizardProvider>
    </AuthProvider>
  )
}
