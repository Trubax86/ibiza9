import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, User, LogOut, Trash2, Package, Settings, Info, Briefcase } from 'lucide-react';
import { AppInfoDialog, useAppInfoDialog, APP_INFO } from './AppInfoDialog';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../context/ThemeContext';

interface UserData {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  firstName?: string;
  lastName?: string;
  role?: string;
  userRole?: string;
}

interface UserHeaderProps {
  forceLightTheme?: boolean;
}

export default function UserHeader({ forceLightTheme = false }: UserHeaderProps) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { isDark: themeIsDark } = useTheme();
  const isDark = forceLightTheme ? false : themeIsDark;
  const [user, setUser] = useState<UserData | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const appInfoDialog = useAppInfoDialog();
  const [imageError, setImageError] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Carica dati utente da localStorage
    const userData = localStorage.getItem('user');
    if (userData) {
      setUser(JSON.parse(userData));
    }
  }, []);

  useEffect(() => {
    // Chiudi menu se si clicca fuori
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };

    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showMenu]);

  // Blocca scroll del body quando il dialog di eliminazione è aperto
  useEffect(() => {
    if (showDeleteConfirm) {
      document.body.style.overflow = 'hidden';
      document.body.style.touchAction = 'none';
    } else {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
    }
    return () => {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
    };
  }, [showDeleteConfirm]);

  const handleLogout = async () => {
    try {
      // Importa signOut da firebaseAuth
      const { signOut } = await import('../services/firebaseAuth');
      await signOut();
      
      // Pulisci localStorage
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      
      // Redirect a login
      navigate('/auth');
    } catch (error) {
      console.error('Logout error:', error);
      alert('Errore durante il logout');
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;

    try {
      // Importa Firebase Auth
      const { getAuth, deleteUser, reauthenticateWithPopup, GoogleAuthProvider, EmailAuthProvider, reauthenticateWithCredential } = await import('firebase/auth');
      const auth = getAuth();
      const currentUser = auth.currentUser;

      if (!currentUser) {
        alert(t.dialogs?.error || 'User not authenticated');
        return;
      }

      // SEMPRE ri-autenticare prima di eliminare
      const providerId = currentUser.providerData[0]?.providerId;
      
      if (providerId === 'google.com') {
        // Ri-autentica con Google
        const provider = new GoogleAuthProvider();
        await reauthenticateWithPopup(currentUser, provider);
      } else if (providerId === 'password' && currentUser.email) {
        // Per email/password, chiedi la password
        const password = prompt('Inserisci la tua password per confermare l\'eliminazione:');
        if (!password) {
          setShowDeleteConfirm(false);
          return;
        }
        const credential = EmailAuthProvider.credential(currentUser.email, password);
        await reauthenticateWithCredential(currentUser, credential);
      }

      const { getFirestore, doc, deleteDoc } = await import('firebase/firestore');
      const db = getFirestore();

      // Elimina documento utente
      try {
        await deleteDoc(doc(db, 'users', user.uid));
      } catch (firestoreError: any) {
        console.error('Firestore delete error:', firestoreError);
        // Continua comunque con l'eliminazione dell'account Auth
      }

      // Elimina account Firebase Auth
      await deleteUser(currentUser);

      // Pulisci localStorage
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      localStorage.clear();

      // Chiudi dialog e redirect
      setShowDeleteConfirm(false);
      navigate('/auth');
    } catch (error: any) {
      console.error('Delete account error:', error);
      
      if (error.code === 'auth/popup-closed-by-user') {
        // Utente ha chiuso il popup, non fare nulla
        setShowDeleteConfirm(false);
      } else if (error.code === 'auth/wrong-password') {
        alert('Password errata. Riprova.');
      } else if (error.code === 'auth/requires-recent-login') {
        alert('Sessione scaduta. Effettua nuovamente il login e riprova.');
        setShowDeleteConfirm(false);
        handleLogout();
      } else {
        alert(t.dialogs?.error || 'Errore durante l\'eliminazione. Riprova.');
        setShowDeleteConfirm(false);
      }
    }
  };

  const getUserDisplayName = () => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName} ${user.lastName}`;
    }
    if (user?.displayName) {
      return user.displayName;
    }
    if (user?.email) {
      return user.email.split('@')[0];
    }
    return t.common.profile;
  };

  const getUserInitials = () => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
    }
    if (user?.displayName) {
      const parts = user.displayName.split(' ');
      if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
      }
      return user.displayName.substring(0, 2).toUpperCase();
    }
    if (user?.email) {
      return user.email.substring(0, 2).toUpperCase();
    }
    return 'U';
  };

  if (!user) return null;

  return (
    <>
      {/* User Avatar Button */}
      <div className="relative" ref={menuRef}>
        <button
          onClick={() => setShowMenu(!showMenu)}
          className={`flex items-center space-x-3 rounded-full pr-3 py-1 transition-colors ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-100'}`}
        >
          {/* Avatar */}
          {user.photoURL && !imageError ? (
            <img
              src={user.photoURL}
              alt={getUserDisplayName()}
              onError={() => setImageError(true)}
              className={`w-10 h-10 rounded-full border-2 object-cover ${isDark ? 'border-amber-500' : 'border-primary'}`}
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border-2 ${isDark ? 'bg-amber-500 text-gray-900 border-amber-500' : 'bg-primary text-white border-primary'}`}>
              {getUserInitials()}
            </div>
          )}

          {/* Nome + Chevron */}
          <div className="hidden md:flex items-center space-x-2">
            <span className={`font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{getUserDisplayName()}</span>
            <ChevronDown className={`w-4 h-4 transition-transform ${isDark ? 'text-gray-400' : 'text-gray-500'} ${showMenu ? 'rotate-180' : ''}`} />
          </div>
        </button>

        {/* Dropdown Menu */}
        {showMenu && (
          <div className={`absolute right-0 mt-2 w-72 max-h-[80vh] overflow-y-auto rounded-xl shadow-2xl z-50 animate-in fade-in slide-in-from-top-2 duration-200 ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white border border-gray-200'}`}>
            {/* User Info */}
            <div className={`p-4 border-b ${isDark ? 'bg-gradient-to-r from-amber-500/10 to-gray-800 border-gray-700' : 'bg-gradient-to-r from-primary/10 to-purple-50 border-gray-200'}`}>
              <div className="flex items-center space-x-3">
                {user.photoURL && !imageError ? (
                  <img
                    src={user.photoURL}
                    alt={getUserDisplayName()}
                    onError={() => setImageError(true)}
                    className="w-12 h-12 rounded-full border-2 border-white shadow-md object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg border-2 shadow-md ${isDark ? 'bg-amber-500 text-gray-900 border-gray-700' : 'bg-primary text-white border-white'}`}>
                    {getUserInitials()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className={`font-semibold truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>{getUserDisplayName()}</p>
                  <p className={`text-sm truncate ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{user.email}</p>
                </div>
              </div>
            </div>

            {/* Menu Items */}
            <div className="py-2">
              {/* Profilo */}
              <button
                onClick={() => {
                  setShowMenu(false);
                  navigate('/profile');
                }}
                className={`w-full flex items-center space-x-3 px-4 py-3 transition-colors text-left ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}`}
              >
                <User className={`w-5 h-5 ${isDark ? 'text-amber-400' : 'text-gray-600'}`} />
                <div>
                  <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.common.profile}</p>
                  <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{t.nav.manageData}</p>
                </div>
              </button>

              {/* Storico Ordini - diverso per ogni ruolo */}
              {user && (user.role || user.userRole) === 'user' && (
                <button
                  onClick={() => {
                    setShowMenu(false);
                    navigate('/orders');
                  }}
                  className={`w-full flex items-center space-x-3 px-4 py-3 transition-colors text-left ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}`}
                >
                  <Package className={`w-5 h-5 ${isDark ? 'text-amber-400' : 'text-gray-600'}`} />
                  <div>
                    <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.orders.myOrders}</p>
                    <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{t.nav.viewOrderHistory}</p>
                  </div>
                </button>
              )}
              
              {/* Lavora con Noi - solo per utenti normali */}
              {user && (user.role || user.userRole) === 'user' && (
                <button
                  onClick={() => {
                    setShowMenu(false);
                    navigate('/work-with-us');
                  }}
                  className={`w-full flex items-center space-x-3 px-4 py-3 transition-colors text-left ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}`}
                >
                  <Briefcase className={`w-5 h-5 ${isDark ? 'text-amber-400' : 'text-orange-600'}`} />
                  <div>
                    <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.workWithUs.title}</p>
                    <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{t.workWithUs.subtitle}</p>
                  </div>
                </button>
              )}
              
              {/* Storico Ordini Ricevuti - per ristoranti */}
              {user && (user.role || user.userRole) === 'restaurant' && (
                <button
                  onClick={() => {
                    setShowMenu(false);
                    navigate('/orders/received');
                  }}
                  className={`w-full flex items-center space-x-3 px-4 py-3 transition-colors text-left ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}`}
                >
                  <Package className={`w-5 h-5 ${isDark ? 'text-amber-400' : 'text-orange-600'}`} />
                  <div>
                    <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.orders.orderHistory}</p>
                    <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{t.nav.receivedOrders}</p>
                  </div>
                </button>
              )}
              
              {/* Dashboard Servizi - per service provider */}
              {user && (user.role || user.userRole) === 'service_provider' && (
                <button
                  onClick={() => {
                    setShowMenu(false);
                    navigate('/service-provider');
                  }}
                  className={`w-full flex items-center space-x-3 px-4 py-3 transition-colors text-left ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}`}
                >
                  <Briefcase className={`w-5 h-5 ${isDark ? 'text-amber-400' : 'text-blue-600'}`} />
                  <div>
                    <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>Dashboard Servizi</p>
                    <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>Gestisci la tua attività</p>
                  </div>
                </button>
              )}
              
              {/* Storico Ordini Zona - per zone manager */}
              {user && (user.role || user.userRole) === 'zone_manager' && (
                <button
                  onClick={() => {
                    setShowMenu(false);
                    navigate('/orders/zone');
                  }}
                  className={`w-full flex items-center space-x-3 px-4 py-3 transition-colors text-left ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}`}
                >
                  <Package className={`w-5 h-5 ${isDark ? 'text-amber-400' : 'text-blue-600'}`} />
                  <div>
                    <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.nav.ordersAndEarnings}</p>
                    <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{t.nav.ordersStatsRevenue}</p>
                  </div>
                </button>
              )}
              
              {/* Storico Ordini Piattaforma - per superuser */}
              {user && (user.role || user.userRole) === 'superuser' && (
                <button
                  onClick={() => {
                    setShowMenu(false);
                    navigate('/orders/platform');
                  }}
                  className={`w-full flex items-center space-x-3 px-4 py-3 transition-colors text-left ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}`}
                >
                  <Package className={`w-5 h-5 ${isDark ? 'text-amber-400' : 'text-purple-600'}`} />
                  <div>
                    <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.nav.ordersAndEarnings}</p>
                    <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{t.nav.ordersStatsRevenue}</p>
                  </div>
                </button>
              )}
              
              {/* Impostazioni SuperUser */}
              {user && (user.role || user.userRole) === 'superuser' && (
                <button
                  onClick={() => {
                    setShowMenu(false);
                    navigate('/superuser/settings');
                  }}
                  className={`w-full flex items-center space-x-3 px-4 py-3 transition-colors text-left ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}`}
                >
                  <Settings className={`w-5 h-5 ${isDark ? 'text-amber-400' : 'text-purple-600'}`} />
                  <div>
                    <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.common.settings}</p>
                    <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{t.nav.configurePlatform}</p>
                  </div>
                </button>
              )}

              {/* Divider */}
              <div className={`border-t my-2 ${isDark ? 'border-gray-700' : 'border-gray-200'}`}></div>

              {/* Logout */}
              <button
                onClick={() => {
                  setShowMenu(false);
                  handleLogout();
                }}
                className={`w-full flex items-center space-x-3 px-4 py-3 transition-colors text-left ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}`}
              >
                <LogOut className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-600'}`} />
                <div>
                  <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.common.logout}</p>
                  <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{t.nav.exitAccount}</p>
                </div>
              </button>

              {/* Info App */}
              <button
                onClick={() => {
                  setShowMenu(false);
                  appInfoDialog.open();
                }}
                className={`w-full flex items-center space-x-3 px-4 py-3 transition-colors text-left ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}`}
              >
                <Info className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-600'}`} />
                <div>
                  <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.nav.appInfo}</p>
                  <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>v{APP_INFO.version} - {APP_INFO.copyright}</p>
                </div>
              </button>

              {/* Divider */}
              <div className={`border-t my-2 ${isDark ? 'border-gray-700' : 'border-gray-200'}`}></div>

              {/* Elimina Account */}
              <button
                onClick={() => {
                  setShowMenu(false);
                  setShowDeleteConfirm(true);
                }}
                className={`w-full flex items-center space-x-3 px-4 py-3 transition-colors text-left ${isDark ? 'hover:bg-red-900/30' : 'hover:bg-red-50'}`}
              >
                <Trash2 className="w-5 h-5 text-red-500" />
                <div>
                  <p className="font-medium text-red-500">{t.nav.deleteAccount}</p>
                  <p className="text-xs text-red-400">{t.nav.permanentlyRemove}</p>
                </div>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* App Info Dialog */}
      <AppInfoDialog isOpen={appInfoDialog.isOpen} onClose={appInfoDialog.close} forceLightTheme={forceLightTheme} />

      {/* Delete Confirmation Dialog */}
      {showDeleteConfirm && (
        <div 
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 animate-in fade-in duration-200 overscroll-none"
          style={{ touchAction: 'none' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDeleteConfirm(false);
          }}
        >
          <div 
            className={`rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 animate-in zoom-in duration-200 overscroll-contain scrollbar-modern ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Icon */}
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${isDark ? 'bg-red-900/30' : 'bg-red-100'}`}>
              <Trash2 className="w-8 h-8 text-red-500" />
            </div>

            {/* Title */}
            <h2 className={`text-2xl font-bold text-center mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
              {t.nav.deleteAccount}
            </h2>

            {/* Message */}
            <p className={`text-center mb-6 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
              {t.dialogs.confirmDeleteAccount}
              <br />
              <strong className="text-red-500">{t.dialogs.cannotUndo}</strong>
              <br />
              <br />
              {t.dialogs.willBeDeleted}:
            </p>

            {/* Lista cosa viene eliminato */}
            <ul className={`text-sm mb-6 space-y-2 rounded-lg p-4 ${isDark ? 'text-gray-400 bg-gray-700' : 'text-gray-600 bg-gray-50'}`}>
              <li className="flex items-start space-x-2">
                <span className="text-red-500 mt-0.5">•</span>
                <span>{t.dialogs.allPersonalData}</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="text-red-500 mt-0.5">•</span>
                <span>{t.dialogs.orderHistoryPrefs}</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="text-red-500 mt-0.5">•</span>
                <span>{t.dialogs.savedAddresses}</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="text-red-500 mt-0.5">•</span>
                <span>{t.dialogs.paymentMethods}</span>
              </li>
            </ul>

            {/* Buttons */}
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className={`flex-1 px-6 py-3 rounded-lg font-medium transition-colors ${isDark ? 'bg-gray-700 text-gray-300 hover:bg-gray-600' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
              >
                {t.common.cancel}
              </button>
              <button
                onClick={handleDeleteAccount}
                className="flex-1 bg-red-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-red-700 transition-colors"
              >
                {t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
