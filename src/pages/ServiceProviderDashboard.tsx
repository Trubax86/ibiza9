import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { 
  Wrench, DollarSign, Clock, MapPin,
  LogOut, Star, CheckCircle, X,
  Plus, Trash2, Settings, Package, Eye, User, UserX,
  TrendingUp, Store, Globe, ChevronDown, Wallet, CreditCard
} from 'lucide-react';
import { getAuth, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, updateDoc, onSnapshot, collection, addDoc, getDocs, deleteDoc, query, where, orderBy } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getFirebaseApp } from '../config/firebase';
import { useLanguage } from '../i18n/LanguageContext';
import { LanguageSettingsRow } from '../components/LanguageSelector';
import ServicePreview from '../components/ServicePreview';
import ServiceProviderNotificationsFAB from '../components/ServiceProviderNotificationsFAB';

// Lazy load della mappa per performance
const CoverageMap = lazy(() => import('../components/CoverageMap'));

interface Zone {
  id: string;
  name: string;
  city?: string;
}

interface ServiceProviderData {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  serviceName: string;
  serviceType: string;
  customServiceType?: string;
  serviceDescription?: string;
  businessAddress?: string;
  hourlyRate?: number;
  isOccasional: boolean;
  acceptsCash: boolean;
  zoneName?: string;
  zoneId?: string;
  isActive: boolean;
  rating?: number;
  totalJobs?: number;
  totalEarnings?: number;
  profilePhoto?: string;
  heroImage?: string;
  cardImage?: string;
  createdAt?: any;
  // Coverage area fields
  customCity?: string;
  customProvince?: string;
  coverageRadius?: number;
  latitude?: number;
  longitude?: number;
  // Privacy settings
  showPhone?: boolean;
  showWhatsApp?: boolean;
  showEmail?: boolean;
  instagramUrl?: string;
  facebookUrl?: string;
  showInstagram?: boolean;
  showFacebook?: boolean;
  // Stripe
  stripeAccountId?: string;
  stripeOnboardingComplete?: boolean;
}

interface ServiceListing {
  id: string;
  title: string;
  description: string;
  price: number;
  priceType: 'hourly' | 'fixed' | 'starting_from';
  category: string;
  images: string[];
  videos: string[];
  isActive: boolean;
  createdAt: any;
  views?: number;
}

export default function ServiceProviderDashboard() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [providerData, setProviderData] = useState<ServiceProviderData | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [trialDaysRemaining, setTrialDaysRemaining] = useState<number>(15);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'mypage' | 'listings' | 'requests' | 'earnings' | 'settings'>('dashboard');
  
  // Service Listings
  const [listings, setListings] = useState<ServiceListing[]>([]);
  const [showAddListing, setShowAddListing] = useState(false);
  const [editingListing, setEditingListing] = useState<ServiceListing | null>(null);
  
  // Service Requests
  const [serviceRequests, setServiceRequests] = useState<any[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [savingListing, setSavingListing] = useState(false);
  const [newListing, setNewListing] = useState({
    title: '',
    description: '',
    price: '',
    priceType: 'hourly' as 'hourly' | 'fixed' | 'starting_from',
    category: '',
    images: [] as string[],
    videos: [] as string[],
  });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  
  // Coverage area states
  const [availableZones, setAvailableZones] = useState<Zone[]>([]);
  const [showZoneDropdown, setShowZoneDropdown] = useState(false);
  const [useManualZone, setUseManualZone] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  
  // Sync activeTab with URL search params
  useEffect(() => {
    const tabFromUrl = searchParams.get('tab') as typeof activeTab;
    if (tabFromUrl && ['dashboard', 'mypage', 'listings', 'requests', 'earnings', 'settings'].includes(tabFromUrl)) {
      setActiveTab(tabFromUrl);
    }
  }, [searchParams]);

  // Listen for tab change events from FAB
  useEffect(() => {
    const handleTabChange = (event: CustomEvent) => {
      const tab = event.detail as typeof activeTab;
      if (['dashboard', 'mypage', 'listings', 'requests', 'earnings', 'settings'].includes(tab)) {
        setActiveTab(tab);
      }
    };
    
    window.addEventListener('service-provider-tab-change', handleTabChange as EventListener);
    return () => {
      window.removeEventListener('service-provider-tab-change', handleTabChange as EventListener);
    };
  }, []);

  useEffect(() => {
    const app = getFirebaseApp();
    const auth = getAuth(app);
    const db = getFirestore(app);

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (!user) {
        navigate('/auth');
        return;
      }

      const unsubscribe = onSnapshot(doc(db, 'users', user.uid), (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.role !== 'service_provider') {
            navigate('/auth');
            return;
          }
          
          // Set user profile for header menu
          setUserProfile({
            firstName: data.firstName,
            lastName: data.lastName,
            email: data.email,
            photoURL: data.profilePhoto || data.photoURL,
          });
          
          const provider: ServiceProviderData = {
            id: docSnap.id,
            email: data.email || '',
            firstName: data.firstName || '',
            lastName: data.lastName || '',
            phone: data.phone || data.phoneNumber || '',
            serviceName: data.serviceName || '',
            serviceType: data.serviceType || '',
            customServiceType: data.customServiceType,
            serviceDescription: data.serviceDescription,
            businessAddress: data.businessAddress,
            hourlyRate: data.hourlyRate,
            isOccasional: data.isOccasional || false,
            acceptsCash: data.acceptsCash !== false,
            zoneName: data.zoneName,
            zoneId: data.zoneId,
            isActive: data.isActive !== false,
            rating: data.rating || 0,
            totalJobs: data.totalJobs || 0,
            totalEarnings: data.totalEarnings || 0,
            profilePhoto: data.profilePhoto,
            heroImage: data.heroImage,
            cardImage: data.cardImage,
            createdAt: data.createdAt,
            // Coverage area fields
            customCity: data.customCity,
            customProvince: data.customProvince,
            coverageRadius: data.coverageRadius || 10,
            latitude: data.latitude,
            longitude: data.longitude,
          };
          
          // Set manual zone mode if customCity is set
          if (data.customCity) {
            setUseManualZone(true);
          }
          
          // Calculate trial days remaining (15 days from account creation)
          if (data.createdAt) {
            const createdDate = data.createdAt.toDate ? data.createdAt.toDate() : new Date(data.createdAt);
            const now = new Date();
            const trialEndDate = new Date(createdDate.getTime() + 15 * 24 * 60 * 60 * 1000);
            const daysRemaining = Math.ceil((trialEndDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
            setTrialDaysRemaining(Math.max(0, daysRemaining));
          }
          
          setProviderData(provider);
        }
        setLoading(false);
      });

      return () => unsubscribe();
    });

    return () => unsubAuth();
  }, [navigate]);

  // Load available zones
  useEffect(() => {
    const loadZones = async () => {
      try {
        const app = getFirebaseApp();
        const db = getFirestore(app);
        const zonesSnapshot = await getDocs(collection(db, 'zones'));
        const zonesData: Zone[] = [];
        zonesSnapshot.forEach((docSnap) => {
          const data = docSnap.data();
          zonesData.push({
            id: docSnap.id,
            name: data.name,
            city: data.city,
          });
        });
        setAvailableZones(zonesData);
      } catch (error) {
        console.error('Error loading zones:', error);
      }
    };
    loadZones();
  }, []);

  // Load service requests
  useEffect(() => {
    if (!providerData?.id) return;
    
    setLoadingRequests(true);
    const app = getFirebaseApp();
    const db = getFirestore(app);
    
    const q = query(
      collection(db, 'serviceRequests'),
      where('providerId', '==', providerData.id),
      orderBy('createdAt', 'desc')
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const requestsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate() || new Date(),
      }));
      setServiceRequests(requestsData);
      setLoadingRequests(false);
    }, (error) => {
      console.error('Error loading service requests:', error);
      setLoadingRequests(false);
    });
    
    return () => unsubscribe();
  }, [providerData?.id]);

  const handleLogout = async () => {
    try {
      const auth = getAuth();
      await signOut(auth);
      navigate('/auth');
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  const getServiceTypeLabel = (type: string) => {
    // Use translation keys when available
    const serviceKey = `service${type.charAt(0).toUpperCase() + type.slice(1)}` as keyof typeof t.workWithUs;
    if (t.workWithUs[serviceKey]) {
      return t.workWithUs[serviceKey] as string;
    }
    const types: Record<string, string> = {
      plumber: t.workWithUs.servicePlumber || 'Idraulico',
      electrician: t.workWithUs.serviceElectrician || 'Elettricista',
      cleaner: t.workWithUs.serviceCleaner || 'Pulizie',
      gardener: t.workWithUs.serviceGardener || 'Giardinaggio',
      painter: t.workWithUs.servicePainter || 'Imbianchino',
      other: t.workWithUs.serviceOther || 'Altro',
    };
    return types[type] || type;
  };

  // Load service listings
  const loadListings = async () => {
    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      
      if (!auth.currentUser) return;
      
      const listingsQuery = query(
        collection(db, 'serviceListings'),
        where('providerId', '==', auth.currentUser.uid),
        orderBy('createdAt', 'desc')
      );
      
      const snapshot = await getDocs(listingsQuery);
      const listingsData: ServiceListing[] = [];
      snapshot.forEach((docSnap) => {
        listingsData.push({
          id: docSnap.id,
          ...docSnap.data(),
        } as ServiceListing);
      });
      
      setListings(listingsData);
    } catch (error) {
      console.error('Error loading listings:', error);
    }
  };

  // Add new service listing
  const handleAddListing = async () => {
    if (!newListing.title || !newListing.price) {
      alert((t.serviceProviderDashboard as any)?.fillRequiredFields || 'Please fill all required fields');
      return;
    }

    setSavingListing(true);
    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);
      const auth = getAuth(app);

      if (!auth.currentUser) return;

      await addDoc(collection(db, 'serviceListings'), {
        providerId: auth.currentUser.uid,
        providerName: providerData?.serviceName || '',
        providerEmail: providerData?.email || '',
        title: newListing.title,
        description: newListing.description,
        price: parseFloat(newListing.price),
        priceType: newListing.priceType,
        category: providerData?.serviceType || newListing.category,
        images: newListing.images,
        videos: newListing.videos,
        isActive: true,
        createdAt: new Date(),
        zoneName: providerData?.zoneName || '',
        zoneId: providerData?.zoneId || '',
      });

      setShowAddListing(false);
      setNewListing({
        title: '',
        description: '',
        price: '',
        priceType: 'hourly',
        category: '',
        images: [],
        videos: [],
      });
      loadListings();
    } catch (error) {
      console.error('Error adding listing:', error);
      alert(t.common.error || 'Errore durante il salvataggio');
    } finally {
      setSavingListing(false);
    }
  };

  // Delete listing
  const handleDeleteListing = async (listingId: string) => {
    if (!confirm(t.common.confirmDelete || 'Sei sicuro di voler eliminare questo annuncio?')) return;

    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);
      await deleteDoc(doc(db, 'serviceListings', listingId));
      loadListings();
    } catch (error) {
      console.error('Error deleting listing:', error);
    }
  };

  // Upload listing image (max 3)
  const handleListingImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (newListing.images.length >= 3) {
      alert('Puoi caricare massimo 3 foto');
      return;
    }

    setUploadingImage(true);
    try {
      const app = getFirebaseApp();
      const storage = getStorage(app);
      const auth = getAuth(app);

      if (!auth.currentUser) return;

      const storageRef = ref(storage, `serviceListings/${auth.currentUser.uid}/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);

      setNewListing(prev => ({
        ...prev,
        images: [...prev.images, downloadURL],
      }));
    } catch (error) {
      console.error('Error uploading image:', error);
    } finally {
      setUploadingImage(false);
    }
  };

  // Upload listing video (max 3, max 2 min each)
  const handleListingVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (newListing.videos.length >= 3) {
      alert('Puoi caricare massimo 3 video');
      return;
    }

    // Check video duration (max 2 minutes = 120 seconds)
    const video = document.createElement('video');
    video.preload = 'metadata';
    
    const checkDuration = new Promise<boolean>((resolve) => {
      video.onloadedmetadata = () => {
        window.URL.revokeObjectURL(video.src);
        if (video.duration > 120) {
          alert('Il video deve essere massimo 2 minuti');
          resolve(false);
        } else {
          resolve(true);
        }
      };
      video.onerror = () => resolve(false);
    });
    
    video.src = URL.createObjectURL(file);
    
    const isValid = await checkDuration;
    if (!isValid) return;

    // Check file size (max 100MB)
    if (file.size > 100 * 1024 * 1024) {
      alert('Il video deve essere massimo 100MB');
      return;
    }

    setUploadingVideo(true);
    try {
      const app = getFirebaseApp();
      const storage = getStorage(app);
      const auth = getAuth(app);

      if (!auth.currentUser) return;

      const storageRef = ref(storage, `serviceListings/${auth.currentUser.uid}/videos/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);

      setNewListing(prev => ({
        ...prev,
        videos: [...prev.videos, downloadURL],
      }));
    } catch (error) {
      console.error('Error uploading video:', error);
      alert('Errore durante il caricamento del video');
    } finally {
      setUploadingVideo(false);
    }
  };

  // Load listings on mount
  useEffect(() => {
    if (providerData) {
      loadListings();
    }
  }, [providerData]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Caricamento...</p>
        </div>
      </div>
    );
  }

  if (!providerData) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Dati non trovati</p>
          <button onClick={() => navigate('/auth')} className="mt-4 text-blue-600 hover:underline">
            Torna al login
          </button>
        </div>
      </div>
    );
  }

  // Toggle service active status
  const handleToggleActive = async () => {
    if (!providerData) return;
    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      const newState = !providerData.isActive;
      const userId = auth.currentUser?.uid || '';
      
      // Aggiorna sia users che serviceProviders
      await updateDoc(doc(db, 'users', userId), {
        isActive: newState,
        updatedAt: new Date(),
      });
      
      // Sincronizza con collection pubblica serviceProviders
      try {
        await updateDoc(doc(db, 'serviceProviders', userId), {
          isActive: newState,
          updatedAt: new Date(),
        });
      } catch (e) {
        // Se il documento non esiste in serviceProviders, crealo
        const { setDoc } = await import('firebase/firestore');
        await setDoc(doc(db, 'serviceProviders', userId), {
          serviceName: providerData.serviceName || '',
          serviceType: providerData.serviceType || '',
          customServiceType: providerData.customServiceType || '',
          serviceDescription: providerData.serviceDescription || '',
          hourlyRate: providerData.hourlyRate || null,
          businessAddress: providerData.businessAddress || '',
          email: providerData.email || '',
          firstName: providerData.firstName || '',
          lastName: providerData.lastName || '',
          phone: providerData.phone || '',
          zoneName: providerData.zoneName || '',
          zoneId: providerData.zoneId || '',
          profilePhoto: providerData.profilePhoto || '',
          cardImage: providerData.cardImage || '',
          heroImage: providerData.heroImage || '',
          isActive: newState,
          isApproved: true,
          rating: providerData.rating || 0,
          totalJobs: providerData.totalJobs || 0,
          totalEarnings: providerData.totalEarnings || 0,
          acceptsCash: providerData.acceptsCash !== false,
          isOccasional: providerData.isOccasional || false,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
    } catch (e) {
      console.error('Error toggling status:', e);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header - Service Provider Dashboard */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            {/* Left: Logo and Service Name */}
            <div className="flex items-center space-x-3">
              {providerData.profilePhoto ? (
                <img src={providerData.profilePhoto} alt={providerData.serviceName} className="w-12 h-12 rounded-full object-cover border-2 border-blue-200" />
              ) : (
                <img src="/icon.png" alt="Ibiza" className="w-12 h-12 rounded-full object-cover" />
              )}
              <div>
                <h1 className="text-xl font-bold text-gray-900">{providerData.serviceName || 'Il Mio Servizio'}</h1>
                <div className="flex items-center space-x-2 text-sm text-gray-500">
                  <span>⭐ {(providerData.rating || 0).toFixed(1)}</span>
                  <span>•</span>
                  <span>{providerData.totalJobs || 0} {(t.serviceProviderDashboard as any)?.jobs || 'jobs'}</span>
                </div>
              </div>
            </div>
            
            {/* Right: Status Toggle + Profile Menu */}
            <div className="flex items-center space-x-4">
              {/* Status Toggle */}
              <button 
                onClick={handleToggleActive}
                className={`flex items-center space-x-2 px-4 py-2 rounded-full transition-colors ${
                  providerData.isActive 
                    ? 'bg-green-100 text-green-700 hover:bg-green-200' 
                    : 'bg-red-100 text-red-700 hover:bg-red-200'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${providerData.isActive ? 'bg-green-500' : 'bg-red-500'}`} />
                <span className="font-medium">{providerData.isActive ? t.common.active : t.common.inactive}</span>
              </button>

              {/* Profile Menu */}
              <div className="relative">
                <button 
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className="flex items-center space-x-2 p-2 rounded-full hover:bg-gray-100"
                >
                  {userProfile?.photoURL ? (
                    <img src={userProfile.photoURL} alt="Profile" className="w-10 h-10 rounded-full object-cover" />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold">
                      {userProfile?.firstName?.[0] || 'U'}
                    </div>
                  )}
                </button>

                {showProfileMenu && (
                  <>
                    {/* Overlay per chiudere il menu */}
                    <div 
                      className="fixed inset-0 z-40" 
                      onClick={() => setShowProfileMenu(false)}
                    />
                    <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-50">
                      <div className="px-4 py-3 border-b border-gray-100">
                        <p className="font-medium text-gray-900">
                          {userProfile?.firstName} {userProfile?.lastName}
                        </p>
                        <p className="text-sm text-gray-500">{userProfile?.email}</p>
                      </div>
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          navigate('/profile');
                        }}
                        className="w-full flex items-center space-x-3 px-4 py-3 hover:bg-gray-50 text-left"
                      >
                        <User className="w-5 h-5 text-gray-500" />
                        <span className="text-gray-900">{t.restaurant.personalProfile || 'Profilo Personale'}</span>
                      </button>
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          setActiveTab('requests');
                        }}
                        className="w-full flex items-center space-x-3 px-4 py-3 hover:bg-gray-50 text-left"
                      >
                        <Package className="w-5 h-5 text-gray-500" />
                        <span className="text-gray-900">{t.restaurant.orderHistory || 'Storico Richieste'}</span>
                      </button>
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          setActiveTab('settings');
                        }}
                        className="w-full flex items-center space-x-3 px-4 py-3 hover:bg-gray-50 text-left"
                      >
                        <Settings className="w-5 h-5 text-gray-500" />
                        <span className="text-gray-900">{t.restaurant.businessSettings || 'Impostazioni Attività'}</span>
                      </button>
                      <hr className="my-2" />
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          handleLogout();
                        }}
                        className="w-full flex items-center space-x-3 px-4 py-3 hover:bg-gray-50 text-left text-blue-600"
                      >
                        <LogOut className="w-5 h-5" />
                        <span>{t.restaurant.disconnect || 'Disconnetti'}</span>
                      </button>
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          if (confirm(t.restaurant.confirmDeleteAccount || 'Sei sicuro di voler eliminare il tuo account?')) {
                            // TODO: Implementare eliminazione account
                          }
                        }}
                        className="w-full flex items-center space-x-3 px-4 py-3 hover:bg-gray-50 text-left text-red-600"
                      >
                        <UserX className="w-5 h-5" />
                        <span>{t.restaurant.removeAccount || 'Elimina Account'}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Tabs - Below header, not inside */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8 overflow-x-auto">
            {[
              { id: 'dashboard', label: `📊 ${(t.serviceProviderDashboard as any)?.dashboard || 'Dashboard Servizi'}`, icon: TrendingUp },
              { id: 'mypage', label: `🏪 ${(t.serviceProviderDashboard as any)?.myPage || 'La Mia Pagina'}`, icon: Store },
              { id: 'listings', label: `📋 ${t.superuser.services || 'Servizi'}`, icon: Package },
              { id: 'requests', label: `📋 ${(t.serviceProviderDashboard as any)?.serviceRequests || 'Richieste'}`, icon: Package },
              { id: 'earnings', label: `💰 ${t.nav.earnings || 'Guadagni'}`, icon: DollarSign },
              { id: 'settings', label: `⚙️ ${t.nav.settings}`, icon: Settings },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Dashboard Tab */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Trial Banner */}
            <div
              onClick={() => navigate('/subscription')}
              className={`mb-6 rounded-xl p-4 border cursor-pointer hover:shadow-md transition-shadow ${
                trialDaysRemaining <= 3
                  ? 'bg-gradient-to-r from-red-100 to-orange-100 border-red-200'
                  : 'bg-gradient-to-r from-purple-100 to-pink-100 border-purple-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                    trialDaysRemaining <= 3 ? 'bg-red-500' : 'bg-purple-500'
                  }`}>
                    <span className="text-white text-lg">
                      {trialDaysRemaining <= 3 ? '⚠️' : '🎁'}
                    </span>
                  </div>
                  <div>
                    <p className={`font-semibold ${
                      trialDaysRemaining <= 3 ? 'text-red-800' : 'text-purple-800'
                    }`}>
                      {t.workWithUs.subscriptionTrial || 'Periodo di Prova'}
                    </p>
                    <p className={`text-sm ${
                      trialDaysRemaining <= 3 ? 'text-red-600' : 'text-purple-600'
                    }`}>
                      {trialDaysRemaining <= 3 
                        ? (t.workWithUs.subscribeNow || 'Abbonati ora per continuare')
                        : (t.workWithUs.manageSubscription || 'Gestisci abbonamento')}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`text-2xl font-bold ${
                    trialDaysRemaining <= 3 ? 'text-red-800' : 'text-purple-800'
                  }`}>
                    {trialDaysRemaining}
                  </p>
                  <p className={`text-xs ${
                    trialDaysRemaining <= 3 ? 'text-red-600' : 'text-purple-600'
                  }`}>
                    {t.workWithUs.daysRemaining || 'giorni rimasti'}
                  </p>
                </div>
              </div>
            </div>

            {/* Status Banner */}
            <div className={`rounded-xl p-4 ${providerData.isActive ? 'bg-green-50 border border-green-200' : 'bg-yellow-50 border border-yellow-200'}`}>
              <div className="flex items-center gap-3">
                <div className={`w-3 h-3 rounded-full ${providerData.isActive ? 'bg-green-500' : 'bg-yellow-500'}`} />
                <span className={`font-medium ${providerData.isActive ? 'text-green-700' : 'text-yellow-700'}`}>
                  {providerData.isActive ? ((t.serviceProviderDashboard as any)?.youAreActive || 'You are active and visible to customers') : ((t.serviceProviderDashboard as any)?.youArePaused || 'You are paused - you will not receive requests')}
                </span>
              </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl shadow-sm p-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                    <CheckCircle className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-gray-900">{providerData.totalJobs || 0}</p>
                    <p className="text-sm text-gray-500">{(t.serviceProviderDashboard as any)?.completedJobs || 'Completed jobs'}</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm p-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                    <DollarSign className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-gray-900">€{(providerData.totalEarnings || 0).toFixed(2)}</p>
                    <p className="text-sm text-gray-500">{(t.serviceProviderDashboard as any)?.totalEarnings || 'Total earnings'}</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm p-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-yellow-100 rounded-xl flex items-center justify-center">
                    <Star className="w-6 h-6 text-yellow-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-gray-900">{(providerData.rating || 0).toFixed(1)}</p>
                    <p className="text-sm text-gray-500">{(t.serviceProviderDashboard as any)?.averageRating || 'Average rating'}</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm p-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                    <Clock className="w-6 h-6 text-purple-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-gray-900">€{providerData.hourlyRate || '-'}/h</p>
                    <p className="text-sm text-gray-500">{(t.serviceProviderDashboard as any)?.hourlyRate || 'Hourly rate'}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Info */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4">{(t.serviceProviderDashboard as any)?.serviceInfo || 'Service Information'}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center gap-3 text-gray-600">
                  <Wrench className="w-5 h-5 text-gray-400" />
                  <span>{getServiceTypeLabel(providerData.serviceType)}</span>
                  {providerData.isOccasional && (
                    <span className="px-2 py-1 text-xs bg-amber-100 text-amber-700 rounded-full">{(t.serviceProviderDashboard as any)?.occasional || 'Occasional'}</span>
                  )}
                </div>
                {providerData.businessAddress && (
                  <div className="flex items-center gap-3 text-gray-600">
                    <MapPin className="w-5 h-5 text-gray-400" />
                    <span>{providerData.businessAddress}</span>
                  </div>
                )}
                {providerData.zoneName && (
                  <div className="flex items-center gap-3 text-gray-600">
                    <MapPin className="w-5 h-5 text-gray-400" />
                    <span>Zona: {providerData.zoneName}</span>
                  </div>
                )}
                <div className="flex items-center gap-3 text-gray-600">
                  <DollarSign className="w-5 h-5 text-gray-400" />
                  <span>{providerData.acceptsCash ? ((t.serviceProviderDashboard as any)?.acceptsCash || 'Accepts cash') : ((t.serviceProviderDashboard as any)?.digitalPaymentsOnly || 'Digital payments only')}</span>
                </div>
              </div>
              {providerData.serviceDescription && (
                <div className="mt-4 pt-4 border-t">
                  <p className="text-gray-600">{providerData.serviceDescription}</p>
                </div>
              )}
            </div>

            {/* Coverage Map */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <Globe className="w-5 h-5 text-blue-600" />
                  {(t.serviceProviderDashboard as any)?.coverageArea || 'Coverage Area'}
                </h2>
                <div className="text-sm text-gray-500">
                  {(t.serviceProviderDashboard as any)?.coverageRadius || 'Radius'}: {providerData.coverageRadius || 10} km
                </div>
              </div>

              {/* Mappa con cerchio di copertura */}
              <div className="relative rounded-lg overflow-hidden border border-gray-200" style={{ height: '350px' }}>
                {(providerData.zoneName || providerData.customCity) ? (
                  <Suspense fallback={
                    <div className="h-full flex items-center justify-center bg-gray-100">
                      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
                    </div>
                  }>
                    <CoverageMap
                      city={providerData.customCity}
                      province={providerData.customProvince}
                      zoneName={providerData.zoneName}
                      radiusKm={providerData.coverageRadius || 10}
                      restaurantName={providerData.serviceName}
                      isServiceProvider={true}
                    />
                  </Suspense>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
                    <div className="text-center">
                      <Globe className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                      <p className="text-gray-500">{(t.serviceProviderDashboard as any)?.configureZone || 'Configure your coverage zone'}</p>
                      <button
                        onClick={() => setActiveTab('settings')}
                        className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                      >
                        {(t.serviceProviderDashboard as any)?.goToSettings || 'Go to Settings'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Legenda */}
              {(providerData.zoneName || providerData.customCity) && (
                <div className="mt-3 flex items-center gap-4 text-sm text-gray-600">
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full border-2 border-blue-500 bg-blue-500/20"></div>
                    <span>{(t.serviceProviderDashboard as any)?.coverageArea || 'Coverage area'} ({providerData.coverageRadius || 10} km)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-blue-500 rounded-sm"></div>
                    <span>{(t.serviceProviderDashboard as any)?.yourPosition || 'Your position'}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Coming Soon */}
            <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-xl p-6 text-white">
              <h3 className="text-xl font-bold mb-2">🚀 {(t.serviceProviderDashboard as any)?.comingSoon || 'Coming Soon'}</h3>
              <p className="opacity-90">
                {(t.serviceProviderDashboard as any)?.comingSoonMessage || 'You will receive work requests directly here. You can accept, manage and complete jobs from your dashboard.'}
              </p>
            </div>
          </div>
        )}

        {/* My Page Tab - Service Preview */}
        {activeTab === 'mypage' && providerData && (
          <ServicePreview
            service={{
              id: providerData.id,
              name: providerData.serviceName,
              description: providerData.serviceDescription || '',
              serviceType: providerData.serviceType,
              rating: providerData.rating || 0,
              totalJobs: providerData.totalJobs || 0,
              hourlyRate: providerData.hourlyRate,
              heroImage: providerData.heroImage,
              cardImage: providerData.cardImage || providerData.profilePhoto,
              profilePhoto: providerData.profilePhoto,
              zoneName: providerData.zoneName,
            }}
            onUpdate={() => {
              // Update will be handled by Firestore listener
            }}
          />
        )}

        {/* Listings Tab - Service Announcements */}
        {activeTab === 'listings' && (
          <div className="space-y-6">
            {/* Header with Add Button */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">📢 {(t.serviceProviderDashboard as any)?.servicesTab || 'Services'}</h2>
                <p className="text-gray-600">{(t.serviceProviderDashboard as any)?.manageServices || 'Manage your services and listings'}</p>
              </div>
              <button
                onClick={() => setShowAddListing(true)}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <Plus className="w-5 h-5" />
                {(t.serviceProviderDashboard as any)?.addService || 'Add Service'}
              </button>
            </div>

            {/* Listings Grid */}
            {listings.length === 0 ? (
              <div className="bg-white rounded-xl shadow-sm p-12 text-center">
                <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">{(t.serviceProviderDashboard as any)?.noListings || 'No listings'}</h3>
                <p className="text-gray-500 mb-6">{(t.serviceProviderDashboard as any)?.createFirstListing || 'Create your first listing to be visible to customers'}</p>
                <button
                  onClick={() => setShowAddListing(true)}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  <Plus className="w-5 h-5" />
                  {(t.serviceProviderDashboard as any)?.createListing || 'Create Listing'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {listings.map((listing) => (
                  <div key={listing.id} className="bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                    {/* Image */}
                    {listing.images && listing.images.length > 0 ? (
                      <img 
                        src={listing.images[0]} 
                        alt={listing.title}
                        className="w-full h-48 object-cover"
                      />
                    ) : (
                      <div className="w-full h-48 bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center">
                        <Wrench className="w-16 h-16 text-blue-300" />
                      </div>
                    )}
                    
                    {/* Content */}
                    <div className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-bold text-gray-900">{listing.title}</h3>
                        <span className={`px-2 py-1 text-xs rounded-full ${
                          listing.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                        }`}>
                          {listing.isActive ? t.common.active : t.common.inactive}
                        </span>
                      </div>
                      
                      <p className="text-gray-600 text-sm mb-3 line-clamp-2">{listing.description}</p>
                      
                      <div className="flex items-center justify-between">
                        <div className="text-blue-600 font-bold">
                          €{listing.price}
                          <span className="text-sm font-normal text-gray-500">
                            /{listing.priceType === 'hourly' ? 'h' : listing.priceType === 'fixed' ? '' : '+'}
                          </span>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          {listing.views !== undefined && (
                            <span className="flex items-center gap-1 text-xs text-gray-500">
                              <Eye className="w-3 h-3" />
                              {listing.views}
                            </span>
                          )}
                          <button
                            onClick={() => setEditingListing(listing)}
                            className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg"
                            title={(t.serviceProviderDashboard as any)?.editService || 'Edit'}
                          >
                            <Settings className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteListing(listing.id)}
                            className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                            title={(t.serviceProviderDashboard as any)?.removeService || 'Remove'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">⚙️ {t.nav.settings}</h2>
            
            {/* Language Settings */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">{t.settings.language}</h3>
              <LanguageSettingsRow onClick={() => {}} />
            </div>
            
            {/* Account Info */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">{t.settings.appSettings || 'Informazioni Account'}</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between py-3 border-b">
                  <span className="text-gray-600">Email</span>
                  <span className="font-medium text-gray-900">{providerData.email}</span>
                </div>
                <div className="flex items-center justify-between py-3 border-b">
                  <span className="text-gray-600">{t.profileFields.competenceZone}</span>
                  <span className="font-medium text-gray-900">{providerData.zoneName || '-'}</span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-gray-600">{t.superuser.status}</span>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                    providerData.isActive ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                  }`}>
                    {providerData.isActive ? t.common.active : t.common.inactive}
                  </span>
                </div>
              </div>
            </div>
            
            {/* Coverage Zone */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Globe className="w-5 h-5 text-blue-600" />
                {t.restaurant.coverageZone || 'Zona di Copertura'}
              </h3>
              
              {/* Toggle zona predefinita/manuale */}
              <div className="flex items-center gap-4 mb-4">
                <button
                  type="button"
                  onClick={() => setUseManualZone(false)}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    !useManualZone ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {t.restaurant.predefinedZone || 'Zona Predefinita'}
                </button>
                <button
                  type="button"
                  onClick={() => setUseManualZone(true)}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    useManualZone ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {t.restaurant.manualZone || 'Zona Manuale'}
                </button>
              </div>

              {!useManualZone ? (
                <>
                  <p className="text-sm text-gray-500 mb-4">
                    {t.restaurant.selectZone || 'Seleziona una zona predefinita'}
                  </p>
                  <div className="relative mb-4">
                    <button
                      type="button"
                      onClick={() => setShowZoneDropdown(!showZoneDropdown)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white text-left flex items-center justify-between"
                    >
                      <span className={providerData.zoneName ? 'text-gray-900' : 'text-gray-500'}>
                        {providerData.zoneName || t.restaurant.selectZone || 'Seleziona zona'}
                      </span>
                      <ChevronDown className="w-5 h-5 text-gray-500" />
                    </button>
                    
                    {showZoneDropdown && (
                      <div className="absolute z-50 mt-1 w-full bg-white border border-gray-300 rounded-lg shadow-xl max-h-60 overflow-y-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setProviderData({ ...providerData, zoneId: '', zoneName: '' });
                            setShowZoneDropdown(false);
                          }}
                          className="w-full px-4 py-3 text-left hover:bg-gray-50 text-gray-500"
                        >
                          {(t.serviceProviderDashboard as any)?.noZone || 'No zone'}
                        </button>
                        {availableZones.map((zone) => (
                          <button
                            key={zone.id}
                            type="button"
                            onClick={() => {
                              setProviderData({ ...providerData, zoneId: zone.id, zoneName: zone.name, customCity: undefined, customProvince: undefined });
                              setShowZoneDropdown(false);
                            }}
                            className="w-full px-4 py-3 text-left hover:bg-blue-50 flex items-center justify-between"
                          >
                            <span className="font-medium text-gray-900">{zone.name}</span>
                            {zone.city && <span className="text-sm text-gray-500">{zone.city}</span>}
                          </button>
                        ))}
                        {availableZones.length === 0 && (
                          <div className="px-4 py-3 text-gray-500 text-center">
                            {(t.serviceProviderDashboard as any)?.noZoneAvailable || 'No zone available'}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-gray-500 mb-4">
                    {t.restaurant.customAddress || 'Inserisci manualmente la tua area di copertura'}
                  </p>
                  <div className="space-y-4 mb-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          {t.restaurant.city || 'Città'} *
                        </label>
                        <input
                          type="text"
                          value={providerData.customCity || ''}
                          onChange={(e) => setProviderData({ ...providerData, customCity: e.target.value, zoneId: '', zoneName: '' })}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white text-gray-900"
                          placeholder="Es: Roma, Milano..."
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          {t.restaurant.province || 'Provincia'} *
                        </label>
                        <input
                          type="text"
                          value={providerData.customProvince || ''}
                          onChange={(e) => setProviderData({ ...providerData, customProvince: e.target.value })}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white text-gray-900"
                          placeholder="Es: RM, MI..."
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t.restaurant.deliveryRadius || 'Raggio di Copertura'} (km)
                </label>
                <input
                  type="number"
                  value={providerData.coverageRadius || 10}
                  onChange={(e) => setProviderData({ ...providerData, coverageRadius: parseInt(e.target.value) || 10 })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white text-gray-900"
                  min={1}
                  max={100}
                />
                <p className="text-xs text-gray-500 mt-1">{(t.serviceProviderDashboard as any)?.deliveryRadiusHint || 'Indicate the maximum radius in km within which you offer your services'}</p>
              </div>

              {/* Save Coverage Button */}
              <button
                onClick={async () => {
                  if (!providerData.id) return;
                  setSavingSettings(true);
                  try {
                    const app = getFirebaseApp();
                    const db = getFirestore(app);
                    const updateData = {
                      zoneId: providerData.zoneId || null,
                      zoneName: providerData.zoneName || null,
                      customCity: providerData.customCity || null,
                      customProvince: providerData.customProvince || null,
                      coverageRadius: providerData.coverageRadius || 10,
                      updatedAt: new Date(),
                    };
                    await updateDoc(doc(db, 'users', providerData.id), updateData);
                    // Sync with public serviceProviders collection
                    try {
                      await updateDoc(doc(db, 'serviceProviders', providerData.id), updateData);
                    } catch (e) {
                      console.log('serviceProviders doc sync skipped');
                    }
                    alert((t.serviceProviderDashboard as any)?.settingsSaved || 'Settings saved!');
                  } catch (error) {
                    console.error('Error saving settings:', error);
                    alert((t.serviceProviderDashboard as any)?.errorSavingSettings || 'Error saving settings');
                  } finally {
                    setSavingSettings(false);
                  }
                }}
                disabled={savingSettings}
                className="w-full bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 font-medium disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {savingSettings ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  `💾 ${(t.serviceProviderDashboard as any)?.saveCoverageSettings || 'Save Coverage Settings'}`
                )}
              </button>
            </div>
            
            {/* Privacy & Contact Settings */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <User className="w-5 h-5 text-blue-600" />
                {(t.serviceProviderDashboard as any)?.privacyContactSettings || 'Privacy & Contact Settings'}
              </h3>
              <p className="text-sm text-gray-500 mb-4">
                {(t.serviceProviderDashboard as any)?.privacyContactDesc || 'Choose which contact information to show to customers on your public page.'}
              </p>
              
              <div className="space-y-4">
                {/* Phone */}
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <span className="text-xl">📞</span>
                    <div>
                      <p className="font-medium text-gray-900">{(t.serviceProviderDashboard as any)?.showPhone || 'Show Phone'}</p>
                      <p className="text-xs text-gray-500">{(t.serviceProviderDashboard as any)?.showPhoneDesc || 'Customers will be able to call you'}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setProviderData(prev => prev ? { ...prev, showPhone: !prev.showPhone } : null)}
                    className={`w-12 h-6 rounded-full transition-colors ${providerData?.showPhone !== false ? 'bg-blue-600' : 'bg-gray-300'}`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full shadow transform transition-transform ${providerData?.showPhone !== false ? 'translate-x-6' : 'translate-x-0.5'}`} />
                  </button>
                </div>
                
                {/* WhatsApp */}
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <span className="text-xl">💬</span>
                    <div>
                      <p className="font-medium text-gray-900">{(t.serviceProviderDashboard as any)?.showWhatsApp || 'Show WhatsApp'}</p>
                      <p className="text-xs text-gray-500">{(t.serviceProviderDashboard as any)?.showWhatsAppDesc || 'Customers will be able to contact you on WhatsApp'}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setProviderData(prev => prev ? { ...prev, showWhatsApp: !prev.showWhatsApp } : null)}
                    className={`w-12 h-6 rounded-full transition-colors ${providerData?.showWhatsApp !== false ? 'bg-green-600' : 'bg-gray-300'}`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full shadow transform transition-transform ${providerData?.showWhatsApp !== false ? 'translate-x-6' : 'translate-x-0.5'}`} />
                  </button>
                </div>
                
                {/* Email */}
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <span className="text-xl">📧</span>
                    <div>
                      <p className="font-medium text-gray-900">{(t.serviceProviderDashboard as any)?.showEmail || 'Show Email'}</p>
                      <p className="text-xs text-gray-500">{(t.serviceProviderDashboard as any)?.showEmailDesc || 'Customers will be able to send you emails'}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setProviderData(prev => prev ? { ...prev, showEmail: !prev.showEmail } : null)}
                    className={`w-12 h-6 rounded-full transition-colors ${providerData?.showEmail !== false ? 'bg-blue-600' : 'bg-gray-300'}`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full shadow transform transition-transform ${providerData?.showEmail !== false ? 'translate-x-6' : 'translate-x-0.5'}`} />
                  </button>
                </div>
                
                {/* Instagram */}
                <div className="p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">📸</span>
                      <div>
                        <p className="font-medium text-gray-900">{(t.serviceProviderDashboard as any)?.instagramLink || 'Instagram'}</p>
                        <p className="text-xs text-gray-500">{(t.serviceProviderDashboard as any)?.instagramLinkDesc || 'Link to your Instagram profile'}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setProviderData(prev => prev ? { ...prev, showInstagram: !prev.showInstagram } : null)}
                      className={`w-12 h-6 rounded-full transition-colors ${providerData?.showInstagram ? 'bg-pink-600' : 'bg-gray-300'}`}
                    >
                      <div className={`w-5 h-5 bg-white rounded-full shadow transform transition-transform ${providerData?.showInstagram ? 'translate-x-6' : 'translate-x-0.5'}`} />
                    </button>
                  </div>
                  {providerData?.showInstagram && (
                    <input
                      type="url"
                      value={providerData?.instagramUrl || ''}
                      onChange={(e) => setProviderData(prev => prev ? { ...prev, instagramUrl: e.target.value } : null)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                      placeholder="https://instagram.com/tuoprofilo"
                    />
                  )}
                </div>
                
                {/* Facebook */}
                <div className="p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">👤</span>
                      <div>
                        <p className="font-medium text-gray-900">{(t.serviceProviderDashboard as any)?.facebookLink || 'Facebook'}</p>
                        <p className="text-xs text-gray-500">{(t.serviceProviderDashboard as any)?.facebookLinkDesc || 'Link to your Facebook page'}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setProviderData(prev => prev ? { ...prev, showFacebook: !prev.showFacebook } : null)}
                      className={`w-12 h-6 rounded-full transition-colors ${providerData?.showFacebook ? 'bg-blue-700' : 'bg-gray-300'}`}
                    >
                      <div className={`w-5 h-5 bg-white rounded-full shadow transform transition-transform ${providerData?.showFacebook ? 'translate-x-6' : 'translate-x-0.5'}`} />
                    </button>
                  </div>
                  {providerData?.showFacebook && (
                    <input
                      type="url"
                      value={providerData?.facebookUrl || ''}
                      onChange={(e) => setProviderData(prev => prev ? { ...prev, facebookUrl: e.target.value } : null)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                      placeholder="https://facebook.com/tuapagina"
                    />
                  )}
                </div>
              </div>
              
              {/* Save Privacy Settings Button */}
              <button
                onClick={async () => {
                  if (!providerData?.id) return;
                  setSavingSettings(true);
                  try {
                    const app = getFirebaseApp();
                    const db = getFirestore(app);
                    const updateData = {
                      showPhone: providerData.showPhone !== false,
                      showWhatsApp: providerData.showWhatsApp !== false,
                      showEmail: providerData.showEmail !== false,
                      showInstagram: providerData.showInstagram === true,
                      showFacebook: providerData.showFacebook === true,
                      instagramUrl: providerData.instagramUrl || null,
                      facebookUrl: providerData.facebookUrl || null,
                      updatedAt: new Date(),
                    };
                    await updateDoc(doc(db, 'users', providerData.id), updateData);
                    try {
                      await updateDoc(doc(db, 'serviceProviders', providerData.id), updateData);
                    } catch (e) {
                      console.log('serviceProviders doc sync skipped');
                    }
                    alert((t.serviceProviderDashboard as any)?.privacySettingsSaved || 'Privacy settings saved!');
                  } catch (error) {
                    console.error('Error saving privacy settings:', error);
                    alert((t.serviceProviderDashboard as any)?.errorSavingSettings || 'Error saving settings');
                  } finally {
                    setSavingSettings(false);
                  }
                }}
                disabled={savingSettings}
                className="w-full mt-4 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 font-medium disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {savingSettings ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  `💾 ${(t.serviceProviderDashboard as any)?.savePrivacySettings || 'Save Privacy Settings'}`
                )}
              </button>
            </div>
            
            {/* Logout */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
              >
                <LogOut className="w-5 h-5" />
                {t.common.logout}
              </button>
            </div>
          </div>
        )}

        {/* Requests Tab */}
        {activeTab === 'requests' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">📋 {(t.serviceProviderDashboard as any)?.serviceRequests || 'Service Requests'}</h2>
            
            {loadingRequests ? (
              <div className="bg-white rounded-xl shadow-sm p-12 text-center">
                <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                <p className="text-gray-500">{(t.serviceProviderDashboard as any)?.loadingRequests || 'Loading requests...'}</p>
              </div>
            ) : (
              <>
                {/* Active Requests Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                    <span className="w-3 h-3 bg-blue-500 rounded-full"></span>
                    {(t.serviceProviderDashboard as any)?.activeRequests || 'Active Requests'}
                  </h3>
                  
                  {serviceRequests.filter(r => r.status === 'pending' || r.status === 'confirmed').length === 0 ? (
                    <div className="bg-white rounded-xl shadow-sm p-8 text-center">
                      <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                      <p className="text-gray-500">{(t.serviceProviderDashboard as any)?.noRequests || 'No requests'}</p>
                    </div>
                  ) : (
                    serviceRequests.filter(r => r.status === 'pending' || r.status === 'confirmed').map((request) => (
                      <div key={request.id} className={`bg-white rounded-xl shadow-sm p-6 border-l-4 ${
                        request.status === 'pending' ? 'border-yellow-500' : 'border-blue-500'
                      }`}>
                        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <User className="w-5 h-5 text-gray-400" />
                              <h3 className="font-bold text-gray-900">{request.userName || (t.serviceProviderDashboard as any)?.client || 'Client'}</h3>
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                request.status === 'pending' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'
                              }`}>
                                {request.status === 'pending' ? ((t.serviceProviderDashboard as any)?.statusPending || 'Pending') : ((t.serviceProviderDashboard as any)?.statusConfirmed || 'Confirmed')}
                              </span>
                            </div>
                            
                            <div className="space-y-1 text-sm text-gray-600">
                              {request.userPhone && (
                                <p className="flex items-center gap-2">
                                  <span className="font-medium">📞</span> {request.userPhone}
                                </p>
                              )}
                              {request.userEmail && (
                                <p className="flex items-center gap-2">
                                  <span className="font-medium">✉️</span> {request.userEmail}
                                </p>
                              )}
                              {request.interventionAddress && (
                                <p className="flex items-center gap-2">
                                  <MapPin className="w-4 h-4" /> {request.interventionAddress}
                                </p>
                              )}
                            </div>
                            
                            <div className="mt-3 pt-3 border-t border-gray-100">
                              <p className="text-sm font-medium text-gray-700 mb-2">{(t.serviceProviderDashboard as any)?.requestedServices || 'Requested services'}:</p>
                              <div className="space-y-2">
                                {request.items?.map((item: any, idx: number) => (
                                  <div key={idx} className="flex justify-between items-center bg-gray-50 rounded-lg px-3 py-2">
                                    <div>
                                      <p className="font-medium text-gray-900">{item.title}</p>
                                      {item.hours > 0 && (
                                        <p className="text-xs text-gray-500">{item.hours} {(t.serviceProviderDashboard as any)?.hoursRequested || 'hours requested'}</p>
                                      )}
                                      {item.date && (
                                        <p className="text-xs text-gray-500">📅 {item.date} {item.time && `${(t.serviceProviderDashboard as any)?.atTime || 'at'} ${item.time}`}</p>
                                      )}
                                    </div>
                                    <p className="font-bold text-blue-600">
                                      €{item.priceType === 'hourly' ? (item.price * item.hours).toFixed(2) : item.price?.toFixed(2)}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                            
                            {request.notes && (
                              <div className="mt-3 p-3 bg-blue-50 rounded-lg">
                                <p className="text-sm text-blue-800">💬 {request.notes}</p>
                              </div>
                            )}
                          </div>
                          
                          <div className="flex flex-col items-end gap-2">
                            <p className="text-2xl font-bold text-green-600">€{(request.total || 0).toFixed(2)}</p>
                            <p className="text-xs text-gray-500">
                              {request.createdAt?.toLocaleDateString?.('it-IT', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </p>
                            
                            {request.status === 'pending' && (
                              <div className="flex gap-2 mt-2">
                                <button
                                  onClick={async () => {
                                    try {
                                      const app = getFirebaseApp();
                                      const db = getFirestore(app);
                                      await updateDoc(doc(db, 'serviceRequests', request.id), {
                                        status: 'confirmed',
                                        updatedAt: new Date()
                                      });
                                    } catch (error) {
                                      console.error('Error confirming request:', error);
                                    }
                                  }}
                                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium"
                                >
                                  ✓ {(t.serviceProviderDashboard as any)?.accept || 'Accept'}
                                </button>
                                <button
                                  onClick={async () => {
                                    try {
                                      const app = getFirebaseApp();
                                      const db = getFirestore(app);
                                      await updateDoc(doc(db, 'serviceRequests', request.id), {
                                        status: 'cancelled',
                                        updatedAt: new Date()
                                      });
                                    } catch (error) {
                                      console.error('Error cancelling request:', error);
                                    }
                                  }}
                                  className="px-4 py-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 text-sm font-medium"
                                >
                                  ✗ {(t.serviceProviderDashboard as any)?.reject || 'Reject'}
                                </button>
                              </div>
                            )}
                            
                            {request.status === 'confirmed' && (
                              <button
                                onClick={async () => {
                                  try {
                                    const app = getFirebaseApp();
                                    const db = getFirestore(app);
                                    await updateDoc(doc(db, 'serviceRequests', request.id), {
                                      status: 'completed',
                                      updatedAt: new Date()
                                    });
                                  } catch (error) {
                                    console.error('Error completing request:', error);
                                  }
                                }}
                                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
                              >
                                ✓ {(t.serviceProviderDashboard as any)?.markCompleted || 'Mark Completed'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* History Section - Completed and Cancelled */}
                <div className="space-y-4 mt-8 pt-8 border-t border-gray-200">
                  <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                    <span className="w-3 h-3 bg-gray-400 rounded-full"></span>
                    📜 {(t.serviceProviderDashboard as any)?.history || 'History'} - {(t.serviceProviderDashboard as any)?.completedAndCancelled || 'Completed and Cancelled'}
                  </h3>
                  
                  {serviceRequests.filter(r => r.status === 'completed' || r.status === 'cancelled').length === 0 ? (
                    <div className="bg-gray-50 rounded-xl p-6 text-center">
                      <p className="text-gray-400 text-sm">{(t.serviceProviderDashboard as any)?.noRequests || 'No requests'}</p>
                    </div>
                  ) : (
                    serviceRequests.filter(r => r.status === 'completed' || r.status === 'cancelled').map((request) => (
                      <div key={request.id} className={`bg-gray-50 rounded-xl p-4 border-l-4 ${
                        request.status === 'completed' ? 'border-green-500' : 'border-red-500'
                      }`}>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <User className="w-4 h-4 text-gray-400" />
                            <span className="font-medium text-gray-700">{request.userName || (t.serviceProviderDashboard as any)?.client || 'Client'}</span>
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              request.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                            }`}>
                              {request.status === 'completed' ? ((t.serviceProviderDashboard as any)?.statusCompleted || 'Completed') : ((t.serviceProviderDashboard as any)?.statusCancelled || 'Cancelled')}
                            </span>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className="font-bold text-gray-600">€{(request.total || 0).toFixed(2)}</span>
                            <span className="text-xs text-gray-400">
                              {request.createdAt?.toLocaleDateString?.('it-IT', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </span>
                            {request.status === 'cancelled' && (
                              <button
                                onClick={async () => {
                                  if (!confirm((t.serviceProviderDashboard as any)?.confirmDeleteRequest || 'Are you sure you want to delete this request?')) return;
                                  try {
                                    const app = getFirebaseApp();
                                    const db = getFirestore(app);
                                    await deleteDoc(doc(db, 'serviceRequests', request.id));
                                  } catch (error) {
                                    console.error('Error deleting request:', error);
                                  }
                                }}
                                className="p-1.5 text-red-500 hover:bg-red-100 rounded-lg transition-colors"
                                title={(t.serviceProviderDashboard as any)?.deleteRequest || 'Delete Request'}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="mt-2 text-sm text-gray-500">
                          {request.items?.map((item: any) => item.title).join(', ')}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* Earnings Tab */}
        {activeTab === 'earnings' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">💰 {t.nav.earnings || 'Guadagni'}</h2>
            
            {/* Earnings Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl shadow-sm p-6">
                <p className="text-sm text-gray-600 mb-1">{t.restaurant?.today || 'Oggi'}</p>
                <p className="text-2xl font-bold text-green-600">€0.00</p>
              </div>
              <div className="bg-white rounded-xl shadow-sm p-6">
                <p className="text-sm text-gray-600 mb-1">{t.restaurant?.thisWeek || 'Questa settimana'}</p>
                <p className="text-2xl font-bold text-blue-600">€0.00</p>
              </div>
              <div className="bg-white rounded-xl shadow-sm p-6">
                <p className="text-sm text-gray-600 mb-1">{t.restaurant?.thisMonth || 'Questo mese'}</p>
                <p className="text-2xl font-bold text-purple-600">€0.00</p>
              </div>
              <div className="bg-white rounded-xl shadow-sm p-6">
                <p className="text-sm text-gray-600 mb-1">{t.restaurant?.total2 || 'Totale'}</p>
                <p className="text-2xl font-bold text-orange-600">€{(providerData.totalEarnings || 0).toFixed(2)}</p>
              </div>
            </div>

            {/* Withdraw Panel */}
            {(() => {
              const today = new Date();
              const isMonday = today.getDay() === 1;
              const daysSinceMonday = (today.getDay() + 6) % 7;
              const balance = providerData.totalEarnings || 0;
              const isWithdrawRecommended = isMonday || balance === 0;
              
              return (
                <div className={`rounded-xl shadow-lg p-6 ${
                  isWithdrawRecommended 
                    ? 'bg-gradient-to-r from-green-500 to-green-600' 
                    : 'bg-gradient-to-r from-orange-500 to-orange-600'
                }`}>
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Wallet className="w-5 h-5 text-white/80" />
                        <h3 className="text-lg font-bold text-white">{t.restaurant?.availableForWithdraw || 'Disponibile per Prelievo'}</h3>
                        {isMonday && (
                          <span className="px-2 py-1 bg-white/20 rounded-full text-xs text-white">
                            ✨ {t.restaurant?.recommendedDay || 'Giorno consigliato'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-baseline gap-3 mb-3">
                        <span className="text-3xl font-bold text-white">€{balance.toFixed(2)}</span>
                        <span className="text-white/70">{t.restaurant?.freeWithdraw || 'Prelievo gratuito'}</span>
                      </div>
                      <p className="text-sm text-white/80">
                        {isMonday 
                          ? `🎉 ${t.restaurant?.mondayIdeal || 'Lunedì è il giorno ideale per i prelievi!'}`
                          : `💡 ${t.restaurant?.withdrawRecommendation || 'Consigliamo di prelevare ogni lunedì per una gestione ottimale.'}`
                        }
                      </p>
                    </div>
                    <div className="flex flex-col items-center gap-2">
                      <button
                        onClick={() => {
                          if (balance > 0) {
                            if (!providerData.stripeAccountId) {
                              alert('⚠️ Configura prima il tuo account Stripe nelle impostazioni per poter ricevere pagamenti.');
                            } else {
                              alert(`💰 Prelievo di €${balance.toFixed(2)} richiesto!\n\nIl trasferimento verrà elaborato entro 2-3 giorni lavorativi.`);
                            }
                          }
                        }}
                        disabled={balance <= 0}
                        className={`px-8 py-4 rounded-xl font-bold text-lg transition-all ${
                          balance > 0
                            ? isWithdrawRecommended
                              ? 'bg-white text-green-600 hover:bg-green-50 shadow-lg hover:shadow-xl'
                              : 'bg-white text-orange-600 hover:bg-orange-50 shadow-lg hover:shadow-xl'
                            : 'bg-white/30 text-white/50 cursor-not-allowed'
                        }`}
                      >
                        💰 {t.restaurant?.withdrawNow || 'Preleva Ora'}
                      </button>
                      {!isMonday && balance > 0 && (
                        <p className="text-xs text-white/70">
                          {t.restaurant?.nextMonday || 'Prossimo lunedì tra'} {7 - daysSinceMonday} {t.restaurant?.days || 'giorni'}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Stripe Configuration */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center gap-3 mb-4">
                <CreditCard className="w-6 h-6 text-blue-600" />
                <h3 className="text-lg font-bold text-gray-900">{(t.serviceProviderDashboard as any)?.paymentConfiguration || 'Payment Configuration'}</h3>
              </div>
              
              {providerData.stripeAccountId ? (
                <div className="flex items-center gap-3 p-4 bg-green-50 rounded-lg border border-green-200">
                  <CheckCircle className="w-6 h-6 text-green-600" />
                  <div>
                    <p className="font-medium text-green-800">{(t.serviceProviderDashboard as any)?.stripeConnected || 'Stripe Account Connected'}</p>
                    <p className="text-sm text-green-600">{(t.serviceProviderDashboard as any)?.canReceivePayments || 'You can receive payments and request withdrawals'}</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                    <p className="font-medium text-yellow-800 mb-2">⚠️ {(t.serviceProviderDashboard as any)?.stripeNotConfigured || 'Stripe account not configured'}</p>
                    <p className="text-sm text-yellow-700 mb-4">
                      {(t.serviceProviderDashboard as any)?.stripeNotConfiguredDesc || 'To receive payments from customers and request withdrawals, you need to connect a Stripe account.'}
                    </p>
                    <button
                      onClick={async () => {
                        // Simula onboarding Stripe
                        const confirmSetup = confirm(
                          '🔗 Configurazione Stripe Connect\n\n' +
                          'Verrai reindirizzato a Stripe per completare la configurazione del tuo account.\n\n' +
                          'Avrai bisogno di:\n' +
                          '• Documento d\'identità\n' +
                          '• Coordinate bancarie (IBAN)\n' +
                          '• Codice fiscale o P.IVA\n\n' +
                          'Vuoi procedere?'
                        );
                        
                        if (confirmSetup) {
                          // In produzione, qui chiameremmo l'API per creare l'account Stripe Connect
                          // Per demo, simuliamo il collegamento
                          try {
                            const app = getFirebaseApp();
                            const db = getFirestore(app);
                            await updateDoc(doc(db, 'users', providerData.id), {
                              stripeAccountId: 'acct_demo_' + Date.now(),
                              stripeOnboardingComplete: true,
                              updatedAt: new Date(),
                            });
                            alert('✅ Account Stripe collegato con successo!\n\nOra puoi ricevere pagamenti dai clienti.');
                          } catch (error) {
                            console.error('Error setting up Stripe:', error);
                            alert('Errore durante la configurazione. Riprova.');
                          }
                        }
                      }}
                      className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                    >
                      <CreditCard className="w-5 h-5" />
                      {(t.serviceProviderDashboard as any)?.configureStripeConnect || 'Configure Stripe Connect'}
                    </button>
                  </div>
                  
                  <div className="text-sm text-gray-500">
                    <p className="font-medium mb-2">{(t.serviceProviderDashboard as any)?.whyStripe || 'Why Stripe?'}</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>{(t.serviceProviderDashboard as any)?.stripeFeature1 || 'Secure credit card payments'}</li>
                      <li>{(t.serviceProviderDashboard as any)?.stripeFeature2 || 'Automatic transfers to your account'}</li>
                      <li>{(t.serviceProviderDashboard as any)?.stripeFeature3 || 'No fixed costs, only commission on transactions'}</li>
                      <li>{(t.serviceProviderDashboard as any)?.stripeFeature4 || 'Dashboard to monitor your earnings'}</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* Transaction History */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h3 className="text-lg font-bold mb-4">📊 {(t.serviceProviderDashboard as any)?.transactionHistory || 'Transaction History'}</h3>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 text-gray-600 font-medium">{(t.serviceProviderDashboard as any)?.date || 'Date'}</th>
                      <th className="text-left py-3 px-4 text-gray-600 font-medium">{(t.serviceProviderDashboard as any)?.service || 'Service'}</th>
                      <th className="text-left py-3 px-4 text-gray-600 font-medium">{(t.serviceProviderDashboard as any)?.client || 'Client'}</th>
                      <th className="text-right py-3 px-4 text-gray-600 font-medium">{(t.serviceProviderDashboard as any)?.amount || 'Amount'}</th>
                      <th className="text-center py-3 px-4 text-gray-600 font-medium">{t.superuser.status}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-gray-500">
                        {(t.serviceProviderDashboard as any)?.noTransactions || 'No completed transactions'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add Listing Dialog */}
      {showAddListing && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b sticky top-0 bg-white">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-gray-900">📢 {(t.serviceProviderDashboard as any)?.newListing || 'New Listing'}</h3>
                <button
                  onClick={() => setShowAddListing(false)}
                  className="p-2 text-gray-400 hover:text-gray-600 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            <div className="p-6 space-y-4">
              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {(t.serviceProviderDashboard as any)?.listingTitle || 'Listing Title'} *
                </label>
                <input
                  type="text"
                  value={newListing.title}
                  onChange={(e) => setNewListing({ ...newListing, title: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                  placeholder={(t.serviceProviderDashboard as any)?.listingTitlePlaceholder || 'E.g.: Plumbing repairs'}
                />
              </div>
              
              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t.common.description}
                </label>
                <textarea
                  value={newListing.description}
                  onChange={(e) => setNewListing({ ...newListing, description: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                  placeholder={(t.serviceProviderDashboard as any)?.describeService || 'Describe the service you offer...'}
                />
              </div>
              
              {/* Price */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {t.common.price} (€) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={newListing.price}
                    onChange={(e) => setNewListing({ ...newListing, price: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                    placeholder="25.00"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {(t.serviceProviderDashboard as any)?.priceType || 'Price Type'}
                  </label>
                  <select
                    value={newListing.priceType}
                    onChange={(e) => setNewListing({ ...newListing, priceType: e.target.value as any })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="hourly">{(t.serviceProviderDashboard as any)?.priceHourly || 'Per hour'}</option>
                    <option value="fixed">{(t.serviceProviderDashboard as any)?.priceFixed || 'Fixed'}</option>
                    <option value="starting_from">{(t.serviceProviderDashboard as any)?.priceStartingFrom || 'Starting from'}</option>
                  </select>
                </div>
              </div>
              
              {/* Images */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  📷 {(t.serviceProviderDashboard as any)?.photos || 'Photos'} ({newListing.images.length}/3)
                </label>
                <p className="text-xs text-gray-500 mb-2">
                  {(t.serviceProviderDashboard as any)?.maxPhotos || 'Maximum 3 photos'} - {(t.serviceProviderDashboard as any)?.recommendedSize || 'Recommended size'}: 400 x 300px (4:3)
                </p>
                <div className="flex flex-wrap gap-2">
                  {newListing.images.map((img, idx) => (
                    <div key={idx} className="relative w-20 h-20">
                      <img src={img} alt="" className="w-full h-full object-cover rounded-lg" />
                      <button
                        onClick={() => setNewListing({
                          ...newListing,
                          images: newListing.images.filter((_, i) => i !== idx)
                        })}
                        className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center text-xs"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {newListing.images.length < 3 && (
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingImage}
                      className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center text-gray-400 hover:border-blue-400 hover:text-blue-400"
                    >
                      {uploadingImage ? (
                        <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Plus className="w-6 h-6" />
                      )}
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleListingImageUpload}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Videos */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  🎬 {(t.serviceProviderDashboard as any)?.videos || 'Videos'} ({newListing.videos.length}/3)
                </label>
                <p className="text-xs text-gray-500 mb-2">
                  {(t.serviceProviderDashboard as any)?.maxVideos || 'Maximum 3 videos'} - {(t.serviceProviderDashboard as any)?.maxVideoDuration || 'Max 2 minutes each'} - {(t.serviceProviderDashboard as any)?.maxVideoSize || 'Max 100MB'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {newListing.videos.map((vid, idx) => (
                    <div key={idx} className="relative w-24 h-20">
                      <video src={vid} className="w-full h-full object-cover rounded-lg" />
                      <div className="absolute inset-0 bg-black/30 rounded-lg flex items-center justify-center">
                        <span className="text-white text-xs">🎬</span>
                      </div>
                      <button
                        onClick={() => setNewListing({
                          ...newListing,
                          videos: newListing.videos.filter((_, i) => i !== idx)
                        })}
                        className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center text-xs"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {newListing.videos.length < 3 && (
                    <button
                      onClick={() => videoInputRef.current?.click()}
                      disabled={uploadingVideo}
                      className="w-24 h-20 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center text-gray-400 hover:border-blue-400 hover:text-blue-400"
                    >
                      {uploadingVideo ? (
                        <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <Plus className="w-5 h-5" />
                          <span className="text-xs mt-1">Video</span>
                        </>
                      )}
                    </button>
                  )}
                  <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/*"
                    onChange={handleListingVideoUpload}
                    className="hidden"
                  />
                </div>
              </div>
            </div>
            
            <div className="p-6 border-t bg-gray-50 flex gap-3">
              <button
                onClick={() => setShowAddListing(false)}
                className="flex-1 px-4 py-3 border border-gray-300 rounded-xl hover:bg-gray-100"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={handleAddListing}
                disabled={savingListing || !newListing.title || !newListing.price}
                className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {savingListing ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Plus className="w-5 h-5" />
                    {(t.serviceProviderDashboard as any)?.publishListing || 'Publish Listing'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Listing Dialog */}
      {editingListing && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b sticky top-0 bg-white">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-gray-900">✏️ {(t.serviceProviderDashboard as any)?.editService || 'Edit Service'}</h3>
                <button
                  onClick={() => setEditingListing(null)}
                  className="p-2 text-gray-400 hover:text-gray-600 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            <div className="p-6 space-y-4">
              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {(t.serviceProviderDashboard as any)?.listingTitle || 'Listing Title'} *
                </label>
                <input
                  type="text"
                  value={editingListing.title}
                  onChange={(e) => setEditingListing({ ...editingListing, title: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t.common.description}
                </label>
                <textarea
                  value={editingListing.description}
                  onChange={(e) => setEditingListing({ ...editingListing, description: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              {/* Price */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {t.common.price} (€) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingListing.price}
                    onChange={(e) => setEditingListing({ ...editingListing, price: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {(t.serviceProviderDashboard as any)?.priceType || 'Price Type'}
                  </label>
                  <select
                    value={editingListing.priceType}
                    onChange={(e) => setEditingListing({ ...editingListing, priceType: e.target.value as any })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="hourly">{(t.serviceProviderDashboard as any)?.priceHourly || 'Per hour'}</option>
                    <option value="fixed">{(t.serviceProviderDashboard as any)?.priceFixed || 'Fixed'}</option>
                    <option value="starting_from">{(t.serviceProviderDashboard as any)?.priceStartingFrom || 'Starting from'}</option>
                  </select>
                </div>
              </div>
              
              {/* Images */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  📷 {(t.serviceProviderDashboard as any)?.photos || 'Photos'} ({editingListing.images?.length || 0}/3)
                </label>
                <p className="text-xs text-gray-500 mb-2">
                  {(t.serviceProviderDashboard as any)?.maxPhotos || 'Maximum 3 photos'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(editingListing.images || []).map((img, idx) => (
                    <div key={idx} className="relative w-20 h-20">
                      <img src={img} alt="" className="w-full h-full object-cover rounded-lg" />
                      <button
                        onClick={() => setEditingListing({
                          ...editingListing,
                          images: editingListing.images.filter((_, i) => i !== idx)
                        })}
                        className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center text-xs"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {(editingListing.images?.length || 0) < 3 && (
                    <button
                      onClick={() => {
                        const input = document.createElement('input');
                        input.type = 'file';
                        input.accept = 'image/*';
                        input.onchange = async (e) => {
                          const file = (e.target as HTMLInputElement).files?.[0];
                          if (!file) return;
                          setUploadingImage(true);
                          try {
                            const app = getFirebaseApp();
                            const storage = getStorage(app);
                            const auth = getAuth(app);
                            if (!auth.currentUser) return;
                            const storageRef = ref(storage, `serviceListings/${auth.currentUser.uid}/${Date.now()}_${file.name}`);
                            await uploadBytes(storageRef, file);
                            const downloadURL = await getDownloadURL(storageRef);
                            setEditingListing(prev => prev ? {
                              ...prev,
                              images: [...(prev.images || []), downloadURL],
                            } : null);
                          } catch (error) {
                            console.error('Error uploading image:', error);
                          } finally {
                            setUploadingImage(false);
                          }
                        };
                        input.click();
                      }}
                      disabled={uploadingImage}
                      className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center text-gray-400 hover:border-blue-400 hover:text-blue-400"
                    >
                      {uploadingImage ? (
                        <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Plus className="w-6 h-6" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Videos */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  🎬 {(t.serviceProviderDashboard as any)?.videos || 'Videos'} ({editingListing.videos?.length || 0}/3)
                </label>
                <p className="text-xs text-gray-500 mb-2">
                  {(t.serviceProviderDashboard as any)?.maxVideos || 'Maximum 3 videos'} - {(t.serviceProviderDashboard as any)?.maxVideoDuration || 'Max 2 minutes each'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(editingListing.videos || []).map((vid, idx) => (
                    <div key={idx} className="relative w-24 h-20">
                      <video src={vid} className="w-full h-full object-cover rounded-lg" />
                      <div className="absolute inset-0 bg-black/30 rounded-lg flex items-center justify-center">
                        <span className="text-white text-xs">🎬</span>
                      </div>
                      <button
                        onClick={() => setEditingListing({
                          ...editingListing,
                          videos: editingListing.videos.filter((_, i) => i !== idx)
                        })}
                        className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center text-xs"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {(editingListing.videos?.length || 0) < 3 && (
                    <button
                      onClick={() => {
                        const input = document.createElement('input');
                        input.type = 'file';
                        input.accept = 'video/*';
                        input.onchange = async (e) => {
                          const file = (e.target as HTMLInputElement).files?.[0];
                          if (!file) return;
                          
                          // Check video duration
                          const video = document.createElement('video');
                          video.preload = 'metadata';
                          const checkDuration = new Promise<boolean>((resolve) => {
                            video.onloadedmetadata = () => {
                              window.URL.revokeObjectURL(video.src);
                              if (video.duration > 120) {
                                alert((t.serviceProviderDashboard as any)?.videoTooLong || 'Video must be maximum 2 minutes');
                                resolve(false);
                              } else {
                                resolve(true);
                              }
                            };
                            video.onerror = () => resolve(false);
                          });
                          video.src = URL.createObjectURL(file);
                          const isValid = await checkDuration;
                          if (!isValid) return;
                          
                          if (file.size > 100 * 1024 * 1024) {
                            alert((t.serviceProviderDashboard as any)?.videoTooLarge || 'Video must be maximum 100MB');
                            return;
                          }
                          
                          setUploadingVideo(true);
                          try {
                            const app = getFirebaseApp();
                            const storage = getStorage(app);
                            const auth = getAuth(app);
                            if (!auth.currentUser) return;
                            const storageRef = ref(storage, `serviceListings/${auth.currentUser.uid}/videos/${Date.now()}_${file.name}`);
                            await uploadBytes(storageRef, file);
                            const downloadURL = await getDownloadURL(storageRef);
                            setEditingListing(prev => prev ? {
                              ...prev,
                              videos: [...(prev.videos || []), downloadURL],
                            } : null);
                          } catch (error) {
                            console.error('Error uploading video:', error);
                          } finally {
                            setUploadingVideo(false);
                          }
                        };
                        input.click();
                      }}
                      disabled={uploadingVideo}
                      className="w-24 h-20 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center text-gray-400 hover:border-blue-400 hover:text-blue-400"
                    >
                      {uploadingVideo ? (
                        <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <Plus className="w-5 h-5" />
                          <span className="text-xs mt-1">Video</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Active Toggle */}
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <span className="font-medium text-gray-900">{t.common.active}</span>
                <button
                  onClick={() => setEditingListing({ ...editingListing, isActive: !editingListing.isActive })}
                  className={`w-12 h-6 rounded-full transition-colors ${editingListing.isActive ? 'bg-green-600' : 'bg-gray-300'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full shadow transform transition-transform ${editingListing.isActive ? 'translate-x-6' : 'translate-x-0.5'}`} />
                </button>
              </div>
            </div>
            
            <div className="p-6 border-t bg-gray-50 flex gap-3">
              <button
                onClick={() => setEditingListing(null)}
                className="flex-1 px-4 py-3 border border-gray-300 rounded-xl hover:bg-gray-100"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={async () => {
                  if (!editingListing || !providerData?.id) return;
                  setSavingListing(true);
                  try {
                    const app = getFirebaseApp();
                    const db = getFirestore(app);
                    await updateDoc(doc(db, 'serviceListings', editingListing.id), {
                      title: editingListing.title,
                      description: editingListing.description,
                      price: editingListing.price,
                      priceType: editingListing.priceType,
                      images: editingListing.images || [],
                      videos: editingListing.videos || [],
                      isActive: editingListing.isActive,
                      updatedAt: new Date(),
                    });
                    setListings(listings.map(l => l.id === editingListing.id ? editingListing : l));
                    setEditingListing(null);
                  } catch (error) {
                    console.error('Error updating listing:', error);
                    alert((t.serviceProviderDashboard as any)?.errorSavingSettings || 'Error saving');
                  } finally {
                    setSavingListing(false);
                  }
                }}
                disabled={savingListing || !editingListing.title || !editingListing.price}
                className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {savingListing ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <CheckCircle className="w-5 h-5" />
                    {(t.serviceProviderDashboard as any)?.updateListing || 'Update Listing'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FAB per notifiche richieste */}
      <ServiceProviderNotificationsFAB />
    </div>
  );
}
