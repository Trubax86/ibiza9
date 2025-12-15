/**
 * Work With Us Page - Pagina per candidarsi come Rider, Responsabile di Zona o Attività
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Briefcase, 
  Bike, 
  MapPin, 
  FileText, 
  Plus, 
  Trash2, 
  CheckCircle, 
  Clock, 
  XCircle,
  Info,
  DollarSign,
  Users,
  Store,
  LogOut,
  Truck,
  Upload,
  Wrench
} from 'lucide-react';
import { getAuth, signOut } from 'firebase/auth';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import UserHeader from '../components/UserHeader';
import BrandLogo from '../components/BrandLogo';
import AddressAutocomplete from '../components/AddressAutocomplete';
import { 
  createWorkRequest, 
  getUserWorkRequest, 
  getAvailableZones,
  WorkRequest,
  BusinessInfo
} from '../services/workRequestService';
import { getFirebaseApp } from '../config/firebase';

type RoleType = 'rider' | 'zone_manager' | 'restaurant' | 'service_provider' | null;

interface FormData {
  fullName: string;
  email: string;
  phone: string;
  desiredZone: string;
  isNewZone: boolean;
  existingZoneId: string;
  businesses: BusinessInfo[];
  // Restaurant specific
  businessName: string;
  businessAddress: string;
  businessStreetNumber: string;
  vatNumber: string;
  selfDelivery: boolean; // "Consegniamo noi" / "Effettuo servizio di persona"
  cuisineType: string;
  customCuisineType: string; // For "other" option
  // Service Provider specific
  serviceType: string;
  customServiceType: string;
  serviceDescription: string;
  serviceCategory: string; // Categoria del servizio
  // Pricing
  hourlyRate: string; // Tariffa oraria
  acceptsCash: boolean; // Accetta pagamenti in contanti
}

export default function WorkWithUs() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { isDark } = useTheme();
  const [selectedRole, setSelectedRole] = useState<RoleType>(null);
  const [step, setStep] = useState<'info' | 'form' | 'success'>('info');
  const [loading, setLoading] = useState(false);
  const [existingRequest, setExistingRequest] = useState<WorkRequest | null>(null);
  const [zones, setZones] = useState<{ id: string; name: string; hasManager: boolean }[]>([]);
  
  const [formData, setFormData] = useState<FormData>({
    fullName: '',
    email: '',
    phone: '',
    desiredZone: '',
    isNewZone: false,
    existingZoneId: '',
    businesses: [{ name: '', address: '', contact: '' }],
    // Restaurant specific
    businessName: '',
    businessAddress: '',
    businessStreetNumber: '',
    vatNumber: '',
    selfDelivery: false,
    cuisineType: '',
    customCuisineType: '',
    // Service Provider specific
    serviceType: '',
    customServiceType: '',
    serviceDescription: '',
    serviceCategory: '',
    // Pricing
    hourlyRate: '',
    acceptsCash: false,
  });

  const CUISINE_TYPES = [
    { id: 'italian', name: t.setup.cuisineItalian, icon: '🍝' },
    { id: 'pizza', name: t.setup.cuisinePizza, icon: '🍕' },
    { id: 'sushi', name: t.setup.cuisineSushi, icon: '🍣' },
    { id: 'burger', name: t.setup.cuisineBurger, icon: '🍔' },
    { id: 'chinese', name: t.setup.cuisineChinese, icon: '🥡' },
    { id: 'mexican', name: t.setup.cuisineMexican, icon: '🌮' },
    { id: 'indian', name: t.setup.cuisineIndian, icon: '🍛' },
    { id: 'kebab', name: t.setup.cuisineKebab, icon: '🥙' },
    { id: 'dessert', name: t.setup.cuisineDessert, icon: '🍰' },
    { id: 'healthy', name: t.setup.cuisineHealthy, icon: '🥗' },
    { id: 'other', name: t.common.other, icon: '🍽️' },
  ];

  // Categorie di servizi raggruppate
  const SERVICE_CATEGORIES = [
    { id: 'maintenance', name: `🏠 ${t.workWithUs.serviceCategoryMaintenance}`, color: 'bg-amber-50' },
    { id: 'personal', name: `👤 ${t.workWithUs.serviceCategoryPersonal}`, color: 'bg-pink-50' },
    { id: 'events', name: `🎉 ${t.workWithUs.serviceCategoryEvents}`, color: 'bg-purple-50' },
    { id: 'equipment', name: `🔊 ${t.workWithUs.serviceCategoryRentals}`, color: 'bg-cyan-50' },
    { id: 'assistance', name: `🤝 ${t.workWithUs.serviceCategoryAssistance}`, color: 'bg-teal-50' },
    { id: 'rentals', name: `🏡 ${t.workWithUs.serviceCategoryAccommodation}`, color: 'bg-emerald-50' },
    { id: 'nautical', name: `⛵ ${t.workWithUs.serviceCategoryNautical}`, color: 'bg-blue-50' },
    { id: 'vehicles', name: `🚗 ${t.workWithUs.serviceCategoryVehicles}`, color: 'bg-slate-50' },
    { id: 'emergency', name: `🚨 ${t.workWithUs.serviceCategoryEmergency}`, color: 'bg-red-50' },
  ];

  const SERVICE_TYPES = [
    // Manutenzione Casa
    { id: 'plumber', name: t.workWithUs.servicePlumber, icon: '🚿', category: 'maintenance' },
    { id: 'electrician', name: t.workWithUs.serviceElectrician, icon: '⚡', category: 'maintenance' },
    { id: 'mason', name: t.workWithUs.serviceMason, icon: '🧱', category: 'maintenance' },
    { id: 'carpenter', name: t.workWithUs.serviceCarpenter, icon: '🪵', category: 'maintenance' },
    { id: 'painter', name: t.workWithUs.servicePainter, icon: '🎨', category: 'maintenance' },
    { id: 'mechanic', name: t.workWithUs.serviceMechanic, icon: '🔩', category: 'maintenance' },
    { id: 'gardener', name: t.workWithUs.serviceGardener, icon: '🌳', category: 'maintenance' },
    { id: 'cleaner', name: t.workWithUs.serviceCleaner, icon: '🧹', category: 'maintenance' },
    { id: 'locksmith', name: t.workWithUs.serviceLocksmith, icon: '🔑', category: 'maintenance' },
    { id: 'ac_technician', name: t.workWithUs.serviceAcTechnician, icon: '❄️', category: 'maintenance' },
    { id: 'pest_control', name: t.workWithUs.servicePestControl, icon: '🐜', category: 'maintenance' },
    
    // Servizi alla Persona
    { id: 'chef', name: t.workWithUs.serviceChef, icon: '👨‍🍳', category: 'personal' },
    { id: 'personal_trainer', name: t.workWithUs.servicePersonalTrainer, icon: '💪', category: 'personal' },
    { id: 'beautician', name: t.workWithUs.serviceBeautician, icon: '💅', category: 'personal' },
    { id: 'hairdresser', name: t.workWithUs.serviceHairdresser, icon: '💇', category: 'personal' },
    { id: 'masseur', name: t.workWithUs.serviceMasseur, icon: '💆', category: 'personal' },
    { id: 'nutritionist', name: t.workWithUs.serviceNutritionist, icon: '🥗', category: 'personal' },
    { id: 'tutor', name: t.workWithUs.serviceTutor, icon: '📚', category: 'personal' },
    
    // Eventi & Intrattenimento
    { id: 'dj', name: t.workWithUs.serviceDj, icon: '🎧', category: 'events' },
    { id: 'musician', name: t.workWithUs.serviceMusician, icon: '🎸', category: 'events' },
    { id: 'band', name: t.workWithUs.serviceBand, icon: '🎤', category: 'events' },
    { id: 'dancer', name: t.workWithUs.serviceDancer, icon: '💃', category: 'events' },
    { id: 'photographer', name: t.workWithUs.servicePhotographer, icon: '📸', category: 'events' },
    { id: 'videomaker', name: t.workWithUs.serviceVideomaker, icon: '🎬', category: 'events' },
    { id: 'animator', name: t.workWithUs.serviceAnimator, icon: '🎪', category: 'events' },
    { id: 'magician', name: t.workWithUs.serviceMagician, icon: '🎩', category: 'events' },
    { id: 'catering', name: t.workWithUs.serviceCatering, icon: '🍽️', category: 'events' },
    { id: 'event_planner', name: t.workWithUs.serviceEventPlanner, icon: '💒', category: 'events' },
    
    // Noleggio Attrezzature
    { id: 'audio_equipment', name: t.workWithUs.serviceAudioEquipment, icon: '🔊', category: 'equipment' },
    { id: 'lighting', name: t.workWithUs.serviceLighting, icon: '💡', category: 'equipment' },
    { id: 'stage', name: t.workWithUs.serviceStage, icon: '🎪', category: 'equipment' },
    { id: 'projector', name: t.workWithUs.serviceProjector, icon: '📽️', category: 'equipment' },
    { id: 'party_equipment', name: t.workWithUs.servicePartyEquipment, icon: '🎈', category: 'equipment' },
    { id: 'tools', name: t.workWithUs.serviceTools, icon: '🔧', category: 'equipment' },
    
    // Assistenza
    { id: 'babysitter', name: t.workWithUs.serviceBabysitter, icon: '👶', category: 'assistance' },
    { id: 'caregiver', name: t.workWithUs.serviceCaregiver, icon: '🧓', category: 'assistance' },
    { id: 'dogsitter', name: t.workWithUs.serviceDogsitter, icon: '🐕', category: 'assistance' },
    { id: 'catsitter', name: t.workWithUs.serviceCatsitter, icon: '🐱', category: 'assistance' },
    { id: 'nurse', name: t.workWithUs.serviceNurse, icon: '👩‍⚕️', category: 'assistance' },
    { id: 'physiotherapist', name: t.workWithUs.servicePhysiotherapist, icon: '🏥', category: 'assistance' },
    
    // Affitti & Alloggi
    { id: 'apartment', name: t.workWithUs.serviceApartment, icon: '🏢', category: 'rentals' },
    { id: 'villa', name: t.workWithUs.serviceVilla, icon: '🏡', category: 'rentals' },
    { id: 'room', name: t.workWithUs.serviceRoom, icon: '🛏️', category: 'rentals' },
    { id: 'bnb', name: t.workWithUs.serviceBnb, icon: '🏨', category: 'rentals' },
    { id: 'vacation_home', name: t.workWithUs.serviceVacationHome, icon: '🌴', category: 'rentals' },
    { id: 'chalet', name: t.workWithUs.serviceChalet, icon: '🏔️', category: 'rentals' },
    { id: 'trullo', name: t.workWithUs.serviceTrullo, icon: '🏛️', category: 'rentals' },
    { id: 'glamping', name: t.workWithUs.serviceGlamping, icon: '⛺', category: 'rentals' },
    
    // Nautica
    { id: 'boat', name: t.workWithUs.serviceBoat, icon: '⛵', category: 'nautical' },
    { id: 'yacht', name: t.workWithUs.serviceYacht, icon: '🛥️', category: 'nautical' },
    { id: 'dinghy', name: t.workWithUs.serviceDinghy, icon: '🚤', category: 'nautical' },
    { id: 'jet_ski', name: t.workWithUs.serviceJetSki, icon: '🌊', category: 'nautical' },
    { id: 'canoe', name: t.workWithUs.serviceCanoe, icon: '🛶', category: 'nautical' },
    { id: 'skipper', name: t.workWithUs.serviceSkipper, icon: '🧑‍✈️', category: 'nautical' },
    
    // Veicoli
    { id: 'car', name: t.workWithUs.serviceCar, icon: '🚗', category: 'vehicles' },
    { id: 'motorcycle', name: t.workWithUs.serviceMotorcycle, icon: '🏍️', category: 'vehicles' },
    { id: 'scooter', name: t.workWithUs.serviceScooter, icon: '🛵', category: 'vehicles' },
    { id: 'ebike', name: t.workWithUs.serviceEbike, icon: '🚲', category: 'vehicles' },
    { id: 'camper', name: t.workWithUs.serviceCamper, icon: '🚐', category: 'vehicles' },
    { id: 'van', name: t.workWithUs.serviceVan, icon: '🚚', category: 'vehicles' },
    
    // Emergenze
    { id: 'roadside', name: t.workWithUs.serviceRoadside, icon: '🚨', category: 'emergency' },
    { id: 'tow_truck', name: t.workWithUs.serviceTowTruck, icon: '🚛', category: 'emergency' },
    { id: 'emergency_plumber', name: t.workWithUs.serviceEmergencyPlumber, icon: '🚿', category: 'emergency' },
    { id: 'emergency_electrician', name: t.workWithUs.serviceEmergencyElectrician, icon: '⚡', category: 'emergency' },
    { id: 'emergency_locksmith', name: t.workWithUs.serviceEmergencyLocksmith, icon: '🔐', category: 'emergency' },
    
    // Altro
    { id: 'other', name: t.workWithUs.serviceOther, icon: '⚙️', category: 'other' },
  ];
  
  const [selectedServiceCategory, setSelectedServiceCategory] = useState<string>('all');

  // Handle logout for approved requests
  const handleLogout = async () => {
    try {
      const app = getFirebaseApp();
      const auth = getAuth(app);
      await signOut(auth);
      navigate('/auth');
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  useEffect(() => {
    loadUserData();
    loadZones();
  }, []);

  const loadUserData = async () => {
    try {
      const app = getFirebaseApp();
      const auth = getAuth(app);
      const user = auth.currentUser;
      
      if (user) {
        // Pre-fill name and email (doesn't require Firestore)
        setFormData(prev => ({ 
          ...prev, 
          fullName: user.displayName || '',
          email: user.email || ''
        }));
        
        // Try to check for existing request
        try {
          console.log('Checking for existing request for user:', user.uid);
          const request = await getUserWorkRequest(user.uid);
          console.log('Existing request found:', request);
          if (request) {
            setExistingRequest(request);
          }
        } catch (permError) {
          // Permissions error - log for debugging
          console.error('Error checking existing request:', permError);
        }
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const loadZones = async () => {
    try {
      const availableZones = await getAvailableZones();
      setZones(availableZones);
    } catch (error) {
      // Zones collection might not exist or have permissions issues
      console.log('Could not load zones, using empty list');
      setZones([]);
    }
  };

  const addBusiness = () => {
    setFormData(prev => ({
      ...prev,
      businesses: [...prev.businesses, { name: '', address: '', contact: '' }],
    }));
  };

  const removeBusiness = (index: number) => {
    setFormData(prev => ({
      ...prev,
      businesses: prev.businesses.filter((_, i) => i !== index),
    }));
  };

  const updateBusiness = (index: number, field: keyof BusinessInfo, value: string) => {
    setFormData(prev => ({
      ...prev,
      businesses: prev.businesses.map((b, i) => 
        i === index ? { ...b, [field]: value } : b
      ),
    }));
  };

  const handleSubmit = async () => {
    if (!selectedRole) return;
    
    setLoading(true);
    try {
      const app = getFirebaseApp();
      const auth = getAuth(app);
      const user = auth.currentUser;
      
      if (!user) {
        navigate('/auth');
        return;
      }

      const requestData: any = {
        type: selectedRole,
        userId: user.uid,
        userEmail: formData.email || user.email || '',
        fullName: formData.fullName,
        phone: formData.phone,
        desiredZone: formData.isNewZone ? formData.desiredZone : (formData.desiredZone || formData.existingZoneId),
        isNewZone: formData.isNewZone,
      };
      
      // Only add existingZoneId if not a new zone
      if (!formData.isNewZone && formData.existingZoneId) {
        requestData.existingZoneId = formData.existingZoneId;
      }
      
      // Only add businesses for zone_manager
      if (selectedRole === 'zone_manager' && formData.businesses.length > 0) {
        requestData.businesses = formData.businesses.filter(b => b.name.trim() !== '');
      }
      
      // Add restaurant specific data
      if (selectedRole === 'restaurant') {
        requestData.businessName = formData.businessName;
        requestData.businessAddress = formData.businessStreetNumber 
          ? `${formData.businessAddress}, ${formData.businessStreetNumber}` 
          : formData.businessAddress;
        requestData.vatNumber = formData.vatNumber;
        requestData.selfDelivery = formData.selfDelivery;
        requestData.cuisineType = formData.cuisineType;
        // If zone not covered and selfDelivery, mark as pending zone
        if (formData.isNewZone || !formData.existingZoneId) {
          requestData.pendingZone = true;
        }
      }
      
      // Add service provider specific data
      if (selectedRole === 'service_provider') {
        requestData.businessName = formData.businessName;
        requestData.businessAddress = formData.businessStreetNumber 
          ? `${formData.businessAddress}, ${formData.businessStreetNumber}` 
          : formData.businessAddress;
        requestData.vatNumber = formData.vatNumber;
        requestData.serviceType = formData.serviceType;
        requestData.customServiceType = formData.customServiceType;
        requestData.serviceDescription = formData.serviceDescription;
        requestData.selfDelivery = formData.selfDelivery; // Servizio di persona
        requestData.acceptsCash = formData.acceptsCash;
        requestData.hourlyRate = formData.hourlyRate;
        // Flag "occasionale" se manca P.IVA
        requestData.isOccasional = !formData.vatNumber || formData.vatNumber.trim() === '';
        // Service providers are approved as businesses with self delivery
        if (formData.isNewZone || !formData.existingZoneId) {
          requestData.pendingZone = true;
        }
      }
      
      await createWorkRequest(requestData);

      setStep('success');
    } catch (error) {
      console.error('Error submitting request:', error);
      alert('Error submitting request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium bg-yellow-100 text-yellow-800">
            <Clock className="w-4 h-4" />
            {t.workWithUs.requestPending}
          </span>
        );
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
            <CheckCircle className="w-4 h-4" />
            {t.workWithUs.requestApproved}
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-800">
            <XCircle className="w-4 h-4" />
            {t.workWithUs.requestRejected}
          </span>
        );
      default:
        return null;
    }
  };

  // If user has existing request, show status
  if (existingRequest) {
    return (
      <div className={`min-h-screen transition-colors ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
        <header className={`sticky top-0 z-10 transition-colors backdrop-blur-md ${isDark ? 'bg-gray-900/80 border-b border-amber-500/20' : 'bg-white/80 border-b border-gray-200'}`}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => navigate('/app')}
                  className={`p-2 rounded-full transition-colors ${isDark ? 'hover:bg-white/10' : 'hover:bg-gray-100'}`}
                >
                  <ArrowLeft className={`w-5 h-5 ${isDark ? 'text-gray-300' : 'text-gray-600'}`} />
                </button>
                <BrandLogo size="lg" subtitle={t.workWithUs.title} />
              </div>
              <UserHeader />
            </div>
          </div>
        </header>

        <div className="max-w-2xl mx-auto px-4 py-8">
          <div className={`rounded-2xl shadow-lg p-8 text-center ${isDark ? 'bg-gradient-to-b from-gray-800 to-gray-900 border border-amber-500/20' : 'bg-white'}`}>
            <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 ${isDark ? 'bg-gradient-to-br from-amber-500/20 to-amber-600/20 border border-amber-500/30' : 'bg-orange-100'}`}>
              {existingRequest.type === 'rider' ? (
                <Bike className={`w-10 h-10 ${isDark ? 'text-amber-400' : 'text-orange-600'}`} />
              ) : (
                <Briefcase className={`w-10 h-10 ${isDark ? 'text-amber-400' : 'text-orange-600'}`} />
              )}
            </div>
            
            <h2 className={`text-2xl font-bold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
              {existingRequest.type === 'rider' ? t.workWithUs.rider : t.workWithUs.zoneManager}
            </h2>
            
            <div className="mb-6">
              {getStatusBadge(existingRequest.status)}
            </div>
            
            <div className={`rounded-xl p-4 mb-6 text-left ${isDark ? 'bg-white/5 border border-white/10' : 'bg-gray-50'}`}>
              <p className={`text-sm mb-2 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                <strong className={isDark ? 'text-amber-400' : 'text-gray-900'}>{t.workWithUs.desiredZone}:</strong> {existingRequest.desiredZone}
              </p>
              <p className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                <strong className={isDark ? 'text-amber-400' : 'text-gray-900'}>{t.workWithUs.phone}:</strong> {existingRequest.phone}
              </p>
              {existingRequest.rejectionReason && (
                <p className="text-sm text-red-600 mt-2">
                  <strong>Note:</strong> {existingRequest.rejectionReason}
                </p>
              )}
            </div>
            
            {existingRequest.status === 'pending' && (
              <div className={`rounded-xl p-4 mb-4 ${isDark ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-yellow-50'}`}>
                <p className={`text-sm ${isDark ? 'text-amber-300' : 'text-yellow-800'}`}>
                  {t.workWithUs.requestPendingDesc}
                </p>
              </div>
            )}
            
            {existingRequest.status === 'approved' && (
              <div className="space-y-4">
                <div className={`rounded-xl p-4 ${isDark ? 'bg-green-500/10 border border-green-500/20' : 'bg-green-50'}`}>
                  <p className={`text-sm ${isDark ? 'text-green-300' : 'text-green-800'}`}>
                    {t.workWithUs.requestApprovedDesc}
                  </p>
                </div>
                <button
                  onClick={handleLogout}
                  className={`w-full py-3 rounded-xl font-semibold transition-all flex items-center justify-center gap-2 ${isDark ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-gray-900 hover:from-amber-400 hover:to-amber-500' : 'bg-orange-600 text-white hover:bg-orange-700'}`}
                >
                  <LogOut className="w-5 h-5" />
                  {t.workWithUs.logoutAndRelogin}
                </button>
              </div>
            )}
            
            {existingRequest.status === 'rejected' && (
              <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                {t.workWithUs.requestSentDesc}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Success screen
  if (step === 'success') {
    return (
      <div className={`min-h-screen flex items-center justify-center p-4 transition-colors ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
        <div className={`rounded-2xl shadow-lg p-8 max-w-md w-full text-center ${isDark ? 'bg-gradient-to-b from-gray-800 to-gray-900 border border-amber-500/20' : 'bg-white'}`}>
          <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 ${isDark ? 'bg-gradient-to-br from-green-500/20 to-green-600/20 border border-green-500/30' : 'bg-green-100'}`}>
            <CheckCircle className={`w-10 h-10 ${isDark ? 'text-green-400' : 'text-green-600'}`} />
          </div>
          <h2 className={`text-2xl font-bold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.workWithUs.requestSent}</h2>
          <p className={`mb-6 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t.workWithUs.requestSentDesc}</p>
          <button
            onClick={() => navigate('/app')}
            className={`w-full py-3 rounded-xl font-semibold transition-all ${isDark ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-gray-900 hover:from-amber-400 hover:to-amber-500' : 'bg-orange-600 text-white hover:bg-orange-700'}`}
          >
            {t.common.back}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen transition-colors ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
      {/* Header */}
      <header className={`sticky top-0 z-10 transition-colors backdrop-blur-md ${isDark ? 'bg-gray-900/80 border-b border-amber-500/20' : 'bg-white/80 border-b border-gray-200'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <button
                onClick={() => step === 'form' ? setStep('info') : navigate('/app')}
                className={`p-2 rounded-full transition-colors ${isDark ? 'hover:bg-white/10' : 'hover:bg-gray-100'}`}
              >
                <ArrowLeft className={`w-5 h-5 ${isDark ? 'text-gray-300' : 'text-gray-600'}`} />
              </button>
              <BrandLogo size="lg" subtitle={t.workWithUs.title} />
            </div>
            <UserHeader />
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {step === 'info' ? (
          <>
            {/* Hero Section */}
            <div className="text-center mb-8">
              <h1 className={`text-3xl font-bold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.workWithUs.title}</h1>
              <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>{t.workWithUs.subtitle}</p>
            </div>

            {/* Role Selection */}
            <div className="mb-8">
              <h2 className={`text-xl font-bold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.workWithUs.chooseRole}</h2>
              <div className="grid md:grid-cols-2 gap-4">
                {/* Zone Manager Card */}
                <div 
                  onClick={() => setSelectedRole('zone_manager')}
                  className={`rounded-2xl p-6 cursor-pointer transition-all border ${isDark ? 'bg-gradient-to-b from-gray-800 to-gray-900' : 'bg-white shadow'} ${
                    selectedRole === 'zone_manager' 
                      ? isDark ? 'border-amber-500 shadow-lg shadow-amber-500/20' : 'ring-2 ring-orange-500 shadow-lg'
                      : isDark ? 'border-white/10 hover:border-amber-500/50' : 'border-gray-200 hover:shadow-md'
                  }`}
                >
                  <div className="flex items-center gap-4 mb-4">
                    <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${isDark ? 'bg-purple-500/20 border border-purple-500/30' : 'bg-purple-100'}`}>
                      <Briefcase className={`w-7 h-7 ${isDark ? 'text-purple-400' : 'text-purple-600'}`} />
                    </div>
                    <div>
                      <h3 className={`font-bold text-lg ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.workWithUs.zoneManager}</h3>
                      <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t.workWithUs.zoneManagerDesc}</p>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <p className={`text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{t.workWithUs.zoneManagerRequirements}:</p>
                    <ul className={`text-sm space-y-1 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                      <li className="flex items-start gap-2">
                        <Users className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-purple-400' : 'text-purple-500'}`} />
                        {t.workWithUs.zoneManagerReq1}
                      </li>
                      <li className="flex items-start gap-2">
                        <FileText className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-purple-400' : 'text-purple-500'}`} />
                        {t.workWithUs.zoneManagerReq2}
                      </li>
                      <li className="flex items-start gap-2">
                        <FileText className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-purple-400' : 'text-purple-500'}`} />
                        {t.workWithUs.zoneManagerReq3}
                      </li>
                      <li className="flex items-start gap-2">
                        <MapPin className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-purple-400' : 'text-purple-500'}`} />
                        {t.workWithUs.zoneManagerReq4}
                      </li>
                    </ul>
                  </div>
                </div>

                {/* Rider Card */}
                <div 
                  onClick={() => setSelectedRole('rider')}
                  className={`rounded-2xl p-6 cursor-pointer transition-all border ${isDark ? 'bg-gradient-to-b from-gray-800 to-gray-900' : 'bg-white shadow'} ${
                    selectedRole === 'rider' 
                      ? isDark ? 'border-amber-500 shadow-lg shadow-amber-500/20' : 'ring-2 ring-orange-500 shadow-lg'
                      : isDark ? 'border-white/10 hover:border-amber-500/50' : 'border-gray-200 hover:shadow-md'
                  }`}
                >
                  <div className="flex items-center gap-4 mb-4">
                    <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${isDark ? 'bg-green-500/20 border border-green-500/30' : 'bg-green-100'}`}>
                      <Bike className={`w-7 h-7 ${isDark ? 'text-green-400' : 'text-green-600'}`} />
                    </div>
                    <div>
                      <h3 className={`font-bold text-lg ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.workWithUs.rider}</h3>
                      <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t.workWithUs.riderDesc}</p>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <p className={`text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{t.workWithUs.riderRequirements}:</p>
                    <ul className={`text-sm space-y-1 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                      <li className="flex items-start gap-2">
                        <FileText className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-green-400' : 'text-green-500'}`} />
                        {t.workWithUs.riderReq1}
                      </li>
                      <li className="flex items-start gap-2">
                        <Bike className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-green-400' : 'text-green-500'}`} />
                        {t.workWithUs.riderReq2}
                      </li>
                      <li className="flex items-start gap-2">
                        <MapPin className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-green-400' : 'text-green-500'}`} />
                        {t.workWithUs.riderReq3}
                      </li>
                      <li className="flex items-start gap-2">
                        <Clock className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-green-400' : 'text-green-500'}`} />
                        {t.workWithUs.riderReq4}
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Restaurant Card - Full Width */}
              <div 
                onClick={() => setSelectedRole('restaurant')}
                className={`rounded-2xl p-6 cursor-pointer transition-all mt-4 border ${isDark ? 'bg-gradient-to-b from-gray-800 to-gray-900' : 'bg-white shadow'} ${
                  selectedRole === 'restaurant' 
                    ? isDark ? 'border-amber-500 shadow-lg shadow-amber-500/20' : 'ring-2 ring-orange-500 shadow-lg'
                    : isDark ? 'border-white/10 hover:border-amber-500/50' : 'border-gray-200 hover:shadow-md'
                }`}
              >
                <div className="flex items-center gap-4 mb-4">
                  <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${isDark ? 'bg-orange-500/20 border border-orange-500/30' : 'bg-orange-100'}`}>
                    <Store className={`w-7 h-7 ${isDark ? 'text-orange-400' : 'text-orange-600'}`} />
                  </div>
                  <div>
                    <h3 className={`font-bold text-lg ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.workWithUs.restaurant || 'Attività / Ristorante'}</h3>
                    <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t.workWithUs.restaurantDesc || 'Porta la tua attività sulla piattaforma'}</p>
                  </div>
                </div>
                
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <p className={`text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{t.workWithUs.restaurantRequirements || 'Requisiti'}:</p>
                    <ul className={`text-sm space-y-1 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                      <li className="flex items-start gap-2">
                        <FileText className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-orange-400' : 'text-orange-500'}`} />
                        {t.workWithUs.restaurantReq1 || 'Partita IVA / Codice Fiscale'}
                      </li>
                      <li className="flex items-start gap-2">
                        <Store className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-orange-400' : 'text-orange-500'}`} />
                        {t.workWithUs.restaurantReq2 || 'Attività commerciale attiva'}
                      </li>
                      <li className="flex items-start gap-2">
                        <MapPin className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-orange-400' : 'text-orange-500'}`} />
                        {t.workWithUs.restaurantReq3 || 'Indirizzo fisico'}
                      </li>
                    </ul>
                  </div>
                  <div className={`rounded-xl p-3 ${isDark ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-amber-50'}`}>
                    <div className="flex items-start gap-2">
                      <Truck className={`w-5 h-5 mt-0.5 flex-shrink-0 ${isDark ? 'text-amber-400' : 'text-amber-600'}`} />
                      <div>
                        <p className={`text-sm font-medium ${isDark ? 'text-amber-300' : 'text-amber-800'}`}>{t.workWithUs.selfDeliveryOption || 'Opzione "Consegniamo Noi"'}</p>
                        <p className={`text-xs ${isDark ? 'text-amber-400/80' : 'text-amber-700'}`}>{t.workWithUs.selfDeliveryDesc || 'Se la tua zona non è ancora coperta, puoi gestire le consegne autonomamente'}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Service Provider Card - Full Width */}
              <div 
                onClick={() => setSelectedRole('service_provider')}
                className={`rounded-2xl p-6 cursor-pointer transition-all mt-4 border ${isDark ? 'bg-gradient-to-b from-gray-800 to-gray-900' : 'bg-white shadow'} ${
                  selectedRole === 'service_provider' 
                    ? isDark ? 'border-amber-500 shadow-lg shadow-amber-500/20' : 'ring-2 ring-blue-500 shadow-lg'
                    : isDark ? 'border-white/10 hover:border-amber-500/50' : 'border-gray-200 hover:shadow-md'
                }`}
              >
                <div className="flex items-center gap-4 mb-4">
                  <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${isDark ? 'bg-blue-500/20 border border-blue-500/30' : 'bg-blue-100'}`}>
                    <Wrench className={`w-7 h-7 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                  </div>
                  <div>
                    <h3 className={`font-bold text-lg ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.workWithUs.serviceProvider}</h3>
                    <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t.workWithUs.serviceProviderDesc}</p>
                  </div>
                </div>
                
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <p className={`text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{t.workWithUs.zoneManagerRequirements}:</p>
                    <ul className={`text-sm space-y-1 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                      <li className="flex items-start gap-2">
                        <FileText className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-blue-400' : 'text-blue-500'}`} />
                        {t.workWithUs.serviceProviderReq1}
                      </li>
                      <li className="flex items-start gap-2">
                        <Wrench className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-blue-400' : 'text-blue-500'}`} />
                        {t.workWithUs.serviceProviderReq2}
                      </li>
                      <li className="flex items-start gap-2">
                        <MapPin className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-blue-400' : 'text-blue-500'}`} />
                        {t.workWithUs.serviceProviderReq3}
                      </li>
                    </ul>
                  </div>
                  <div className={`rounded-xl p-3 ${isDark ? 'bg-blue-500/10 border border-blue-500/20' : 'bg-blue-50'}`}>
                    <div className="flex items-start gap-2">
                      <Info className={`w-5 h-5 mt-0.5 flex-shrink-0 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                      <div>
                        <p className={`text-sm font-medium ${isDark ? 'text-blue-300' : 'text-blue-800'}`}>{t.workWithUs.autonomousServices}</p>
                        <p className={`text-xs ${isDark ? 'text-blue-400/80' : 'text-blue-700'}`}>{t.workWithUs.autonomousServicesDesc}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* How it Works */}
            <div className={`rounded-2xl p-6 mb-8 ${isDark ? 'bg-gradient-to-b from-gray-800 to-gray-900 border border-white/10' : 'bg-white shadow'}`}>
              <h2 className={`text-xl font-bold mb-4 flex items-center gap-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                <Info className={`w-5 h-5 ${isDark ? 'text-amber-400' : 'text-orange-500'}`} />
                {t.workWithUs.howItWorks}
              </h2>
              
              <div className="space-y-4">
                <div className={`rounded-xl p-4 ${isDark ? 'bg-blue-500/10 border border-blue-500/20' : 'bg-blue-50'}`}>
                  <h3 className={`font-semibold mb-2 ${isDark ? 'text-blue-300' : 'text-blue-800'}`}>{t.workWithUs.contractType}</h3>
                  <p className={`text-sm ${isDark ? 'text-blue-400/80' : 'text-blue-700'}`}>{t.workWithUs.contractDesc}</p>
                </div>
                
                <div className={`rounded-xl p-4 ${isDark ? 'bg-green-500/10 border border-green-500/20' : 'bg-green-50'}`}>
                  <h3 className={`font-semibold mb-2 flex items-center gap-2 ${isDark ? 'text-green-300' : 'text-green-800'}`}>
                    <DollarSign className="w-4 h-4" />
                    {t.workWithUs.paymentsTitle}
                  </h3>
                  <ul className={`text-sm space-y-2 ${isDark ? 'text-green-400/80' : 'text-green-700'}`}>
                    <li>• {t.workWithUs.paymentsZoneManager}</li>
                    <li>• {t.workWithUs.paymentsRider}</li>
                    <li>• {t.workWithUs.paymentMethod}</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Continue Button */}
            {selectedRole && (
              <button
                onClick={() => setStep('form')}
                className={`w-full py-4 rounded-xl font-bold text-lg transition-all ${isDark ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-gray-900 hover:from-amber-400 hover:to-amber-500' : 'bg-orange-600 text-white hover:bg-orange-700'}`}
              >
                {t.common.continue}
              </button>
            )}
          </>
        ) : (
          /* Form Step */
          <div className={`rounded-2xl shadow-lg p-6 ${isDark ? 'bg-gradient-to-b from-gray-800 to-gray-900 border border-amber-500/20' : 'bg-white'}`}>
            <h2 className={`text-xl font-bold mb-6 ${isDark ? 'text-white' : 'text-gray-900'}`}>
              {selectedRole === 'rider' 
                ? t.workWithUs.rider 
                : selectedRole === 'restaurant' 
                  ? t.workWithUs.restaurant 
                  : selectedRole === 'service_provider'
                    ? t.workWithUs.serviceProvider
                    : t.workWithUs.zoneManager}
            </h2>

            <div className="space-y-6">
              {/* Personal Info */}
              <div>
                <h3 className={`font-semibold mb-3 ${isDark ? 'text-amber-400' : 'text-gray-800'}`}>{t.workWithUs.personalInfo}</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      {t.workWithUs.fullName}
                    </label>
                    <input
                      type="text"
                      value={formData.fullName}
                      onChange={(e) => setFormData(prev => ({ ...prev, fullName: e.target.value }))}
                      className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      Email *
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                      className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                      placeholder="email@esempio.com"
                    />
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-4 mt-4">
                  <div>
                    <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      {t.workWithUs.phone}
                    </label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                      className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                    />
                  </div>
                </div>
              </div>

              {/* Zone Info - Only for Rider and Zone Manager */}
              {(selectedRole === 'rider' || selectedRole === 'zone_manager') && (
              <div>
                <h3 className={`font-semibold mb-3 ${isDark ? 'text-amber-400' : 'text-gray-800'}`}>{t.workWithUs.zoneInfo}</h3>
                
                <div className="flex gap-4 mb-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={!formData.isNewZone}
                      onChange={() => setFormData(prev => ({ ...prev, isNewZone: false }))}
                      className="w-4 h-4 text-orange-500"
                    />
                    <span className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{t.workWithUs.existingZone}</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={formData.isNewZone}
                      onChange={() => setFormData(prev => ({ ...prev, isNewZone: true }))}
                      className="w-4 h-4 text-orange-500"
                    />
                    <span className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{t.workWithUs.newZone}</span>
                  </label>
                </div>

                {formData.isNewZone ? (
                  <div>
                    <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      {t.workWithUs.desiredZone}
                    </label>
                    <input
                      type="text"
                      value={formData.desiredZone}
                      onChange={(e) => setFormData(prev => ({ ...prev, desiredZone: e.target.value }))}
                      placeholder={t.workWithUs.placeholderZone}
                      className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                    />
                    <p className={`text-xs mt-1 flex items-center gap-1 ${isDark ? 'text-amber-400' : 'text-orange-600'}`}>
                      <Info className="w-3 h-3" />
                      {t.workWithUs.zoneNotCoveredDesc}
                    </p>
                  </div>
                ) : (
                  <div>
                    <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      {t.workWithUs.existingZone}
                    </label>
                    <select
                      value={formData.existingZoneId}
                      onChange={(e) => {
                        const zone = zones.find(z => z.id === e.target.value);
                        setFormData(prev => ({ 
                          ...prev, 
                          existingZoneId: e.target.value,
                          desiredZone: zone?.name || ''
                        }));
                      }}
                      className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white' : 'bg-white border border-gray-300 text-gray-900'}`}
                    >
                      <option value="" className={isDark ? 'bg-gray-800' : ''}>{t.workWithUs.selectRole}</option>
                      {zones.map(zone => (
                        <option key={zone.id} value={zone.id} className={isDark ? 'bg-gray-800' : ''}>
                          {zone.name} {zone.hasManager ? '✓' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              )}

              {/* Documents Info - Only for Rider and Zone Manager */}
              {(selectedRole === 'rider' || selectedRole === 'zone_manager') && (
              <div className={`rounded-xl p-4 ${isDark ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-yellow-50'}`}>
                <h3 className={`font-semibold mb-2 flex items-center gap-2 ${isDark ? 'text-amber-300' : 'text-yellow-800'}`}>
                  <Upload className="w-4 h-4" />
                  {t.workWithUs.documents}
                </h3>
                <p className={`text-sm ${isDark ? 'text-amber-400/80' : 'text-yellow-700'}`}>
                  {selectedRole === 'rider' 
                    ? t.workWithUs.riderReq1 
                    : t.workWithUs.zoneManagerReq3}
                </p>
                <p className={`text-xs mt-2 ${isDark ? 'text-amber-400/60' : 'text-yellow-600'}`}>
                  * I documenti verranno richiesti dopo l'approvazione iniziale
                </p>
              </div>
              )}

              {/* Business List (Zone Manager only) */}
              {selectedRole === 'zone_manager' && (
                <div>
                  <h3 className={`font-semibold mb-2 ${isDark ? 'text-amber-400' : 'text-gray-800'}`}>{t.workWithUs.businessList}</h3>
                  <p className={`text-sm mb-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t.workWithUs.businessListDesc}</p>
                  
                  <div className="space-y-3">
                    {formData.businesses.map((business, index) => (
                      <div key={index} className={`rounded-lg p-4 ${isDark ? 'bg-white/5 border border-white/10' : 'bg-gray-50'}`}>
                        <div className="flex justify-between items-center mb-2">
                          <span className={`text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                            {t.workWithUs.businessName} #{index + 1}
                          </span>
                          {formData.businesses.length > 1 && (
                            <button
                              onClick={() => removeBusiness(index)}
                              className={`${isDark ? 'text-red-400 hover:text-red-300' : 'text-red-500 hover:text-red-700'}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                        <div className="grid md:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={business.name}
                            onChange={(e) => updateBusiness(index, 'name', e.target.value)}
                            placeholder={t.workWithUs.businessName}
                            className={`px-3 py-2 rounded-lg text-sm ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                          />
                          <input
                            type="text"
                            value={business.address}
                            onChange={(e) => updateBusiness(index, 'address', e.target.value)}
                            placeholder={t.workWithUs.businessAddress}
                            className={`px-3 py-2 rounded-lg text-sm ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                          />
                          <input
                            type="text"
                            value={business.contact}
                            onChange={(e) => updateBusiness(index, 'contact', e.target.value)}
                            placeholder={t.workWithUs.businessContact}
                            className={`px-3 py-2 rounded-lg text-sm ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  <button
                    onClick={addBusiness}
                    className={`mt-3 flex items-center gap-2 font-medium ${isDark ? 'text-amber-400 hover:text-amber-300' : 'text-orange-600 hover:text-orange-700'}`}
                  >
                    <Plus className="w-4 h-4" />
                    {t.workWithUs.addBusiness}
                  </button>
                  
                  {formData.businesses.length < 10 && (
                    <p className={`text-xs mt-2 ${isDark ? 'text-red-400' : 'text-red-500'}`}>
                      * {t.workWithUs.zoneManagerReq1}
                    </p>
                  )}
                </div>
              )}

              {/* Restaurant Form */}
              {selectedRole === 'restaurant' && (
                <div className="space-y-4">
                  <h3 className={`font-semibold mb-3 flex items-center gap-2 ${isDark ? 'text-amber-400' : 'text-gray-800'}`}>
                    <Store className={`w-5 h-5 ${isDark ? 'text-orange-400' : 'text-orange-500'}`} />
                    {t.workWithUs.restaurant}
                  </h3>
                  
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                        {t.workWithUs.businessNameLabel} *
                      </label>
                      <input
                        type="text"
                        value={formData.businessName}
                        onChange={(e) => setFormData(prev => ({ ...prev, businessName: e.target.value }))}
                        className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                        placeholder={t.workWithUs.placeholderBusinessNameRestaurant}
                      />
                    </div>
                    <div>
                      <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                        {t.workWithUs.vatNumberLabel} *
                      </label>
                      <input
                        type="text"
                        value={formData.vatNumber}
                        onChange={(e) => setFormData(prev => ({ ...prev, vatNumber: e.target.value }))}
                        className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                        placeholder={t.workWithUs.placeholderVatNumber}
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      {t.workWithUs.businessAddressLabel} *
                    </label>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <AddressAutocomplete
                          placeholder="Via Roma, 00100 Roma"
                          defaultValue={formData.businessAddress}
                          onAddressSelect={(address) => {
                            setFormData(prev => ({ 
                              ...prev, 
                              businessAddress: `${address.street}, ${address.postalCode} ${address.city}`,
                              businessStreetNumber: address.streetNumber || prev.businessStreetNumber
                            }));
                          }}
                        />
                      </div>
                      <div className="w-24">
                        <input
                          type="text"
                          value={formData.businessStreetNumber}
                          onChange={(e) => setFormData(prev => ({ ...prev, businessStreetNumber: e.target.value }))}
                          className={`w-full px-3 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                          placeholder={t.setup?.streetNumber || 'N°'}
                        />
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      {t.workWithUs.cuisineTypeLabel}
                    </label>
                    <select
                      value={formData.cuisineType}
                      onChange={(e) => setFormData(prev => ({ ...prev, cuisineType: e.target.value }))}
                      className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white' : 'bg-white border border-gray-300 text-gray-900'}`}
                    >
                      <option value="" className={isDark ? 'bg-gray-800' : ''}>{t.workWithUs.selectServiceType}...</option>
                      {CUISINE_TYPES.map(cuisine => (
                        <option key={cuisine.id} value={cuisine.id} className={isDark ? 'bg-gray-800' : ''}>
                          {cuisine.icon} {cuisine.name}
                        </option>
                      ))}
                    </select>
                    
                    {/* Custom cuisine type input when "other" is selected */}
                    {formData.cuisineType === 'other' && (
                      <input
                        type="text"
                        value={formData.customCuisineType}
                        onChange={(e) => setFormData(prev => ({ ...prev, customCuisineType: e.target.value }))}
                        className={`w-full mt-2 px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                        placeholder={t.workWithUs.customCuisineTypePlaceholder || "Specifica il tipo di attività..."}
                      />
                    )}
                  </div>
                  
                  {/* Zone Selection for Restaurant */}
                  <div>
                    <h4 className={`font-medium mb-3 ${isDark ? 'text-amber-400' : 'text-gray-800'}`}>{t.workWithUs.zoneInfo}</h4>
                    
                    <div className="flex gap-4 mb-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          checked={!formData.isNewZone}
                          onChange={() => setFormData(prev => ({ ...prev, isNewZone: false }))}
                          className="w-4 h-4 text-orange-500"
                        />
                        <span className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{t.workWithUs.existingZone}</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          checked={formData.isNewZone}
                          onChange={() => setFormData(prev => ({ ...prev, isNewZone: true }))}
                          className="w-4 h-4 text-orange-500"
                        />
                        <span className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{t.workWithUs.newZone}</span>
                      </label>
                    </div>

                    {formData.isNewZone ? (
                      <div>
                        <input
                          type="text"
                          value={formData.desiredZone}
                          onChange={(e) => setFormData(prev => ({ ...prev, desiredZone: e.target.value }))}
                          placeholder={t.workWithUs.placeholderZone}
                          className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                        />
                      </div>
                    ) : (
                      <div>
                        <select
                          value={formData.existingZoneId}
                          onChange={(e) => {
                            const zone = zones.find(z => z.id === e.target.value);
                            setFormData(prev => ({ 
                              ...prev, 
                              existingZoneId: e.target.value,
                              desiredZone: zone?.name || ''
                            }));
                          }}
                          className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white' : 'bg-white border border-gray-300 text-gray-900'}`}
                        >
                          <option value="" className={isDark ? 'bg-gray-800' : ''}>{t.setup.selectAZone}...</option>
                          {zones.map(zone => (
                            <option key={zone.id} value={zone.id} className={isDark ? 'bg-gray-800' : ''}>
                              {zone.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                  
                  {/* Self Delivery Option - Only show if zone not covered */}
                  {(formData.isNewZone || !formData.existingZoneId) && (
                    <div className={`rounded-xl p-4 ${isDark ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-amber-50'}`}>
                      <label className="flex items-start gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.selfDelivery}
                          onChange={(e) => setFormData(prev => ({ ...prev, selfDelivery: e.target.checked }))}
                          className="w-5 h-5 text-amber-500 rounded mt-0.5"
                        />
                        <div>
                          <span className={`font-semibold flex items-center gap-2 ${isDark ? 'text-amber-300' : 'text-gray-800'}`}>
                            <Truck className={`w-4 h-4 ${isDark ? 'text-amber-400' : 'text-amber-600'}`} />
                            {t.workWithUs.selfDeliveryOption}
                          </span>
                          <p className={`text-sm mt-1 ${isDark ? 'text-amber-400/80' : 'text-gray-600'}`}>
                            {t.workWithUs.selfDeliveryDesc}
                          </p>
                        </div>
                      </label>
                    </div>
                  )}
                </div>
              )}

              {/* Service Provider Form */}
              {selectedRole === 'service_provider' && (
                <div className="space-y-4">
                  <h3 className={`font-semibold mb-3 flex items-center gap-2 ${isDark ? 'text-amber-400' : 'text-gray-800'}`}>
                    <Wrench className={`w-5 h-5 ${isDark ? 'text-blue-400' : 'text-blue-500'}`} />
                    {t.workWithUs.serviceProvider}
                  </h3>
                  
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                        {t.workWithUs.businessName} *
                      </label>
                      <input
                        type="text"
                        value={formData.businessName}
                        onChange={(e) => setFormData(prev => ({ ...prev, businessName: e.target.value }))}
                        className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                        placeholder={t.workWithUs.placeholderBusinessName}
                      />
                    </div>
                    <div>
                      <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                        {t.workWithUs.vatNumberLabel} <span className="text-gray-500 font-normal">{t.workWithUs.vatOptional}</span>
                      </label>
                      <input
                        type="text"
                        value={formData.vatNumber}
                        onChange={(e) => setFormData(prev => ({ ...prev, vatNumber: e.target.value }))}
                        className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                        placeholder={t.workWithUs.vatOptionalPlaceholder}
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      {t.workWithUs.baseAddress} *
                    </label>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <AddressAutocomplete
                          placeholder="Via Roma, 00100 Roma"
                          defaultValue={formData.businessAddress}
                          onAddressSelect={(address) => {
                            setFormData(prev => ({ 
                              ...prev, 
                              businessAddress: `${address.street}, ${address.postalCode} ${address.city}`,
                              businessStreetNumber: address.streetNumber || prev.businessStreetNumber
                            }));
                          }}
                        />
                      </div>
                      <div className="w-24">
                        <input
                          type="text"
                          value={formData.businessStreetNumber}
                          onChange={(e) => setFormData(prev => ({ ...prev, businessStreetNumber: e.target.value }))}
                          className={`w-full px-3 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                          placeholder={t.setup?.streetNumber || 'N°'}
                        />
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      {t.workWithUs.serviceType} *
                    </label>
                    {/* Selettore Categorie */}
                    <div className="flex flex-wrap gap-2 mb-4">
                      <button
                        type="button"
                        onClick={() => setSelectedServiceCategory('all')}
                        className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                          selectedServiceCategory === 'all'
                            ? isDark ? 'bg-amber-500 text-gray-900' : 'bg-orange-500 text-white'
                            : isDark ? 'bg-white/10 text-gray-300 hover:bg-white/20' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        📋 {t.common.all}
                      </button>
                      {SERVICE_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSelectedServiceCategory(cat.id)}
                          className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                            selectedServiceCategory === cat.id
                              ? isDark ? 'bg-amber-500 text-gray-900' : 'bg-orange-500 text-white'
                              : isDark ? 'bg-white/10 text-gray-300 hover:bg-white/20' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          {cat.name}
                        </button>
                      ))}
                    </div>
                    
                    {/* Griglia Servizi Filtrati */}
                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      {t.workWithUs.selectServiceType} *
                    </label>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 max-h-64 overflow-y-auto p-1">
                      {SERVICE_TYPES
                        .filter(s => selectedServiceCategory === 'all' || s.category === selectedServiceCategory)
                        .map((service) => (
                        <button
                          key={service.id}
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, serviceType: service.id }))}
                          className={`p-3 rounded-lg border-2 transition-all ${
                            formData.serviceType === service.id
                              ? isDark ? 'border-amber-500 bg-amber-500/10 shadow-md shadow-amber-500/20' : 'border-orange-500 bg-orange-50 shadow-md'
                              : isDark ? 'border-white/20 bg-white/5 hover:border-amber-500/50 hover:shadow-sm' : 'border-gray-200 bg-white hover:border-orange-300 hover:shadow-sm'
                          }`}
                        >
                          <div className="text-2xl mb-1">{service.icon}</div>
                          <div className={`text-xs font-medium leading-tight ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{service.name}</div>
                        </button>
                      ))}
                    </div>
                    
                    {formData.serviceType === 'other' && (
                      <input
                        type="text"
                        value={formData.customServiceType}
                        onChange={(e) => setFormData(prev => ({ ...prev, customServiceType: e.target.value }))}
                        placeholder={t.workWithUs.placeholderCustomService}
                        className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent mt-2 ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                      />
                    )}
                  </div>
                  
                  <div>
                    <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      {t.workWithUs.serviceDescription}
                    </label>
                    <textarea
                      value={formData.serviceDescription}
                      onChange={(e) => setFormData(prev => ({ ...prev, serviceDescription: e.target.value }))}
                      className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                      rows={3}
                      placeholder={t.workWithUs.serviceDescriptionPlaceholder}
                    />
                  </div>
                  
                  {/* Tariffa e Modalità Pagamento */}
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                        {t.workWithUs.hourlyRate} {t.workWithUs.vatOptional}
                      </label>
                      <div className="relative">
                        <span className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? 'text-amber-400' : 'text-gray-500'}`}>€</span>
                        <input
                          type="number"
                          value={formData.hourlyRate}
                          onChange={(e) => setFormData(prev => ({ ...prev, hourlyRate: e.target.value }))}
                          className={`w-full pl-8 pr-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                          placeholder="25.00"
                        />
                      </div>
                    </div>
                  </div>
                  
                  {/* Effettuo Servizio di Persona */}
                  <div className={`rounded-xl p-4 ${isDark ? 'bg-blue-500/10 border border-blue-500/20' : 'bg-blue-50'}`}>
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.selfDelivery}
                        onChange={(e) => setFormData(prev => ({ ...prev, selfDelivery: e.target.checked }))}
                        className="w-5 h-5 text-blue-500 rounded mt-0.5"
                      />
                      <div>
                        <span className={`font-semibold flex items-center gap-2 ${isDark ? 'text-blue-300' : 'text-gray-800'}`}>
                          <Truck className={`w-4 h-4 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                          {t.workWithUs.personalService}
                        </span>
                        <p className={`text-sm mt-1 ${isDark ? 'text-blue-400/80' : 'text-gray-600'}`}>
                          {t.workWithUs.personalServiceHint}
                        </p>
                      </div>
                    </label>
                  </div>
                  
                  {/* Accetta Contanti */}
                  <div className={`rounded-xl p-4 ${isDark ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-amber-50'}`}>
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.acceptsCash}
                        onChange={(e) => setFormData(prev => ({ ...prev, acceptsCash: e.target.checked }))}
                        className="w-5 h-5 text-amber-500 rounded mt-0.5"
                      />
                      <div>
                        <span className={`font-semibold flex items-center gap-2 ${isDark ? 'text-amber-300' : 'text-gray-800'}`}>
                          💵 {t.workWithUs.acceptsCash}
                        </span>
                        <p className={`text-sm mt-1 ${isDark ? 'text-amber-400/80' : 'text-gray-600'}`}>
                          {t.workWithUs.acceptsCashHint}
                        </p>
                      </div>
                    </label>
                  </div>
                  
                  {/* Info Abbonamento */}
                  {(formData.selfDelivery || formData.acceptsCash) && (
                    <div className={`rounded-xl p-4 ${isDark ? 'bg-gradient-to-r from-purple-500/10 to-pink-500/10 border border-purple-500/20' : 'bg-gradient-to-r from-purple-50 to-pink-50'}`}>
                      <h4 className={`font-semibold mb-2 flex items-center gap-2 ${isDark ? 'text-purple-300' : 'text-purple-800'}`}>
                        🎁 {t.workWithUs.trialPeriod} - {t.workWithUs.trialDays}
                      </h4>
                      <p className={`text-sm mb-3 ${isDark ? 'text-purple-400/80' : 'text-purple-700'}`}>
                        {t.workWithUs.trialDescription} {t.workWithUs.afterTrial}
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <div className={`rounded-lg p-3 ${isDark ? 'bg-white/5 border border-purple-500/20' : 'bg-white border border-purple-100'}`}>
                          <p className={`font-bold ${isDark ? 'text-purple-300' : 'text-purple-800'}`}>€29.99{t.workWithUs.perMonth}</p>
                          <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{t.workWithUs.monthlyPlan}</p>
                        </div>
                        <div className={`rounded-lg p-3 ${isDark ? 'bg-white/5 border border-purple-500/20' : 'bg-white border border-purple-100'}`}>
                          <p className={`font-bold ${isDark ? 'text-purple-300' : 'text-purple-800'}`}>€299.99{t.workWithUs.perYear}</p>
                          <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{t.workWithUs.annualPlan} ({t.workWithUs.twoMonthsFree})</p>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  {/* Zone Selection */}
                  <div>
                    <h4 className={`font-medium mb-3 ${isDark ? 'text-amber-400' : 'text-gray-800'}`}>{t.workWithUs.zoneInfo}</h4>
                    
                    <div className="flex items-center gap-4 mb-3">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          checked={!formData.isNewZone}
                          onChange={() => setFormData(prev => ({ ...prev, isNewZone: false }))}
                          className="w-4 h-4 text-orange-500"
                        />
                        <span className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{t.workWithUs.existingZone}</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          checked={formData.isNewZone}
                          onChange={() => setFormData(prev => ({ ...prev, isNewZone: true }))}
                          className="w-4 h-4 text-orange-500"
                        />
                        <span className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{t.workWithUs.newZone}</span>
                      </label>
                    </div>

                    {formData.isNewZone ? (
                      <input
                        type="text"
                        value={formData.desiredZone}
                        onChange={(e) => setFormData(prev => ({ ...prev, desiredZone: e.target.value }))}
                        placeholder={t.workWithUs.placeholderZone}
                        className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white placeholder-gray-500' : 'bg-white border border-gray-300 text-gray-900'}`}
                      />
                    ) : (
                      <select
                        value={formData.existingZoneId}
                        onChange={(e) => {
                          const zone = zones.find(z => z.id === e.target.value);
                          setFormData(prev => ({ 
                            ...prev, 
                            existingZoneId: e.target.value,
                            desiredZone: zone?.name || ''
                          }));
                        }}
                        className={`w-full px-4 py-2 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent ${isDark ? 'bg-white/5 border border-white/20 text-white' : 'bg-white border border-gray-300 text-gray-900'}`}
                      >
                        <option value="" className={isDark ? 'bg-gray-800' : ''}>{t.setup.selectAZone}...</option>
                        {zones.map(zone => (
                          <option key={zone.id} value={zone.id} className={isDark ? 'bg-gray-800' : ''}>
                            {zone.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <button
                onClick={handleSubmit}
                disabled={
                  loading || 
                  !formData.fullName || 
                  !formData.email || 
                  !formData.phone || 
                  (!formData.desiredZone && !formData.existingZoneId) ||
                  (selectedRole === 'restaurant' && (!formData.businessName || (!formData.businessAddress && !formData.businessStreetNumber))) ||
                  (selectedRole === 'service_provider' && (!formData.businessName || (!formData.businessAddress && !formData.businessStreetNumber) || !formData.serviceType))
                }
                className={`w-full py-4 rounded-xl font-bold text-lg transition-all ${
                  loading || 
                  !formData.fullName || 
                  !formData.email || 
                  !formData.phone || 
                  (!formData.desiredZone && !formData.existingZoneId) ||
                  (selectedRole === 'restaurant' && (!formData.businessName || (!formData.businessAddress && !formData.businessStreetNumber))) ||
                  (selectedRole === 'service_provider' && (!formData.businessName || (!formData.businessAddress && !formData.businessStreetNumber) || !formData.serviceType))
                    ? isDark ? 'bg-gray-700 text-gray-500 cursor-not-allowed' : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : isDark ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-gray-900 hover:from-amber-400 hover:to-amber-500' : 'bg-orange-600 text-white hover:bg-orange-700'
                }`}
              >
                {loading ? '...' : t.workWithUs.submitRequest}
              </button>
              
              {/* Nota per lavoratori occasionali */}
              {selectedRole === 'service_provider' && !formData.vatNumber && (
                <p className={`text-center text-sm mt-2 ${isDark ? 'text-amber-400' : 'text-orange-600'}`}>
                  ⚠️ {t.workWithUs.occasionalWorkerNote}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
