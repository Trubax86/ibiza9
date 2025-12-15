import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, User, Mail, Phone, Bike, Star, Package, TrendingUp, Smartphone } from 'lucide-react';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { getApp } from 'firebase/app';
import UserHeader from '../components/UserHeader';
import StripeConnectPanel from '../components/StripeConnectPanel';

export default function RiderProfile() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState<any>(null);
  const [walletBalance, setWalletBalance] = useState(0);

  const loadWalletBalance = async () => {
    try {
      const app = getApp();
      const auth = getAuth(app);
      const db = getFirestore(app);
      const currentUser = auth.currentUser;
      if (currentUser) {
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        const data = userDoc.data();
        setWalletBalance(data?.walletBalance || data?.riderStats?.totalEarnings || 0);
      }
    } catch (error) {
      console.error('Error loading wallet:', error);
    }
  };

  useEffect(() => {
    loadData();
    loadWalletBalance();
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
          <div className="text-xl text-gray-600">Caricamento profilo...</div>
        </div>
      </div>
    );
  }

  const getInitials = () => {
    if (userData?.firstName && userData?.lastName) {
      return `${userData.firstName[0]}${userData.lastName[0]}`.toUpperCase();
    }
    return user?.email?.[0]?.toUpperCase() || 'R';
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/login')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </button>
              <div className="flex items-center gap-2">
                <img src="/icon.png" alt="Ibiza" className="w-8 h-8" />
                <h1 className="text-xl font-bold text-gray-900">Ibiza</h1>
              </div>
              <span className="text-sm text-gray-500">Profilo Rider</span>
            </div>
            <UserHeader forceLightTheme={true} />
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* App Redirect Notice */}
        <div className="bg-gradient-to-r from-green-500 to-emerald-600 rounded-lg shadow-lg p-8 mb-6 text-white">
          <div className="flex items-center gap-6">
            <Smartphone className="w-16 h-16" />
            <div className="flex-1">
              <h2 className="text-2xl font-bold mb-2">📱 Usa l'App Mobile!</h2>
              <p className="text-white/90 mb-4">
                Come Rider, dovresti utilizzare l'app mobile dedicata per gestire le consegne.
                La versione web è limitata per i rider.
              </p>
              <button
                onClick={() => alert('Scarica l\'app Ibiza Riders dal tuo store!')}
                className="bg-white text-green-600 px-6 py-3 rounded-lg font-semibold hover:bg-green-50 transition-colors">
                Scarica l'App Rider
              </button>
            </div>
          </div>
        </div>

        {/* Profile Header */}
        <div className="bg-gradient-to-r from-green-600 to-emerald-500 rounded-lg shadow-lg p-8 mb-6 text-white">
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
                  : user?.displayName || 'Rider'}
              </h2>
              <p className="text-white/80 mb-3">{user?.email}</p>
              <div className="flex items-center gap-2 bg-white/20 backdrop-blur-sm px-4 py-2 rounded-full w-fit">
                <Bike className="w-5 h-5" />
                <span className="font-semibold">Rider</span>
              </div>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <Package className="w-8 h-8 text-green-500" />
              <span className="text-2xl font-bold text-gray-900">
                {userData?.riderStats?.totalDeliveries || 0}
              </span>
            </div>
            <p className="text-sm text-gray-600">Consegne Totali</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <Star className="w-8 h-8 text-yellow-500" />
              <span className="text-2xl font-bold text-gray-900">
                {userData?.riderStats?.rating?.toFixed(1) || '5.0'}
              </span>
            </div>
            <p className="text-sm text-gray-600">Rating Medio</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <TrendingUp className="w-8 h-8 text-blue-500" />
              <span className="text-2xl font-bold text-gray-900">
                €{userData?.riderStats?.totalEarnings || '0'}
              </span>
            </div>
            <p className="text-sm text-gray-600">Guadagni Totali</p>
          </div>
        </div>

        {/* Personal Info */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">
            <User className="w-5 h-5 inline mr-2" />
            Informazioni Personali
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
              <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                {userData?.firstName || 'Non specificato'}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Cognome</label>
              <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                {userData?.lastName || 'Non specificato'}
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
                Telefono
              </label>
              <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                {userData?.phoneNumber || 'Non specificato'}
              </p>
            </div>
          </div>
        </div>

        {/* Vehicle Info */}
        {userData?.vehicleInfo && (
          <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
            <h3 className="text-lg font-bold text-gray-900 mb-4">
              <Bike className="w-5 h-5 inline mr-2" />
              Informazioni Veicolo
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tipo Veicolo</label>
                <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                  {userData.vehicleInfo.type || 'Non specificato'}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Targa</label>
                <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                  {userData.vehicleInfo.plate || 'Non specificato'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Stripe Connect Panel */}
        <StripeConnectPanel 
          userRole="rider" 
          walletBalance={walletBalance}
          onBalanceUpdate={loadWalletBalance}
        />
      </div>
    </div>
  );
}
