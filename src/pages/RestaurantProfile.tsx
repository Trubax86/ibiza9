import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Store, Mail, Phone, MapPin, Clock, Star, Package, TrendingUp, Settings, Menu as MenuIcon, Calendar } from 'lucide-react';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { getApp } from 'firebase/app';
import UserHeader from '../components/UserHeader';
import { useLanguage } from '../i18n/LanguageContext';

export default function RestaurantProfile() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState<any>(null);
  const [restaurantData, setRestaurantData] = useState<any>(null);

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
        const data = userDoc.data();
        setUserData(data);

        // Carica dati ristorante se esiste restaurantId
        if (data.restaurantId) {
          const restaurantDoc = await getDoc(doc(db, 'restaurants', data.restaurantId));
          if (restaurantDoc.exists()) {
            setRestaurantData(restaurantDoc.data());
          }
        }
      }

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
    if (restaurantData?.name) {
      return restaurantData.name.substring(0, 2).toUpperCase();
    }
    return 'R';
  };

  const getStatusBadge = () => {
    if (!restaurantData?.isApproved) {
      return <span className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm font-semibold">🟡 {t.common.pending}</span>;
    }
    if (!restaurantData?.isActive) {
      return <span className="px-3 py-1 bg-red-100 text-red-800 rounded-full text-sm font-semibold">🔴 {t.common.suspended}</span>;
    }
    return <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-semibold">🟢 {t.common.active}</span>;
  };

  const formatOpeningHours = (day: string) => {
    const hours = restaurantData?.openingHours?.[day];
    if (!hours) return t.profileFields.notSpecified;
    if (hours.closed) return t.restaurant.closed;
    return `${hours.open} - ${hours.close}`;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/restaurant')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </button>
              <div className="flex items-center gap-2">
                <img src="/icon.png" alt="Ibiza" className="w-8 h-8" />
                <h1 className="text-xl font-bold text-gray-900">Ibiza</h1>
              </div>
              <span className="text-sm text-gray-500">{t.restaurant.restaurantProfile}</span>
            </div>
            <UserHeader forceLightTheme={true} />
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Profile Header */}
        <div className="bg-gradient-to-r from-orange-600 to-red-500 rounded-lg shadow-lg p-8 mb-6 text-white">
          <div className="flex items-center gap-6">
            <div className="w-24 h-24 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-3xl font-bold">
              {restaurantData?.images?.logo ? (
                <img src={restaurantData.images.logo} alt="Logo" className="w-24 h-24 rounded-full object-cover" />
              ) : (
                getInitials()
              )}
            </div>
            <div className="flex-1">
              <h2 className="text-3xl font-bold mb-1">
                {restaurantData?.name || 'Nome Ristorante'}
              </h2>
              <p className="text-white/80 mb-3">{user?.email}</p>
              <div className="flex items-center gap-3">
                {getStatusBadge()}
                {restaurantData?.rating && (
                  <div className="flex items-center gap-1 bg-white/20 backdrop-blur-sm px-3 py-1 rounded-full">
                    <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    <span className="font-semibold">{restaurantData.rating.toFixed(1)}</span>
                    <span className="text-sm text-white/80">({restaurantData.totalReviews || 0})</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <Package className="w-8 h-8 text-blue-500" />
              <span className="text-2xl font-bold text-gray-900">
                {restaurantData?.stats?.todayOrders || 0}
              </span>
            </div>
            <p className="text-sm text-gray-600">{t.restaurant.ordersToday}</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <TrendingUp className="w-8 h-8 text-green-500" />
              <span className="text-2xl font-bold text-gray-900">
                €{restaurantData?.stats?.todayEarnings?.toFixed(2) || '0.00'}
              </span>
            </div>
            <p className="text-sm text-gray-600">{t.restaurant.earningsToday}</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <Star className="w-8 h-8 text-yellow-500" />
              <span className="text-2xl font-bold text-gray-900">
                {restaurantData?.rating?.toFixed(1) || '0.0'}
              </span>
            </div>
            <p className="text-sm text-gray-600">{t.restaurant.averageRating}</p>
          </div>
        </div>

        {/* Restaurant Info */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">
            <Store className="w-5 h-5 inline mr-2" />
            {t.restaurant.businessInfo}
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.restaurant.restaurantName}</label>
              <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                {restaurantData?.name || t.profileFields.notSpecified}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.restaurant.cuisineType}</label>
              <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                {restaurantData?.cuisineType?.join(', ') || t.profileFields.notSpecified}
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
                {restaurantData?.phone || userData?.phoneNumber || t.profileFields.notSpecified}
              </p>
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <MapPin className="w-4 h-4 inline mr-1" />
                {t.common.address}
              </label>
              <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                {restaurantData?.address ? 
                  `${restaurantData.address.street} ${restaurantData.address.streetNumber}, ${restaurantData.address.city} ${restaurantData.address.postalCode}` 
                  : t.profileFields.notSpecified}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.common.zone}</label>
              <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                {restaurantData?.zoneName || restaurantData?.zoneId || t.restaurant.notAssigned}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.restaurant.totalOrders}</label>
              <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                {restaurantData?.totalOrders || 0}
              </p>
            </div>
          </div>
        </div>

        {/* Opening Hours */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">
            <Clock className="w-5 h-5 inline mr-2" />
            {t.restaurant.businessHours}
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day) => (
              <div key={day} className="flex justify-between items-center py-2 px-4 bg-gray-50 rounded-lg">
                <span className="font-medium text-gray-700 capitalize">
                  {day === 'monday' && 'Lunedì'}
                  {day === 'tuesday' && 'Martedì'}
                  {day === 'wednesday' && 'Mercoledì'}
                  {day === 'thursday' && 'Giovedì'}
                  {day === 'friday' && 'Venerdì'}
                  {day === 'saturday' && 'Sabato'}
                  {day === 'sunday' && 'Domenica'}
                </span>
                <span className="text-gray-900">{formatOpeningHours(day)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Account Info */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">
            <Calendar className="w-5 h-5 inline mr-2" />
            {t.profileFields.personalInfo}
          </h3>
          
          <div className="space-y-3">
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">{t.profileFields.memberSince}</span>
              <span className="text-gray-900 font-medium">
                {restaurantData?.createdAt ? new Date(restaurantData.createdAt.toDate?.() || restaurantData.createdAt).toLocaleDateString('it-IT') : 'N/A'}
              </span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">{t.time.lastAccess}</span>
              <span className="text-gray-900 font-medium">
                {restaurantData?.updatedAt ? new Date(restaurantData.updatedAt.toDate?.() || restaurantData.updatedAt).toLocaleDateString('it-IT') : 'N/A'}
              </span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span className="text-gray-600">{t.superuser.status}</span>
              <span className="text-gray-900 font-medium">
                {restaurantData?.isApproved ? `✅ ${t.dialogs.approved}` : `⏳ ${t.common.pending}`}
              </span>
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
              onClick={() => navigate('/restaurant')}
              className="flex items-center gap-3 p-4 border-2 border-gray-200 rounded-lg hover:border-primary hover:bg-primary/5 transition-all">
              <MenuIcon className="w-6 h-6 text-primary" />
              <div className="text-left">
                <p className="font-medium text-gray-900">{t.restaurant.menuManagement}</p>
                <p className="text-sm text-gray-600">{t.menu.products}</p>
              </div>
            </button>

            <button
              onClick={() => navigate('/restaurant?tab=orders')}
              className="flex items-center gap-3 p-4 border-2 border-gray-200 rounded-lg hover:border-primary hover:bg-primary/5 transition-all">
              <Package className="w-6 h-6 text-primary" />
              <div className="text-left">
                <p className="font-medium text-gray-900">{t.common.orders}</p>
                <p className="text-sm text-gray-600">{t.orders.viewDetails}</p>
              </div>
            </button>

            <button
              onClick={() => navigate('/restaurant?tab=settings')}
              className="flex items-center gap-3 p-4 border-2 border-gray-200 rounded-lg hover:border-primary hover:bg-primary/5 transition-all">
              <Settings className="w-6 h-6 text-primary" />
              <div className="text-left">
                <p className="font-medium text-gray-900">{t.nav.settings}</p>
                <p className="text-sm text-gray-600">{t.restaurant.restaurantInfo}</p>
              </div>
            </button>

            <button
              onClick={() => navigate('/restaurant?tab=earnings')}
              className="flex items-center gap-3 p-4 border-2 border-gray-200 rounded-lg hover:border-primary hover:bg-primary/5 transition-all">
              <TrendingUp className="w-6 h-6 text-primary" />
              <div className="text-left">
                <p className="font-medium text-gray-900">{t.nav.earnings}</p>
                <p className="text-sm text-gray-600">{t.superuser.reports}</p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
