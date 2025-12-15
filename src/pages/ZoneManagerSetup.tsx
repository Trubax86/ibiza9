import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Phone, User, Save, ChevronDown, ChevronUp, Home, Building, Key, CheckCircle, XCircle } from 'lucide-react';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, updateDoc, collection, getDocs, getDoc, setDoc } from 'firebase/firestore';
import { getApp } from 'firebase/app';
import { isValidInviteCode, getRoleFromCode } from '../services/emailService';
import { useLanguage } from '../i18n/LanguageContext';
import AddressAutocomplete from '../components/AddressAutocomplete';

// Lista prefissi telefonici mondiali
const PHONE_PREFIXES = [
  { code: '+1', country: '🇺🇸 Stati Uniti', flag: '🇺🇸' },
  { code: '+1', country: '🇨🇦 Canada', flag: '🇨🇦' },
  { code: '+7', country: '🇷🇺 Russia', flag: '🇷🇺' },
  { code: '+30', country: '🇬🇷 Grecia', flag: '🇬🇷' },
  { code: '+31', country: '🇳🇱 Paesi Bassi', flag: '🇳🇱' },
  { code: '+32', country: '🇧🇪 Belgio', flag: '🇧🇪' },
  { code: '+33', country: '🇫🇷 Francia', flag: '🇫🇷' },
  { code: '+34', country: '🇪🇸 Spagna', flag: '🇪🇸' },
  { code: '+39', country: '🇮🇹 Italia', flag: '🇮🇹' },
  { code: '+40', country: '🇷🇴 Romania', flag: '🇷🇴' },
  { code: '+41', country: '🇨🇭 Svizzera', flag: '🇨🇭' },
  { code: '+43', country: '🇦🇹 Austria', flag: '🇦🇹' },
  { code: '+44', country: '🇬🇧 Regno Unito', flag: '🇬🇧' },
  { code: '+45', country: '🇩🇰 Danimarca', flag: '🇩🇰' },
  { code: '+46', country: '🇸🇪 Svezia', flag: '🇸🇪' },
  { code: '+47', country: '🇳🇴 Norvegia', flag: '🇳🇴' },
  { code: '+48', country: '🇵🇱 Polonia', flag: '🇵🇱' },
  { code: '+49', country: '🇩🇪 Germania', flag: '🇩🇪' },
  { code: '+351', country: '🇵🇹 Portogallo', flag: '🇵🇹' },
  { code: '+352', country: '🇱🇺 Lussemburgo', flag: '🇱🇺' },
  { code: '+353', country: '🇮🇪 Irlanda', flag: '🇮🇪' },
  { code: '+358', country: '🇫🇮 Finlandia', flag: '🇫🇮' },
  { code: '+370', country: '🇱🇹 Lituania', flag: '🇱🇹' },
  { code: '+371', country: '🇱🇻 Lettonia', flag: '🇱🇻' },
  { code: '+372', country: '🇪🇪 Estonia', flag: '🇪🇪' },
  { code: '+380', country: '🇺🇦 Ucraina', flag: '🇺🇦' },
  { code: '+381', country: '🇷🇸 Serbia', flag: '🇷🇸' },
  { code: '+385', country: '🇭🇷 Croazia', flag: '🇭🇷' },
  { code: '+386', country: '🇸🇮 Slovenia', flag: '🇸🇮' },
  { code: '+420', country: '🇨🇿 Repubblica Ceca', flag: '🇨🇿' },
  { code: '+421', country: '🇸🇰 Slovacchia', flag: '🇸🇰' },
];

// Lista regioni italiane
const ITALIAN_REGIONS = [
  'Abruzzo', 'Basilicata', 'Calabria', 'Campania', 'Emilia-Romagna',
  'Friuli-Venezia Giulia', 'Lazio', 'Liguria', 'Lombardia', 'Marche',
  'Molise', 'Piemonte', 'Puglia', 'Sardegna', 'Sicilia', 'Toscana',
  'Trentino-Alto Adige', 'Umbria', "Valle d'Aosta", 'Veneto'
];

interface Zone {
  id: string;
  name: string;
  city: string;
}

export default function ZoneManagerSetup() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [zones, setZones] = useState<Zone[]>([]);
  const [useCustomZone, setUseCustomZone] = useState(false);
  const [showPrefixDropdown, setShowPrefixDropdown] = useState(false);
  const [prefixSearch, setPrefixSearch] = useState('');
  const [showManualAddress, setShowManualAddress] = useState(false);
  
  // Step e verifica codice
  const [currentStep, setCurrentStep] = useState(1); // 1: codice, 2: dati
  const [inviteCode, setInviteCode] = useState('');
  const [codeVerified, setCodeVerified] = useState(false);
  const [codeError, setCodeError] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phonePrefix: '+39',
    phoneNumber: '',
    street: '',
    streetNumber: '',
    city: '',
    postalCode: '',
    region: '',
    zoneId: '',
    customZoneName: '',
    customZoneCity: '',
  });

  useEffect(() => {
    loadZones();
    checkExistingInvite();
  }, []);

  // Verifica se l'utente ha già un invito valido (salta step codice)
  const checkExistingInvite = async () => {
    try {
      const app = getApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      const user = auth.currentUser;

      if (!user) return;

      // Prima controlla il documento utente (per utenti esistenti promossi)
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        // Se ha un inviteCode salvato nel documento utente, usa quello
        if (userData.inviteCode && userData.role === 'zone_manager') {
          // L'utente è già stato promosso, deve solo inserire il codice
          return; // Non saltare, deve verificare il codice
        }
      }

      // Poi controlla se esiste un pending user per questa email
      if (user.email) {
        const pendingDoc = await getDoc(doc(db, 'pendingUsers', user.email.toLowerCase()));
        if (pendingDoc.exists()) {
          const data = pendingDoc.data();
          if (data.role === 'zone_manager' && data.inviteCode) {
            // Ha un invito valido in pending, non saltare - deve verificare il codice
            return;
          }
        }
      }
    } catch (error) {
      console.error('Error checking invite:', error);
    }
  };

  // Verifica codice inserito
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
    if (role !== 'zone_manager') {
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

      // Prima controlla il documento utente (per utenti esistenti promossi)
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        if (userData.inviteCode === code && userData.role === 'zone_manager') {
          // Codice verificato dal documento utente!
          setCodeVerified(true);
          setCurrentStep(2);
          return;
        }
      }

      // Poi cerca il pending user con questo codice
      if (user.email) {
        const pendingDoc = await getDoc(doc(db, 'pendingUsers', user.email.toLowerCase()));
        
        if (pendingDoc.exists()) {
          const pendingData = pendingDoc.data();
          
          if (pendingData.inviteCode === code) {
            // Codice verificato dal pending user!
            setCodeVerified(true);
            setCurrentStep(2);
            return;
          }
        }
      }

      // Se arriviamo qui, il codice non è valido
      setCodeError(t.setup.codeNotCorrect);
    } catch (error) {
      console.error('Error verifying code:', error);
      setCodeError(t.setup.errorDuringVerification);
    } finally {
      setVerifyingCode(false);
    }
  };

  // Validazione numero di telefono
  const isPhoneValid = () => {
    const phoneDigits = formData.phoneNumber.replace(/\D/g, '');
    return phoneDigits.length >= 6 && phoneDigits.length <= 15;
  };

  // Filtra prefissi in base alla ricerca
  const filteredPrefixes = PHONE_PREFIXES.filter(p => 
    p.country.toLowerCase().includes(prefixSearch.toLowerCase()) ||
    p.code.includes(prefixSearch)
  );

  const loadZones = async () => {
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      // Carica zone disponibili
      const zonesSnapshot = await getDocs(collection(db, 'zones'));
      const zonesData: Zone[] = [];
      zonesSnapshot.forEach((docSnap) => {
        zonesData.push({ id: docSnap.id, ...docSnap.data() } as Zone);
      });
      setZones(zonesData);

      // Se non ci sono zone, crea zone mock basate su regioni
      if (zonesData.length === 0) {
        const mockZones = ITALIAN_REGIONS.map(region => ({
          id: `zone-${region.toLowerCase().replace(/\s+/g, '-').replace(/'/g, '')}`,
          name: region,
          city: region,
        }));
        setZones(mockZones);
      }
    } catch (error) {
      console.error('Error loading zones:', error);
      // Zone mock di fallback
      const mockZones = ITALIAN_REGIONS.map(region => ({
        id: `zone-${region.toLowerCase().replace(/\s+/g, '-').replace(/'/g, '')}`,
        name: region,
        city: region,
      }));
      setZones(mockZones);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.firstName || !formData.lastName || !formData.phoneNumber || !isPhoneValid()) {
      alert(t.setup.fillAllRequiredFields);
      return;
    }

    if (!useCustomZone && !formData.zoneId) {
      alert(t.setup.selectCompetenceZone);
      return;
    }

    if (useCustomZone && (!formData.customZoneName || !formData.customZoneCity)) {
      alert(t.setup.enterCustomZoneData);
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

      // Determina zona
      let zoneId = formData.zoneId;
      let zoneName = zones.find(z => z.id === formData.zoneId)?.name || '';
      
      if (useCustomZone) {
        // Crea ID zona univoco
        zoneId = `zone-${formData.customZoneName.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
        zoneName = formData.customZoneName;
        
        // Crea la zona nella collection zones
        await setDoc(doc(db, 'zones', zoneId), {
          name: formData.customZoneName,
          city: formData.customZoneCity,
          postalCode: formData.postalCode || '',
          region: formData.region || '',
          address: {
            street: formData.street,
            streetNumber: formData.streetNumber,
            city: formData.customZoneCity,
            postalCode: formData.postalCode,
            region: formData.region,
          },
          isActive: true,
          createdAt: new Date(),
          createdBy: user.uid,
          managerId: user.uid,
          managerEmail: user.email,
        });
      }

      // Aggiorna documento utente
      await updateDoc(doc(db, 'users', user.uid), {
        firstName: formData.firstName,
        lastName: formData.lastName,
        phoneNumber: `${formData.phonePrefix} ${formData.phoneNumber}`,
        address: {
          street: formData.street,
          streetNumber: formData.streetNumber,
          city: formData.city,
          postalCode: formData.postalCode,
          region: formData.region,
        },
        zoneId: zoneId,
        zoneName: zoneName,
        isSetupComplete: true,
        updatedAt: new Date(),
      });

      // Aggiorna localStorage
      const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
      localStorage.setItem('user', JSON.stringify({
        ...storedUser,
        firstName: formData.firstName,
        lastName: formData.lastName,
        phoneNumber: `${formData.phonePrefix} ${formData.phoneNumber}`,
        isSetupComplete: true,
      }));

      // Redirect alla dashboard
      navigate('/zone-manager');
    } catch (error) {
      console.error('Error updating profile:', error);
      alert(t.setup.errorSaving);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-600 via-purple-700 to-fuchsia-800 flex items-center justify-center p-4">
      <div className="bg-white/95 backdrop-blur-sm rounded-3xl shadow-2xl max-w-2xl w-full p-8 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-16 h-16 bg-gradient-to-br from-violet-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg">
              <MapPin className="w-8 h-8 text-white" />
            </div>
          </div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent mb-2">{t.setup.welcomeToIbiza}</h2>
          <p className="text-gray-600">
            {currentStep === 1 ? t.setup.enterInviteCode : t.setup.completeZoneManagerProfile}
          </p>
        </div>

        {/* Progress Steps */}
        <div className="flex items-center justify-center mb-8">
          <div className="flex items-center">
            <div className={`flex items-center justify-center w-10 h-10 rounded-full font-semibold transition-all ${
              currentStep >= 1 ? 'bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-lg' : 'bg-gray-200 text-gray-500'
            }`}>
              {codeVerified ? <CheckCircle className="w-5 h-5" /> : <Key className="w-5 h-5" />}
            </div>
            <div className={`w-20 h-1 transition-all ${currentStep >= 2 ? 'bg-gradient-to-r from-violet-500 to-purple-600' : 'bg-gray-200'}`} />
            <div className={`flex items-center justify-center w-10 h-10 rounded-full font-semibold transition-all ${
              currentStep >= 2 ? 'bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-lg' : 'bg-gray-200 text-gray-500'
            }`}>
              <User className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Step 1: Verifica Codice */}
        {currentStep === 1 && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-violet-50 to-purple-50 rounded-2xl p-6 text-center border border-violet-100">
              <div className="w-16 h-16 bg-gradient-to-br from-violet-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                <Key className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{t.setup.inviteCode}</h3>
              <p className="text-gray-600 text-sm mb-6">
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
                  placeholder="ZM-XXXXXX"
                  className={`w-full px-4 py-4 text-center text-2xl font-mono tracking-widest border-2 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent ${
                    codeError ? 'border-red-300 bg-red-50' : 'border-gray-300'
                  }`}
                  maxLength={9}
                />
                {codeError && (
                  <p className="mt-2 text-sm text-red-600 flex items-center justify-center gap-1">
                    <XCircle className="w-4 h-4" />
                    {codeError}
                  </p>
                )}
              </div>
              
              <button
                type="button"
                onClick={verifyCode}
                disabled={verifyingCode || !inviteCode}
                className="mt-6 px-8 py-3 bg-gradient-to-r from-violet-500 to-purple-600 text-white rounded-xl font-semibold hover:from-violet-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl"
              >
                {verifyingCode ? (
                  <span className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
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
          {/* Dati Personali */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <User className="w-5 h-5 text-blue-600" />
              {t.setup.personalData}
            </h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.firstName} *</label>
                <input
                  type="text"
                  value={formData.firstName}
                  onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Rossi"
                  required
                />
              </div>
            </div>

            {/* Telefono con prefisso */}
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Phone className="w-4 h-4 inline mr-2" />
                {t.setup.phone} *
              </label>
              <div className="flex gap-2">
                {/* Dropdown Prefisso */}
                <div className="relative w-36">
                  <button
                    type="button"
                    onClick={() => setShowPrefixDropdown(!showPrefixDropdown)}
                    className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-left flex items-center justify-between"
                  >
                    <span className="font-medium">{formData.phonePrefix}</span>
                    <ChevronDown className="w-4 h-4 text-gray-500" />
                  </button>
                  
                  {showPrefixDropdown && (
                    <div className="absolute z-50 mt-1 w-72 bg-white border border-gray-300 rounded-lg shadow-xl max-h-80 overflow-hidden">
                      <div className="p-2 border-b border-gray-200 sticky top-0 bg-white">
                        <input
                          type="text"
                          value={prefixSearch}
                          onChange={(e) => setPrefixSearch(e.target.value)}
                          placeholder={t.setup.searchCountryOrPrefix}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                      <div className="overflow-y-auto max-h-64">
                        {filteredPrefixes.map((prefix, index) => (
                          <button
                            key={index}
                            type="button"
                            onClick={() => {
                              setFormData({ ...formData, phonePrefix: prefix.code });
                              setShowPrefixDropdown(false);
                              setPrefixSearch('');
                            }}
                            className="w-full px-4 py-2.5 text-left hover:bg-blue-50 flex items-center gap-3 border-b border-gray-100"
                          >
                            <span className="text-xl">{prefix.flag}</span>
                            <span className="flex-1 text-sm">{prefix.country.split(' ').slice(1).join(' ')}</span>
                            <span className="font-semibold text-blue-600">{prefix.code}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                
                {/* Input Numero */}
                <input
                  type="tel"
                  value={formData.phoneNumber}
                  onChange={(e) => {
                    const value = e.target.value.replace(/[^0-9]/g, '');
                    setFormData({ ...formData, phoneNumber: value });
                  }}
                  className={`flex-1 px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    formData.phoneNumber && !isPhoneValid() 
                      ? 'border-red-300 bg-red-50' 
                      : 'border-gray-300'
                  }`}
                  placeholder="333 1234567"
                  required
                />
              </div>
              {formData.phoneNumber && !isPhoneValid() && (
                <p className="mt-1 text-sm text-red-600">⚠️ {t.setup.enterValidNumber}</p>
              )}
              {formData.phoneNumber && isPhoneValid() && (
                <p className="mt-1 text-sm text-green-600">✓ {t.setup.validNumber}</p>
              )}
            </div>
          </div>

          {/* Indirizzo */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Home className="w-5 h-5 text-blue-600" />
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
                className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 transition-colors mt-2"
              >
                {showManualAddress ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                {t.setup.orEnterManually}
              </button>
            </div>

            {showManualAddress && (
              <>
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.street}</label>
                    <input
                      type="text"
                      value={formData.street}
                      onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Via Roma"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.streetNumber}</label>
                    <input
                      type="text"
                      value={formData.streetNumber}
                      onChange={(e) => setFormData({ ...formData, streetNumber: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="15"
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.city}</label>
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Roma"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.postalCode}</label>
                    <input
                      type="text"
                      value={formData.postalCode}
                      onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="00100"
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.region}</label>
                  <select
                    value={formData.region}
                    onChange={(e) => setFormData({ ...formData, region: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">{t.setup.selectRegion}</option>
                    {ITALIAN_REGIONS.map(region => (
                      <option key={region} value={region}>{region}</option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>

          {/* Zona di Competenza */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Building className="w-5 h-5 text-blue-600" />
              {t.setup.competenceZone} *
            </h3>
            
            {/* Toggle zona personalizzata */}
            <div className="flex items-center gap-2 mb-4">
              <input
                type="checkbox"
                id="customZone"
                checked={useCustomZone}
                onChange={(e) => setUseCustomZone(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded"
              />
              <label htmlFor="customZone" className="text-sm text-gray-700">
                {t.setup.myZoneNotInList}
              </label>
            </div>

            {!useCustomZone ? (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <MapPin className="w-4 h-4 inline mr-2" />
                  {t.setup.selectRegionZone}
                </label>
                <select
                  value={formData.zoneId}
                  onChange={(e) => setFormData({ ...formData, zoneId: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required={!useCustomZone}
                >
                  <option value="">{t.setup.selectAZone}</option>
                  {zones.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.name} {zone.city !== zone.name ? `- ${zone.city}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.customZoneName} *</label>
                  <input
                    type="text"
                    value={formData.customZoneName}
                    onChange={(e) => setFormData({ ...formData, customZoneName: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Es: Centro Storico"
                    required={useCustomZone}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t.setup.customZoneCity} *</label>
                  <input
                    type="text"
                    value={formData.customZoneCity}
                    onChange={(e) => setFormData({ ...formData, customZoneCity: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Es: Firenze"
                    required={useCustomZone}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading || !isPhoneValid()}
            className="w-full bg-gradient-to-r from-violet-500 to-purple-600 text-white py-4 px-6 rounded-xl font-semibold hover:from-violet-600 hover:to-purple-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg hover:shadow-xl"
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
        </form>
        )}
      </div>
    </div>
  );
}
