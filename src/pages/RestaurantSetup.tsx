import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Phone, User, Save, ChevronDown, ChevronUp, Key, CheckCircle, XCircle, Store, MapPin, Clock, Globe } from 'lucide-react';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, updateDoc, getDoc, setDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';
import { getApp } from 'firebase/app';
import { isValidInviteCode, getRoleFromCode } from '../services/emailService';
import { useLanguage } from '../i18n/LanguageContext';
import AddressAutocomplete from '../components/AddressAutocomplete';

interface Zone {
  id: string;
  name: string;
  city: string;
}

// Lista prefissi telefonici
const PHONE_PREFIXES = [
  { code: '+39', country: '🇮🇹 Italia', flag: '🇮🇹' },
  { code: '+1', country: '🇺🇸 Stati Uniti', flag: '🇺🇸' },
  { code: '+44', country: '🇬🇧 Regno Unito', flag: '🇬🇧' },
  { code: '+33', country: '🇫🇷 Francia', flag: '🇫🇷' },
  { code: '+49', country: '🇩🇪 Germania', flag: '🇩🇪' },
  { code: '+34', country: '🇪🇸 Spagna', flag: '🇪🇸' },
];

const CUISINE_TYPES = [
  { id: 'italian', name: 'Italiana', icon: '🍝' },
  { id: 'pizza', name: 'Pizzeria', icon: '🍕' },
  { id: 'sushi', name: 'Sushi', icon: '🍣' },
  { id: 'burger', name: 'Hamburger', icon: '🍔' },
  { id: 'chinese', name: 'Cinese', icon: '🥡' },
  { id: 'mexican', name: 'Messicano', icon: '🌮' },
  { id: 'indian', name: 'Indiano', icon: '🍛' },
  { id: 'kebab', name: 'Kebab', icon: '🥙' },
  { id: 'dessert', name: 'Dolci', icon: '🍰' },
  { id: 'healthy', name: 'Healthy', icon: '🥗' },
];

export default function RestaurantSetup() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [showPrefixDropdown, setShowPrefixDropdown] = useState(false);
  const [showZoneDropdown, setShowZoneDropdown] = useState(false);
  const [availableZones, setAvailableZones] = useState<Zone[]>([]);
  const [showManualAddress, setShowManualAddress] = useState(false);
  
  // Step e verifica codice
  const [currentStep, setCurrentStep] = useState(1);
  const [inviteCode, setInviteCode] = useState('');
  const [codeVerified, setCodeVerified] = useState(false);
  const [codeError, setCodeError] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [restaurantName, setRestaurantName] = useState('');
  
  const [formData, setFormData] = useState({
    // Dati proprietario
    firstName: '',
    lastName: '',
    phonePrefix: '+39',
    phoneNumber: '',
    // Dati ristorante
    restaurantName: '',
    description: '',
    street: '',
    streetNumber: '',
    city: '',
    postalCode: '',
    cuisineTypes: [] as string[],
    // Orari
    openTime: '11:00',
    closeTime: '23:00',
    deliveryRadius: 5,
    minOrder: 10,
    // Zona
    zoneId: '',
    zoneName: '',
  });

  useEffect(() => {
    checkExistingInvite();
    loadZones();
  }, []);

  const loadZones = async () => {
    try {
      const app = getApp();
      const db = getFirestore(app);
      const zonesSnapshot = await getDocs(collection(db, 'zones'));
      const zonesData: Zone[] = [];
      zonesSnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.isActive !== false) {
          zonesData.push({
            id: docSnap.id,
            name: data.name || docSnap.id,
            city: data.city || '',
          });
        }
      });
      setAvailableZones(zonesData);
    } catch (error) {
      console.error('Error loading zones:', error);
    }
  };

  const checkExistingInvite = async () => {
    try {
      const app = getApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      const user = auth.currentUser;

      if (!user) return;

      // Controlla documento utente
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        if (userData.inviteCode && userData.role === 'restaurant') {
          if (userData.restaurantName) {
            setRestaurantName(userData.restaurantName);
            setFormData(prev => ({ ...prev, restaurantName: userData.restaurantName }));
          }
          return;
        }
      }

      // Controlla pending restaurants
      if (user.email) {
        const pendingDoc = await getDoc(doc(db, 'pendingRestaurants', user.email.toLowerCase()));
        if (pendingDoc.exists()) {
          const data = pendingDoc.data();
          if (data.restaurantName) {
            setRestaurantName(data.restaurantName);
            setFormData(prev => ({ ...prev, restaurantName: data.restaurantName }));
          }
          return;
        }
      }
    } catch (error) {
      console.error('Error checking invite:', error);
    }
  };

  const verifyCode = async () => {
    const code = inviteCode.toUpperCase().trim();
    
    if (!code) {
      setCodeError(t.setup.enterActivationCode);
      return;
    }

    if (!isValidInviteCode(code)) {
      setCodeError(t.setup.invalidCodeFormat);
      return;
    }

    const role = getRoleFromCode(code);
    if (role !== 'restaurant') {
      setCodeError(t.setup.codeNotForThisRole);
      return;
    }

    setVerifyingCode(true);
    setCodeError('');

    try {
      const app = getApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      const user = auth.currentUser;

      if (!user) {
        setCodeError(t.setup.userNotAuthenticated);
        setVerifyingCode(false);
        return;
      }

      // Controlla documento utente
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        if (userData.inviteCode === code && userData.role === 'restaurant') {
          setCodeVerified(true);
          setCurrentStep(2);
          if (userData.restaurantName) {
            setFormData(prev => ({ ...prev, restaurantName: userData.restaurantName }));
          }
          return;
        }
      }

      // Controlla pending restaurants
      if (user.email) {
        const pendingDoc = await getDoc(doc(db, 'pendingRestaurants', user.email.toLowerCase()));
        if (pendingDoc.exists()) {
          const pendingData = pendingDoc.data();
          if (pendingData.inviteCode === code) {
            setCodeVerified(true);
            setCurrentStep(2);
            if (pendingData.restaurantName) {
              setFormData(prev => ({ ...prev, restaurantName: pendingData.restaurantName }));
            }
            return;
          }
        }
      }

      setCodeError(t.setup.codeNotCorrect);
    } catch (error) {
      console.error('Error verifying code:', error);
      setCodeError(t.setup.errorDuringVerification);
    } finally {
      setVerifyingCode(false);
    }
  };

  const isPhoneValid = () => {
    const phoneDigits = formData.phoneNumber.replace(/\D/g, '');
    return phoneDigits.length >= 6 && phoneDigits.length <= 15;
  };

  const toggleCuisine = (cuisineId: string) => {
    setFormData(prev => ({
      ...prev,
      cuisineTypes: prev.cuisineTypes.includes(cuisineId)
        ? prev.cuisineTypes.filter(c => c !== cuisineId)
        : [...prev.cuisineTypes, cuisineId]
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.firstName || !formData.lastName || !formData.phoneNumber || !isPhoneValid()) {
      alert(t.setup.fillAllRequiredFields);
      return;
    }

    if (!formData.restaurantName || !formData.street || !formData.city) {
      alert(t.setup.fillAllRequiredFields);
      return;
    }

    if (formData.cuisineTypes.length === 0) {
      alert(t.setup.selectAtLeastOneCuisine);
      return;
    }

    setLoading(true);

    try {
      const app = getApp();
      const auth = getAuth(app);
      const db = getFirestore(app);
      const user = auth.currentUser;

      if (!user) {
        alert(t.setup.userNotAuthenticated);
        return;
      }

      const restaurantId = `rest_${user.uid}`;

      // Aggiorna documento utente
      await updateDoc(doc(db, 'users', user.uid), {
        firstName: formData.firstName,
        lastName: formData.lastName,
        phoneNumber: `${formData.phonePrefix} ${formData.phoneNumber}`,
        restaurantId: restaurantId,
        restaurantName: formData.restaurantName,
        isSetupComplete: true,
        updatedAt: new Date(),
      });

      // Crea/aggiorna documento ristorante
      await setDoc(doc(db, 'restaurants', restaurantId), {
        name: formData.restaurantName,
        description: formData.description,
        ownerId: user.uid,
        ownerName: `${formData.firstName} ${formData.lastName}`,
        email: user.email,
        phone: `${formData.phonePrefix} ${formData.phoneNumber}`,
        address: {
          street: formData.street,
          streetNumber: formData.streetNumber,
          city: formData.city,
          postalCode: formData.postalCode,
        },
        cuisineTypes: formData.cuisineTypes,
        openTime: formData.openTime,
        closeTime: formData.closeTime,
        deliveryRadius: formData.deliveryRadius,
        minOrder: formData.minOrder,
        zoneId: formData.zoneId || null,
        zoneName: formData.zoneName || null,
        isActive: true, // Attivo dopo setup completato
        isApproved: true, // Approvato dopo setup completato
        rating: 0,
        totalOrders: 0,
        totalReviews: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        setupCompletedAt: new Date(),
      }, { merge: true });

      // Elimina il pending restaurant se esiste
      if (user.email) {
        try {
          await deleteDoc(doc(db, 'pendingRestaurants', user.email.toLowerCase()));
        } catch (e) {
          // Ignora se non esiste
        }
      }

      // Aggiorna localStorage
      const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
      localStorage.setItem('user', JSON.stringify({
        ...storedUser,
        firstName: formData.firstName,
        lastName: formData.lastName,
        restaurantId: restaurantId,
        restaurantName: formData.restaurantName,
        isSetupComplete: true,
      }));

      navigate('/restaurant');
    } catch (error) {
      console.error('Error updating profile:', error);
      alert(t.setup.errorSaving);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-black flex items-center justify-center p-4">
      {/* Superlux background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-20 right-10 w-80 h-80 bg-gray-400/10 rounded-full blur-3xl" />
      </div>
      
      <div className="relative bg-gradient-to-b from-gray-800/90 to-gray-900/90 backdrop-blur-sm rounded-3xl shadow-2xl max-w-3xl w-full p-8 max-h-[90vh] overflow-y-auto border border-amber-500/20">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-16 h-16 bg-gradient-to-br from-amber-500 to-amber-600 rounded-2xl flex items-center justify-center shadow-lg">
              <Store className="w-8 h-8 text-gray-900" />
            </div>
          </div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-amber-400 to-amber-500 bg-clip-text text-transparent mb-2">{t.setup.welcomeToIbiza}</h2>
          <p className="text-gray-400">
            {currentStep === 1 ? t.setup.enterInviteCode : t.setup.completeRestaurantProfile}
          </p>
          {restaurantName && (
            <p className="text-orange-600 font-semibold mt-2">🏪 {restaurantName}</p>
          )}
        </div>

        {/* Progress Steps */}
        <div className="flex items-center justify-center mb-8">
          <div className="flex items-center">
            <div className={`flex items-center justify-center w-10 h-10 rounded-full font-semibold transition-all ${
              currentStep >= 1 ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-gray-900 shadow-lg' : 'bg-gray-700 text-gray-400'
            }`}>
              {codeVerified ? <CheckCircle className="w-5 h-5" /> : <Key className="w-5 h-5" />}
            </div>
            <div className={`w-20 h-1 transition-all ${currentStep >= 2 ? 'bg-gradient-to-r from-amber-500 to-amber-600' : 'bg-gray-700'}`} />
            <div className={`flex items-center justify-center w-10 h-10 rounded-full font-semibold transition-all ${
              currentStep >= 2 ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-gray-900 shadow-lg' : 'bg-gray-700 text-gray-400'
            }`}>
              <Store className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Step 1: Verifica Codice */}
        {currentStep === 1 && (
          <div className="space-y-6">
            <div className="bg-gray-700/50 rounded-2xl p-6 text-center border border-amber-500/20">
              <div className="w-16 h-16 bg-gradient-to-br from-amber-500 to-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                <Key className="w-8 h-8 text-gray-900" />
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">{t.setup.inviteCode}</h3>
              <p className="text-gray-400 text-sm mb-6">
                {t.setup.enterCodeReceivedByEmail}
              </p>
              
              <div className="max-w-xs mx-auto">
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => {
                    setInviteCode(e.target.value.toUpperCase());
                    setCodeError('');
                  }}
                  placeholder="RS-XXXXXX"
                  className={`w-full px-4 py-4 text-center text-2xl font-mono tracking-widest border-2 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent bg-gray-800 text-white ${
                    codeError ? 'border-red-500 bg-red-900/20' : 'border-gray-600'
                  }`}
                  maxLength={9}
                />
                {codeError && (
                  <p className="mt-2 text-sm text-red-400 flex items-center justify-center gap-1">
                    <XCircle className="w-4 h-4" />
                    {codeError}
                  </p>
                )}
              </div>
              
              <button
                type="button"
                onClick={verifyCode}
                disabled={verifyingCode || !inviteCode}
                className="mt-6 px-8 py-3 bg-gradient-to-r from-amber-500 to-amber-600 text-gray-900 rounded-xl font-semibold hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl"
              >
                {verifyingCode ? (
                  <span className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-gray-900"></div>
                    {t.setup.verifying}
                  </span>
                ) : (
                  t.setup.verifyCode
                )}
              </button>
            </div>
            
            <div className="text-center text-sm text-gray-500">
              <p>{t.setup.didNotReceiveCode}</p>
            </div>
          </div>
        )}

        {/* Step 2: Form Dati */}
        {currentStep === 2 && (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Dati Proprietario */}
          <div className="bg-gray-700/50 rounded-lg p-4 border border-gray-600">
            <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
              <User className="w-5 h-5 text-amber-400" />
              {t.setup.ownerData}
            </h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">{t.setup.firstName} *</label>
                <input
                  type="text"
                  value={formData.firstName}
                  onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent text-white placeholder-gray-400"
                  placeholder="Mario"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.lastName} *</label>
                <input
                  type="text"
                  value={formData.lastName}
                  onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                  placeholder="Rossi"
                  required
                />
              </div>
            </div>

            {/* Telefono */}
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Phone className="w-4 h-4 inline mr-2" />
                {t.setup.phone} *
              </label>
              <div className="flex gap-2">
                <div className="relative w-32">
                  <button
                    type="button"
                    onClick={() => setShowPrefixDropdown(!showPrefixDropdown)}
                    className="w-full px-3 py-3 border border-gray-300 rounded-lg bg-white text-left flex items-center justify-between"
                  >
                    <span className="font-medium">{formData.phonePrefix}</span>
                    <ChevronDown className="w-4 h-4 text-gray-500" />
                  </button>
                  
                  {showPrefixDropdown && (
                    <div className="absolute z-50 mt-1 w-56 bg-white border border-gray-300 rounded-lg shadow-xl max-h-60 overflow-y-auto">
                      {PHONE_PREFIXES.map((prefix, index) => (
                        <button
                          key={index}
                          type="button"
                          onClick={() => {
                            setFormData({ ...formData, phonePrefix: prefix.code });
                            setShowPrefixDropdown(false);
                          }}
                          className="w-full px-4 py-2 text-left hover:bg-orange-50 flex items-center gap-2"
                        >
                          <span>{prefix.flag}</span>
                          <span className="flex-1 text-sm">{prefix.country.split(' ').slice(1).join(' ')}</span>
                          <span className="font-semibold text-orange-600">{prefix.code}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                
                <input
                  type="tel"
                  value={formData.phoneNumber}
                  onChange={(e) => {
                    const value = e.target.value.replace(/[^0-9]/g, '');
                    setFormData({ ...formData, phoneNumber: value });
                  }}
                  className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                  placeholder="333 1234567"
                  required
                />
              </div>
            </div>
          </div>

          {/* Dati Ristorante */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Store className="w-5 h-5 text-orange-600" />
              {t.setup.restaurantData}
            </h3>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.restaurantName} *</label>
              <input
                type="text"
                value={formData.restaurantName}
                onChange={(e) => setFormData({ ...formData, restaurantName: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                placeholder="Pizzeria Da Mario"
                required
              />
            </div>

            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.description}</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                placeholder="Descrivi il tuo ristorante..."
                rows={3}
              />
            </div>
          </div>

          {/* Indirizzo */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-orange-600" />
              {t.setup.address}
            </h3>
            
            {/* Google Places Autocomplete */}
            <div className="mb-4">
              <AddressAutocomplete
                placeholder={t.setup.searchAddress}
                onAddressSelect={(address) => {
                  setFormData(prev => ({
                    ...prev,
                    street: address.street,
                    streetNumber: address.streetNumber,
                    city: address.city,
                    postalCode: address.postalCode
                  }));
                  setShowManualAddress(true);
                }}
              />
              <button
                type="button"
                onClick={() => setShowManualAddress(!showManualAddress)}
                className="flex items-center gap-2 text-sm text-orange-600 hover:text-orange-700 transition-colors mt-2"
              >
                {showManualAddress ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                {t.setup.orEnterManually}
              </button>
            </div>

            {showManualAddress && (
              <>
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.street} *</label>
                    <input
                      type="text"
                      value={formData.street}
                      onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                      placeholder="Via Roma"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.streetNumber}</label>
                    <input
                      type="text"
                      value={formData.streetNumber}
                      onChange={(e) => setFormData({ ...formData, streetNumber: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                      placeholder="15"
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.city} *</label>
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                      placeholder="Roma"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.postalCode}</label>
                    <input
                      type="text"
                      value={formData.postalCode}
                      onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                      placeholder="00100"
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Zona di Copertura */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Globe className="w-5 h-5 text-orange-600" />
              {t.setup.coverageZone}
            </h3>
            <p className="text-sm text-gray-500 mb-4">
              {t.setup.selectZoneForOrders}
            </p>
            
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowZoneDropdown(!showZoneDropdown)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white text-left flex items-center justify-between"
              >
                <span className={formData.zoneName ? 'text-gray-900' : 'text-gray-500'}>
                  {formData.zoneName || t.setup.selectAZone}
                </span>
                <ChevronDown className="w-5 h-5 text-gray-500" />
              </button>
              
              {showZoneDropdown && (
                <div className="absolute z-50 mt-1 w-full bg-white border border-gray-300 rounded-lg shadow-xl max-h-60 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setFormData({ ...formData, zoneId: '', zoneName: '' });
                      setShowZoneDropdown(false);
                    }}
                    className="w-full px-4 py-3 text-left hover:bg-gray-50 text-gray-500"
                  >
                    {t.setup.noZoneManualCoverage}
                  </button>
                  {availableZones.map((zone) => (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => {
                        setFormData({ ...formData, zoneId: zone.id, zoneName: zone.name });
                        setShowZoneDropdown(false);
                      }}
                      className="w-full px-4 py-3 text-left hover:bg-orange-50 flex items-center justify-between"
                    >
                      <span className="font-medium">{zone.name}</span>
                      {zone.city && <span className="text-sm text-gray-500">{zone.city}</span>}
                    </button>
                  ))}
                  {availableZones.length === 0 && (
                    <div className="px-4 py-3 text-gray-500 text-center">
                      {t.setup.noZoneAvailable}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Tipo Cucina */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-4">{t.setup.cuisineTypes} *</h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {CUISINE_TYPES.map((cuisine) => (
                <button
                  key={cuisine.id}
                  type="button"
                  onClick={() => toggleCuisine(cuisine.id)}
                  className={`p-3 rounded-lg border-2 text-center transition-all ${
                    formData.cuisineTypes.includes(cuisine.id)
                      ? 'border-orange-500 bg-orange-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <span className="text-2xl block mb-1">{cuisine.icon}</span>
                  <span className={`text-xs font-medium ${
                    formData.cuisineTypes.includes(cuisine.id) ? 'text-orange-700' : 'text-gray-700'
                  }`}>
                    {cuisine.name}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Orari e Impostazioni */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-orange-600" />
              {t.setup.scheduleAndSettings}
            </h3>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.openingTime}</label>
                <input
                  type="time"
                  value={formData.openTime}
                  onChange={(e) => setFormData({ ...formData, openTime: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.closingTime}</label>
                <input
                  type="time"
                  value={formData.closeTime}
                  onChange={(e) => setFormData({ ...formData, closeTime: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.deliveryRadius} (km)</label>
                <input
                  type="number"
                  value={formData.deliveryRadius}
                  onChange={(e) => setFormData({ ...formData, deliveryRadius: parseInt(e.target.value) || 5 })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                  min={1}
                  max={50}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.minimumOrder} (€)</label>
                <input
                  type="number"
                  value={formData.minOrder}
                  onChange={(e) => setFormData({ ...formData, minOrder: parseInt(e.target.value) || 0 })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                  min={0}
                />
              </div>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading || !isPhoneValid()}
            className="w-full bg-gradient-to-r from-orange-500 to-red-500 text-white py-4 px-6 rounded-xl font-semibold hover:from-orange-600 hover:to-red-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg hover:shadow-xl"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                {t.setup.completing}
              </>
            ) : (
              <>
                <Save className="w-5 h-5" />
                {t.setup.completeSetup}
              </>
            )}
          </button>

          <p className="text-center text-sm text-gray-500">
            {t.setup.restaurantApprovalNote}
          </p>
        </form>
        )}
      </div>
    </div>
  );
}
