import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, LogOut } from 'lucide-react';
import { getAuth, signOut } from 'firebase/auth';
import { getApp } from 'firebase/app';
import { getRoleDisplayName } from '../services/roleChangeListener';

interface RoleRemovedDialogProps {
  isOpen: boolean;
  previousRole: string;
  newRole: string;
  onClose: () => void;
}

export default function RoleRemovedDialog({ isOpen, previousRole, newRole, onClose }: RoleRemovedDialogProps) {
  const navigate = useNavigate();
  const [countdown, setCountdown] = useState(10);

  useEffect(() => {
    if (!isOpen) return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleLogout();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen]);

  const handleLogout = async () => {
    try {
      const app = getApp();
      const auth = getAuth(app);
      await signOut(auth);
      onClose();
      navigate('/login');
    } catch (error) {
      console.error('Error during logout:', error);
      navigate('/login');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 animate-in fade-in zoom-in duration-300">
        {/* Icon */}
        <div className="flex justify-center mb-6">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center">
            <AlertTriangle className="w-10 h-10 text-red-600" />
          </div>
        </div>

        {/* Title */}
        <h2 className="text-2xl font-bold text-center text-gray-900 mb-4">
          Ruolo Rimosso
        </h2>

        {/* Message */}
        <div className="text-center mb-6">
          <p className="text-gray-600 mb-4">
            Il tuo ruolo di <span className="font-semibold text-red-600">{getRoleDisplayName(previousRole)}</span> è stato rimosso da un amministratore.
          </p>
          
          {newRole === 'user' ? (
            <p className="text-gray-500 text-sm">
              Potrai continuare ad accedere come utente standard.
            </p>
          ) : (
            <p className="text-gray-500 text-sm">
              Il tuo nuovo ruolo è: <span className="font-medium">{getRoleDisplayName(newRole)}</span>
            </p>
          )}
        </div>

        {/* Countdown */}
        <div className="bg-gray-100 rounded-lg p-4 mb-6 text-center">
          <p className="text-sm text-gray-600 mb-2">Disconnessione automatica tra:</p>
          <div className="text-4xl font-bold text-red-600">{countdown}</div>
          <p className="text-xs text-gray-500 mt-1">secondi</p>
        </div>

        {/* Button */}
        <button
          onClick={handleLogout}
          className="w-full bg-red-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-red-700 transition-colors flex items-center justify-center gap-2"
        >
          <LogOut className="w-5 h-5" />
          Disconnetti Ora
        </button>

        {/* Footer */}
        <p className="text-center text-xs text-gray-400 mt-4">
          Per informazioni, contatta l'amministratore della piattaforma.
        </p>
      </div>
    </div>
  );
}
