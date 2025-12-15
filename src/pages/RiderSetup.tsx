import { useNavigate } from 'react-router-dom';
import { Smartphone, LogOut } from 'lucide-react';
import { getAuth, signOut } from 'firebase/auth';
import { getApp } from 'firebase/app';
import { useLanguage } from '../i18n/LanguageContext';

export default function RiderSetup() {
  const navigate = useNavigate();
  const { t } = useLanguage();

  const handleLogout = async () => {
    try {
      const app = getApp();
      const auth = getAuth(app);
      await signOut(auth);
      localStorage.removeItem('user');
      navigate('/login');
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-500 via-yellow-600 to-orange-700 flex items-center justify-center p-4">
      <div className="bg-white/95 backdrop-blur-sm rounded-3xl shadow-2xl max-w-lg w-full p-8 text-center">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-16 h-16 bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl flex items-center justify-center shadow-lg">
              <Smartphone className="w-8 h-8 text-white" />
            </div>
          </div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-amber-600 to-orange-600 bg-clip-text text-transparent mb-2">{t.setup.helloRider}</h2>
        </div>

        {/* Avviso App Mobile */}
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 rounded-2xl p-8 mb-6 border border-amber-100">
          <div className="w-20 h-20 bg-gradient-to-br from-amber-500 to-orange-500 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
            <Smartphone className="w-10 h-10 text-white" />
          </div>
          
          <h3 className="text-xl font-bold text-gray-900 mb-4">
            {t.setup.useMobileApp}
          </h3>
          
          <p className="text-gray-600 mb-6">
            {t.setup.riderMobileAppMessage}
          </p>

          <div className="flex flex-col gap-3">
            {/* App Store Buttons */}
            <div className="flex justify-center gap-4">
              <a 
                href="#" 
                className="flex items-center gap-2 bg-gradient-to-r from-gray-800 to-gray-900 text-white px-6 py-3 rounded-xl hover:from-gray-900 hover:to-black transition-all shadow-lg"
              >
                <span className="text-2xl">🍎</span>
                <div className="text-left">
                  <div className="text-xs">{t.setup.downloadOn}</div>
                  <div className="font-semibold">App Store</div>
                </div>
              </a>
              <a 
                href="#" 
                className="flex items-center gap-2 bg-gradient-to-r from-gray-800 to-gray-900 text-white px-6 py-3 rounded-xl hover:from-gray-900 hover:to-black transition-all shadow-lg"
              >
                <span className="text-2xl">🤖</span>
                <div className="text-left">
                  <div className="text-xs">{t.setup.availableOn}</div>
                  <div className="font-semibold">Google Play</div>
                </div>
              </a>
            </div>
          </div>
        </div>

        {/* Info */}
        <div className="bg-gradient-to-r from-gray-50 to-amber-50/50 rounded-2xl p-4 mb-6 text-left border border-gray-100">
          <h4 className="font-semibold text-gray-900 mb-2">{t.setup.whyMobileApp}</h4>
          <ul className="text-sm text-gray-600 space-y-2">
            <li className="flex items-start gap-2">
              <span className="text-amber-600">✓</span>
              {t.setup.riderBenefit1}
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-600">✓</span>
              {t.setup.riderBenefit2}
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-600">✓</span>
              {t.setup.riderBenefit3}
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-600">✓</span>
              {t.setup.riderBenefit4}
            </li>
          </ul>
        </div>

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="flex items-center justify-center gap-2 w-full py-3 text-gray-600 hover:text-gray-900 transition-colors"
        >
          <LogOut className="w-5 h-5" />
          {t.setup.logoutAndAccessFromApp}
        </button>
      </div>
    </div>
  );
}
