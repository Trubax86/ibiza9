import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, User } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export default function Login() {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Prova prima login utenti sistema (SuperUser, Zone Manager)
      let response = await fetch('http://localhost:3000/api/users/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      let data = await response.json();

      // Se fallisce, prova login ristorante
      if (!data.success) {
        response = await fetch('http://localhost:3000/api/restaurants-management/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        data = await response.json();
      }

      if (!data.success) {
        setError(t.common.invalidCredentials);
        setLoading(false);
        return;
      }

      // Salva user e token
      const user = data.data.user || data.data.restaurant;
      const role = user.role || 'restaurant';
      
      localStorage.setItem('user', JSON.stringify({ ...user, role }));
      localStorage.setItem('token', data.data.token);

      // Redirect basato sul ruolo
      if (role === 'superuser') {
        navigate('/superuser');
      } else if (role === 'zone_manager') {
        navigate('/zone-manager');
      } else if (role === 'restaurant') {
        navigate('/restaurant');
      } else if (role === 'user') {
        navigate('/app');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(t.common.connectionError);
      setLoading(false);
    }
  };

  // Quick login buttons per demo
  const quickLogin = async (email: string, password: string) => {
    setEmail(email);
    setPassword(password);
    setTimeout(() => {
      const form = document.getElementById('login-form') as HTMLFormElement;
      form?.requestSubmit();
    }, 100);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/10 to-purple-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3">
            <img src="/icon.png" alt="Ibiza" className="w-14 h-14" />
            <span className="text-5xl font-bold text-primary">Ibiza</span>
          </div>
          <p className="text-gray-600">{t.common.atYourService}</p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">{t.common.login}</h2>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {error}
            </div>
          )}

          <form id="login-form" onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t.common.email}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder="email@ibiza.app"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t.common.password}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder="••••••••"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-white py-3 rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition">
              {loading ? t.common.loggingIn : t.common.login}
            </button>
          </form>

          {/* Quick Login Demo */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <p className="text-sm text-gray-600 mb-4 text-center">{t.common.quickDemoAccess}</p>
            <div className="space-y-2">
              <button
                onClick={() => quickLogin('admin@ibiza.app', 'admin123')}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-purple-200 rounded-lg hover:bg-purple-50 transition">
                <Shield className="w-5 h-5 text-purple-600" />
                <span className="font-medium text-purple-900">SuperUser</span>
              </button>
              <button
                onClick={() => quickLogin('milano@ibiza.app', 'manager123')}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-blue-200 rounded-lg hover:bg-blue-50 transition">
                <User className="w-5 h-5 text-blue-600" />
                <span className="font-medium text-blue-900">Zone Manager (Milano)</span>
              </button>
              <button
                onClick={() => quickLogin('roma@ibiza.app', 'manager123')}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-green-200 rounded-lg hover:bg-green-50 transition">
                <User className="w-5 h-5 text-green-600" />
                <span className="font-medium text-green-900">Zone Manager (Roma)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-gray-600 text-sm mt-6">
          © 2024 Ibiza. {t.common.atYourService}
        </p>
      </div>
    </div>
  );
}
