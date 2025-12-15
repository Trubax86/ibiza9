import { useState } from 'react';
import { X, AlertTriangle, UserMinus, Loader2 } from 'lucide-react';

interface RemoveRoleDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  userName: string;
  userEmail: string;
  currentRole: 'rider' | 'zone_manager' | 'superuser' | 'restaurant';
}

const ROLE_LABELS: Record<string, { label: string; color: string; icon: string }> = {
  rider: { label: 'Rider', color: 'green', icon: '🚴' },
  zone_manager: { label: 'Responsabile di Zona', color: 'blue', icon: '👔' },
  superuser: { label: 'SuperUser', color: 'purple', icon: '🛡️' },
  restaurant: { label: 'Ristoratore', color: 'orange', icon: '🏪' },
};

export default function RemoveRoleDialog({
  isOpen,
  onClose,
  onConfirm,
  userName,
  userEmail,
  currentRole,
}: RemoveRoleDialogProps) {
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const roleInfo = ROLE_LABELS[currentRole] || { label: currentRole, color: 'gray', icon: '👤' };

  const handleConfirm = async () => {
    setLoading(true);
    try {
      await onConfirm();
      onClose();
    } catch (error) {
      console.error('Error removing role:', error);
    } finally {
      setLoading(false);
    }
  };

  const getColorClasses = (color: string) => {
    const colors: Record<string, { bg: string; text: string; border: string; button: string }> = {
      green: { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200', button: 'bg-green-600 hover:bg-green-700' },
      blue: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', button: 'bg-blue-600 hover:bg-blue-700' },
      purple: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', button: 'bg-purple-600 hover:bg-purple-700' },
      orange: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200', button: 'bg-orange-600 hover:bg-orange-700' },
      gray: { bg: 'bg-gray-50', text: 'text-gray-700', border: 'border-gray-200', button: 'bg-gray-600 hover:bg-gray-700' },
    };
    return colors[color] || colors.gray;
  };

  const colorClasses = getColorClasses(roleInfo.color);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Dialog */}
      <div className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Header con warning */}
        <div className="bg-red-500 px-6 py-8 text-center">
          <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-xl font-bold text-white">Conferma Rimozione Ruolo</h2>
          <p className="text-red-100 mt-2 text-sm">Questa azione non può essere annullata</p>
        </div>

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-white/80 hover:text-white transition-colors"
        >
          <X className="w-6 h-6" />
        </button>

        {/* Content */}
        <div className="p-6">
          {/* User info */}
          <div className={`${colorClasses.bg} ${colorClasses.border} border rounded-xl p-4 mb-6`}>
            <div className="flex items-center gap-3">
              <div className={`w-12 h-12 ${colorClasses.bg} rounded-full flex items-center justify-center text-2xl`}>
                {roleInfo.icon}
              </div>
              <div className="flex-1">
                <p className="font-semibold text-gray-900">{userName}</p>
                <p className="text-sm text-gray-500">{userEmail}</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${colorClasses.bg} ${colorClasses.text}`}>
                {roleInfo.label}
              </span>
            </div>
          </div>

          {/* Warning message */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
            <div className="flex gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm text-amber-800 font-medium">Cosa succederà:</p>
                <ul className="text-sm text-amber-700 mt-2 space-y-1">
                  <li>• L'utente verrà convertito in <strong>utente standard</strong></li>
                  <li>• La sua sessione verrà <strong>terminata immediatamente</strong></li>
                  <li>• Perderà l'accesso a tutte le funzionalità del ruolo</li>
                  {currentRole === 'restaurant' && (
                    <li>• Il ristorante verrà <strong>disattivato</strong></li>
                  )}
                </ul>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={loading}
              className="flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              Annulla
            </button>
            <button
              onClick={handleConfirm}
              disabled={loading}
              className="flex-1 px-4 py-3 bg-red-600 text-white rounded-xl font-medium hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Rimozione...
                </>
              ) : (
                <>
                  <UserMinus className="w-5 h-5" />
                  Rimuovi Ruolo
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
