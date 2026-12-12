import { RouterProvider } from 'react-router-dom';
import { ConfirmProvider } from './components/feedback/ConfirmProvider';
import { ToastProvider } from './components/feedback/ToastProvider';
import { AuthProvider } from './context/AuthContext';
import { router } from './router';

export default function App() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}
