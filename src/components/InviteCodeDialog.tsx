import { useState } from 'react';
import { X, Copy, Check, Mail, User } from 'lucide-react';

interface InviteCodeDialogProps {
  isOpen: boolean;
  onClose: () => void;
  email: string;
  code: string;
  role: 'zone_manager' | 'rider' | 'restaurant' | 'service_provider';
  inviterName: string;
  zoneName?: string;
  restaurantName?: string;
  serviceName?: string;
}

export default function InviteCodeDialog({
  isOpen,
  onClose,
  email,
  code,
  role,
  inviterName,
  zoneName,
  restaurantName,
}: InviteCodeDialogProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  const getRoleInfo = () => {
    switch (role) {
      case 'zone_manager':
        return { label: 'Responsabile di Zona', color: '#FF6B00', icon: '👔' };
      case 'rider':
        return { label: 'Rider', color: '#4CAF50', icon: '🚴' };
      case 'restaurant':
        return { label: 'Ristoratore', color: '#EA580C', icon: '🏪' };
      case 'service_provider':
        return { label: 'Fornitore Servizi', color: '#2563EB', icon: '🔧' };
      default:
        return { label: 'Utente', color: '#666', icon: '👤' };
    }
  };

  const roleInfo = getRoleInfo();
  const roleLabel = roleInfo.label;
  const roleColor = roleInfo.color;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
        {/* Header */}
        <div 
          className="p-6 text-white text-center relative"
          style={{ background: `linear-gradient(135deg, ${roleColor} 0%, ${roleColor}99 100%)` }}
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/80 hover:text-white transition-colors"
          >
            <X size={24} />
          </button>
          <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <Mail size={32} className="text-white" />
          </div>
          <h2 className="text-xl font-bold">Invito Inviato!</h2>
          <p className="text-white/80 mt-1">Email inviata con successo</p>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Destinatario */}
          <div className="flex items-center gap-3 mb-4 p-3 bg-gray-50 rounded-lg">
            <User size={20} className="text-gray-500" />
            <div>
              <p className="text-sm text-gray-500">Destinatario</p>
              <p className="font-medium text-gray-800">{email}</p>
            </div>
          </div>

          {/* Ruolo */}
          <div className="flex items-center gap-3 mb-4 p-3 bg-gray-50 rounded-lg">
            <div 
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: roleColor }}
            />
            <div>
              <p className="text-sm text-gray-500">Ruolo Assegnato</p>
              <p className="font-medium" style={{ color: roleColor }}>{roleLabel}</p>
              {zoneName && (
                <p className="text-sm text-gray-500">Zona: {zoneName}</p>
              )}
              {restaurantName && (
                <p className="text-sm text-gray-500">🏪 {restaurantName}</p>
              )}
            </div>
          </div>

          {/* Codice */}
          <div className="mb-6">
            <p className="text-sm text-gray-500 mb-2 text-center">Codice di Attivazione</p>
            <div 
              className="p-4 rounded-xl text-center relative"
              style={{ backgroundColor: `${roleColor}15` }}
            >
              <span 
                className="text-3xl font-bold tracking-widest"
                style={{ color: roleColor }}
              >
                {code}
              </span>
              <button
                onClick={handleCopy}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-lg hover:bg-white/50 transition-colors"
                title="Copia codice"
              >
                {copied ? (
                  <Check size={20} className="text-green-500" />
                ) : (
                  <Copy size={20} style={{ color: roleColor }} />
                )}
              </button>
            </div>
            {copied && (
              <p className="text-center text-sm text-green-500 mt-2">
                ✓ Codice copiato negli appunti!
              </p>
            )}
          </div>

          {/* Info */}
          <div className="text-center text-sm text-gray-500 mb-4">
            <p>L'utente dovrà inserire questo codice</p>
            <p>durante la registrazione per attivare il ruolo.</p>
          </div>

          {/* Invitato da */}
          <div className="text-center text-xs text-gray-400">
            Invitato da: {inviterName}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-6">
          <button
            onClick={onClose}
            className="w-full py-3 rounded-xl font-medium text-white transition-colors"
            style={{ backgroundColor: roleColor }}
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}
