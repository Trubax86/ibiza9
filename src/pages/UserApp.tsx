import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, MapPin, Star, Clock, TruckIcon, Flame, Sparkles, Store, Loader2, ShoppingCart, Phone, Edit2, Package, Wrench, Home, ChevronRight, Pizza, Fish, Sandwich, Utensils, Pill, ShoppingBag, Cake, IceCream2, Flower2, Droplets, Zap, Boxes, Paintbrush, TreePine, Settings, Hammer, ChefHat, Dumbbell, Sparkle, Scissors, Headphones, Guitar, Music, Camera, Video, Speaker, Lightbulb, Tent, Baby, Heart, Dog, AlertTriangle, Building2, Home as HomeIcon, Bed, Hotel, Palmtree, Mountain, Landmark, Sailboat, Ship, Car, Bike, Caravan, LayoutGrid, Menu, X, Mail, MapPinned, Info } from 'lucide-react';
import UserHeader from '../components/UserHeader';
import UserNotificationsFAB from '../components/UserNotificationsFAB';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../i18n';
import { getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, collection, getDocs, doc, getDoc, onSnapshot } from 'firebase/firestore';

// Immagini placeholder per ristoranti senza immagine di copertina
const placeholderImages = [
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=500&h=300&fit=crop', // Ristorante elegante
  'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=500&h=300&fit=crop', // Ristorante moderno
  'https://images.unsplash.com/photo-1466978913421-dad2ebd01d17?w=500&h=300&fit=crop', // Caffetteria
  'https://images.unsplash.com/photo-1552566626-52f8b828add9?w=500&h=300&fit=crop', // Ristorante italiano
  'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=500&h=300&fit=crop', // Bar ristorante
  'https://images.unsplash.com/photo-1559339352-11d035aa65de?w=500&h=300&fit=crop', // Pizzeria
  'https://images.unsplash.com/photo-1537047902294-62a40c20a6ae?w=500&h=300&fit=crop', // Tavola calda
  'https://images.unsplash.com/photo-1424847651672-bf20a4b0982b?w=500&h=300&fit=crop', // Cucina
];

// Funzione per ottenere un'immagine placeholder random ma consistente per ID
const getPlaceholderImage = (id: string): string => {
  const hash = id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return placeholderImages[hash % placeholderImages.length];
};

interface Restaurant {
  id: string;
  name: string;
  cuisine: string[];
  rating: number;
  totalReviews: number;
  deliveryTime: string;
  deliveryFee: number;
  minimumOrder: number;
  image: string;
  hasNewItems?: boolean;
  hasOffers?: boolean;
  zoneName?: string;
  customCity?: string;
  isActive?: boolean;
  type?: 'restaurant' | 'service_provider' | 'rental';
}

export default function UserApp() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { isDark } = useTheme();
  const { getItemCount, getTotal, restaurantId } = useCart();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [deliveryAddress, setDeliveryAddress] = useState(() => {
    // Load from localStorage on initial render
    return localStorage.getItem('deliveryAddress') || '';
  });
  const [userPhone, setUserPhone] = useState('');
  const [showAddressDialog, setShowAddressDialog] = useState(false);
  const [tempAddress, setTempAddress] = useState('');
  const [showInactiveDialog, setShowInactiveDialog] = useState<{ show: boolean; type: 'restaurant' | 'service' | 'rental' | null }>({ show: false, type: null });
  const [visibleMacroCategories, setVisibleMacroCategories] = useState({
    restaurants: true,
    services: true,
    rentals: true,
  });
  const [showSidebar, setShowSidebar] = useState(false);
  
  const cartItemCount = getItemCount();
  const cartTotal = getTotal();
  
  // Handle address change
  const handleAddressChange = () => {
    setTempAddress(deliveryAddress);
    setShowAddressDialog(true);
  };
  
  const handleSaveAddress = () => {
    setDeliveryAddress(tempAddress);
    localStorage.setItem('deliveryAddress', tempAddress);
    setShowAddressDialog(false);
  };

  // 3 Macro-categorie principali
  const [selectedMacroCategory, setSelectedMacroCategory] = useState<'delivery' | 'services' | 'rentals'>('delivery');
  
  const macroCategories = [
    { 
      id: 'delivery' as const, 
      name: (t.user.macroCategories as any)?.delivery || 'Delivery', 
      icon: Package, 
      color: 'from-orange-500 to-red-500',
      bgColor: 'bg-gradient-to-br from-orange-50 to-red-50',
      description: (t.user.macroCategories as any)?.deliveryDesc || 'Food, Groceries, Pharmacy',
      searchPlaceholder: (t.user.macroCategories as any)?.deliverySearch || 'Search delivery businesses...',
      browseTitle: (t.user.macroCategories as any)?.deliveryBrowse || 'Browse delivery businesses in your area'
    },
    { 
      id: 'services' as const, 
      name: (t.user.macroCategories as any)?.services || 'Services', 
      icon: Wrench, 
      color: 'from-blue-500 to-indigo-500',
      bgColor: 'bg-gradient-to-br from-blue-50 to-indigo-50',
      description: (t.user.macroCategories as any)?.servicesDesc || 'Professionals, Events, Chefs',
      searchPlaceholder: (t.user.macroCategories as any)?.servicesSearch || 'Search professionals and services...',
      browseTitle: (t.user.macroCategories as any)?.servicesBrowse || 'Find professionals in your area'
    },
    { 
      id: 'rentals' as const, 
      name: (t.user.macroCategories as any)?.rentals || 'Rentals', 
      icon: Home, 
      color: 'from-emerald-500 to-teal-500',
      bgColor: 'bg-gradient-to-br from-emerald-50 to-teal-50',
      description: (t.user.macroCategories as any)?.rentalsDesc || 'Houses, Boats, Vacations',
      searchPlaceholder: (t.user.macroCategories as any)?.rentalsSearch || 'Search accommodations and rentals...',
      browseTitle: (t.user.macroCategories as any)?.rentalsBrowse || 'Discover available accommodations'
    },
  ];
  
  // Mapping icone Lucide per dark mode
  const lucideIconMap: Record<string, any> = {
    // Delivery
    'all': LayoutGrid,
    'pizza': Pizza,
    'sushi': Fish,
    'burger': Sandwich,
    'mexican': Utensils,
    'italian': Utensils,
    'farmacia': Pill,
    'spesa': ShoppingBag,
    'pasticceria': Cake,
    'gelateria': IceCream2,
    'fiorista': Flower2,
    // Services
    'idraulico': Droplets,
    'elettricista': Zap,
    'muratore': Boxes,
    'imbianchino': Paintbrush,
    'giardinaggio': TreePine,
    'meccanico': Settings,
    'falegname': Hammer,
    'chef': ChefHat,
    'personal_trainer': Dumbbell,
    'estetista': Sparkle,
    'parrucchiere': Scissors,
    'dj': Headphones,
    'musicista': Guitar,
    'ballerino': Music,
    'fotografo': Camera,
    'videomaker': Video,
    'audio': Speaker,
    'luci': Lightbulb,
    'palco': Tent,
    'babysitter': Baby,
    'badante': Heart,
    'dogsitter': Dog,
    'soccorso': AlertTriangle,
    // Rentals
    'appartamento': Building2,
    'villa': HomeIcon,
    'camera': Bed,
    'b&b': Hotel,
    'hotel': Hotel,
    'casa_vacanza': Palmtree,
    'chalet': Mountain,
    'trullo': Landmark,
    'barca': Sailboat,
    'yacht': Ship,
    'gommone': Ship,
    'auto': Car,
    'moto': Bike,
    'bici': Bike,
    'camper': Caravan,
  };

  // Sottocategorie per ogni macro-categoria
  const cat = t.user.categories as any;
  const subCategories = {
    delivery: [
      { id: 'all', name: cat?.all || 'All', icon: '📦', color: 'bg-gray-100' },
      { id: 'pizza', name: cat?.pizza || 'Pizza', icon: '🍕', color: 'bg-red-50' },
      { id: 'sushi', name: cat?.sushi || 'Sushi', icon: '🍣', color: 'bg-pink-50' },
      { id: 'burger', name: cat?.burger || 'Burger', icon: '🍔', color: 'bg-yellow-50' },
      { id: 'mexican', name: cat?.mexican || 'Mexican', icon: '🌮', color: 'bg-orange-50' },
      { id: 'italian', name: cat?.italian || 'Italian', icon: '🍝', color: 'bg-green-50' },
      { id: 'farmacia', name: cat?.farmacia || 'Pharmacies', icon: '💊', color: 'bg-emerald-50' },
      { id: 'spesa', name: cat?.spesa || 'Supermarkets', icon: '🛒', color: 'bg-blue-50' },
      { id: 'pasticceria', name: cat?.pasticceria || 'Bakeries', icon: '🍰', color: 'bg-pink-50' },
      { id: 'gelateria', name: cat?.gelateria || 'Ice Cream', icon: '🍦', color: 'bg-cyan-50' },
      { id: 'fiorista', name: cat?.fiorista || 'Florists', icon: '💐', color: 'bg-rose-50' },
    ],
    services: [
      { id: 'all', name: cat?.all || 'All', icon: '🔧', color: 'bg-gray-100' },
      { id: 'idraulico', name: cat?.idraulico || 'Plumber', icon: '🚿', color: 'bg-sky-50' },
      { id: 'elettricista', name: cat?.elettricista || 'Electrician', icon: '⚡', color: 'bg-yellow-50' },
      { id: 'muratore', name: cat?.muratore || 'Mason', icon: '🧱', color: 'bg-stone-100' },
      { id: 'imbianchino', name: cat?.imbianchino || 'Painter', icon: '🎨', color: 'bg-purple-50' },
      { id: 'giardinaggio', name: cat?.giardinaggio || 'Gardener', icon: '🌳', color: 'bg-lime-50' },
      { id: 'meccanico', name: cat?.meccanico || 'Mechanic', icon: '🔩', color: 'bg-zinc-100' },
      { id: 'falegname', name: cat?.falegname || 'Carpenter', icon: '🪵', color: 'bg-amber-50' },
      { id: 'chef', name: cat?.chef || 'Home Chef', icon: '👨‍🍳', color: 'bg-orange-50' },
      { id: 'personal_trainer', name: cat?.personal_trainer || 'Personal Trainer', icon: '💪', color: 'bg-red-50' },
      { id: 'estetista', name: cat?.estetista || 'Beautician', icon: '💅', color: 'bg-pink-50' },
      { id: 'parrucchiere', name: cat?.parrucchiere || 'Hairdresser', icon: '💇', color: 'bg-violet-50' },
      { id: 'dj', name: cat?.dj || 'DJ', icon: '🎧', color: 'bg-indigo-50' },
      { id: 'musicista', name: cat?.musicista || 'Musicians', icon: '🎸', color: 'bg-blue-50' },
      { id: 'ballerino', name: cat?.ballerino || 'Dancers', icon: '💃', color: 'bg-fuchsia-50' },
      { id: 'fotografo', name: cat?.fotografo || 'Photographer', icon: '📸', color: 'bg-gray-100' },
      { id: 'videomaker', name: cat?.videomaker || 'Videomaker', icon: '🎬', color: 'bg-slate-100' },
      { id: 'audio', name: cat?.audio || 'Audio Systems', icon: '🔊', color: 'bg-cyan-50' },
      { id: 'luci', name: cat?.luci || 'Lights & Effects', icon: '💡', color: 'bg-yellow-50' },
      { id: 'palco', name: cat?.palco || 'Stages', icon: '🎪', color: 'bg-red-50' },
      { id: 'babysitter', name: cat?.babysitter || 'Babysitter', icon: '👶', color: 'bg-pink-50' },
      { id: 'badante', name: cat?.badante || 'Caregiver', icon: '🧓', color: 'bg-teal-50' },
      { id: 'dogsitter', name: cat?.dogsitter || 'Dog Sitter', icon: '🐕', color: 'bg-amber-50' },
      { id: 'soccorso', name: cat?.soccorso || 'Roadside Assistance', icon: '🚨', color: 'bg-red-100' },
    ],
    rentals: [
      { id: 'all', name: cat?.all || 'All', icon: '🏠', color: 'bg-gray-100' },
      { id: 'appartamento', name: cat?.appartamento || 'Apartments', icon: '🏢', color: 'bg-blue-50' },
      { id: 'villa', name: cat?.villa || 'Villas', icon: '🏡', color: 'bg-green-50' },
      { id: 'camera', name: cat?.camera || 'Rooms', icon: '🛏️', color: 'bg-purple-50' },
      { id: 'b&b', name: cat?.bb || 'B&B', icon: '🏨', color: 'bg-violet-50' },
      { id: 'hotel', name: cat?.hotel || 'Hotel', icon: '⭐', color: 'bg-yellow-50' },
      { id: 'casa_vacanza', name: cat?.casa_vacanza || 'Holiday Homes', icon: '🌴', color: 'bg-emerald-50' },
      { id: 'chalet', name: cat?.chalet || 'Chalets', icon: '🏔️', color: 'bg-sky-50' },
      { id: 'trullo', name: cat?.trullo || 'Trulli & Farmhouses', icon: '🏛️', color: 'bg-stone-100' },
      { id: 'barca', name: cat?.barca || 'Boats', icon: '⛵', color: 'bg-blue-50' },
      { id: 'yacht', name: cat?.yacht || 'Yachts', icon: '🛥️', color: 'bg-indigo-50' },
      { id: 'gommone', name: cat?.gommone || 'Dinghies', icon: '🚤', color: 'bg-cyan-50' },
      { id: 'auto', name: cat?.auto || 'Cars', icon: '🚗', color: 'bg-slate-100' },
      { id: 'moto', name: cat?.moto || 'Motorcycles', icon: '🛵', color: 'bg-orange-50' },
      { id: 'bici', name: cat?.bici || 'E-Bikes', icon: '🚲', color: 'bg-lime-50' },
      { id: 'camper', name: cat?.camper || 'Campers', icon: '🚐', color: 'bg-amber-50' },
    ],
  };
  
  // Categorie attive in base alla macro-categoria selezionata
  const currentSubCategories = subCategories[selectedMacroCategory];
  const currentMacro = macroCategories.find(m => m.id === selectedMacroCategory)!;

  const [loading, setLoading] = useState(true);

  // Funzione per ottenere colore e icona in base alla categoria
  const getCategoryStyle = (cuisine: string[]) => {
    const cuisineLower = cuisine.map(c => c.toLowerCase()).join(' ');
    
    // Servizi Professionali
    if (cuisineLower.includes('manutenzione') || cuisineLower.includes('manutenzioni')) 
      return { color: 'border-l-4 border-l-amber-500', badge: '🔧', badgeColor: 'bg-amber-100 text-amber-700' };
    if (cuisineLower.includes('idraulico') || cuisineLower.includes('idraulica')) 
      return { color: 'border-l-4 border-l-sky-500', badge: '🚿', badgeColor: 'bg-sky-100 text-sky-700' };
    if (cuisineLower.includes('elettricista')) 
      return { color: 'border-l-4 border-l-yellow-500', badge: '⚡', badgeColor: 'bg-yellow-100 text-yellow-700' };
    if (cuisineLower.includes('muratore') || cuisineLower.includes('muratura')) 
      return { color: 'border-l-4 border-l-stone-500', badge: '🧱', badgeColor: 'bg-stone-100 text-stone-700' };
    if (cuisineLower.includes('giardinaggio') || cuisineLower.includes('giardini')) 
      return { color: 'border-l-4 border-l-lime-500', badge: '🌳', badgeColor: 'bg-lime-100 text-lime-700' };
    if (cuisineLower.includes('meccanico')) 
      return { color: 'border-l-4 border-l-zinc-500', badge: '🔩', badgeColor: 'bg-zinc-100 text-zinc-700' };
    
    // Noleggio
    if (cuisineLower.includes('noleggio')) 
      return { color: 'border-l-4 border-l-indigo-500', badge: '🚗', badgeColor: 'bg-indigo-100 text-indigo-700' };
    if (cuisineLower.includes('scooter')) 
      return { color: 'border-l-4 border-l-purple-500', badge: '🛵', badgeColor: 'bg-purple-100 text-purple-700' };
    if (cuisineLower.includes('bici') || cuisineLower.includes('e-bike')) 
      return { color: 'border-l-4 border-l-cyan-500', badge: '🚲', badgeColor: 'bg-cyan-100 text-cyan-700' };
    
    // Alloggi
    if (cuisineLower.includes('affitto') || cuisineLower.includes('affitti')) 
      return { color: 'border-l-4 border-l-rose-500', badge: '🏠', badgeColor: 'bg-rose-100 text-rose-700' };
    if (cuisineLower.includes('hotel')) 
      return { color: 'border-l-4 border-l-violet-500', badge: '🏨', badgeColor: 'bg-violet-100 text-violet-700' };
    
    // Servizi
    if (cuisineLower.includes('farmacia') || cuisineLower.includes('farmacie')) 
      return { color: 'border-l-4 border-l-emerald-500', badge: '💊', badgeColor: 'bg-emerald-100 text-emerald-700' };
    if (cuisineLower.includes('spesa') || cuisineLower.includes('supermercato')) 
      return { color: 'border-l-4 border-l-blue-500', badge: '🛒', badgeColor: 'bg-blue-100 text-blue-700' };
    
    // Soccorso
    if (cuisineLower.includes('soccorso')) 
      return { color: 'border-l-4 border-l-red-600', badge: '🚨', badgeColor: 'bg-red-100 text-red-700' };
    
    // Default per ristoranti
    return { color: '', badge: '', badgeColor: '' };
  };

  // Load user profile data
  useEffect(() => {
    const loadUserProfile = async () => {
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
        const db = getFirestore(app);
        
        if (auth.currentUser) {
          const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data();
            
            // Only load from profile if no saved address in localStorage
            const savedAddress = localStorage.getItem('deliveryAddress');
            if (!savedAddress) {
              // Build address from profile
              const addressParts = [];
              // Handle address - could be string or object
              if (userData.address) {
                if (typeof userData.address === 'string') {
                  addressParts.push(userData.address);
                } else if (typeof userData.address === 'object') {
                  // Build full address from object fields
                  let fullAddress = '';
                  if (userData.address.street) fullAddress += userData.address.street;
                  if (userData.address.streetNumber) fullAddress += ' ' + userData.address.streetNumber;
                  if (fullAddress) addressParts.push(fullAddress.trim());
                }
              }
              if (userData.city) addressParts.push(userData.city);
              if (userData.zipCode) addressParts.push(userData.zipCode);
              
              if (addressParts.length > 0) {
                const profileAddress = addressParts.join(', ');
                setDeliveryAddress(profileAddress);
                localStorage.setItem('deliveryAddress', profileAddress);
              }
            }
            
            setUserPhone(userData.phone || userData.phoneNumber || '');
          }
        }
      } catch (error) {
        console.error('Error loading user profile:', error);
      }
    };
    
    loadUserProfile();
  }, [t]);

  useEffect(() => {
    const loadAllData = async () => {
      try {
        setLoading(true);
        
        // Inizializza Firebase (stesso pattern del SuperUserDashboard)
        let app;
        try {
          app = getApp();
        } catch (error) {
          // Se l'app non è inizializzata, usa il servizio firebaseAuth
          const { initializeFirebase } = await import('../services/firebaseAuth');
          await initializeFirebase();
          app = getApp();
        }
        const db = getFirestore(app);
        
        const allData: Restaurant[] = [];
        
        // ========== 1. CARICA RISTORANTI (Delivery) ==========
        try {
          console.log('Loading restaurants from Firebase...');
          const restaurantsSnapshot = await getDocs(collection(db, 'restaurants'));
          console.log('Total restaurants found:', restaurantsSnapshot.size);
          
          restaurantsSnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            
            // Per utenti normali: mostra solo ristoranti approvati (anche se inattivi, con badge)
            const isActive = data.isActive !== false;
            const isApproved = data.isApproved !== false;
            
            if (!isApproved) {
              return; // Non mostrare ristoranti non approvati
            }
            
            // Calcola tempo di consegna stimato
            const coverageRadius = data.coverageRadius || data.deliveryRadius || 5;
            const minTime = Math.round(15 + coverageRadius * 2);
            const maxTime = Math.round(25 + coverageRadius * 3);
            
            allData.push({
              id: docSnap.id,
              name: data.name || 'Ristorante',
              cuisine: data.cuisineType || data.cuisineTypes || ['Vario'],
              rating: data.rating || 0,
              totalReviews: data.totalReviews || data.reviewCount || 0,
              deliveryTime: `${minTime}-${maxTime} min`,
              deliveryFee: data.deliveryFee || 2.50,
              minimumOrder: data.minimumOrder || 10,
              image: data.cardImage || data.image || data.logo || data.coverImage || getPlaceholderImage(docSnap.id),
              hasNewItems: data.createdAt && (Date.now() - (data.createdAt?.toMillis?.() || 0) < 7 * 24 * 60 * 60 * 1000),
              hasOffers: data.hasOffers || false,
              zoneName: data.zoneName,
              customCity: data.customCity,
              isActive: isActive,
              type: 'restaurant',
            });
          });
        } catch (e) {
          console.error('Error loading restaurants:', e);
        }
        
        // ========== 2. CARICA SERVICE PROVIDERS (Servizi) ==========
        try {
          console.log('Loading service providers from Firebase...');
          // Usa la collection pubblica serviceProviders (come restaurants)
          const serviceProvidersSnapshot = await getDocs(collection(db, 'serviceProviders'));
          console.log('Total service providers found:', serviceProvidersSnapshot.size);
          
          serviceProvidersSnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            
            // Mostra solo service providers approvati (anche se inattivi, con badge)
            const isActive = data.isActive !== false;
            const isApproved = data.isApproved !== false;
            
            if (!isApproved) {
              return; // Non mostrare service providers non approvati
            }
            
            // Mappa serviceType a categoria
            const serviceType = data.serviceType || 'other';
            const serviceTypeLabels: Record<string, string> = {
              plumber: 'Idraulico',
              electrician: 'Elettricista',
              mason: 'Muratore',
              painter: 'Imbianchino',
              gardener: 'Giardiniere',
              mechanic: 'Meccanico',
              carpenter: 'Falegname',
              cleaner: 'Pulizie',
              chef: 'Chef a Domicilio',
              personal_trainer: 'Personal Trainer',
              beautician: 'Estetista',
              hairdresser: 'Parrucchiere',
              dj: 'DJ',
              musician: 'Musicista',
              dancer: 'Ballerino',
              photographer: 'Fotografo',
              videomaker: 'Videomaker',
              audio_rental: 'Impianti Audio',
              lighting_rental: 'Luci & Effetti',
              stage_rental: 'Palchi & Strutture',
              babysitter: 'Babysitter',
              caregiver: 'Badante',
              pet_sitter: 'Dog Sitter',
              roadside_assistance: 'Soccorso Stradale',
              other: data.customServiceType || 'Servizio',
            };
            
            const cuisineLabel = serviceTypeLabels[serviceType] || serviceType;
            
            allData.push({
              id: docSnap.id,
              name: data.serviceName || `${data.firstName} ${data.lastName}`,
              cuisine: [cuisineLabel],
              rating: data.rating || 0,
              totalReviews: data.totalJobs || 0,
              deliveryTime: data.hourlyRate ? `€${data.hourlyRate}/h` : 'Su richiesta',
              deliveryFee: 0,
              minimumOrder: 0,
              image: data.cardImage || data.profilePhoto || getPlaceholderImage(docSnap.id),
              hasNewItems: data.createdAt && (Date.now() - (data.createdAt?.toMillis?.() || 0) < 7 * 24 * 60 * 60 * 1000),
              hasOffers: false,
              zoneName: data.zoneName,
              customCity: data.customCity || data.city,
              isActive: isActive,
              type: 'service_provider',
            });
          });
        } catch (e) {
          console.error('Error loading service providers:', e);
        }
        
        // ========== 3. CARICA AFFITTI (dalla collection rentals o serviceListings) ==========
        console.log('Loading rentals from Firebase...');
        try {
          // Prima prova dalla collection 'rentals'
          const rentalsSnapshot = await getDocs(collection(db, 'rentals'));
          console.log('Total rentals found:', rentalsSnapshot.size);
          
          rentalsSnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            
            const isActive = data.isActive !== false;
            
            const rentalType = data.rentalType || data.type || 'appartamento';
            const rentalTypeLabels: Record<string, string> = {
              apartment: 'Appartamento',
              appartamento: 'Appartamento',
              villa: 'Villa',
              room: 'Camera',
              camera: 'Camera',
              bnb: 'B&B',
              hotel: 'Hotel',
              vacation_home: 'Casa Vacanza',
              casa_vacanza: 'Casa Vacanza',
              chalet: 'Chalet',
              boat: 'Barca',
              barca: 'Barca',
              yacht: 'Yacht',
              dinghy: 'Gommone',
              gommone: 'Gommone',
              car: 'Auto',
              auto: 'Auto',
              motorcycle: 'Moto',
              moto: 'Moto',
              scooter: 'Scooter',
              ebike: 'E-Bike',
              bici: 'E-Bike',
              camper: 'Camper',
            };
            
            const cuisineLabel = rentalTypeLabels[rentalType] || 'Affitto';
            
            allData.push({
              id: docSnap.id,
              name: data.name || data.title || 'Annuncio',
              cuisine: [cuisineLabel],
              rating: data.rating || 0,
              totalReviews: data.totalReviews || 0,
              deliveryTime: data.pricePerNight ? `€${data.pricePerNight}/notte` : data.pricePerDay ? `€${data.pricePerDay}/giorno` : 'Su richiesta',
              deliveryFee: 0,
              minimumOrder: 0,
              image: data.images?.[0] || data.image || data.coverImage || getPlaceholderImage(docSnap.id),
              hasNewItems: data.createdAt && (Date.now() - (data.createdAt?.toMillis?.() || 0) < 7 * 24 * 60 * 60 * 1000),
              hasOffers: data.hasOffers || false,
              zoneName: data.zoneName || data.location,
              customCity: data.city,
              isActive: isActive,
              type: 'rental',
            });
          });
        } catch (e) {
          console.log('No rentals collection or error:', e);
        }
        
        // Prova anche dalla collection serviceListings per affitti
        try {
          const serviceListingsSnapshot = await getDocs(collection(db, 'serviceListings'));
          console.log('Total service listings found:', serviceListingsSnapshot.size);
          
          serviceListingsSnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            
            const isActive = data.isActive !== false;
            
            // Determina se è un affitto basandosi sulla categoria
            const category = (data.category || '').toLowerCase();
            const isRental = ['appartamento', 'villa', 'camera', 'b&b', 'hotel', 'casa_vacanza', 
              'chalet', 'barca', 'yacht', 'gommone', 'auto', 'moto', 'scooter', 'bici', 'camper',
              'affitto', 'noleggio', 'rental'].some(k => category.includes(k));
            
            if (!isRental) return; // Salta se non è un affitto
            
            allData.push({
              id: docSnap.id,
              name: data.title || 'Annuncio',
              cuisine: [data.category || 'Affitto'],
              rating: 0,
              totalReviews: data.views || 0,
              deliveryTime: data.price ? `€${data.price}${data.priceType === 'hourly' ? '/h' : ''}` : 'Su richiesta',
              deliveryFee: 0,
              minimumOrder: 0,
              image: data.images?.[0] || getPlaceholderImage(docSnap.id),
              hasNewItems: data.createdAt && (Date.now() - (data.createdAt?.toMillis?.() || 0) < 7 * 24 * 60 * 60 * 1000),
              hasOffers: false,
              zoneName: data.zoneName,
              customCity: data.city,
              isActive: isActive,
              type: 'rental',
            });
          });
        } catch (e) {
          console.log('No serviceListings collection or error:', e);
        }
        
        console.log('Total items loaded:', allData.length);
        setRestaurants(allData);
        
      } catch (error) {
        console.error('Error loading data:', error);
        setRestaurants([]);
      } finally {
        setLoading(false);
      }
    };
    
    loadAllData();
  }, []);

  // Real-time listener for isActive changes
  useEffect(() => {
    let unsubscribeRestaurants: (() => void) | null = null;
    let unsubscribeServiceProviders: (() => void) | null = null;

    const setupListeners = async () => {
      try {
        let app;
        try {
          app = getApp();
        } catch {
          return; // Firebase not initialized yet
        }
        const db = getFirestore(app);

        // Listen to restaurants collection for isActive changes
        unsubscribeRestaurants = onSnapshot(collection(db, 'restaurants'), (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            if (change.type === 'modified') {
              const data = change.doc.data();
              const newIsActive = data.isActive !== false;
              setRestaurants(prev => prev.map(r => 
                r.id === change.doc.id && r.type === 'restaurant'
                  ? { ...r, isActive: newIsActive }
                  : r
              ));
            }
          });
        });

        // Listen to serviceProviders collection for isActive changes
        unsubscribeServiceProviders = onSnapshot(collection(db, 'serviceProviders'), (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            if (change.type === 'modified') {
              const data = change.doc.data();
              const newIsActive = data.isActive !== false;
              setRestaurants(prev => prev.map(r => 
                r.id === change.doc.id && r.type === 'service_provider'
                  ? { ...r, isActive: newIsActive }
                  : r
              ));
            }
          });
        });
      } catch (error) {
        console.error('Error setting up real-time listeners:', error);
      }
    };

    setupListeners();

    return () => {
      if (unsubscribeRestaurants) unsubscribeRestaurants();
      if (unsubscribeServiceProviders) unsubscribeServiceProviders();
    };
  }, []);

  // Real-time listener for macro-categories visibility settings
  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    const setupListener = async () => {
      try {
        let app;
        try {
          app = getApp();
        } catch {
          return;
        }
        const db = getFirestore(app);

        // Listen to platformSettings/macroCategories for visibility changes
        unsubscribe = onSnapshot(doc(db, 'platformSettings', 'macroCategories'), (docSnapshot) => {
          if (docSnapshot.exists()) {
            const data = docSnapshot.data();
            const newVisibility = {
              restaurants: data.restaurants !== false,
              services: data.services !== false,
              rentals: data.rentals !== false,
            };
            setVisibleMacroCategories(newVisibility);
            
            // Auto-select first visible category if current selection is hidden
            const currentMacroMap: Record<string, keyof typeof newVisibility> = {
              'delivery': 'restaurants',
              'services': 'services',
              'rentals': 'rentals',
            };
            const currentVisibilityKey = currentMacroMap[selectedMacroCategory];
            if (currentVisibilityKey && !newVisibility[currentVisibilityKey]) {
              // Find first visible category
              if (newVisibility.restaurants) setSelectedMacroCategory('delivery');
              else if (newVisibility.services) setSelectedMacroCategory('services');
              else if (newVisibility.rentals) setSelectedMacroCategory('rentals');
            }
          }
        });
      } catch (error) {
        console.error('Error setting up macro-categories listener:', error);
      }
    };

    setupListener();

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [selectedMacroCategory]);

  // Mappa categorie a macro-categorie per il filtro
  const getMacroCategory = (cuisine: string[]): 'delivery' | 'services' | 'rentals' => {
    const cuisineLower = cuisine.map(c => c.toLowerCase()).join(' ');
    
    // Servizi
    const serviceKeywords = ['idraulico', 'elettricista', 'muratore', 'imbianchino', 'giardiniere', 'meccanico', 
      'falegname', 'chef', 'personal trainer', 'estetista', 'parrucchiere', 'dj', 'musicista', 'ballerino',
      'fotografo', 'videomaker', 'audio', 'luci', 'palco', 'babysitter', 'badante', 'dog sitter', 'soccorso',
      'manutenzione', 'pulizie', 'tecnico', 'fabbro', 'animatore', 'catering', 'massaggiatore'];
    if (serviceKeywords.some(k => cuisineLower.includes(k))) return 'services';
    
    // Affitti
    const rentalKeywords = ['appartamento', 'villa', 'camera', 'b&b', 'hotel', 'casa vacanza', 'chalet', 
      'trullo', 'barca', 'yacht', 'gommone', 'auto', 'moto', 'scooter', 'e-bike', 'camper', 'affitto',
      'noleggio', 'nautica', 'glamping'];
    if (rentalKeywords.some(k => cuisineLower.includes(k))) return 'rentals';
    
    // Default: Delivery
    return 'delivery';
  };

  const filteredRestaurants = restaurants.filter(r => {
    // Filtra per macro-categoria
    const restaurantMacro = getMacroCategory(r.cuisine);
    if (restaurantMacro !== selectedMacroCategory) return false;
    
    // Filtra per ricerca
    const matchesSearch = r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         r.cuisine.some(c => c.toLowerCase().includes(searchQuery.toLowerCase()));
    
    // Filtra per sottocategoria (se non è "all")
    const matchesCategory = selectedCategory === 'all' || 
                           r.cuisine.some(c => c.toLowerCase().includes(selectedCategory));
    
    return matchesSearch && matchesCategory;
  });

  return (
    <div className={`min-h-screen transition-colors duration-300 ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
      {/* Header */}
      <header className={`sticky top-0 z-10 transition-colors duration-300 backdrop-blur-md ${isDark ? 'bg-gray-900/80 border-b border-amber-500/20' : 'bg-white/80 border-b border-gray-200'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowSidebar(true)}
                className={`p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-gray-800 text-amber-400' : 'hover:bg-gray-100 text-gray-700'}`}
              >
                <Menu className="w-10 h-10" />
              </button>
              <div>
                <h1 className={`font-bold text-2xl ${isDark ? 'text-amber-400' : 'text-orange-600'}`}>Ibiza</h1>
                <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>At Your Service</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              {/* Carrello - sempre visibile se ha elementi */}
              {cartItemCount > 0 ? (
                <button 
                  onClick={() => restaurantId && navigate(`/app/restaurant/${restaurantId}?openCart=true`)}
                  className={`relative flex items-center space-x-2 px-4 py-2 rounded-full transition-colors ${isDark ? 'bg-amber-500 text-gray-900 hover:bg-amber-400' : 'bg-orange-600 text-white hover:bg-orange-700'}`}>
                  <ShoppingCart className="w-5 h-5" />
                  <span className="font-medium">€{cartTotal.toFixed(2)}</span>
                  <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-bold">
                    {cartItemCount}
                  </span>
                </button>
              ) : (
                <div className="flex items-center text-gray-300 px-2 py-2">
                  <ShoppingCart className="w-5 h-5" />
                </div>
              )}
              <UserHeader />
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Delivery Address & Phone */}
        <div className={`rounded-lg shadow-sm p-3 sm:p-4 mb-6 transition-colors duration-300 ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 flex-1 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className={`w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0 ${isDark ? 'text-amber-400' : 'text-orange-600'}`} />
                <div className="min-w-0">
                  <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t.cart.deliveryAddress}</p>
                  <p className={`font-medium text-sm truncate max-w-[150px] sm:max-w-none ${isDark ? 'text-amber-400' : 'text-orange-600'}`}>{deliveryAddress || t.common.setAddress || 'Set address'}</p>
                </div>
              </div>
              {userPhone && (
                <div className={`flex items-center gap-2 sm:border-l sm:pl-4 ${isDark ? 'sm:border-gray-600' : ''}`}>
                  <Phone className={`w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0 ${isDark ? 'text-amber-400' : 'text-orange-600'}`} />
                  <div>
                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t.common.phone}</p>
                    <p className={`font-medium text-sm ${isDark ? 'text-white' : ''}`}>{userPhone}</p>
                  </div>
                </div>
              )}
            </div>
            <button 
              onClick={handleAddressChange}
              className={`flex items-center gap-1 text-xs sm:text-sm font-medium flex-shrink-0 ${isDark ? 'text-amber-400 hover:text-amber-300' : 'text-orange-600 hover:text-orange-700'}`}>
              <Edit2 className="w-3 h-3 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">{t.common.edit}</span>
            </button>
          </div>
        </div>

        {/* 3 Macro-Categorie Principali */}
        <div className="mb-6">
          <div className={`grid gap-3 ${
            [visibleMacroCategories.restaurants, visibleMacroCategories.services, visibleMacroCategories.rentals].filter(Boolean).length === 1
              ? 'grid-cols-1 max-w-md mx-auto'
              : [visibleMacroCategories.restaurants, visibleMacroCategories.services, visibleMacroCategories.rentals].filter(Boolean).length === 2
                ? 'grid-cols-2'
                : 'grid-cols-3'
          }`}>
            {macroCategories.filter(macro => {
              if (macro.id === 'delivery') return visibleMacroCategories.restaurants;
              if (macro.id === 'services') return visibleMacroCategories.services;
              if (macro.id === 'rentals') return visibleMacroCategories.rentals;
              return true;
            }).map(macro => {
              const IconComponent = macro.icon;
              const isSelected = selectedMacroCategory === macro.id;
              return (
                <button
                  key={macro.id}
                  onClick={() => {
                    setSelectedMacroCategory(macro.id);
                    setSelectedCategory('all');
                  }}
                  className={`relative overflow-hidden rounded-2xl p-4 transition-all duration-300 ${
                    isSelected 
                      ? isDark 
                        ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-gray-900 shadow-lg scale-[1.02]'
                        : `bg-gradient-to-br ${macro.color} text-white shadow-lg scale-[1.02]`
                      : isDark
                        ? 'bg-gray-800 text-gray-300 border border-gray-700 hover:border-amber-500/50 hover:shadow-md hover:scale-[1.01]'
                        : `${macro.bgColor} text-gray-700 hover:shadow-md hover:scale-[1.01]`
                  }`}
                >
                  <div className="flex flex-col items-center text-center">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-2 ${
                      isSelected 
                        ? isDark ? 'bg-gray-900/30' : 'bg-white/20'
                        : isDark ? 'bg-gray-700' : 'bg-white shadow-sm'
                    }`}>
                      <IconComponent className={`w-6 h-6 ${isSelected ? (isDark ? 'text-gray-900' : 'text-white') : (isDark ? 'text-amber-400' : '')}`} style={{ color: isSelected ? (isDark ? '#111827' : 'white') : (isDark ? '#fbbf24' : undefined) }} />
                    </div>
                    <h3 className={`font-bold text-sm ${isDark && !isSelected ? 'text-white' : ''}`}>{macro.name}</h3>
                    <p className={`text-xs mt-0.5 ${isSelected ? (isDark ? 'text-gray-800' : 'text-white/80') : (isDark ? 'text-gray-400' : 'text-gray-500')}`}>
                      {macro.description}
                    </p>
                  </div>
                  {isSelected && (
                    <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-1 rounded-t-full ${isDark ? 'bg-gray-900' : 'bg-white'}`} />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search Bar - dinamico in base alla categoria */}
        <div className="mb-6">
          <div className="relative">
            <Search className={`absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
            <input
              type="text"
              placeholder={currentMacro.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full pl-12 pr-4 py-3 rounded-xl focus:ring-2 transition-colors ${
                isDark 
                  ? 'bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:ring-amber-500 focus:border-transparent'
                  : 'bg-white border border-gray-300 focus:ring-orange-500 focus:border-transparent'
              }`}
            />
          </div>
        </div>

        {/* Sottocategorie - Filtri */}
        <div className="mb-8">
          <h2 className={`text-lg font-semibold mb-4 flex items-center gap-2 ${isDark ? 'text-white' : ''}`}>
            {currentMacro.browseTitle}
            <ChevronRight className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
          </h2>
          <div className="flex space-x-3 overflow-x-auto pb-2 scrollbar-hide">
            {currentSubCategories.map(cat => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl whitespace-nowrap transition-all duration-200 shadow-sm ${
                  selectedCategory === cat.id
                    ? isDark
                      ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-gray-900 shadow-lg scale-105'
                      : `bg-gradient-to-r ${currentMacro.color} text-white shadow-lg scale-105`
                    : isDark
                      ? 'bg-gray-800 text-gray-300 border border-gray-700 hover:border-amber-500/50 hover:scale-105 hover:shadow-md'
                      : `${cat.color} text-gray-700 hover:scale-105 hover:shadow-md`
                }`}
              >
                {isDark ? (
                  (() => {
                    const LucideIcon = lucideIconMap[cat.id] || LayoutGrid;
                    return <LucideIcon className={`w-4 h-4 ${selectedCategory === cat.id ? 'text-gray-900' : 'text-gray-400'}`} strokeWidth={1.5} />;
                  })()
                ) : (
                  <span className="text-lg">{cat.icon}</span>
                )}
                <span className="font-medium text-sm">{cat.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Results Grid */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className={`text-xl font-bold ${isDark ? 'text-white' : ''}`}>
              {selectedMacroCategory === 'delivery' && ((t.serviceProviderDashboard as any)?.activitiesInYourZone || 'Activities in your area')}
              {selectedMacroCategory === 'services' && ((t.serviceProviderDashboard as any)?.availableProfessionals || 'Available professionals')}
              {selectedMacroCategory === 'rentals' && ((t.serviceProviderDashboard as any)?.availableListings || 'Available listings')}
            </h2>
            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
              {filteredRestaurants.length} {selectedMacroCategory === 'delivery' ? 'attività' : selectedMacroCategory === 'services' ? 'professionisti' : 'annunci'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredRestaurants.map(restaurant => {
              const categoryStyle = getCategoryStyle(restaurant.cuisine);
              // Determina la route in base al tipo
              const getDetailRoute = () => {
                switch (restaurant.type) {
                  case 'service_provider':
                    return `/app/service/${restaurant.id}`;
                  case 'rental':
                    return `/app/rental/${restaurant.id}`;
                  default:
                    return `/app/restaurant/${restaurant.id}`;
                }
              };
              return (
              <div
                key={restaurant.id}
                onClick={() => {
                  if (restaurant.isActive === false) {
                    const dialogType = restaurant.type === 'restaurant' ? 'restaurant' : restaurant.type === 'service_provider' ? 'service' : 'rental';
                    setShowInactiveDialog({ show: true, type: dialogType });
                  } else {
                    navigate(getDetailRoute());
                  }
                }}
                className={`rounded-lg shadow-sm hover:shadow-md transition-all cursor-pointer overflow-hidden ${categoryStyle.color} ${restaurant.isActive === false ? 'opacity-75' : ''} ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}
              >
                {/* Restaurant Image */}
                <div className="relative h-48 bg-gray-200">
                  <img
                    src={restaurant.image}
                    alt={restaurant.name}
                    className={`w-full h-full object-cover ${restaurant.isActive === false ? 'grayscale' : ''}`}
                  />
                  {/* Badges */}
                  <div className="absolute top-3 left-3 flex flex-col space-y-2">
                    {/* Badge Closed/Inactive */}
                    {restaurant.isActive === false && (
                      <span className="flex items-center space-x-1 bg-red-600 text-white px-3 py-1 rounded-full text-xs font-bold">
                        <span>🔴</span>
                        <span>{restaurant.type === 'restaurant' ? ((t.serviceProviderDashboard as any)?.closed || 'Closed') : ((t.serviceProviderDashboard as any)?.unavailable || 'Unavailable')}</span>
                      </span>
                    )}
                    {/* Badge categoria per servizi non-ristorante */}
                    {categoryStyle.badge && (
                      <span className={`flex items-center space-x-1 ${categoryStyle.badgeColor} px-3 py-1 rounded-full text-xs font-bold`}>
                        <span>{categoryStyle.badge}</span>
                        <span>{restaurant.cuisine[0]}</span>
                      </span>
                    )}
                    {restaurant.hasNewItems && restaurant.isActive !== false && (
                      <span className="flex items-center space-x-1 bg-green-500 text-white px-3 py-1 rounded-full text-xs font-bold">
                        <Sparkles className="w-3 h-3" />
                        <span>{t.common.new}</span>
                      </span>
                    )}
                    {restaurant.hasOffers && (
                      <span className="flex items-center space-x-1 bg-red-500 text-white px-3 py-1 rounded-full text-xs font-bold">
                        <Flame className="w-3 h-3" />
                        <span>{t.common.offer}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Restaurant Info */}
                <div className="p-4">
                  <h3 className={`font-bold text-lg mb-1 ${isDark ? 'text-white' : ''}`}>{restaurant.name}</h3>
                  <p className={`text-sm mb-1 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                    {restaurant.cuisine.join(' • ')}
                  </p>
                  {/* Località */}
                  <div className={`flex items-center text-xs mb-3 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                    <MapPin className="w-3 h-3 mr-1" />
                    <span>{restaurant.zoneName || restaurant.customCity || t.common.zoneNotSpecified}</span>
                  </div>

                  <div className={`flex items-center justify-between text-sm ${isDark ? 'text-gray-300' : ''}`}>
                    <div className="flex items-center space-x-1">
                      <Star className={`w-4 h-4 fill-current ${isDark ? 'text-amber-400' : 'text-yellow-400'}`} />
                      <span className="font-semibold">{restaurant.rating}</span>
                      <span className={isDark ? 'text-gray-500' : 'text-gray-500'}>({restaurant.totalReviews})</span>
                    </div>
                    <div className={`flex items-center space-x-1 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                      <Clock className="w-4 h-4" />
                      <span>{restaurant.deliveryTime}</span>
                    </div>
                  </div>

                  <div className={`mt-3 pt-3 border-t flex items-center justify-between text-sm ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
                    <div className={`flex items-center space-x-1 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                      <TruckIcon className="w-4 h-4" />
                      <span>€{restaurant.deliveryFee.toFixed(2)}</span>
                    </div>
                    <span className="text-gray-500">{t.user.minOrder} €{restaurant.minimumOrder}</span>
                  </div>
                </div>
              </div>
            );
            })}
          </div>

          {loading && (
            <div className="text-center py-12">
              <Loader2 className={`w-12 h-12 animate-spin mx-auto mb-4 ${isDark ? 'text-amber-500' : 'text-orange-500'}`} />
              <p className={`text-lg ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t.common.loading}</p>
            </div>
          )}

          {!loading && filteredRestaurants.length === 0 && (
            <div className="text-center py-12">
              <Store className={`w-16 h-16 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
              <p className={`text-lg ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t.user.noRestaurants}</p>
              <p className={`text-sm mt-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{t.common.tryAgain}</p>
            </div>
          )}
        </div>
      </div>

      {/* Notifications FAB */}
      <UserNotificationsFAB />
      
      {/* Address Change Dialog */}
      {showAddressDialog && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className={`rounded-2xl max-w-md w-full p-6 ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}>
            <h3 className={`text-xl font-bold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>
              {t.cart.deliveryAddress}
            </h3>
            <div className="mb-6">
              <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                {t.common.enterAddress}
              </label>
              <input
                type="text"
                value={tempAddress}
                onChange={(e) => setTempAddress(e.target.value)}
                placeholder={t.common.enterAddress}
                className={`w-full px-4 py-3 rounded-lg focus:ring-2 ${
                  isDark 
                    ? 'bg-gray-700 border border-gray-600 text-white placeholder-gray-400 focus:ring-amber-500 focus:border-transparent'
                    : 'border border-gray-300 focus:ring-orange-500 focus:border-transparent'
                }`}
                autoFocus
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowAddressDialog(false)}
                className={`flex-1 py-3 rounded-xl font-medium transition-colors ${
                  isDark 
                    ? 'bg-gray-700 text-gray-300 hover:bg-gray-600 border border-gray-600'
                    : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                {t.common.cancel}
              </button>
              <button
                onClick={handleSaveAddress}
                disabled={!tempAddress.trim()}
                className={`flex-1 py-3 rounded-xl font-medium transition-colors ${
                  tempAddress.trim()
                    ? isDark 
                      ? 'bg-amber-500 text-gray-900 hover:bg-amber-400'
                      : 'bg-orange-600 text-white hover:bg-orange-700'
                    : isDark
                      ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                      : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
              >
                {t.common.save}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inactive Activity Dialog */}
      {showInactiveDialog.show && (
        <div 
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
          onClick={() => setShowInactiveDialog({ show: false, type: null })}
        >
          <div 
            className={`rounded-2xl shadow-xl max-w-sm w-full p-6 text-center ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${isDark ? 'bg-red-900/30' : 'bg-red-100'}`}>
              <span className="text-3xl">🔴</span>
            </div>
            <h3 className={`text-xl font-bold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
              {showInactiveDialog.type === 'restaurant' 
                ? ((t.serviceProviderDashboard as any)?.activityUnavailable || 'Activity Unavailable')
                : ((t.serviceProviderDashboard as any)?.serviceUnavailable || 'Service Unavailable')
              }
            </h3>
            <p className={`mb-6 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
              {showInactiveDialog.type === 'restaurant' 
                ? ((t.serviceProviderDashboard as any)?.activityUnavailableMessage || 'This activity is not currently available')
                : ((t.serviceProviderDashboard as any)?.serviceUnavailableMessage || 'This service is not currently available')
              }
            </p>
            <button
              onClick={() => setShowInactiveDialog({ show: false, type: null })}
              className={`w-full px-4 py-3 rounded-xl font-medium transition-colors ${
                isDark ? 'bg-amber-500 text-gray-900 hover:bg-amber-400' : 'bg-orange-600 text-white hover:bg-orange-700'
              }`}
            >
              {(t.serviceProviderDashboard as any)?.ok || 'OK'}
            </button>
          </div>
        </div>
      )}

      {/* Sidebar Menu */}
      {showSidebar && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/50 z-40 backdrop-blur-sm"
            onClick={() => setShowSidebar(false)}
          />
          
          {/* Sidebar */}
          <div 
            className={`fixed top-0 left-0 h-full w-96 z-50 transform transition-transform duration-300 ${isDark ? 'bg-gray-900 border-r border-gray-700' : 'bg-white border-r border-gray-200'} shadow-2xl overflow-y-auto`}
            style={{
              scrollbarWidth: 'thin',
              scrollbarColor: isDark ? '#4b5563 transparent' : '#d1d5db transparent',
            }}
          >
            {/* Header */}
            <div className={`p-6 border-b ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
              <div className="flex items-center justify-between gap-3">
                <img src="/icon.png" alt="Logo" className="h-12 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <h2 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-gray-900'} truncate`}>
                    Ibiza At Your Service
                  </h2>
                  <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-600'} truncate`}>
                    No Questions, Only Solutions
                  </p>
                </div>
                <button
                  onClick={() => setShowSidebar(false)}
                  className={`p-2 rounded-lg transition-colors flex-shrink-0 ${isDark ? 'hover:bg-gray-800 text-gray-400' : 'hover:bg-gray-100 text-gray-600'}`}
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Categories Section */}
            <div className="p-6">
              <h3 className={`text-sm font-semibold uppercase mb-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                Categorie
              </h3>
              <div className="space-y-2">
                {macroCategories.map((macro) => (
                  visibleMacroCategories[macro.id === 'delivery' ? 'restaurants' : macro.id] && (
                    <button
                      key={macro.id}
                      onClick={() => {
                        setSelectedMacroCategory(macro.id);
                        setSelectedCategory('all');
                        setShowSidebar(false);
                      }}
                      className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${
                        selectedMacroCategory === macro.id
                          ? isDark 
                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' 
                            : 'bg-orange-50 text-orange-600 border border-orange-200'
                          : isDark
                            ? 'hover:bg-gray-800 text-gray-300'
                            : 'hover:bg-gray-50 text-gray-700'
                      }`}
                    >
                      <macro.icon className="w-5 h-5" />
                      <div className="flex-1 text-left">
                        <p className="font-medium">{macro.name}</p>
                        <p className={`text-xs ${selectedMacroCategory === macro.id ? 'opacity-80' : isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                          {macro.description}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )
                ))}
              </div>
            </div>

            {/* Contacts Section */}
            <div className={`p-6 border-t ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
              <h3 className={`text-sm font-semibold uppercase mb-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                {t.welcome.infoContacts || 'Contatti'}
              </h3>
              <div className="space-y-3">
                <a 
                  href="mailto:info@ibizaatyourservice.com"
                  className={`flex items-center gap-3 p-3 rounded-xl transition-colors ${isDark ? 'hover:bg-gray-800 text-gray-300' : 'hover:bg-gray-50 text-gray-700'}`}
                >
                  <Mail className="w-5 h-5" />
                  <div>
                    <p className="font-medium">Email</p>
                    <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>info@ibizaatyourservice.com</p>
                  </div>
                </a>
                <div className={`flex items-center gap-3 p-3 rounded-xl ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                  <MapPinned className="w-5 h-5" />
                  <div>
                    <p className="font-medium">Sede</p>
                    <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>Ibiza, Isole Baleari, Spagna</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Company Info Section */}
            <div className={`p-6 border-t ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
              <h3 className={`text-sm font-semibold uppercase mb-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                {t.welcome.infoTitle || 'Informazioni'}
              </h3>
              <div className="space-y-3">
                <div className={`p-4 rounded-xl ${isDark ? 'bg-gray-800' : 'bg-gray-50'}`}>
                  <div className="flex items-start gap-3">
                    <Info className={`w-5 h-5 mt-0.5 ${isDark ? 'text-amber-400' : 'text-orange-600'}`} />
                    <div>
                      <p className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                        Piattaforma di servizi premium per Ibiza. Delivery, servizi professionali e affitti tutto in un'unica app.
                      </p>
                    </div>
                  </div>
                </div>
                <div className={`text-center text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                  <p>© {new Date().getFullYear()} Ibiza At Your Service</p>
                  <p className="mt-1">v1.0.0</p>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Custom Scrollbar Styles */}
      <style>{`
        .fixed.overflow-y-auto::-webkit-scrollbar {
          width: 6px;
        }
        .fixed.overflow-y-auto::-webkit-scrollbar-track {
          background: transparent;
        }
        .fixed.overflow-y-auto::-webkit-scrollbar-thumb {
          background: ${isDark ? '#4b5563' : '#d1d5db'};
          border-radius: 3px;
          transition: background 0.2s;
        }
        .fixed.overflow-y-auto::-webkit-scrollbar-thumb:hover {
          background: ${isDark ? '#6b7280' : '#9ca3af'};
        }
        .fixed.overflow-y-auto {
          scrollbar-width: thin;
          scrollbar-color: ${isDark ? '#4b5563 transparent' : '#d1d5db transparent'};
        }
      `}</style>
    </div>
  );
}
