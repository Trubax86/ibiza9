import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Wrench, Mail, Phone, MapPin, Star, Package, TrendingUp, Settings, Calendar, DollarSign, Edit2, Save, X } from 'lucide-react';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDoc, updateDoc } from 'firebase/firestore';
import { getApp } from 'firebase/app';
import UserHeader from '../components/UserHeader';
import { useLanguage } from '../i18n/LanguageContext';

export default function ServiceProviderProfile() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState<any>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    serviceName: '',
    firstName: '',
    lastName: '',
    phone: '',
    serviceDescription: '',
    hourlyRate: '',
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
      
      // Also try to get data from serviceProviders collection (may have zone info)
      let serviceProviderData: any = null;
      try {
        const spDoc = await getDoc(doc(db, 'serviceProviders', currentUser.uid));
        if (spDoc.exists()) {
          serviceProviderData = spDoc.data();
        }
      } catch (e) {
        console.log('No serviceProviders doc found');
      }
      
      if (userDoc.exists()) {
        const data = userDoc.data();
        // Merge data, preferring serviceProviders for zone info
        const mergedData: any = {
          ...data,
          zoneName: data.zoneName || serviceProviderData?.zoneName,
          zoneId: data.zoneId || serviceProviderData?.zoneId,
          customCity: data.customCity || serviceProviderData?.customCity,
        };
        setUserData(mergedData);
        setFormData({
          serviceName: mergedData.serviceName || '',
          firstName: mergedData.firstName || '',
          lastName: mergedData.lastName || '',
          phone: mergedData.phone || mergedData.phoneNumber || '',
          serviceDescription: mergedData.serviceDescription || '',
          hourlyRate: mergedData.hourlyRate?.toString() || '',
        });
      }

    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      const updateData = {
        serviceName: formData.serviceName,
        firstName: formData.firstName,
        lastName: formData.lastName,
        phone: formData.phone,
        serviceDescription: formData.serviceDescription,
        hourlyRate: formData.hourlyRate ? parseFloat(formData.hourlyRate) : null,
        updatedAt: new Date(),
      };
      
      await updateDoc(doc(db, 'users', user.uid), updateData);
      
      // Sync with public serviceProviders collection
      try {
        await updateDoc(doc(db, 'serviceProviders', user.uid), updateData);
      } catch (e) {
        console.log('serviceProviders doc sync skipped');
      }
      
      setUserData((prev: any) => ({ ...prev, ...updateData }));
      setEditing(false);
    } catch (error) {
      console.error('Error saving profile:', error);
      alert(t.errors?.somethingWentWrong || 'Error saving');
    } finally {
      setSaving(false);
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
    if (userData?.serviceName) {
      return userData.serviceName.substring(0, 2).toUpperCase();
    }
    if (userData?.firstName && userData?.lastName) {
      return `${userData.firstName[0]}${userData.lastName[0]}`.toUpperCase();
    }
    return 'SP';
  };

  const getStatusBadge = () => {
    if (!userData?.isActive) {
      return <span className="px-3 py-1 bg-red-100 text-red-800 rounded-full text-sm font-semibold">🔴 {t.common.inactive}</span>;
    }
    return <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-semibold">🟢 {t.common.active}</span>;
  };

  const getServiceTypeLabel = () => {
    if (userData?.customServiceType) return userData.customServiceType;
    
    const serviceTypes: Record<string, string> = {
      'plumber': 'Idraulico',
      'electrician': 'Elettricista',
      'cleaner': 'Pulizie',
      'gardener': 'Giardiniere',
      'painter': 'Imbianchino',
      'handyman': 'Tuttofare',
      'beauty': 'Estetista',
      'massage': 'Massaggiatore',
      'personal_trainer': 'Personal Trainer',
      'tutor': 'Insegnante',
      'photographer': 'Fotografo',
      'other': 'Altro',
    };
    
    return serviceTypes[userData?.serviceType] || userData?.serviceType || t.profileFields.notSpecified;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/service-provider')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </button>
              <div className="flex items-center gap-2">
                <img src="/icon.png" alt="Ibiza" className="w-8 h-8" />
                <h1 className="text-xl font-bold text-gray-900">Ibiza</h1>
              </div>
              <span className="text-sm text-gray-500">{t.workWithUs.serviceProvider || 'Profilo Servizio'}</span>
            </div>
            <UserHeader forceLightTheme={true} />
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Profile Header */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-500 rounded-lg shadow-lg p-8 mb-6 text-white">
          <div className="flex items-center gap-6">
            <div className="w-24 h-24 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-3xl font-bold">
              {userData?.profilePhoto ? (
                <img src={userData.profilePhoto} alt="Profile" className="w-24 h-24 rounded-full object-cover" />
              ) : (
                getInitials()
              )}
            </div>
            <div className="flex-1">
              {editing ? (
                <input
                  type="text"
                  value={formData.serviceName}
                  onChange={(e) => setFormData({ ...formData, serviceName: e.target.value })}
                  className="text-2xl font-bold mb-1 bg-white/20 backdrop-blur-sm rounded px-2 py-1 text-white placeholder-white/50 w-full"
                  placeholder="Nome Attività"
                />
              ) : (
                <h2 className="text-3xl font-bold mb-1">
                  {userData?.serviceName || `${userData?.firstName || ''} ${userData?.lastName || ''}`}
                </h2>
              )}
              <p className="text-white/80 mb-3">{user?.email}</p>
              <div className="flex items-center gap-3">
                {getStatusBadge()}
                {userData?.rating && (
                  <div className="flex items-center gap-1 bg-white/20 backdrop-blur-sm px-3 py-1 rounded-full">
                    <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    <span className="font-semibold">{userData.rating.toFixed(1)}</span>
                    <span className="text-sm text-white/80">({userData.totalReviews || 0})</span>
                  </div>
                )}
              </div>
            </div>
            {/* Edit Profile Buttons */}
            {!editing ? (
              <button
                onClick={() => setEditing(true)}
                className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-lg transition-colors text-white font-medium"
              >
                <Edit2 className="w-4 h-4" />
                {t.profile?.editProfile || 'Modifica Profilo'}
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-2 px-4 py-2 bg-green-500 hover:bg-green-600 rounded-lg transition-colors text-white font-medium disabled:opacity-50"
                >
                  {saving ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {(t.profileFields as any)?.saveProfile || 'Salva'}
                </button>
                <button
                  onClick={() => { setEditing(false); loadData(); }}
                  className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-lg transition-colors text-white font-medium"
                >
                  <X className="w-4 h-4" />
                  {(t.profileFields as any)?.cancelEdit || 'Annulla'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <Package className="w-8 h-8 text-blue-500" />
              <span className="text-2xl font-bold text-gray-900">
                {userData?.totalJobs || 0}
              </span>
            </div>
            <p className="text-sm text-gray-600">{(t.serviceProviderDashboard as any)?.completedJobs || 'Completed Jobs'}</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <TrendingUp className="w-8 h-8 text-green-500" />
              <span className="text-2xl font-bold text-gray-900">
                €{(userData?.totalEarnings || 0).toFixed(2)}
              </span>
            </div>
            <p className="text-sm text-gray-600">{t.nav.earnings || 'Guadagni Totali'}</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <Star className="w-8 h-8 text-yellow-500" />
              <span className="text-2xl font-bold text-gray-900">
                {(userData?.rating || 0).toFixed(1)}
              </span>
            </div>
            <p className="text-sm text-gray-600">{t.restaurant.averageRating || 'Valutazione Media'}</p>
          </div>
        </div>

        {/* Service Info */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">
            <Wrench className="w-5 h-5 inline mr-2" />
            {(t.serviceProviderDashboard as any)?.serviceInfo || 'Service Information'}
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{(t.serviceProviderDashboard as any)?.serviceName || 'Service Name'}</label>
              {editing ? (
                <input
                  type="text"
                  value={formData.serviceName}
                  onChange={(e) => setFormData({ ...formData, serviceName: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder={(t.serviceProviderDashboard as any)?.serviceNamePlaceholder || 'Your service name'}
                />
              ) : (
                <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                  {userData?.serviceName || t.profileFields.notSpecified}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.workWithUs.serviceType || 'Tipo Servizio'}</label>
              <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                {getServiceTypeLabel()}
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
              {editing ? (
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="+39 123 456 7890"
                />
              ) : (
                <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                  {userData?.phone || userData?.phoneNumber || t.profileFields.notSpecified}
                </p>
              )}
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <MapPin className="w-4 h-4 inline mr-1" />
                {t.common.address}
              </label>
              <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                {userData?.businessAddress || t.profileFields.notSpecified}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t.common.zone}</label>
              <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                {userData?.zoneName || userData?.customCity || userData?.zoneId || (t.serviceProviderDashboard as any)?.notAssigned || 'Not assigned'}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <DollarSign className="w-4 h-4 inline mr-1" />
                {t.workWithUs.hourlyRate || 'Tariffa Oraria'}
              </label>
              {editing ? (
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">€</span>
                  <input
                    type="number"
                    value={formData.hourlyRate}
                    onChange={(e) => setFormData({ ...formData, hourlyRate: e.target.value })}
                    className="w-full pl-8 pr-12 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="25"
                    step="0.5"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500">/h</span>
                </div>
              ) : (
                <p className="text-gray-900 px-4 py-2 bg-gray-50 rounded-lg">
                  {userData?.hourlyRate ? `€${userData.hourlyRate}/h` : t.profileFields.notSpecified}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Service Description */}
        {(userData?.serviceDescription || editing) && (
          <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
            <h3 className="text-lg font-bold text-gray-900 mb-4">
              📝 {t.workWithUs.serviceDescription || 'Descrizione Servizio'}
            </h3>
            {editing ? (
              <textarea
                value={formData.serviceDescription}
                onChange={(e) => setFormData({ ...formData, serviceDescription: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                rows={4}
                placeholder={(t.serviceProviderDashboard as any)?.descriptionPlaceholder || 'Describe your services...'}
              />
            ) : (
              <p className="text-gray-700 whitespace-pre-wrap">{userData.serviceDescription}</p>
            )}
          </div>
        )}

        {/* Account Info */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">
            <Calendar className="w-5 h-5 inline mr-2" />
            {t.profileFields.personalInfo}
          </h3>
          
          <div className="space-y-3">
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">{t.settings.firstName}</span>
              {editing ? (
                <input
                  type="text"
                  value={formData.firstName}
                  onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  className="px-3 py-1 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-right"
                  placeholder={(t.serviceProviderDashboard as any)?.firstName || 'First Name'}
                />
              ) : (
                <span className="text-gray-900 font-medium">{userData?.firstName || 'N/A'}</span>
              )}
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">{t.settings.lastName}</span>
              {editing ? (
                <input
                  type="text"
                  value={formData.lastName}
                  onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  className="px-3 py-1 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-right"
                  placeholder={(t.serviceProviderDashboard as any)?.lastName || 'Last Name'}
                />
              ) : (
                <span className="text-gray-900 font-medium">{userData?.lastName || 'N/A'}</span>
              )}
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">{(t.serviceProviderDashboard as any)?.vatNumber || 'VAT Number'}</span>
              <span className="text-gray-900 font-medium">
                {userData?.vatNumber || (userData?.isOccasional ? `⚡ ${(t.serviceProviderDashboard as any)?.occasional || 'Occasional'}` : 'N/A')}
              </span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">{t.workWithUs.acceptsCash || 'Accetta Contanti'}</span>
              <span className="text-gray-900 font-medium">
                {userData?.acceptsCash !== false ? `✅ ${t.common.yes}` : `❌ ${t.common.no}`}
              </span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span className="text-gray-600">{t.superuser.status}</span>
              <span className="text-gray-900 font-medium">
                {userData?.isActive ? `✅ ${t.common.active}` : `⏸️ ${t.common.inactive}`}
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
              onClick={() => navigate('/service-provider')}
              className="flex items-center gap-3 p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all">
              <TrendingUp className="w-6 h-6 text-blue-600" />
              <div className="text-left">
                <p className="font-medium text-gray-900">{(t.serviceProviderDashboard as any)?.dashboard || 'Dashboard Servizi'}</p>
                <p className="text-sm text-gray-600">{t.dashboard.overview || 'Panoramica'}</p>
              </div>
            </button>

            <button
              onClick={() => navigate('/service-provider?tab=listings')}
              className="flex items-center gap-3 p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all">
              <Package className="w-6 h-6 text-blue-600" />
              <div className="text-left">
                <p className="font-medium text-gray-900">{(t.serviceProviderDashboard as any)?.yourListings || 'I Miei Servizi'}</p>
                <p className="text-sm text-gray-600">{(t.serviceProviderDashboard as any)?.manageListings || 'Gestisci annunci'}</p>
              </div>
            </button>

            <button
              onClick={() => navigate('/service-provider?tab=settings')}
              className="flex items-center gap-3 p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all">
              <Settings className="w-6 h-6 text-blue-600" />
              <div className="text-left">
                <p className="font-medium text-gray-900">{t.nav.settings}</p>
                <p className="text-sm text-gray-600">{(t.serviceProviderDashboard as any)?.accountInfo || 'Impostazioni'}</p>
              </div>
            </button>

            <button
              onClick={() => navigate('/service-provider?tab=earnings')}
              className="flex items-center gap-3 p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all">
              <DollarSign className="w-6 h-6 text-blue-600" />
              <div className="text-left">
                <p className="font-medium text-gray-900">{t.nav.earnings}</p>
                <p className="text-sm text-gray-600">{(t.serviceProviderDashboard as any)?.totalEarnings || 'Guadagni'}</p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
