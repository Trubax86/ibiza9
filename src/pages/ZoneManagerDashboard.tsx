import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Package, TrendingUp, Users, Bike, UserPlus, Trash2, CheckCircle, XCircle, X, Store, Settings, ClipboardList, Globe, Clock } from 'lucide-react';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDoc, collection, query, where, getDocs, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { getFirebaseApp } from '../config/firebase';
import UserHeader from '../components/UserHeader';
import { generateInviteCode, sendInviteEmail } from '../services/emailService';
import RestaurantDetailsDialog from '../components/RestaurantDetailsDialog';
import RemoveRoleDialog from '../components/RemoveRoleDialog';
import CoverageMap from '../components/CoverageMap';
import StripeConnectPanel from '../components/StripeConnectPanel';
import LanguageSelector, { LanguageSettingsRow } from '../components/LanguageSelector';
import { useLanguage } from '../i18n/LanguageContext';
import NotificationsFAB from '../components/NotificationsFAB';
import BrandLogo from '../components/BrandLogo';
import UserDetailsDialog from '../components/UserDetailsDialog';

interface Zone {
  id: string;
  name: string;
  coordinates: { lat: number; lng: number };
  radius: number;
  stats?: {
    totalOrders: number;
    totalRevenue: number;
    activeRiders: number;
    activeRestaurants: number;
  };
}

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  restaurant: { name: string };
  customer: { address: string };
  rider?: { name: string; location?: { lat: number; lng: number } };
  total: number;
}

interface Rider {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  isActive: boolean;
  isSetupComplete?: boolean;
  isPending?: boolean;
  zoneId?: string;
  role: string;
}

interface Restaurant {
  id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string | {
    street?: string;
    streetNumber?: string;
    city?: string;
    postalCode?: string;
  };
  cuisineType?: string[];
  openTime?: string;
  closeTime?: string;
  rating?: number;
  totalReviews?: number;
  totalOrders?: number;
  isActive: boolean;
  isApproved: boolean;
  zoneId?: string;
  zoneName?: string;
  customCity?: string;
  customProvince?: string;
  ownerId?: string;
  inviteCode?: string;
  image?: string;
  createdAt?: any;
}

export default function ZoneManagerDashboard() {
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const [zone, setZone] = useState<Zone | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  
  // Gestione tab da URL params
  const getInitialTab = (): 'dashboard' | 'orders' | 'riders' | 'restaurants' | 'settings' => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'riders') return 'riders';
    if (tabParam === 'orders') return 'orders';
    if (tabParam === 'restaurants') return 'restaurants';
    if (tabParam === 'settings') return 'settings';
    if (tabParam === 'stats') return 'dashboard'; // stats va alla dashboard
    return 'dashboard';
  };
  
  const [activeTab, setActiveTab] = useState<'dashboard' | 'orders' | 'riders' | 'restaurants' | 'services' | 'settings' | 'requests'>(getInitialTab());
  const [serviceProviders, setServiceProviders] = useState<any[]>([]);
  const [userZoneId, setUserZoneId] = useState<string>('');
  const [showLanguageSelector, setShowLanguageSelector] = useState(false);
  
  // Dialog per aggiungere rider
  const [showAddRiderDialog, setShowAddRiderDialog] = useState(false);
  const [newRiderEmail, setNewRiderEmail] = useState('');
  
  // Dialog per aggiungere ristorante
  const [showAddRestaurantDialog, setShowAddRestaurantDialog] = useState(false);
  const [newRestaurantEmail, setNewRestaurantEmail] = useState('');
  
  // Dialog per aggiungere servizio
  const [showAddServiceDialog, setShowAddServiceDialog] = useState(false);
  const [newServiceEmail, setNewServiceEmail] = useState('');
  const [newServiceName, setNewServiceName] = useState('');
  
  // Dialog rimozione
  const [removeDialog, setRemoveDialog] = useState<{
    isOpen: boolean;
    type: 'rider' | 'restaurant';
    id: string;
    name: string;
    email: string;
  } | null>(null);
  
  // Remove Role Dialog state
  const [removeRoleData, setRemoveRoleData] = useState<{
    isOpen: boolean;
    userId: string;
    userName: string;
    userEmail: string;
    currentRole: 'rider' | 'zone_manager' | 'superuser' | 'restaurant';
  }>({ isOpen: false, userId: '', userName: '', userEmail: '', currentRole: 'rider' });
  
  // Dialog dettagli ristorante (any per includere tutti i campi dal database)
  const [selectedRestaurantDetails, setSelectedRestaurantDetails] = useState<any>(null);
  const [walletBalance, setWalletBalance] = useState(0);
  
  // User Details Dialog state
  const [userDetailsData, setUserDetailsData] = useState<{
    isOpen: boolean;
    userId?: string;
    userEmail?: string;
    userRole: 'zone_manager' | 'rider' | 'superuser' | 'service_provider';
  }>({ isOpen: false, userRole: 'rider' });
  
  // Zone Manager Profile & Settings
  const [zoneManagerProfile, setZoneManagerProfile] = useState<{
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  }>({ firstName: '', lastName: '', email: '', phone: '' });
  
  const [zoneSettings, setZoneSettings] = useState<{
    radius: number;
    maxActiveOrders: number;
    autoAssignOrders: boolean;
    notifyNewOrders: boolean;
    notifyRiderIssues: boolean;
  }>({
    radius: 10,
    maxActiveOrders: 50,
    autoAssignOrders: true,
    notifyNewOrders: true,
    notifyRiderIssues: true,
  });
  
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Aggiorna tab quando cambiano i searchParams
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'riders') setActiveTab('riders');
    else if (tabParam === 'orders') setActiveTab('orders');
    else if (tabParam === 'restaurants') setActiveTab('restaurants');
    else if (tabParam === 'settings') setActiveTab('settings');
    else if (tabParam === 'stats') setActiveTab('dashboard');
  }, [searchParams]);

  const loadWalletBalance = async () => {
    try {
      const app = getFirebaseApp();
      const auth = getAuth(app);
      const db = getFirestore(app);
      const currentUser = auth.currentUser;
      if (currentUser) {
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        const data = userDoc.data();
        setWalletBalance(data?.walletBalance || 0);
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
      // Inizializza Firebase
      let app;
      try {
        app = getFirebaseApp();
      } catch (error) {
        const { initializeFirebase } = await import('../services/firebaseAuth');
        await initializeFirebase();
        app = getFirebaseApp();
      }

      const auth = getAuth(app);
      const db = getFirestore(app);
      
      // Aspetta che l'auth state sia pronto
      const user = await new Promise<any>((resolve) => {
        const unsubscribe = auth.onAuthStateChanged((u) => {
          unsubscribe();
          resolve(u);
        });
      });

      if (!user) {
        console.error('No authenticated user');
        setLoading(false);
        return;
      }

      // Carica dati utente per ottenere zoneId
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (!userDoc.exists()) {
        console.error('User document not found');
        setLoading(false);
        return;
      }

      const userData = userDoc.data();
      const zoneId = userData.zoneId || 'zone-centro';
      setUserZoneId(zoneId);
      
      // Carica profilo zone manager
      setZoneManagerProfile({
        firstName: userData.firstName || '',
        lastName: userData.lastName || '',
        email: userData.email || user.email || '',
        phone: userData.phoneNumber || userData.phone || '',
      });
      
      // Carica impostazioni zona
      setZoneSettings({
        radius: userData.zoneRadius || 10,
        maxActiveOrders: userData.maxActiveOrders || 50,
        autoAssignOrders: userData.autoAssignOrders !== false,
        notifyNewOrders: userData.notifyNewOrders !== false,
        notifyRiderIssues: userData.notifyRiderIssues !== false,
      });

      // Carica zona assegnata
      setZone({
        id: zoneId,
        name: userData.zoneName || 'Zona Centro',
        coordinates: { lat: 41.9028, lng: 12.4964 },
        radius: userData.zoneRadius || 5000,
        stats: {
          totalOrders: 0,
          totalRevenue: 0,
          activeRiders: 0,
          activeRestaurants: 0,
        }
      });

      // Carica riders della zona
      await loadRiders(db, zoneId);
      
      // Carica ristoranti della zona (passa anche zoneName per matching service providers)
      await loadRestaurants(db, zoneId, userData.zoneName || '');

      // Carica ordini della zona (per ora array vuoto)
      setOrders([]);

    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadRiders = async (db: any, zoneId: string) => {
    try {
      const ridersQuery = query(
        collection(db, 'users'),
        where('role', '==', 'rider'),
        where('zoneId', '==', zoneId)
      );
      const ridersSnapshot = await getDocs(ridersQuery);
      const ridersData: Rider[] = [];
      ridersSnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const isPending = data.isSetupComplete === false;
        ridersData.push({ 
          id: docSnap.id, 
          ...data,
          isSetupComplete: data.isSetupComplete,
          isPending: isPending,
        } as Rider);
      });
      setRiders(ridersData);
      
      // Aggiorna stats
      if (zone) {
        setZone(prev => prev ? {
          ...prev,
          stats: {
            ...prev.stats!,
            activeRiders: ridersData.filter(r => r.isActive).length,
          }
        } : null);
      }
    } catch (error) {
      console.error('Error loading riders:', error);
    }
  };

  const loadRestaurants = async (db: any, zoneId: string, userZoneName: string = '') => {
    try {
      console.log('Loading restaurants for zoneId:', zoneId, 'zoneName:', userZoneName);
      
      // Prima prova a caricare i ristoranti con zoneId corrispondente
      let restaurantsData: Restaurant[] = [];
      
      // Query per ristoranti con zoneId esatto
      const restaurantsQuery = query(
        collection(db, 'restaurants'),
        where('zoneId', '==', zoneId)
      );
      const restaurantsSnapshot = await getDocs(restaurantsQuery);
      restaurantsSnapshot.forEach((doc) => {
        restaurantsData.push({ id: doc.id, ...doc.data() } as Restaurant);
      });
      
      console.log('Found restaurants with zoneId:', restaurantsData.length);
      
      // Se non ci sono ristoranti con zoneId, carica tutti i ristoranti (per debug)
      // e mostra quelli senza zona assegnata
      if (restaurantsData.length === 0) {
        const allRestaurantsSnapshot = await getDocs(collection(db, 'restaurants'));
        const allRestaurants: any[] = [];
        allRestaurantsSnapshot.forEach((doc) => {
          const data = doc.data();
          allRestaurants.push({ id: doc.id, ...data });
          console.log('Restaurant:', doc.id, 'zoneId:', data.zoneId, 'name:', data.name);
        });
        
        // Mostra ristoranti senza zona o con zona vuota (da assegnare)
        restaurantsData = allRestaurants.filter(r => !r.zoneId || r.zoneId === '');
        console.log('Restaurants without zone (to assign):', restaurantsData.length);
      }
      
      setRestaurants(restaurantsData);
      
      // Carica service providers della zona
      // Query 1: Service providers con zoneId assegnato
      const serviceProvidersQuery = query(
        collection(db, 'users'),
        where('role', '==', 'service_provider'),
        where('zoneId', '==', zoneId)
      );
      const serviceProvidersSnapshot = await getDocs(serviceProvidersQuery);
      const serviceProvidersData = serviceProvidersSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      // Query 2: Service providers con copertura manuale (customCity/customProvince)
      // Questi potrebbero essere nella stessa regione ma senza zoneId
      const serviceProvidersManualQuery = query(
        collection(db, 'users'),
        where('role', '==', 'service_provider')
      );
      const serviceProvidersManualSnapshot = await getDocs(serviceProvidersManualQuery);
      
      // Usa il nome della zona passato come parametro
      const zoneName = userZoneName.toLowerCase();
      
      // Filtra i service provider con copertura manuale che sono nella stessa regione/provincia
      const manualServiceProviders = serviceProvidersManualSnapshot.docs
        .filter(docSnap => {
          const data = docSnap.data();
          // Escludi quelli già trovati con zoneId
          if (data.zoneId === zoneId) return false;
          // Includi solo quelli con copertura manuale
          if (!data.customCity && !data.customProvince) return false;
          
          // Verifica se la provincia/città è nella stessa regione della zona
          const customCity = (data.customCity || '').toLowerCase();
          const customProvince = (data.customProvince || '').toLowerCase();
          
          // Mappa province -> regioni italiane (tutte le province)
          const provinceToRegion: Record<string, string> = {
            // Lazio
            'rm': 'lazio', 'roma': 'lazio', 'lt': 'lazio', 'latina': 'lazio',
            'fr': 'lazio', 'frosinone': 'lazio', 'vt': 'lazio', 'viterbo': 'lazio',
            'ri': 'lazio', 'rieti': 'lazio',
            // Lombardia
            'mi': 'lombardia', 'milano': 'lombardia', 'bg': 'lombardia', 'bergamo': 'lombardia',
            'bs': 'lombardia', 'brescia': 'lombardia', 'co': 'lombardia', 'como': 'lombardia',
            'cr': 'lombardia', 'cremona': 'lombardia', 'lc': 'lombardia', 'lecco': 'lombardia',
            'lo': 'lombardia', 'lodi': 'lombardia', 'mn': 'lombardia', 'mantova': 'lombardia',
            'mb': 'lombardia', 'monza': 'lombardia', 'pv': 'lombardia', 'pavia': 'lombardia',
            'so': 'lombardia', 'sondrio': 'lombardia', 'va': 'lombardia', 'varese': 'lombardia',
            // Piemonte
            'to': 'piemonte', 'torino': 'piemonte', 'al': 'piemonte', 'alessandria': 'piemonte',
            'at': 'piemonte', 'asti': 'piemonte', 'bi': 'piemonte', 'biella': 'piemonte',
            'cn': 'piemonte', 'cuneo': 'piemonte', 'no': 'piemonte', 'novara': 'piemonte',
            'vb': 'piemonte', 'verbania': 'piemonte', 'vc': 'piemonte', 'vercelli': 'piemonte',
            // Veneto
            've': 'veneto', 'venezia': 'veneto', 'pd': 'veneto', 'padova': 'veneto',
            'vr': 'veneto', 'verona': 'veneto', 'vi': 'veneto', 'vicenza': 'veneto',
            'tv': 'veneto', 'treviso': 'veneto', 'bl': 'veneto', 'belluno': 'veneto',
            'ro': 'veneto', 'rovigo': 'veneto',
            // Emilia-Romagna
            'bo': 'emilia-romagna', 'bologna': 'emilia-romagna', 'mo': 'emilia-romagna', 'modena': 'emilia-romagna',
            're': 'emilia-romagna', 'reggio emilia': 'emilia-romagna', 'pr': 'emilia-romagna', 'parma': 'emilia-romagna',
            'pc': 'emilia-romagna', 'piacenza': 'emilia-romagna', 'fe': 'emilia-romagna', 'ferrara': 'emilia-romagna',
            'ra': 'emilia-romagna', 'ravenna': 'emilia-romagna', 'fc': 'emilia-romagna', 'forlì-cesena': 'emilia-romagna',
            'rn': 'emilia-romagna', 'rimini': 'emilia-romagna',
            // Toscana
            'fi': 'toscana', 'firenze': 'toscana', 'si': 'toscana', 'siena': 'toscana',
            'pi': 'toscana', 'pisa': 'toscana', 'lu': 'toscana', 'lucca': 'toscana',
            'ar': 'toscana', 'arezzo': 'toscana', 'gr': 'toscana', 'grosseto': 'toscana',
            'li': 'toscana', 'livorno': 'toscana', 'ms': 'toscana', 'massa-carrara': 'toscana',
            'pt': 'toscana', 'pistoia': 'toscana', 'po': 'toscana', 'prato': 'toscana',
            // Campania
            'na': 'campania', 'napoli': 'campania', 'sa': 'campania', 'salerno': 'campania',
            'ce': 'campania', 'caserta': 'campania', 'av': 'campania', 'avellino': 'campania',
            'bn': 'campania', 'benevento': 'campania',
            // Sicilia
            'pa': 'sicilia', 'palermo': 'sicilia', 'ct': 'sicilia', 'catania': 'sicilia',
            'me': 'sicilia', 'messina': 'sicilia', 'sr': 'sicilia', 'siracusa': 'sicilia',
            'rg': 'sicilia', 'ragusa': 'sicilia', 'ag': 'sicilia', 'agrigento': 'sicilia',
            'cl': 'sicilia', 'caltanissetta': 'sicilia', 'en': 'sicilia', 'enna': 'sicilia',
            'tp': 'sicilia', 'trapani': 'sicilia',
            // Puglia
            'ba': 'puglia', 'bari': 'puglia', 'ta': 'puglia', 'taranto': 'puglia',
            'le': 'puglia', 'lecce': 'puglia', 'fg': 'puglia', 'foggia': 'puglia',
            'br': 'puglia', 'brindisi': 'puglia', 'bt': 'puglia', 'barletta-andria-trani': 'puglia',
            // Calabria
            'rc': 'calabria', 'reggio calabria': 'calabria', 'cs': 'calabria', 'cosenza': 'calabria',
            'cz': 'calabria', 'catanzaro': 'calabria', 'kr': 'calabria', 'crotone': 'calabria',
            'vv': 'calabria', 'vibo valentia': 'calabria',
            // Sardegna
            'ca': 'sardegna', 'cagliari': 'sardegna', 'ss': 'sardegna', 'sassari': 'sardegna',
            'nu': 'sardegna', 'nuoro': 'sardegna', 'or': 'sardegna', 'oristano': 'sardegna',
            'su': 'sardegna', 'sud sardegna': 'sardegna',
            // Altre regioni
            'ao': 'valle d\'aosta', 'aosta': 'valle d\'aosta',
            'ge': 'liguria', 'genova': 'liguria', 'sp': 'liguria', 'la spezia': 'liguria',
            'sv': 'liguria', 'savona': 'liguria', 'im': 'liguria', 'imperia': 'liguria',
            'an': 'marche', 'ancona': 'marche', 'pu': 'marche', 'pesaro-urbino': 'marche',
            'mc': 'marche', 'macerata': 'marche', 'ap': 'marche', 'ascoli piceno': 'marche',
            'fm': 'marche', 'fermo': 'marche',
            'pg': 'umbria', 'perugia': 'umbria', 'tr': 'umbria', 'terni': 'umbria',
            'aq': 'abruzzo', 'l\'aquila': 'abruzzo', 'te': 'abruzzo', 'teramo': 'abruzzo',
            'pe': 'abruzzo', 'pescara': 'abruzzo', 'ch': 'abruzzo', 'chieti': 'abruzzo',
            'cb': 'molise', 'campobasso': 'molise', 'is': 'molise', 'isernia': 'molise',
            'pz': 'basilicata', 'potenza': 'basilicata', 'mt': 'basilicata', 'matera': 'basilicata',
            'tn': 'trentino-alto adige', 'trento': 'trentino-alto adige',
            'bz': 'trentino-alto adige', 'bolzano': 'trentino-alto adige',
            'ts': 'friuli-venezia giulia', 'trieste': 'friuli-venezia giulia',
            'ud': 'friuli-venezia giulia', 'udine': 'friuli-venezia giulia',
            'go': 'friuli-venezia giulia', 'gorizia': 'friuli-venezia giulia',
            'pn': 'friuli-venezia giulia', 'pordenone': 'friuli-venezia giulia',
          };
          
          // Trova la regione della provincia del service provider
          const providerRegion = provinceToRegion[customProvince] || provinceToRegion[customCity] || '';
          
          // Verifica se la zona contiene il nome della regione
          if (providerRegion && zoneName.includes(providerRegion)) {
            return true;
          }
          
          // Fallback: verifica se la città/provincia è menzionata nel nome della zona
          if (customCity && zoneName.includes(customCity)) return true;
          if (customProvince && zoneName.includes(customProvince)) return true;
          
          return false;
        })
        .map(docSnap => ({
          id: docSnap.id,
          ...docSnap.data()
        }));
      
      // Combina i risultati (evitando duplicati)
      const allServiceProviders = [...serviceProvidersData];
      manualServiceProviders.forEach(sp => {
        if (!allServiceProviders.find(existing => existing.id === sp.id)) {
          allServiceProviders.push(sp);
        }
      });
      
      setServiceProviders(allServiceProviders);
      
      // Aggiorna stats
      setZone(prev => prev ? {
        ...prev,
        stats: {
          ...prev.stats!,
          activeRestaurants: restaurantsData.filter(r => r.isActive && r.isApproved).length,
        }
      } : null);
    } catch (error) {
      console.error('Error loading restaurants:', error);
    }
  };

  // Salva impostazioni zone manager
  const handleSaveSettings = async () => {
    setSavingSettings(true);
    setSettingsSaved(false);
    
    try {
      const app = getFirebaseApp();
      const auth = getAuth(app);
      const db = getFirestore(app);
      const user = auth.currentUser;
      
      if (!user) {
        alert('Utente non autenticato');
        return;
      }
      
      await updateDoc(doc(db, 'users', user.uid), {
        firstName: zoneManagerProfile.firstName,
        lastName: zoneManagerProfile.lastName,
        phone: zoneManagerProfile.phone,
        phoneNumber: zoneManagerProfile.phone, // Salva in entrambi i campi per compatibilità
        zoneRadius: zoneSettings.radius,
        maxActiveOrders: zoneSettings.maxActiveOrders,
        autoAssignOrders: zoneSettings.autoAssignOrders,
        notifyNewOrders: zoneSettings.notifyNewOrders,
        notifyRiderIssues: zoneSettings.notifyRiderIssues,
        updatedAt: new Date(),
      });
      
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 3000);
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Errore durante il salvataggio');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddRider = async () => {
    if (!newRiderEmail.trim()) {
      alert('Inserisci un\'email valida');
      return;
    }

    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);
      const auth = getAuth(app);

      // Genera codice univoco per Rider
      const inviteCode = generateInviteCode('rider');

      // Ottieni nome invitante e zona
      const currentUserDoc = await getDoc(doc(db, 'users', auth.currentUser?.uid || ''));
      const currentUserData = currentUserDoc.data();
      const inviterName = currentUserData?.firstName 
        ? `${currentUserData.firstName} ${currentUserData.lastName || ''}`
        : 'Zone Manager';
      const zoneName = zone?.name || currentUserData?.zoneName || 'Non specificata';

      // Crea pending rider con codice
      await setDoc(doc(db, 'pendingUsers', newRiderEmail.toLowerCase()), {
        email: newRiderEmail.toLowerCase(),
        role: 'rider',
        zoneId: userZoneId,
        zoneName: zoneName,
        inviteCode: inviteCode,
        invitedBy: auth.currentUser?.uid,
        invitedByName: inviterName,
        invitedAt: new Date(),
        status: 'pending',
      });

      // Invia email con codice
      await sendInviteEmail(newRiderEmail, inviteCode, 'rider', inviterName, zoneName);

      alert(`✅ Invito inviato a ${newRiderEmail}!\n\n📧 Codice: ${inviteCode}\n\nIl rider dovrà inserire questo codice durante la registrazione.`);
      setNewRiderEmail('');
      setShowAddRiderDialog(false);
    } catch (error) {
      console.error('Error adding rider:', error);
      alert('Errore durante l\'invio dell\'invito');
    }
  };

  const handleAddService = async () => {
    if (!newServiceEmail.trim() || !newServiceName.trim()) {
      alert('Inserisci email e nome servizio');
      return;
    }

    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);
      const auth = getAuth(app);

      // Genera codice univoco per Service Provider
      const inviteCode = generateInviteCode('service_provider');

      // Ottieni nome invitante e zona
      const currentUserDoc = await getDoc(doc(db, 'users', auth.currentUser?.uid || ''));
      const currentUserData = currentUserDoc.data();
      const inviterName = currentUserData?.firstName 
        ? `${currentUserData.firstName} ${currentUserData.lastName || ''}`
        : 'Zone Manager';
      const zoneName = zone?.name || currentUserData?.zoneName || 'Non specificata';

      // Crea pending service provider con codice
      await setDoc(doc(db, 'pendingUsers', newServiceEmail.toLowerCase()), {
        email: newServiceEmail.toLowerCase(),
        role: 'service_provider',
        serviceName: newServiceName,
        zoneId: userZoneId,
        zoneName: zoneName,
        inviteCode: inviteCode,
        invitedBy: auth.currentUser?.uid,
        invitedByName: inviterName,
        invitedAt: new Date(),
        status: 'pending',
      });

      // Invia email con codice
      await sendInviteEmail(newServiceEmail, inviteCode, 'service_provider', inviterName, zoneName);

      alert(`✅ Invito inviato a ${newServiceEmail}!\n\n📧 Codice: ${inviteCode}\n\nIl fornitore di servizi dovrà inserire questo codice durante la registrazione.`);
      setNewServiceEmail('');
      setNewServiceName('');
      setShowAddServiceDialog(false);
      
      // Ricarica i dati
      loadData();
    } catch (error) {
      console.error('Error adding service provider:', error);
      alert('Errore durante l\'invio dell\'invito');
    }
  };

  const handleRemoveRider = (riderId: string, riderEmail: string, riderName?: string) => {
    // Apri il dialog di conferma
    setRemoveRoleData({
      isOpen: true,
      userId: riderId,
      userName: riderName || riderEmail,
      userEmail: riderEmail,
      currentRole: 'rider',
    });
  };
  
  // Esegue la rimozione effettiva del ruolo rider
  const executeRemoveRiderRole = async () => {
    const { userId } = removeRoleData;
    
    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      
      // Leggi i dati dell'utente
      const userDoc = await getDoc(doc(db, 'users', userId));
      const userData = userDoc.data();
      
      if (!userData) {
        throw new Error('Utente non trovato');
      }
      
      // Controlla se l'utente aveva già completato il setup come utente normale
      const hadUserSetupComplete = !!(userData?.firstName && userData?.lastName);
      
      // Aggiorna l'utente a ruolo standard
      await updateDoc(doc(db, 'users', userId), {
        role: 'user',
        previousRole: 'rider',
        roleRemovedAt: new Date(),
        roleRemovedBy: auth.currentUser?.uid,
        roleRemovalProcessed: true,
        isActive: true,
        isSetupComplete: hadUserSetupComplete,
        inviteCode: null,
        zoneId: null,
        vehicleType: null,
        licensePlate: null,
      });
      
      // Elimina le richieste di lavoro dell'utente
      try {
        const workRequestsQuery = query(
          collection(db, 'workRequests'),
          where('userId', '==', userId)
        );
        const workRequestsSnapshot = await getDocs(workRequestsQuery);
        
        const deletePromises = workRequestsSnapshot.docs.map(docSnap => 
          deleteDoc(doc(db, 'workRequests', docSnap.id))
        );
        await Promise.all(deletePromises);
      } catch (workReqError) {
        console.error('Error deleting work requests:', workReqError);
      }
      
      // Ricarica riders
      await loadRiders(db, userZoneId);
    } catch (error) {
      console.error('Error removing rider role:', error);
      throw error;
    }
  };

  const handleAddRestaurant = async () => {
    if (!newRestaurantEmail.trim()) {
      alert('Inserisci un\'email valida');
      return;
    }

    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);
      const auth = getAuth(app);

      // Genera codice univoco per Ristorante
      const inviteCode = generateInviteCode('restaurant');

      // Ottieni nome invitante e zona
      const currentUserDoc = await getDoc(doc(db, 'users', auth.currentUser?.uid || ''));
      const currentUserData = currentUserDoc.data();
      const inviterName = currentUserData?.firstName 
        ? `${currentUserData.firstName} ${currentUserData.lastName || ''}`
        : 'Zone Manager';
      const zoneName = zone?.name || currentUserData?.zoneName || 'Non specificata';

      // Crea pending restaurant con codice
      await setDoc(doc(db, 'pendingUsers', newRestaurantEmail.toLowerCase()), {
        email: newRestaurantEmail.toLowerCase(),
        role: 'restaurant',
        zoneId: userZoneId,
        zoneName: zoneName,
        inviteCode: inviteCode,
        invitedBy: auth.currentUser?.uid,
        invitedByName: inviterName,
        invitedAt: new Date(),
        status: 'pending',
      });

      // Invia email con codice
      await sendInviteEmail(newRestaurantEmail, inviteCode, 'restaurant', inviterName, zoneName);

      alert(`✅ Invito inviato a ${newRestaurantEmail}!\n\n📧 Codice: ${inviteCode}\n\nL'attività dovrà inserire questo codice durante la registrazione.`);
      setNewRestaurantEmail('');
      setShowAddRestaurantDialog(false);
    } catch (error) {
      console.error('Error adding restaurant:', error);
      alert('Errore durante l\'invio dell\'invito');
    }
  };

  const handleRemoveRestaurant = async (restaurantId: string, restaurantName: string, ownerEmail: string) => {
    setRemoveDialog({
      isOpen: true,
      type: 'restaurant',
      id: restaurantId,
      name: restaurantName,
      email: ownerEmail,
    });
  };

  const confirmRemove = async () => {
    if (!removeDialog) return;
    
    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);
      const auth = getAuth(app);

      if (removeDialog.type === 'restaurant') {
        // Trova l'owner del ristorante
        const restaurantDoc = await getDoc(doc(db, 'restaurants', removeDialog.id));
        const restaurantData = restaurantDoc.data();
        
        if (restaurantData?.ownerId) {
          // Converti owner in utente normale
          await updateDoc(doc(db, 'users', restaurantData.ownerId), {
            role: 'user',
            previousRole: 'restaurant',
            roleRemovedAt: new Date(),
            roleRemovedBy: auth.currentUser?.uid,
          });
        }
        
        // Elimina il ristorante
        await deleteDoc(doc(db, 'restaurants', removeDialog.id));
        
        // Aggiorna lista locale
        setRestaurants(prev => prev.filter(r => r.id !== removeDialog.id));
        alert(`✅ ${removeDialog.name} è stato rimosso.`);
      } else {
        // Rimuovi rider
        await updateDoc(doc(db, 'users', removeDialog.id), {
          role: 'user',
          previousRole: 'rider',
          roleRemovedAt: new Date(),
          roleRemovedBy: auth.currentUser?.uid,
          zoneId: null,
        });
        
        setRiders(prev => prev.filter(r => r.id !== removeDialog.id));
        alert(`✅ ${removeDialog.name} è stato rimosso.`);
      }
      
      setRemoveDialog(null);
    } catch (error) {
      console.error('Error removing:', error);
      alert('Errore durante la rimozione');
    }
  };

  const handleToggleRestaurantStatus = async (restaurantId: string, currentStatus: boolean) => {
    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);

      await updateDoc(doc(db, 'restaurants', restaurantId), {
        isActive: !currentStatus,
      });

      setRestaurants(prev => prev.map(r => 
        r.id === restaurantId ? { ...r, isActive: !currentStatus } : r
      ));
    } catch (error) {
      console.error('Error toggling restaurant status:', error);
      alert('Errore durante l\'aggiornamento');
    }
  };

  const handleApproveRestaurant = async (restaurantId: string) => {
    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);

      await updateDoc(doc(db, 'restaurants', restaurantId), {
        isApproved: true,
        approvedAt: new Date(),
      });

      setRestaurants(prev => prev.map(r => 
        r.id === restaurantId ? { ...r, isApproved: true } : r
      ));
      
      alert('✅ Ristorante approvato!');
    } catch (error) {
      console.error('Error approving restaurant:', error);
      alert('Errore durante l\'approvazione');
    }
  };

  const handleAssignZone = async (restaurantId: string, restaurantName: string) => {
    if (!confirm(`Vuoi assegnare "${restaurantName}" alla tua zona "${zone?.name}"?`)) {
      return;
    }
    
    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);

      await updateDoc(doc(db, 'restaurants', restaurantId), {
        zoneId: userZoneId,
        zoneName: zone?.name || '',
        assignedAt: new Date(),
      });

      // Ricarica ristoranti
      await loadRestaurants(db, userZoneId);
      
      alert(`✅ "${restaurantName}" è stato assegnato alla tua zona!`);
    } catch (error) {
      console.error('Error assigning zone:', error);
      alert('Errore durante l\'assegnazione');
    }
  };

  // Visualizza dettagli ristorante (carica dati completi - stessa logica del SuperUser)
  const handleViewRestaurantDetails = async (restaurant: Restaurant) => {
    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);
      
      // Cerca dati completi del ristorante
      let fullRestaurantData: any = { ...restaurant };
      
      // Se l'ID inizia con pending_ o user_, cerca i dati dall'utente
      if (restaurant.id.startsWith('pending_') || restaurant.id.startsWith('user_')) {
        const email = restaurant.email.toLowerCase();
        const userQuery = query(collection(db, 'users'), where('email', '==', email));
        const userSnapshot = await getDocs(userQuery);
        if (!userSnapshot.empty) {
          const userData = userSnapshot.docs[0].data();
          fullRestaurantData = {
            ...fullRestaurantData,
            inviteCode: userData.inviteCode,
            phone: userData.phoneNumber,
          };
        }
        
        // Cerca anche in pendingRestaurants
        const pendingQuery = query(collection(db, 'pendingRestaurants'), where('email', '==', email));
        const pendingSnapshot = await getDocs(pendingQuery);
        if (!pendingSnapshot.empty) {
          const pendingData = pendingSnapshot.docs[0].data();
          fullRestaurantData = {
            ...fullRestaurantData,
            inviteCode: pendingData.inviteCode || fullRestaurantData.inviteCode,
          };
        }
        
        // Cerca anche in pendingUsers
        try {
          const pendingUserDoc = await getDoc(doc(db, 'pendingUsers', email));
          if (pendingUserDoc.exists()) {
            const pendingUserData = pendingUserDoc.data();
            fullRestaurantData.inviteCode = pendingUserData.inviteCode || fullRestaurantData.inviteCode;
          }
        } catch (e) {
          console.log('No pending user found');
        }
      } else {
        // Ristorante reale - cerca dati completi
        const restaurantDoc = await getDoc(doc(db, 'restaurants', restaurant.id));
        if (restaurantDoc.exists()) {
          const restData = restaurantDoc.data();
          fullRestaurantData = {
            ...fullRestaurantData,
            ...restData,
            id: restaurant.id,
          };
          
          // Cerca anche l'inviteCode dall'utente proprietario
          if (restData.ownerId) {
            const ownerDoc = await getDoc(doc(db, 'users', restData.ownerId));
            if (ownerDoc.exists()) {
              const ownerData = ownerDoc.data();
              fullRestaurantData.inviteCode = ownerData.inviteCode || fullRestaurantData.inviteCode;
            }
          }
          
          // Se ancora non abbiamo l'inviteCode, cerca per email
          if (!fullRestaurantData.inviteCode && restData.email) {
            const usersQuery = query(
              collection(db, 'users'),
              where('email', '==', restData.email.toLowerCase())
            );
            const usersSnapshot = await getDocs(usersQuery);
            if (!usersSnapshot.empty) {
              const userData = usersSnapshot.docs[0].data();
              fullRestaurantData.inviteCode = userData.inviteCode || fullRestaurantData.inviteCode;
            }
          }
        }
      }
      
      console.log('Restaurant details loaded (ZoneManager):', fullRestaurantData);
      setSelectedRestaurantDetails(fullRestaurantData);
    } catch (error) {
      console.error('Error loading restaurant details:', error);
      // Fallback: mostra i dati che abbiamo
      setSelectedRestaurantDetails(restaurant);
    }
  };

  const handleToggleRiderStatus = async (riderId: string, currentStatus: boolean) => {
    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);

      await setDoc(doc(db, 'users', riderId), {
        isActive: !currentStatus,
      }, { merge: true });

      // Aggiorna stato locale
      setRiders(prev => prev.map(r => 
        r.id === riderId ? { ...r, isActive: !currentStatus } : r
      ));
    } catch (error) {
      console.error('Error toggling rider status:', error);
      alert('Errore durante l\'aggiornamento');
    }
  };

  if (loading || !zone) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-xl">Caricamento...</div>
      </div>
    );
  }

  const activeOrders = orders.filter(o => ['pending', 'preparing', 'ready', 'picked_up', 'in_transit'].includes(o.status));
  const todayOrders = orders; // Mock: tutti gli ordini per ora
  const todayRevenue = todayOrders.reduce((sum, o) => sum + o.total, 0);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <BrandLogo size="md" subtitle="Zone Manager" />
            </div>
            <UserHeader forceLightTheme={true} />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Title */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900">🗺️ {zone.name}</h2>
          <p className="text-gray-600 mt-2">{t.zoneManager.zoneManagement}</p>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-lg shadow mb-8">
          <div className="border-b border-gray-200">
            <nav className="flex -mb-px">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'dashboard'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}>
                <Package className="w-4 h-4 inline mr-2" />
                Dashboard
              </button>
              <button
                onClick={() => setActiveTab('orders')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'orders'
                    ? 'border-yellow-500 text-yellow-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}>
                <ClipboardList className="w-4 h-4 inline mr-2" />
                {t.nav.orders} ({orders.length})
              </button>
              <button
                onClick={() => setActiveTab('riders')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'riders'
                    ? 'border-green-500 text-green-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}>
                <Bike className="w-4 h-4 inline mr-2" />
                {t.nav.riders} ({riders.length})
              </button>
              <button
                onClick={() => setActiveTab('restaurants')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'restaurants'
                    ? 'border-orange-500 text-orange-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}>
                <Store className="w-4 h-4 inline mr-2" />
                {t.nav.restaurants} ({restaurants.length})
              </button>
              <button
                onClick={() => setActiveTab('services')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'services'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}>
                🔧 {t.superuser.services} ({serviceProviders.length})
              </button>
              <button
                onClick={() => setActiveTab('settings')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'settings'
                    ? 'border-purple-500 text-purple-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}>
                <Settings className="w-4 h-4 inline mr-2" />
                {t.nav.settings}
              </button>
              <button
                onClick={() => setActiveTab('requests')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'requests'
                    ? 'border-amber-500 text-amber-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}>
                📋 {t.workWithUs?.pendingRequests || 'Richieste'}
              </button>
            </nav>
          </div>
        </div>

        {activeTab === 'dashboard' && (
        <>
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">{t.zoneManager.activeOrders}</p>
              <p className="text-3xl font-bold text-primary">{activeOrders.length}</p>
            </div>
            <Package className="w-12 h-12 text-primary opacity-20" />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">{t.zoneManager.ordersToday}</p>
              <p className="text-3xl font-bold text-blue-600">{todayOrders.length}</p>
            </div>
            <TrendingUp className="w-12 h-12 text-blue-600 opacity-20" />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">{t.zoneManager.revenueToday}</p>
              <p className="text-3xl font-bold text-green-600">€{todayRevenue.toFixed(2)}</p>
            </div>
            <TrendingUp className="w-12 h-12 text-green-600 opacity-20" />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">{t.zoneManager.activeRiders}</p>
              <p className="text-3xl font-bold text-purple-600">{zone.stats?.activeRiders || 0}</p>
            </div>
            <Users className="w-12 h-12 text-purple-600 opacity-20" />
          </div>
        </div>
      </div>

      {/* Map and Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Map - Area di Competenza */}
        <div className="lg:col-span-2 bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-bold mb-4">📍 {t.zoneManager.coverageArea} - {zone.name}</h2>
          <div className="h-[400px]">
            <CoverageMap
              zoneName={zone.name}
              radiusKm={zone.radius || 50}
              restaurantName={`Zona: ${zone.name}`}
              isZoneManager={true}
            />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
            <div className="bg-blue-50 p-3 rounded-lg">
              <p className="text-blue-600 font-medium">🚴 {t.zoneManager.activeRiders}</p>
              <p className="text-2xl font-bold text-blue-800">{riders.filter(r => r.isActive).length}</p>
            </div>
            <div className="bg-orange-50 p-3 rounded-lg">
              <p className="text-orange-600 font-medium">🏪 {t.nav.restaurants}</p>
              <p className="text-2xl font-bold text-orange-800">{restaurants.length}</p>
            </div>
          </div>

          {selectedOrder && (
            <div className="mt-4 p-4 bg-blue-50 rounded-lg">
              <h3 className="font-bold text-blue-900">Ordine #{selectedOrder.orderNumber}</h3>
              <p className="text-sm text-blue-700">Rider: {selectedOrder.rider?.name}</p>
              <p className="text-sm text-blue-700">Ristorante: {selectedOrder.restaurant.name}</p>
              <p className="text-sm text-blue-700">Indirizzo: {selectedOrder.customer.address}</p>
              <button
                onClick={() => setSelectedOrder(null)}
                className="mt-2 text-sm text-blue-600 hover:text-blue-800">
                Chiudi
              </button>
            </div>
          )}
        </div>

        {/* Active Orders List */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-bold mb-4">📦 {t.zoneManager.activeOrders}</h2>
          <div className="space-y-3 max-h-[600px] overflow-y-auto">
            {activeOrders.length === 0 ? (
              <p className="text-gray-500 text-center py-8">{t.zoneManager.noActiveOrders}</p>
            ) : (
              activeOrders.map((order) => (
                <div
                  key={order.id}
                  className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 cursor-pointer"
                  onClick={() => setSelectedOrder(order)}>
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-bold text-gray-900">#{order.orderNumber}</span>
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      order.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                      order.status === 'preparing' ? 'bg-blue-100 text-blue-800' :
                      order.status === 'ready' ? 'bg-purple-100 text-purple-800' :
                      order.status === 'picked_up' ? 'bg-orange-100 text-orange-800' :
                      'bg-green-100 text-green-800'
                    }`}>
                      {order.status === 'pending' ? 'In Attesa' :
                       order.status === 'preparing' ? 'In Preparazione' :
                       order.status === 'ready' ? 'Pronto' :
                       order.status === 'picked_up' ? 'Ritirato' :
                       'In Consegna'}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mb-1">{order.restaurant.name}</p>
                  {order.rider && (
                    <p className="text-xs text-gray-500">🚴 {order.rider.name}</p>
                  )}
                  <p className="text-sm font-bold text-primary mt-2">€{order.total.toFixed(2)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="mt-8 bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-bold mb-4">📊 {t.zoneManager.zoneStats}</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="text-center">
            <p className="text-3xl font-bold text-primary">{zone.stats?.totalOrders || 0}</p>
            <p className="text-sm text-gray-600 mt-1">{t.zoneManager.totalOrders}</p>
          </div>
          <div className="text-center">
            <p className="text-3xl font-bold text-green-600">€{(zone.stats?.totalRevenue || 0).toLocaleString()}</p>
            <p className="text-sm text-gray-600 mt-1">{t.zoneManager.totalRevenue}</p>
          </div>
          <div className="text-center">
            <p className="text-3xl font-bold text-blue-600">{zone.stats?.activeRestaurants || 0}</p>
            <p className="text-sm text-gray-600 mt-1">{t.zoneManager.activeRestaurants}</p>
          </div>
          <div className="text-center">
            <p className="text-3xl font-bold text-purple-600">{zone.stats?.activeRiders || 0}</p>
            <p className="text-sm text-gray-600 mt-1">{t.zoneManager.activeRiders}</p>
          </div>
        </div>
      </div>
        </>
        )}

        {/* Tab Ordini */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            {/* Header con pulsante per andare alla pagina ordini completa */}
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">
                    <ClipboardList className="w-6 h-6 inline mr-2" />
                    {t.zoneManager.orderManagement}
                  </h3>
                  <p className="text-gray-600 mt-1">{t.zoneManager.assignReassignOrders}</p>
                </div>
                <a
                  href="/zone-orders"
                  className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 flex items-center gap-2 font-medium"
                >
                  <Package className="w-5 h-5" />
                  {t.zoneManager.openFullPanel}
                </a>
              </div>

              {/* Stats rapide */}
              <div className="grid grid-cols-4 gap-4 mb-6">
                <div className="bg-yellow-50 rounded-lg p-4 text-center">
                  <p className="text-2xl font-bold text-yellow-600">{orders.filter(o => o.status === 'pending').length}</p>
                  <p className="text-sm text-yellow-700">{t.zoneManager.pending}</p>
                </div>
                <div className="bg-blue-50 rounded-lg p-4 text-center">
                  <p className="text-2xl font-bold text-blue-600">{orders.filter(o => ['confirmed', 'preparing'].includes(o.status)).length}</p>
                  <p className="text-sm text-blue-700">{t.zoneManager.preparing}</p>
                </div>
                <div className="bg-purple-50 rounded-lg p-4 text-center">
                  <p className="text-2xl font-bold text-purple-600">{orders.filter(o => ['ready', 'picked_up', 'delivering'].includes(o.status)).length}</p>
                  <p className="text-sm text-purple-700">{t.zoneManager.delivering}</p>
                </div>
                <div className="bg-green-50 rounded-lg p-4 text-center">
                  <p className="text-2xl font-bold text-green-600">{orders.filter(o => o.status === 'delivered').length}</p>
                  <p className="text-sm text-green-700">{t.zoneManager.delivered}</p>
                </div>
              </div>
            </div>

            {/* Lista ordini attivi */}
            <div className="bg-white rounded-lg shadow">
              <div className="p-4 border-b border-gray-200">
                <h4 className="font-bold text-gray-900">{t.zoneManager.activeOrdersList} ({orders.filter(o => !['delivered', 'cancelled'].includes(o.status)).length})</h4>
              </div>
              <div className="divide-y divide-gray-200">
                {orders.filter(o => !['delivered', 'cancelled'].includes(o.status)).length === 0 ? (
                  <div className="p-8 text-center text-gray-500">
                    <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>{t.zoneManager.noActiveOrdersNow}</p>
                  </div>
                ) : (
                  orders.filter(o => !['delivered', 'cancelled'].includes(o.status)).slice(0, 10).map(order => (
                    <div key={order.id} className="p-4 hover:bg-gray-50">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                            order.status === 'pending' ? 'bg-yellow-100' :
                            order.status === 'ready' ? 'bg-cyan-100' :
                            'bg-blue-100'
                          }`}>
                            <Package className={`w-5 h-5 ${
                              order.status === 'pending' ? 'text-yellow-600' :
                              order.status === 'ready' ? 'text-cyan-600' :
                              'text-blue-600'
                            }`} />
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{order.restaurant?.name || 'Ristorante'}</p>
                            <p className="text-sm text-gray-500">#{order.orderNumber || order.id.slice(-6).toUpperCase()}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                            order.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                            order.status === 'confirmed' ? 'bg-blue-100 text-blue-800' :
                            order.status === 'preparing' ? 'bg-orange-100 text-orange-800' :
                            order.status === 'ready' ? 'bg-cyan-100 text-cyan-800' :
                            order.status === 'picked_up' ? 'bg-indigo-100 text-indigo-800' :
                            order.status === 'delivering' ? 'bg-purple-100 text-purple-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {order.status === 'pending' ? '⏳ In Attesa' :
                             order.status === 'confirmed' ? '✓ Confermato' :
                             order.status === 'preparing' ? '👨‍🍳 Preparazione' :
                             order.status === 'ready' ? '📦 Pronto' :
                             order.status === 'picked_up' ? '🚴 Ritirato' :
                             order.status === 'delivering' ? '🛵 In Consegna' :
                             order.status}
                          </span>
                          {order.rider?.name ? (
                            <span className="text-sm text-blue-600">🚴 {order.rider.name}</span>
                          ) : (
                            <span className="text-sm text-orange-600">⚠️ {t.zoneManager.withoutRider}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
              {orders.filter(o => !['delivered', 'cancelled'].includes(o.status)).length > 10 && (
                <div className="p-4 border-t border-gray-200 text-center">
                  <a href="/zone-orders" className="text-blue-600 hover:text-blue-800 font-medium">
                    {t.zoneManager.viewAllOrders} →
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab Riders */}
        {activeTab === 'riders' && (
          <div className="bg-white rounded-lg shadow">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h3 className="text-lg font-bold text-gray-900">
                <Bike className="w-5 h-5 inline mr-2" />
                {t.zoneManager.zoneRidersTitle}
              </h3>
              <button
                onClick={() => setShowAddRiderDialog(true)}
                className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2">
                <UserPlus className="w-4 h-4" />
                {t.zoneManager.addRider}
              </button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.zoneManager.rider}</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.zoneManager.email}</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.zoneManager.phone}</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.zoneManager.status}</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.zoneManager.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {riders.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                        {t.zoneManager.noRidersInZone}
                      </td>
                    </tr>
                  ) : (
                    riders.map((rider) => (
                      <tr key={rider.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                              <Bike className="w-5 h-5 text-green-600" />
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">
                                {rider.firstName && rider.lastName 
                                  ? `${rider.firstName} ${rider.lastName}`
                                  : t.zoneManager.nameNotSet}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-gray-600">{rider.email}</td>
                        <td className="px-6 py-4 text-gray-600">{rider.phone || '-'}</td>
                        <td className="px-6 py-4">
                          {rider.isPending ? (
                            <span className="px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1 bg-yellow-100 text-yellow-800">
                              <Clock className="w-3 h-3" /> {t.zoneManager.pending}
                            </span>
                          ) : (
                            <button
                              onClick={() => handleToggleRiderStatus(rider.id, rider.isActive)}
                              className={`px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1 ${
                                rider.isActive 
                                  ? 'bg-green-100 text-green-800' 
                                  : 'bg-red-100 text-red-800'
                              }`}>
                              {rider.isActive ? (
                                <><CheckCircle className="w-3 h-3" /> {t.zoneManager.active}</>
                              ) : (
                                <><XCircle className="w-3 h-3" /> {t.zoneManager.inactive}</>
                              )}
                            </button>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() => handleRemoveRider(rider.id, rider.email, rider.firstName ? `${rider.firstName} ${rider.lastName || ''}`.trim() : undefined)}
                            className="text-red-600 hover:text-red-800 p-2 rounded hover:bg-red-50">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab Ristoranti/Attività */}
        {activeTab === 'restaurants' && (
          <div className="bg-white rounded-lg shadow">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h3 className="text-lg font-bold text-gray-900">
                <Store className="w-5 h-5 inline mr-2" />
                {t.zoneManager.zoneRestaurantsTitle}
              </h3>
              <button
                onClick={() => setShowAddRestaurantDialog(true)}
                className="bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 flex items-center gap-2">
                <UserPlus className="w-4 h-4" />
                {t.zoneManager.addBusiness}
              </button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.zoneManager.business}</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.zoneManager.email}</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.zoneManager.zone}</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.zoneManager.status}</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.zoneManager.rating}</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.nav.orders}</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.zoneManager.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {restaurants.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                        {t.zoneManager.noBusinessesAvailable}
                      </td>
                    </tr>
                  ) : (
                    restaurants.map((restaurant) => (
                      <tr 
                        key={restaurant.id} 
                        className="hover:bg-gray-50 cursor-pointer"
                        onClick={() => handleViewRestaurantDetails(restaurant)}
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                              <Store className="w-5 h-5 text-orange-600" />
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">{restaurant.name}</p>
                              {restaurant.address && (
                                <p className="text-xs text-gray-500">
                                  {typeof restaurant.address === 'string' 
                                    ? restaurant.address 
                                    : `${restaurant.address.street || ''} ${restaurant.address.streetNumber || ''}, ${restaurant.address.city || ''}`}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-gray-600">{restaurant.email}</td>
                        <td className="px-6 py-4">
                          {restaurant.zoneId && restaurant.zoneId !== '' ? (
                            <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              📍 {restaurant.zoneName || 'Assegnato'}
                            </span>
                          ) : restaurant.customCity ? (
                            <span className="px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                              🏙️ {restaurant.customCity}{restaurant.customProvince ? ` (${restaurant.customProvince})` : ''}
                            </span>
                          ) : (
                            <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                              ⚠️ Non assegnato
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {!restaurant.isApproved ? (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleApproveRestaurant(restaurant.id); }}
                              className="px-3 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 hover:bg-yellow-200">
                              🟡 In Attesa
                            </button>
                          ) : restaurant.isActive ? (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleToggleRestaurantStatus(restaurant.id, restaurant.isActive); }}
                              className="px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 hover:bg-green-200">
                              🟢 Attivo
                            </button>
                          ) : (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleToggleRestaurantStatus(restaurant.id, restaurant.isActive); }}
                              className="px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 hover:bg-red-200">
                              🔴 Sospeso
                            </button>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          ⭐ {(restaurant.rating || 0).toFixed(1)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          📦 {restaurant.totalOrders || 0}
                        </td>
                        <td className="px-6 py-4 flex items-center gap-2">
                          {/* Se non ha zona assegnata, mostra pulsante per assegnare */}
                          {(!restaurant.zoneId || restaurant.zoneId === '') && (
                            <button
                              onClick={() => handleAssignZone(restaurant.id, restaurant.name)}
                              className="text-blue-600 hover:text-blue-800 p-2 rounded hover:bg-blue-50"
                              title="Assegna alla tua zona">
                              <CheckCircle className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleRemoveRestaurant(restaurant.id, restaurant.name, restaurant.email)}
                            className="text-red-600 hover:text-red-800 p-2 rounded hover:bg-red-50">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab Servizi */}
        {activeTab === 'services' && (
          <div className="bg-white rounded-lg shadow">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h3 className="text-lg font-bold text-gray-900">
                🔧 {t.superuser.serviceProviders} ({serviceProviders.length})
              </h3>
              <button
                onClick={() => setShowAddServiceDialog(true)}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2">
                <UserPlus className="w-4 h-4" />
                {t.superuser.addService}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.serviceName}</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.serviceType}</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.email}</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.hourlyRate}</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.status}</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {serviceProviders.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                        {t.superuser.noServices}
                      </td>
                    </tr>
                  ) : (
                    serviceProviders.map((provider: any) => (
                      <tr 
                        key={provider.id} 
                        className="hover:bg-gray-50 cursor-pointer"
                        onClick={() => setUserDetailsData({
                          isOpen: true,
                          userId: provider.id,
                          userEmail: provider.email,
                          userRole: 'service_provider',
                        })}
                      >
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center mr-3">
                              <span className="text-lg">🔧</span>
                            </div>
                            <div>
                              <div className="font-medium text-gray-900">{provider.serviceName || provider.name}</div>
                              <div className="text-sm text-gray-500">{provider.businessAddress || '-'}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                            {provider.serviceType || provider.customServiceType || '-'}
                          </span>
                          {provider.isOccasional && (
                            <span className="ml-1 px-2 py-1 text-xs font-medium bg-amber-100 text-amber-800 rounded-full">
                              {t.superuser.occasional}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{provider.email}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {provider.hourlyRate ? `€${provider.hourlyRate}/h` : '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                            provider.isSetupComplete 
                              ? 'bg-green-100 text-green-800' 
                              : 'bg-yellow-100 text-yellow-800'
                          }`}>
                            {provider.isSetupComplete ? t.superuser.active : t.superuser.pending}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab Impostazioni */}
        {activeTab === 'settings' && (
          <div className="space-y-6 max-w-4xl mx-auto">
            {/* Header */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-2xl font-bold text-gray-900 mb-2">⚙️ {t.zoneManager.zoneSettings}</h3>
              <p className="text-gray-600">
                {t.zoneManager.manageZone}
              </p>
            </div>

            {/* Personal Information */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600" />
                {t.zoneManager.personalInfo}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.zoneManager.firstName}</label>
                  <input
                    type="text"
                    value={zoneManagerProfile.firstName}
                    onChange={(e) => setZoneManagerProfile(prev => ({ ...prev, firstName: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.zoneManager.lastName}</label>
                  <input
                    type="text"
                    value={zoneManagerProfile.lastName}
                    onChange={(e) => setZoneManagerProfile(prev => ({ ...prev, lastName: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.zoneManager.email}</label>
                  <input
                    type="email"
                    value={zoneManagerProfile.email}
                    disabled
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-100 text-gray-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.zoneManager.phone}</label>
                  <input
                    type="tel"
                    value={zoneManagerProfile.phone}
                    onChange={(e) => setZoneManagerProfile(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900"
                  />
                </div>
              </div>
            </div>

            {/* Zone Information */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Package className="w-5 h-5 text-green-600" />
                {t.zoneManager.zoneInfo}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.zoneManager.zoneName}</label>
                  <input
                    type="text"
                    value={zone?.name || ''}
                    disabled
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-100 text-gray-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    {t.zoneManager.zoneChangeNote}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.zoneManager.zoneRadius}</label>
                  <input
                    type="number"
                    value={zoneSettings.radius}
                    onChange={(e) => setZoneSettings(prev => ({ ...prev, radius: parseInt(e.target.value) || 10 }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent bg-white text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.zoneManager.maxActiveOrders}</label>
                  <input
                    type="number"
                    value={zoneSettings.maxActiveOrders}
                    onChange={(e) => setZoneSettings(prev => ({ ...prev, maxActiveOrders: parseInt(e.target.value) || 50 }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent bg-white text-gray-900"
                  />
                </div>
              </div>

              {/* Zone Settings Toggles */}
              <div className="space-y-4 mt-6 border-t pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{t.zoneManager.autoAssignOrders}</p>
                    <p className="text-sm text-gray-500">{t.zoneManager.autoAssignDesc}</p>
                  </div>
                  <button
                    onClick={() => setZoneSettings(prev => ({ ...prev, autoAssignOrders: !prev.autoAssignOrders }))}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      zoneSettings.autoAssignOrders ? 'bg-green-600' : 'bg-gray-300'
                    }`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      zoneSettings.autoAssignOrders ? 'translate-x-6' : 'translate-x-1'
                    }`} />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{t.zoneManager.notifyNewOrders}</p>
                    <p className="text-sm text-gray-500">{t.zoneManager.notifyNewOrdersDesc}</p>
                  </div>
                  <button
                    onClick={() => setZoneSettings(prev => ({ ...prev, notifyNewOrders: !prev.notifyNewOrders }))}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      zoneSettings.notifyNewOrders ? 'bg-green-600' : 'bg-gray-300'
                    }`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      zoneSettings.notifyNewOrders ? 'translate-x-6' : 'translate-x-1'
                    }`} />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{t.zoneManager.notifyRiderIssues}</p>
                    <p className="text-sm text-gray-500">{t.zoneManager.notifyRiderIssuesDesc}</p>
                  </div>
                  <button
                    onClick={() => setZoneSettings(prev => ({ ...prev, notifyRiderIssues: !prev.notifyRiderIssues }))}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      zoneSettings.notifyRiderIssues ? 'bg-green-600' : 'bg-gray-300'
                    }`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      zoneSettings.notifyRiderIssues ? 'translate-x-6' : 'translate-x-1'
                    }`} />
                  </button>
                </div>
              </div>
            </div>

            {/* Language Settings */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Globe className="w-5 h-5 text-blue-600" />
                {t.settings.language}
              </h3>
              <LanguageSettingsRow onClick={() => setShowLanguageSelector(true)} />
            </div>

            {/* Payment Methods */}
            <StripeConnectPanel 
              userRole="zoneManager" 
              walletBalance={walletBalance}
              onBalanceUpdate={loadWalletBalance}
            />

            {/* Save Button */}
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                {settingsSaved && (
                  <p className="text-green-600 font-medium flex items-center gap-2">
                    <CheckCircle className="w-5 h-5" />
                    {t.zoneManager.changesSaved}
                  </p>
                )}
                {!settingsSaved && <div />}
                <button
                  onClick={handleSaveSettings}
                  disabled={savingSettings}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2 font-medium"
                >
                  {savingSettings ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      {t.zoneManager.saving}
                    </>
                  ) : (
                    <>
                      <Settings className="w-5 h-5" />
                      {t.zoneManager.saveChanges}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tab Richieste Lavoro */}
        {activeTab === 'requests' && (
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold">📋 {t.workWithUs?.pendingRequests || 'Richieste Lavoro'}</h2>
            </div>
            <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl p-8 text-center">
              <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">📋</span>
              </div>
              <h3 className="text-lg font-semibold text-gray-800 mb-2">
                {t.workWithUs?.manageWorkRequests || 'Gestisci le Richieste di Lavoro'}
              </h3>
              <p className="text-gray-600 mb-6">
                {t.workWithUs?.manageWorkRequestsDescZoneManager || 'Visualizza e approva le richieste di rider che vogliono lavorare nella tua zona.'}
              </p>
              <a
                href="/work-requests"
                className="inline-flex items-center gap-2 bg-amber-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-amber-700 transition-colors"
              >
                📋 {t.workWithUs?.openRequestsManagement || 'Apri Gestione Richieste'}
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Dialog Aggiungi Rider */}
      {showAddRiderDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-900">{t.zoneManager.addRiderTitle}</h3>
              <button
                onClick={() => setShowAddRiderDialog(false)}
                className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <p className="text-sm text-gray-600 mb-4">
              {t.zoneManager.enterRiderEmail}
            </p>
            
            <input
              type="email"
              value={newRiderEmail}
              onChange={(e) => setNewRiderEmail(e.target.value)}
              placeholder={t.zoneManager.riderEmailPlaceholder}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent bg-white text-gray-900 mb-4"
            />
            
            <div className="flex gap-3">
              <button
                onClick={() => setShowAddRiderDialog(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
                {t.common.cancel}
              </button>
              <button
                onClick={handleAddRider}
                className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
                {t.zoneManager.sendInvite}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog Aggiungi Ristorante */}
      {showAddRestaurantDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-900">{t.zoneManager.addBusinessTitle}</h3>
              <button
                onClick={() => setShowAddRestaurantDialog(false)}
                className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <p className="text-sm text-gray-600 mb-4">
              {t.zoneManager.enterBusinessEmail}
            </p>
            
            <input
              type="email"
              value={newRestaurantEmail}
              onChange={(e) => setNewRestaurantEmail(e.target.value)}
              placeholder={t.zoneManager.businessEmailPlaceholder}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent bg-white text-gray-900 mb-4"
            />
            
            <div className="flex gap-3">
              <button
                onClick={() => setShowAddRestaurantDialog(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
                {t.common.cancel}
              </button>
              <button
                onClick={handleAddRestaurant}
                className="flex-1 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700">
                {t.zoneManager.sendInvite}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog Aggiungi Servizio */}
      {showAddServiceDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-900">🔧 {t.superuser.addService}</h3>
              <button
                onClick={() => setShowAddServiceDialog(false)}
                className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <p className="text-sm text-gray-600 mb-4">
              Inserisci l'email e il nome del fornitore di servizi da invitare nella tua zona.
            </p>
            
            <input
              type="email"
              value={newServiceEmail}
              onChange={(e) => setNewServiceEmail(e.target.value)}
              placeholder={t.superuser.enterEmail}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 mb-3"
            />
            
            <input
              type="text"
              value={newServiceName}
              onChange={(e) => setNewServiceName(e.target.value)}
              placeholder={t.superuser.enterServiceName}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-900 mb-4"
            />
            
            <div className="flex gap-3">
              <button
                onClick={() => setShowAddServiceDialog(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
                {t.common.cancel}
              </button>
              <button
                onClick={handleAddService}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                {t.zoneManager.sendInvite}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Details Dialog */}
      <UserDetailsDialog
        isOpen={userDetailsData.isOpen}
        onClose={() => setUserDetailsData({ ...userDetailsData, isOpen: false })}
        userId={userDetailsData.userId}
        userEmail={userDetailsData.userEmail}
        userRole={userDetailsData.userRole}
      />

      {/* Dialog Conferma Rimozione */}
      {removeDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-red-600">⚠️ Conferma Rimozione</h3>
              <button
                onClick={() => setRemoveDialog(null)}
                className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <p className="text-gray-600 mb-4">
              Sei sicuro di voler rimuovere <strong>{removeDialog.name}</strong>?
            </p>
            <p className="text-sm text-gray-500 mb-4">
              {removeDialog.type === 'restaurant' 
                ? "L'attività verrà eliminata e il proprietario convertito in utente normale."
                : "Il rider verrà convertito in utente normale."}
            </p>
            
            <div className="flex gap-3">
              <button
                onClick={() => setRemoveDialog(null)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
                Annulla
              </button>
              <button
                onClick={confirmRemove}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700">
                Rimuovi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog Dettagli Ristorante */}
      {selectedRestaurantDetails && (
        <RestaurantDetailsDialog
          isOpen={true}
          onClose={() => setSelectedRestaurantDetails(null)}
          restaurant={{
            id: selectedRestaurantDetails.id,
            name: selectedRestaurantDetails.name,
            email: selectedRestaurantDetails.email,
            phone: selectedRestaurantDetails.phone || selectedRestaurantDetails.phoneNumber,
            address: typeof selectedRestaurantDetails.address === 'object' 
              ? selectedRestaurantDetails.address 
              : selectedRestaurantDetails.address 
                ? { street: selectedRestaurantDetails.address }
                : undefined,
            cuisineTypes: selectedRestaurantDetails.cuisineType || selectedRestaurantDetails.cuisineTypes,
            openTime: selectedRestaurantDetails.openTime,
            closeTime: selectedRestaurantDetails.closeTime,
            rating: selectedRestaurantDetails.rating,
            totalReviews: selectedRestaurantDetails.totalReviews || selectedRestaurantDetails.reviewCount,
            totalOrders: selectedRestaurantDetails.totalOrders || selectedRestaurantDetails.ordersCount,
            isActive: selectedRestaurantDetails.isActive,
            isApproved: selectedRestaurantDetails.isApproved,
            inviteCode: selectedRestaurantDetails.inviteCode,
            image: selectedRestaurantDetails.image || selectedRestaurantDetails.logo,
            createdAt: selectedRestaurantDetails.createdAt,
            zoneId: selectedRestaurantDetails.zoneId,
            zoneName: selectedRestaurantDetails.zoneName,
            customCity: selectedRestaurantDetails.customCity || selectedRestaurantDetails.address?.city,
            customProvince: selectedRestaurantDetails.customProvince,
            coverageRadius: selectedRestaurantDetails.coverageRadius || selectedRestaurantDetails.deliveryRadius || 5,
          }}
        />
      )}

      {/* Language Selector Modal */}
      <LanguageSelector 
        isOpen={showLanguageSelector} 
        onClose={() => setShowLanguageSelector(false)}
        forceLightTheme={true}
      />

      {/* Remove Role Dialog */}
      <RemoveRoleDialog
        isOpen={removeRoleData.isOpen}
        onClose={() => setRemoveRoleData({ ...removeRoleData, isOpen: false })}
        onConfirm={executeRemoveRiderRole}
        userName={removeRoleData.userName}
        userEmail={removeRoleData.userEmail}
        currentRole={removeRoleData.currentRole}
      />

      {/* Notifications FAB */}
      <NotificationsFAB userRole="zone_manager" zoneId={userZoneId} />
    </div>
  );
}
