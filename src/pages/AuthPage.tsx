import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithGoogle, checkAuthState } from '../services/firebaseAuth';
import { getUserFromFirestore } from '../services/firestoreService';
import { UserRole } from '../types/auth';
import { useLanguage } from '../i18n/LanguageContext';
import { Instagram, Facebook, Info, X, Wrench, Users, Shield, Bike, Building2, Car, Anchor, Globe } from 'lucide-react';
import { getApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';

interface SocialLinks {
  instagram: string;
  facebook: string;
  twitter: string;
  tiktok: string;
  youtube: string;
  linkedin: string;
  website: string;
}

export default function AuthPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showRiderDialog, setShowRiderDialog] = useState(false);
  const [showAndroidDialog, setShowAndroidDialog] = useState(false);
  const [showIOSDialog, setShowIOSDialog] = useState(false);
  const [, setDialogAppType] = useState<'user' | 'riders'>('user');
  const [showInfo, setShowInfo] = useState(false);
  const [logoLoaded, setLogoLoaded] = useState(false);
  const [showAppleDialog, setShowAppleDialog] = useState(false);
  const [isAppleDevice, setIsAppleDevice] = useState(false);
  const [macroCategories, setMacroCategories] = useState({
    restaurants: true,
    services: true,
    rentals: false,
  });
  const [socialLinks, setSocialLinks] = useState<SocialLinks>({
    instagram: '',
    facebook: '',
    twitter: '',
    tiktok: '',
    youtube: '',
    linkedin: '',
    website: '',
  });

  // Load social links and macro categories from Firestore
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const app = getApp();
        const db = getFirestore(app);
        
        // Load social links
        const socialDoc = await getDoc(doc(db, 'platformSettings', 'socialLinks'));
        if (socialDoc.exists()) {
          const data = socialDoc.data();
          setSocialLinks({
            instagram: data.instagram || '',
            facebook: data.facebook || '',
            twitter: data.twitter || '',
            tiktok: data.tiktok || '',
            youtube: data.youtube || '',
            linkedin: data.linkedin || '',
            website: data.website || '',
          });
        }

        // Load macro categories
        const macroDoc = await getDoc(doc(db, 'platformSettings', 'macroCategories'));
        if (macroDoc.exists()) {
          const data = macroDoc.data();
          setMacroCategories({
            restaurants: data.restaurants !== false,
            services: data.services !== false,
            rentals: data.rentals !== false,
          });
        }
      } catch (error) {
        console.error('Error loading settings:', error);
      }
    };
    loadSettings();
  }, []);

  // Detect iOS/Safari
  useEffect(() => {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || 
                  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    setIsAppleDevice(isIOS || isSafari || isMac);
  }, []);

  useEffect(() => {
    // Verifica se utente già loggato
    let unsubscribe: (() => void) | undefined;
    
    const setupAuthListener = async () => {
      unsubscribe = await checkAuthState(async (user) => {
        if (user) {
          await handleUserRedirect(user);
        }
      });
    };
    
    setupAuthListener();

    return () => {
      if (unsubscribe && typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError('');

    try {
      const result = await signInWithGoogle();

      if (result.success && result.user) {
        await handleUserRedirect(result.user);
      } else {
        setError(result.error || t.common.loginError);
      }
    } catch (err: any) {
      console.error('Login error:', err);
      setError(err.message || t.common.loginErrorGoogle);
    } finally {
      setLoading(false);
    }
  };

  const handleUserRedirect = async (firebaseUser: any) => {
    try {
      // Ottieni dati utente da Firestore
      const userData = await getUserFromFirestore(firebaseUser.uid);

      if (!userData) {
        // Nuovo utente - crea profilo come USER di default
        navigate('/setup/user');
        return;
      }

      const role = userData.role as UserRole;

      // Verifica se è un RIDER che tenta di accedere alla web
      if (role === UserRole.RIDER) {
        setShowRiderDialog(true);
        return;
      }

      // Redirect basato su ruolo
      switch (role) {
        case UserRole.SUPERUSER:
          navigate('/superuser');
          break;

        case UserRole.ZONE_MANAGER:
          // Verifica se setup completato
          if (!userData.isSetupComplete) {
            navigate('/setup/zone-manager');
          } else {
            navigate('/zone-manager');
          }
          break;

        case UserRole.RESTAURANT:
          // Verifica se setup completato
          if (!userData.isSetupComplete) {
            navigate('/setup/restaurant');
          } else {
            navigate('/restaurant');
          }
          break;

        case UserRole.USER:
          // Verifica se setup completato
          if (!userData.isSetupComplete) {
            navigate('/setup/user');
          } else {
            navigate('/app');
          }
          break;

        case UserRole.SERVICE_PROVIDER:
          // Verifica se setup completato
          if (!userData.isSetupComplete) {
            navigate('/setup/service-provider');
          } else {
            navigate('/service-provider');
          }
          break;

        default:
          setError(t.common.roleNotRecognized);
      }
    } catch (err: any) {
      console.error('Error getting user data:', err);
      setError(t.common.errorGettingUserData);
    }
  };

  const handleRiderDialogClose = async () => {
    setShowRiderDialog(false);
    // Logout
    const { signOut } = await import('../services/firebaseAuth');
    await signOut();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-black relative overflow-hidden">
      {/* Superlux background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-20 right-10 w-80 h-80 bg-gray-400/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-amber-400/5 rounded-full blur-3xl" />
      </div>

      {/* Header */}
      <header className="relative z-10 p-4 flex justify-end items-center">
        <button 
          onClick={() => setShowInfo(true)}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors border border-amber-500/30"
        >
          <Info className="w-5 h-5 text-amber-400" />
        </button>
      </header>

      {/* Rider Dialog */}
      {showRiderDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 animate-in fade-in zoom-in duration-300">
            <div className="text-center">
              {/* Icon */}
              <div className="w-20 h-20 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg className="w-10 h-10 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>

              {/* Title */}
              <h2 className="text-2xl font-bold text-gray-900 mb-3">
                {t.common.riderAccessDetected} 🏍️
              </h2>

              {/* Message */}
              <p className="text-gray-600 mb-6 leading-relaxed">
                {t.common.riderAccessMessage}
                <br /><br />
                {t.common.downloadDedicatedApp}
                <br />
                <strong className="text-primary">Ibiza Riders</strong>
              </p>

              {/* App Links */}
              <div className="space-y-3 mb-6">
                <a
                  href="#"
                  className="flex items-center justify-center gap-3 bg-black text-white px-6 py-3 rounded-lg hover:bg-gray-800 transition-colors"
                >
                  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                  </svg>
                  <span className="font-medium">{t.common.downloadForIOS}</span>
                </a>

                <a
                  href="#"
                  className="flex items-center justify-center gap-3 bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 transition-colors"
                >
                  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.6 3,21.09 3,20.5M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.53,12.9 20.18,13.18L17.89,14.5L15.39,12L17.89,9.5L20.16,10.81M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z"/>
                  </svg>
                  <span className="font-medium">{t.common.downloadForAndroid}</span>
                </a>
              </div>

              {/* Close Button */}
              <button
                onClick={handleRiderDialogClose}
                className="w-full bg-gray-100 text-gray-700 px-6 py-3 rounded-lg font-medium hover:bg-gray-200 transition-colors"
              >
                {t.common.understoodDisconnect}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="relative z-10 flex flex-col items-center justify-center min-h-[calc(100vh-80px)] p-4">
        {/* Logo with gold glow effect */}
        <div className="relative mb-8">
          <div 
            className="absolute inset-0 rounded-full blur-3xl animate-pulse scale-150" 
            style={{ 
              background: 'radial-gradient(ellipse at center, rgba(251,191,36,0.3) 0%, rgba(251,191,36,0.1) 40%, transparent 70%)',
            }} 
          />
          <img 
            src="/WELLCOME.png" 
            alt="Ibiza At Your Service" 
            className={`relative w-48 h-48 md:w-64 md:h-64 object-contain drop-shadow-2xl transition-all duration-700 ${logoLoaded ? 'scale-100 opacity-100' : 'scale-90 opacity-0'}`}
            onLoad={() => setLogoLoaded(true)}
          />
        </div>

        {/* Auth Card - Superlux style */}
        <div className="max-w-md w-full">
          <div className="bg-gradient-to-b from-gray-800/90 to-gray-900/90 backdrop-blur-sm rounded-3xl shadow-2xl p-8 border border-amber-500/20">
          {/* Error Message */}
          {error && (
            <div className="mb-6 p-4 bg-red-900/30 border border-red-500/30 rounded-lg">
              <p className="text-sm text-red-400 text-center">{error}</p>
            </div>
          )}

          {/* Google Sign-In Button */}
          <button
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 bg-white text-gray-900 px-6 py-4 rounded-xl font-medium hover:bg-gray-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
          >
            {loading ? (
              <>
                <div className="w-5 h-5 border-2 border-gray-300 border-t-primary rounded-full animate-spin" />
                <span>{t.common.loggingIn}</span>
              </>
            ) : (
              <>
                <svg className="w-6 h-6" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>{t.common.continueWithGoogle}</span>
              </>
            )}
          </button>

          {/* Apple Sign-In Button - Only on Apple devices */}
          {isAppleDevice && (
            <button
              onClick={() => setShowAppleDialog(true)}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 bg-black text-white px-6 py-4 rounded-xl font-medium hover:bg-gray-900 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm mt-3"
            >
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
              </svg>
              <span>{t.welcome.continueWithApple}</span>
            </button>
          )}

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/10"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-gray-800 text-gray-400">
                {t.common.secureLoginFirebase}
              </span>
            </div>
          </div>

          {/* Info */}
          <div className="text-center">
            <p className="text-sm text-gray-400">
              {t.common.autoRoleDetection}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <span className="px-3 py-1 bg-amber-500/20 text-amber-400 text-xs rounded-full border border-amber-500/30">
                👤 {t.common.roleUser}
              </span>
              <span className="px-3 py-1 bg-gray-500/20 text-gray-300 text-xs rounded-full border border-gray-500/30">
                🍽️ {t.common.roleRestaurant}
              </span>
              <span className="px-3 py-1 bg-gray-600/20 text-gray-400 text-xs rounded-full border border-gray-600/30">
                📍 {t.common.roleZoneManager}
              </span>
              <span className="px-3 py-1 bg-amber-600/20 text-amber-300 text-xs rounded-full border border-amber-600/30">
                👑 {t.common.roleSuperUser}
              </span>
            </div>
          </div>
        </div>
        </div>

        {/* Footer - Download Apps */}
        <div className="mt-8 space-y-4 max-w-md w-full">
          {/* User App Download */}
          <div className="bg-gradient-to-b from-gray-800/80 to-gray-900/80 rounded-2xl shadow-lg p-5 border border-white/10">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-amber-600 rounded-xl flex items-center justify-center">
                <span className="text-2xl">📱</span>
              </div>
              <div>
                <h3 className="font-bold text-white">{t.common.downloadUserApp}</h3>
                <p className="text-xs text-gray-400">{t.common.areYouRider}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => { setDialogAppType('user'); setShowAndroidDialog(true); }}
                className="flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-green-600 text-white px-4 py-3 rounded-xl font-medium hover:from-green-600 hover:to-green-700 transition-all shadow-md"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.6 3,21.09 3,20.5M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.53,12.9 20.18,13.18L17.89,14.5L15.39,12L17.89,9.5L20.16,10.81M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z"/>
                </svg>
                Android
              </button>
              <button
                onClick={() => { setDialogAppType('user'); setShowIOSDialog(true); }}
                className="flex items-center justify-center gap-2 bg-gradient-to-r from-gray-800 to-black text-white px-4 py-3 rounded-xl font-medium hover:from-gray-900 hover:to-gray-800 transition-all shadow-md"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                </svg>
                iOS
              </button>
            </div>
          </div>
          
          {/* Riders App Download */}
          <div className="bg-gradient-to-b from-gray-800/80 to-gray-900/80 rounded-2xl shadow-lg p-5 border border-amber-500/20">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-red-500 rounded-xl flex items-center justify-center">
                <span className="text-2xl">🏍️</span>
              </div>
              <div>
                <h3 className="font-bold text-white">{t.common.downloadRidersApp}</h3>
                <p className="text-xs text-amber-400">Ibiza Riders</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => { setDialogAppType('riders'); setShowAndroidDialog(true); }}
                className="flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-green-600 text-white px-4 py-3 rounded-xl font-medium hover:from-green-600 hover:to-green-700 transition-all shadow-md"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.6 3,21.09 3,20.5M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.53,12.9 20.18,13.18L17.89,14.5L15.39,12L17.89,9.5L20.16,10.81M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z"/>
                </svg>
                Android
              </button>
              <button
                onClick={() => { setDialogAppType('riders'); setShowIOSDialog(true); }}
                className="flex items-center justify-center gap-2 bg-gradient-to-r from-gray-800 to-black text-white px-4 py-3 rounded-xl font-medium hover:from-gray-900 hover:to-gray-800 transition-all shadow-md"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                </svg>
                iOS
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Android Dialog */}
      {showAndroidDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 animate-in fade-in zoom-in duration-300">
            <div className="text-center">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg className="w-10 h-10 text-green-600" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.6 3,21.09 3,20.5M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.53,12.9 20.18,13.18L17.89,14.5L15.39,12L17.89,9.5L20.16,10.81M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z"/>
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-3">
                {t.common.androidConfigInProgress} 🚧
              </h2>
              <p className="text-gray-600 mb-6 leading-relaxed">
                {t.common.androidConfigMessage}
              </p>
              <button
                onClick={() => setShowAndroidDialog(false)}
                className="w-full bg-green-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-green-700 transition-colors"
              >
                {t.common.understood}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* iOS Dialog */}
      {showIOSDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 animate-in fade-in zoom-in duration-300">
            <div className="text-center">
              <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg className="w-10 h-10 text-gray-800" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-3">
                {t.common.iosConfigRequired}
              </h2>
              <p className="text-gray-600 mb-6 leading-relaxed">
                {t.common.iosConfigMessage}
              </p>
              <button
                onClick={() => setShowIOSDialog(false)}
                className="w-full bg-black text-white px-6 py-3 rounded-lg font-medium hover:bg-gray-800 transition-colors"
              >
                {t.common.understood}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Apple Sign-In Dialog */}
      {showAppleDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <div className="text-center">
              {/* Apple Icon */}
              <div className="w-20 h-20 bg-gradient-to-br from-gray-800 to-black rounded-full flex items-center justify-center mx-auto mb-6">
                <svg className="w-10 h-10 text-white" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                </svg>
              </div>

              <h2 className="text-2xl font-bold text-gray-900 mb-3">
                {t.welcome.appleSignInTitle} 🍎
              </h2>
              
              <div className="bg-blue-50 rounded-xl p-4 mb-6">
                <p className="text-blue-800 font-medium mb-2">🚀 {t.welcome.appleSignInComingSoon}</p>
                <p className="text-blue-600 text-sm leading-relaxed">
                  {t.welcome.appleSignInMessage}
                </p>
              </div>

              <p className="text-gray-500 text-sm mb-6">
                {t.welcome.appleSignInMeanwhile}
              </p>

              <button
                onClick={() => setShowAppleDialog(false)}
                className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 text-white px-6 py-3 rounded-xl font-medium hover:from-blue-600 hover:to-indigo-700 transition-all"
              >
                {t.welcome.understood}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Info Dialog - Platform Description */}
      {showInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setShowInfo(false)}>
          <div className="bg-gradient-to-b from-gray-900 to-gray-800 rounded-3xl max-w-lg w-full shadow-2xl border border-amber-500/20 max-h-[85vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            {/* Fixed Header */}
            <div className="flex justify-between items-center p-6 border-b border-amber-500/20 bg-gray-900 flex-shrink-0">
              <div className="flex items-center gap-3">
                <img src="/icon.png" alt="Ibiza" className="w-10 h-10" />
                <div>
                  <h3 className="text-xl font-bold text-white">{t.welcome.infoTitle}</h3>
                  <p className="text-amber-400 text-xs">{(t.welcome as any).infoPlatformSubtitle || 'La tua piattaforma di servizi'}</p>
                </div>
              </div>
              <button 
                onClick={() => setShowInfo(false)}
                className="p-2 rounded-full hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {/* Platform Services List */}
              <div className="space-y-3">
                {/* Delivery */}
                <div className="flex items-start gap-4 p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-red-500 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Bike className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h4 className="text-white font-semibold mb-1">{(t.welcome as any).infoDeliveryTitle || 'Consegna a Domicilio'}</h4>
                    <p className="text-gray-400 text-sm">{(t.welcome as any).infoDeliveryDesc || 'Prodotti alimentari e ludici consegnati direttamente a casa tua dai nostri rider'}</p>
                  </div>
                </div>

                {/* Work With Us */}
                <div className="flex items-start gap-4 p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-500 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Users className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h4 className="text-white font-semibold mb-1">{(t.welcome as any).infoWorkWithUsTitle || 'Lavora con Noi'}</h4>
                    <p className="text-gray-400 text-sm">{(t.welcome as any).infoWorkWithUsDesc || 'Unisciti al nostro team come rider, partner o professionista'}</p>
                  </div>
                </div>

                {/* Professional Services */}
                <div className="flex items-start gap-4 p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-500 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Wrench className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h4 className="text-white font-semibold mb-1">{(t.welcome as any).infoServicesTitle || 'Servizi Professionali'}</h4>
                    <p className="text-gray-400 text-sm">{(t.welcome as any).infoServicesDesc || 'Servizi svolti da persone competenti e qualificate per ogni tua esigenza'}</p>
                  </div>
                </div>

                {/* Become Partner */}
                <div className="flex items-start gap-4 p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-yellow-500 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Shield className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h4 className="text-white font-semibold mb-1">{(t.welcome as any).infoPartnerTitle || 'Diventa Partner'}</h4>
                    <p className="text-gray-400 text-sm">{(t.welcome as any).infoPartnerDesc || 'Registrarsi come partner è semplice e veloce. Inizia subito!'}</p>
                  </div>
                </div>

                {/* Accommodations - Always show */}
                <div className="flex items-start gap-4 p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Building2 className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h4 className="text-white font-semibold mb-1">{(t.welcome as any).infoAccommodationsTitle || 'Alloggi per Turisti'}</h4>
                    <p className="text-gray-400 text-sm">{(t.welcome as any).infoAccommodationsDesc || 'Case vacanza e alloggi veloci per turisti in cerca di comfort'}</p>
                  </div>
                </div>

                {/* Boat and Car Rental - Only show if macroCategories.rentals is true */}
                {macroCategories.rentals && (
                  <>
                    <div className="flex items-start gap-4 p-4 bg-white/5 rounded-xl border border-white/10">
                      <div className="w-12 h-12 bg-gradient-to-br from-cyan-500 to-blue-500 rounded-xl flex items-center justify-center flex-shrink-0">
                        <Anchor className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h4 className="text-white font-semibold mb-1">{(t.welcome as any).infoBoatRentalTitle || 'Noleggio Barche'}</h4>
                        <p className="text-gray-400 text-sm">{(t.welcome as any).infoBoatRentalDesc || 'Esplora le acque cristalline di Ibiza con le nostre barche a noleggio'}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-4 p-4 bg-white/5 rounded-xl border border-white/10">
                      <div className="w-12 h-12 bg-gradient-to-br from-gray-500 to-gray-600 rounded-xl flex items-center justify-center flex-shrink-0">
                        <Car className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h4 className="text-white font-semibold mb-1">{(t.welcome as any).infoCarRentalTitle || 'Noleggio Auto'}</h4>
                        <p className="text-gray-400 text-sm">{(t.welcome as any).infoCarRentalDesc || 'Auto a noleggio per muoverti liberamente sull\'isola'}</p>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Social Links Section */}
              {Object.values(socialLinks).some(link => link && link.trim() !== '') && (
                <div className="pt-4 border-t border-white/10">
                  <h4 className="text-lg font-bold text-white mb-3">{t.welcome.infoFollowUs || 'Seguici'}</h4>
                  <div className="flex flex-wrap gap-2">
                    {socialLinks.instagram && (
                      <a href={socialLinks.instagram} target="_blank" rel="noopener noreferrer"
                        className="p-3 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 hover:scale-105 transition-transform">
                        <Instagram className="w-5 h-5 text-white" />
                      </a>
                    )}
                    {socialLinks.facebook && (
                      <a href={socialLinks.facebook} target="_blank" rel="noopener noreferrer"
                        className="p-3 rounded-xl bg-blue-600 hover:scale-105 transition-transform">
                        <Facebook className="w-5 h-5 text-white" />
                      </a>
                    )}
                    {socialLinks.tiktok && (
                      <a href={socialLinks.tiktok} target="_blank" rel="noopener noreferrer"
                        className="p-3 rounded-xl bg-black border border-white/20 hover:scale-105 transition-transform">
                        <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
                        </svg>
                      </a>
                    )}
                    {socialLinks.youtube && (
                      <a href={socialLinks.youtube} target="_blank" rel="noopener noreferrer"
                        className="p-3 rounded-xl bg-red-600 hover:scale-105 transition-transform">
                        <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                        </svg>
                      </a>
                    )}
                    {socialLinks.website && (
                      <a href={socialLinks.website} target="_blank" rel="noopener noreferrer"
                        className="p-3 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 hover:scale-105 transition-transform">
                        <Globe className="w-5 h-5 text-white" />
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* Contact info */}
              <div className="pt-4 border-t border-white/10">
                <h4 className="text-sm font-semibold text-gray-400 mb-2">{t.welcome.infoContacts || 'Contatti'}</h4>
                <p className="text-gray-500 text-sm">📧 info@ibizaatyourservice.com</p>
                <p className="text-gray-500 text-sm">📍 Ibiza, Isole Baleari, Spagna</p>
              </div>

              {/* Fixed Social Links */}
              <div className="pt-4 border-t border-white/10">
                <h4 className="text-sm font-semibold text-gray-400 mb-3">{t.welcome.infoFollowUs || 'Seguici'}</h4>
                <div className="flex gap-3 justify-center">
                  <a 
                    href="https://instagram.com/ibizaatyourservice" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="p-3 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 hover:scale-110 transition-transform"
                  >
                    <Instagram className="w-5 h-5 text-white" />
                  </a>
                  <a 
                    href="https://tiktok.com/@ibizaatyourservice" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="p-3 rounded-xl bg-black border border-white/20 hover:scale-110 transition-transform"
                  >
                    <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
                    </svg>
                  </a>
                  <a 
                    href="https://facebook.com/ibizaatyourservice" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="p-3 rounded-xl bg-blue-600 hover:scale-110 transition-transform"
                  >
                    <Facebook className="w-5 h-5 text-white" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
