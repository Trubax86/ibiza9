/**
 * App Info Dialog - Mostra informazioni versione e copyright
 */

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Info, ExternalLink } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../context/ThemeContext';

// Configurazione App
export const APP_INFO = {
  name: 'Ibiza At Your Service',
  slogan: 'At Your Service',
  version: '1.0 Beta',
  buildDate: '2025-12-04',
  copyright: '© 2025 Ibiza At Your Service',
  developer: 'Developed with ❤️',
  website: 'https://ibizaatyourservice.com',
  support: 'support@ibizaatyourservice.com',
};

interface AppInfoDialogProps {
  isOpen: boolean;
  onClose: () => void;
  forceLightTheme?: boolean;
}

export function AppInfoDialog({ isOpen, onClose, forceLightTheme = false }: AppInfoDialogProps) {
  const { t, language } = useLanguage();
  const { isDark: themeIsDark } = useTheme();
  const isDark = forceLightTheme ? false : themeIsDark;
  
  // Format build date based on language
  const formatBuildDate = () => {
    const date = new Date(APP_INFO.buildDate);
    const localeMap: Record<string, string> = {
      en: 'en-US',
      it: 'it-IT',
      es: 'es-ES',
    };
    return date.toLocaleDateString(localeMap[language] || 'en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };
  
  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4" onClick={onClose}>
      <div className={`rounded-2xl shadow-2xl max-w-md w-full overflow-hidden ${isDark ? 'bg-gray-800' : 'bg-white'}`} onClick={(e) => e.stopPropagation()}>
        {/* Header con gradiente */}
        <div className={`p-6 text-white text-center ${isDark ? 'bg-gradient-to-r from-amber-600 to-amber-500' : 'bg-gradient-to-r from-orange-500 to-amber-500'}`}>
          <img src="/icon.png" alt="Ibiza" className="w-16 h-16 mx-auto mb-2" />
          <h2 className="text-2xl font-bold">{APP_INFO.name}</h2>
          <p className={`text-sm mt-1 ${isDark ? 'text-amber-100' : 'text-orange-100'}`}>{APP_INFO.slogan}</p>
        </div>

        {/* Contenuto */}
        <div className="p-6 space-y-4">
          {/* Versione */}
          <div className={`rounded-xl p-4 ${isDark ? 'bg-gray-700' : 'bg-gray-50'}`}>
            <div className="flex justify-between items-center">
              <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>{t.common.appVersion}</span>
              <span className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{APP_INFO.version}</span>
            </div>
            <div className="flex justify-between items-center mt-2">
              <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>{t.common.appBuild}</span>
              <span className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{formatBuildDate()}</span>
            </div>
          </div>

          {/* Info */}
          <div className="space-y-2 text-sm">
            <div className={`flex items-center gap-2 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
              <Info className={`w-4 h-4 ${isDark ? 'text-amber-400' : ''}`} />
              <span>{t.common.appPlatformDesc}</span>
            </div>
          </div>

          {/* Links */}
          <div className="space-y-2">
            <a 
              href={`mailto:${APP_INFO.support}`}
              className={`flex items-center justify-between p-3 rounded-lg transition-colors ${isDark ? 'bg-gray-700 hover:bg-gray-600' : 'bg-gray-50 hover:bg-gray-100'}`}
            >
              <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>{t.common.appSupport}</span>
              <ExternalLink className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
            </a>
          </div>

          {/* Copyright */}
          <div className={`text-center pt-4 border-t ${isDark ? 'border-gray-700' : ''}`}>
            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{APP_INFO.copyright}</p>
            <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{APP_INFO.developer}</p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-6">
          <button
            onClick={onClose}
            className={`w-full py-3 rounded-xl font-semibold transition-colors ${isDark ? 'bg-amber-500 text-gray-900 hover:bg-amber-400' : 'bg-orange-500 text-white hover:bg-orange-600'}`}
          >
            {t.common.appClose}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

// Componente per mostrare versione nel footer/menu
export function AppVersionBadge({ onClick }: { onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 text-xs text-gray-400 hover:text-gray-600 transition-colors"
    >
      <img src="/icon.png" alt="Ibiza" className="w-4 h-4" />
      <span>{APP_INFO.name} v{APP_INFO.version}</span>
    </button>
  );
}

// Hook per gestire il dialog
export function useAppInfoDialog() {
  const [isOpen, setIsOpen] = useState(false);
  
  return {
    isOpen,
    open: () => setIsOpen(true),
    close: () => setIsOpen(false),
    toggle: () => setIsOpen(!isOpen),
  };
}

export default AppInfoDialog;
