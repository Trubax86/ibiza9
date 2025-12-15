import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, User, Mail, Phone, Shield, Users, TrendingUp, Activity, Settings } from 'lucide-react';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDoc, collection, getDocs } from 'firebase/firestore';
import { getApp } from 'firebase/app';
import UserHeader from '../components/UserHeader';
import { useLanguage } from '../i18n/LanguageContext';

export default function SuperUserProfile() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState<any>(null);
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalRiders: 0,
    totalManagers: 0,
    totalRestaurants: 0,
    totalSuperusers: 0,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      let app;
      try {
        app = getApp();
      } catch (error) {
        const { initializeFirebase } = await import('../services/firebaseAuth');
        await initializeFirebase();
        app = getApp();
      }

      const auth = getAuth(app);
      const currentUser = auth.currentUser;

      if (!currentUser) {
        navigate('/login');
        return;
      }

      setUser(currentUser);

      const db = getFirestore(app);
      const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
      
      if (userDoc.exists()) {
        setUserData(userDoc.data());
      }

      // Carica statistiche
      const usersSnapshot = await getDocs(collection(db, 'users'));
      let users = 0, riders = 0, managers = 0, restaurants = 0, superusers = 0;

      usersSnapshot.forEach((doc) => {
        const data = doc.data();
        switch (data.role) {
          case 'user':
            users++;
            break;
          case 'rider':
            riders++;
            break;
          case 'zone_manager':
            managers++;
            break;
          case 'restaurant':
            restaurants++;
            break;
          case 'superuser':
            superusers++;
            break;
        }
      });

      setStats({
        totalUsers: users,
        totalRiders: riders,
        totalManagers: managers,
        totalRestaurants: restaurants,
        totalSuperusers: superusers,
      });

    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <div className="text-xl text-gray-600">{t.common.loading}</div>
        </div>
      </div>
    );
  }

  const getInitials = () => {
    if (userData?.firstName && userData?.lastName) {
      return `${userData.firstName[0]}${userData.lastName[0]}`.toUpperCase();
    }
    return user?.email?.[0]?.toUpperCase() || 'S';
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/superuser')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </button>
              <div className="flex items-center gap-2">
                <img src="/icon.png" alt="Ibiza" className="w-8 h-8" />
                <h1 className="text-xl font-bold text-gray-900">Ibiza</h1>
              </div>
              <span className="text-sm text-gray-500">{t.superuser.dashboard}</span>
            </div>
            <UserHeader forceLightTheme={true} />
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Profile Header */}
        <div className="bg-gradient-to-r from-purple-600 to-primary rounded-lg shadow-lg p-8 mb-6 text-white">
          <div className="flex items-center gap-6">
            <div className="w-24 h-24 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-3xl font-bold">
              {user?.photoURL ? (
                <img src={user.photoURL} alt="Profile" className="w-24 h-24 rounded-full" />
              ) : (
                getInitials()
              )}
            </div>
            <div className="flex-1">
              <h2 className="text-3xl font-bold mb-1">
                {userData?.firstName && userData?.lastName 
                  ? `${userData.firstName} ${userData.lastName}`
                  : user?.displayName || 'SuperUser'}
              </h2>
              <p className="text-white/80 mb-3">{user?.email}</p>
              <div className="flex items-center gap-2 bg-white/20 backdrop-blur-sm px-4 py-2 rounded-full w-fit">
                <Shield className="w-5 h-5" />
                <span className="font-semibold">SuperUser</span>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <Users className="w-8 h-8 text-blue-500" />
              <span className="text-2xl font-bold text-gray-900">{stats.totalUsers}</span>
            </div>
            <p className="text-sm text-gray-600">{t.superuser.users}</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <Activity className="w-8 h-8 text-green-500" />
              <span className="text-2xl font-bold text-gray-900">{stats.totalRiders}</span>
            </div>
            <p className="text-sm text-gray-600">{t.superuser.riders}</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <TrendingUp className="w-8 h-8 text-orange-500" />
              <span className="text-2xl font-bold text-gray-900">{stats.totalRestaurants}</span>
            </div>
            <p className="text-sm text-gray-600">{t.superuser.restaurants}</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <Shield className="w-8 h-8 text-blue-600" />
              <span className="text-2xl font-bold text-gray-900">{stats.totalManagers}</span>
            </div>
            <p className="text-sm text-gray-600">{t.superuser.zoneManagers}</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <Shield className="w-8 h-8 text-purple-600" />
              <span className="text-2xl font-bold text-gray-900">{stats.totalSuperusers}</span>
            </div>
            <p className="text-sm text-gray-600">{t.superuser.superusers}</p>
          </div>
        </div>

        {/* Personal Info */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">
            <User className="w-5 h-5 inline mr-2" />
            {t.profileFields.personalInfo}
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.settings.firstName}</label>
              <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                {userData?.firstName || t.profileFields.notSpecified}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.settings.lastName}</label>
              <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                {userData?.lastName || t.profileFields.notSpecified}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <Mail className="w-4 h-4 inline mr-1" />
                Email
              </label>
              <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">{user?.email}</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <Phone className="w-4 h-4 inline mr-1" />
                {t.settings.phone}
              </label>
              <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                {userData?.phoneNumber || t.profileFields.notSpecified}
              </p>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">
            <Settings className="w-5 h-5 inline mr-2" />
            {t.dashboard.quickActions}
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              onClick={() => navigate('/superuser')}
              className="flex items-center gap-3 p-4 border-2 border-gray-200 rounded-lg hover:border-primary hover:bg-primary/5 transition-all">
              <Users className="w-6 h-6 text-primary" />
              <div className="text-left">
                <p className="font-medium text-gray-900">{t.nav.dashboard}</p>
                <p className="text-sm text-gray-600">{t.superuser.managePlatform}</p>
              </div>
            </button>

            <button
              onClick={() => alert('Funzionalità in arrivo')}
              className="flex items-center gap-3 p-4 border-2 border-gray-200 rounded-lg hover:border-primary hover:bg-primary/5 transition-all">
              <Activity className="w-6 h-6 text-primary" />
              <div className="text-left">
                <p className="font-medium text-gray-900">{t.nav.analytics}</p>
                <p className="text-sm text-gray-600">{t.superuser.viewStatistics}</p>
              </div>
            </button>

            <button
              onClick={() => alert('Funzionalità in arrivo')}
              className="flex items-center gap-3 p-4 border-2 border-gray-200 rounded-lg hover:border-primary hover:bg-primary/5 transition-all">
              <Settings className="w-6 h-6 text-primary" />
              <div className="text-left">
                <p className="font-medium text-gray-900">{t.nav.settings}</p>
                <p className="text-sm text-gray-600">{t.nav.configurePlatform}</p>
              </div>
            </button>

            <button
              onClick={() => alert('Funzionalità in arrivo')}
              className="flex items-center gap-3 p-4 border-2 border-gray-200 rounded-lg hover:border-primary hover:bg-primary/5 transition-all">
              <TrendingUp className="w-6 h-6 text-primary" />
              <div className="text-left">
                <p className="font-medium text-gray-900">{t.superuser.reports}</p>
                <p className="text-sm text-gray-600">{t.superuser.generateReports}</p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
