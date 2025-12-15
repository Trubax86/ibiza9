import { useState } from 'react';
import { X, User, Mail, Phone, Calendar, ShoppingBag, Ban, AlertTriangle } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface UserAccountDialogProps {
  isOpen: boolean;
  onClose: () => void;
  user: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    totalOrders?: number;
    status: string;
    lastLogin?: string;
    createdAt?: string;
  } | null;
  onCloseAccount: (userId: string, reason: string) => Promise<void>;
}

export default function UserAccountDialog({
  isOpen,
  onClose,
  user,
  onCloseAccount,
}: UserAccountDialogProps) {
  const { t } = useLanguage();
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [closeReason, setCloseReason] = useState('');
  const [closing, setClosing] = useState(false);

  if (!isOpen || !user) return null;

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'N/A';
      return date.toLocaleDateString('it-IT', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'N/A';
    }
  };

  const handleCloseAccount = async () => {
    if (!closeReason.trim()) return;
    
    setClosing(true);
    try {
      await onCloseAccount(user.id, closeReason);
      setShowCloseConfirm(false);
      setCloseReason('');
      onClose();
    } catch (error) {
      console.error('Error closing account:', error);
    } finally {
      setClosing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
              <User className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">{user.name}</h2>
              <p className="text-sm text-gray-500">{t.profileFields.user}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {showCloseConfirm ? (
          /* Close Account Confirmation */
          <div className="p-6">
            <div className="flex items-center gap-3 mb-4 p-4 bg-red-50 rounded-lg">
              <AlertTriangle className="w-6 h-6 text-red-600" />
              <div>
                <p className="font-medium text-red-800">{t.dialogs.closeAccount}</p>
                <p className="text-sm text-red-600">{t.dialogs.closeAccountWarning}</p>
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t.dialogs.closeReason} *
              </label>
              <textarea
                value={closeReason}
                onChange={(e) => setCloseReason(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
                rows={3}
                placeholder="es. Violazione termini di servizio, richiesta utente, account fraudolento..."
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowCloseConfirm(false);
                  setCloseReason('');
                }}
                className="flex-1 px-4 py-3 border border-gray-300 rounded-lg font-medium hover:bg-gray-50 transition-colors"
              >
                Annulla
              </button>
              <button
                onClick={handleCloseAccount}
                disabled={closing || !closeReason.trim()}
                className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
              >
                {closing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    {t.common.loading}
                  </>
                ) : (
                  <>
                    <Ban className="w-4 h-4" />
                    {t.dialogs.confirmClose}
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          /* User Details */
          <div className="p-6">
            <div className="space-y-4">
              {/* Email */}
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <Mail className="w-5 h-5 text-gray-500" />
                <div>
                  <p className="text-xs text-gray-500">Email</p>
                  <p className="font-medium text-gray-900">{user.email}</p>
                </div>
              </div>

              {/* Phone */}
              {user.phone && (
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                  <Phone className="w-5 h-5 text-gray-500" />
                  <div>
                    <p className="text-xs text-gray-500">{t.settings.phone}</p>
                    <p className="font-medium text-gray-900">{user.phone}</p>
                  </div>
                </div>
              )}

              {/* Orders */}
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <ShoppingBag className="w-5 h-5 text-gray-500" />
                <div>
                  <p className="text-xs text-gray-500">{t.profileFields.totalOrders}</p>
                  <p className="font-medium text-gray-900">{user.totalOrders || 0}</p>
                </div>
              </div>

              {/* Last Login */}
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <Calendar className="w-5 h-5 text-gray-500" />
                <div>
                  <p className="text-xs text-gray-500">{t.time.lastAccess}</p>
                  <p className="font-medium text-gray-900">{formatDate(user.lastLogin)}</p>
                </div>
              </div>

              {/* Created At */}
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <Calendar className="w-5 h-5 text-gray-500" />
                <div>
                  <p className="text-xs text-gray-500">{t.profileFields.registeredOn}</p>
                  <p className="font-medium text-gray-900">{formatDate(user.createdAt)}</p>
                </div>
              </div>

              {/* Status */}
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-600">{t.settings.accountStatus}</span>
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                  user.status === 'active' 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-red-100 text-red-800'
                }`}>
                  {user.status === 'active' ? `✓ ${t.common.active}` : `✗ ${t.common.inactive}`}
                </span>
              </div>
            </div>

            {/* Actions */}
            {user.status === 'active' && (
              <div className="mt-6 pt-4 border-t">
                <button
                  onClick={() => setShowCloseConfirm(true)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-red-200 text-red-600 rounded-lg font-medium hover:bg-red-50 transition-colors"
                >
                  <Ban className="w-5 h-5" />
                  {t.dialogs.closeUserAccount}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
