import { useEffect, useState } from 'react';
import { Wifi, WifiOff, X } from 'lucide-react';

interface ToastProps {
  message: string;
  type: 'online' | 'offline';
  onClose: () => void;
}

function Toast({ message, type, onClose }: ToastProps) {
  useEffect(() => {
    // Auto-close after 4 seconds for online message
    if (type === 'online') {
      const timer = setTimeout(onClose, 4000);
      return () => clearTimeout(timer);
    }
  }, [type, onClose]);

  return (
    <div
      className={`fixed bottom-4 left-1/2 transform -translate-x-1/2 z-[9999] px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 animate-slide-up ${
        type === 'offline'
          ? 'bg-red-500 text-white'
          : 'bg-green-500 text-white'
      }`}
      style={{
        animation: 'slideUp 0.3s ease-out',
      }}
    >
      {type === 'offline' ? (
        <WifiOff className="w-5 h-5" />
      ) : (
        <Wifi className="w-5 h-5" />
      )}
      <span className="font-medium">{message}</span>
      <button
        onClick={onClose}
        className="ml-2 p-1 hover:bg-white/20 rounded-full transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export default function NetworkStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showToast, setShowToast] = useState(false);
  const [toastType, setToastType] = useState<'online' | 'offline'>('offline');
  const [hasBeenOffline, setHasBeenOffline] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      // Show "back online" toast only if user was previously offline
      if (hasBeenOffline) {
        setToastType('online');
        setShowToast(true);
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      setHasBeenOffline(true);
      setToastType('offline');
      setShowToast(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Check initial state
    if (!navigator.onLine) {
      setHasBeenOffline(true);
      setToastType('offline');
      setShowToast(true);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [hasBeenOffline]);

  const handleCloseToast = () => {
    setShowToast(false);
  };

  // Persistent offline banner
  const OfflineBanner = () => (
    <div className="fixed top-0 left-0 right-0 bg-red-500 text-white py-2 px-4 text-center z-[9998] flex items-center justify-center gap-2">
      <WifiOff className="w-4 h-4" />
      <span className="text-sm font-medium">Sei offline - Controlla la tua connessione internet</span>
    </div>
  );

  return (
    <>
      {/* Persistent banner when offline */}
      {!isOnline && <OfflineBanner />}
      
      {/* Toast notification */}
      {showToast && (
        <Toast
          message={toastType === 'offline' ? 'Sei offline' : 'Di nuovo online!'}
          type={toastType}
          onClose={handleCloseToast}
        />
      )}

      {/* Add global styles for animation */}
      <style>{`
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translate(-50%, 20px);
          }
          to {
            opacity: 1;
            transform: translate(-50%, 0);
          }
        }
      `}</style>
    </>
  );
}
