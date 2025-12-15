import { useState, useEffect, lazy, Suspense } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Edit2, Trash2, ToggleLeft, ToggleRight, Bell, Package, DollarSign, TrendingUp, User, Settings, LogOut, UserX, Globe, ChevronDown, Wallet, Store, Truck, Bike, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, doc, getDocs, setDoc, updateDoc, deleteDoc, query, where, addDoc } from 'firebase/firestore';
import WithdrawDialog from '../components/WithdrawDialog';
import StripeConnectPanel from '../components/StripeConnectPanel';
import RestaurantNotificationsFAB from '../components/RestaurantNotificationsFAB';
import RestaurantPreview from '../components/RestaurantPreview';
import { getAuth } from 'firebase/auth';
import { getApp } from 'firebase/app';
import ImageUpload from '../components/ImageUpload';
import LanguageSelector, { LanguageSettingsRow } from '../components/LanguageSelector';
import { useLanguage } from '../i18n/LanguageContext';
import SubscriptionExpiredDialog from '../components/SubscriptionExpiredDialog';
import { checkSubscriptionStatus, downgradeToUser } from '../services/subscriptionService';

// Lazy load della mappa per performance
const CoverageMap = lazy(() => import('../components/CoverageMap'));

interface Zone {
  id: string;
  name: string;
  city: string;
}

interface IngredientWithPrice {
  name: string;
  price: number;
}

interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  originalPrice?: number;
  categoryId: string;
  isAvailable: boolean;
  isNew: boolean;
  isOffer: boolean;
  image?: string;
  ingredients?: (string | IngredientWithPrice)[];
}

interface MenuCategory {
  id: string;
  name: string;
  order: number;
}

export default function RestaurantDashboard() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  
  // Helper per categorie tradotte
  const getTranslatedCategories = () => [
    { id: 'antipasti', name: t.restaurant.appetizers },
    { id: 'contorni', name: t.restaurant.sides },
    { id: 'primi', name: t.restaurant.firstCourses },
    { id: 'secondi', name: t.restaurant.secondCourses },
    { id: 'panini', name: t.restaurant.sandwiches },
    { id: 'pizze', name: t.restaurant.pizzas },
    { id: 'hamburger', name: t.restaurant.burgers },
    { id: 'insalate', name: t.restaurant.salads },
    { id: 'asiatico', name: t.restaurant.asian },
    { id: 'sushi', name: t.restaurant.sushi },
    { id: 'dolci', name: t.restaurant.desserts },
    { id: 'bevande', name: t.restaurant.drinks },
  ];
  const [activeTab, setActiveTab] = useState<'dashboard' | 'mystore' | 'menu' | 'orders' | 'earnings' | 'categories' | 'settings'>('dashboard');
  
  // Sync activeTab with URL search params
  useEffect(() => {
    const tabFromUrl = searchParams.get('tab') as 'dashboard' | 'mystore' | 'menu' | 'orders' | 'earnings' | 'categories' | 'settings';
    if (tabFromUrl && ['dashboard', 'mystore', 'menu', 'orders', 'earnings', 'categories', 'settings'].includes(tabFromUrl)) {
      setActiveTab(tabFromUrl);
    }
  }, [searchParams]);
  
  // Listen for custom event to change tab (from FAB)
  useEffect(() => {
    const handleTabChange = (event: CustomEvent) => {
      const newTab = event.detail as 'dashboard' | 'mystore' | 'menu' | 'orders' | 'earnings' | 'categories' | 'settings';
      if (['dashboard', 'mystore', 'menu', 'orders', 'earnings', 'categories', 'settings'].includes(newTab)) {
        setActiveTab(newTab);
      }
    };
    
    window.addEventListener('restaurant-tab-change', handleTabChange as EventListener);
    return () => window.removeEventListener('restaurant-tab-change', handleTabChange as EventListener);
  }, []);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<MenuItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showZoneDropdown, setShowZoneDropdown] = useState(false);
  const [availableZones, setAvailableZones] = useState<Zone[]>([]);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [useManualZone, setUseManualZone] = useState(false);
  const [showLanguageSelector, setShowLanguageSelector] = useState(false);
  const [restaurant, setRestaurant] = useState<any>({
    id: '',
    name: 'La Mia Attività',
    rating: 0,
    totalReviews: 0,
    isOpen: false,
    image: '',
    zoneId: '',
    zoneName: '',
    // Zona personalizzata
    customCity: '',
    customProvince: '',
    customCap: '',
    coverageArea: '',
    deliveryRadius: 5,
    minOrder: 10,
    // Coordinate per mappa
    latitude: null,
    longitude: null,
  });
  const [orders, setOrders] = useState<any[]>([]);
  const [earnings, setEarnings] = useState({
    today: 0,
    week: 0,
    month: 0,
    total: 0,
  });
  
  // Subscription state
  const [showSubscriptionExpired, setShowSubscriptionExpired] = useState(false);
  const [subscriptionDaysRemaining, setSubscriptionDaysRemaining] = useState(15);
  const [subscriptionStatus, setSubscriptionStatus] = useState<'trial' | 'active' | 'expired' | null>(null);
  const [stats, setStats] = useState({
    todayOrders: 0,
    todayEarnings: 0,
    activeOrders: 0,
    rating: 0,
  });
  const [showWithdrawDialog, setShowWithdrawDialog] = useState(false);
  const [restaurantBalance, setRestaurantBalance] = useState(0);
  const [walletBalance, setWalletBalance] = useState(0);
  
  // Dialog feedback a tema
  const [feedbackDialog, setFeedbackDialog] = useState<{
    show: boolean;
    type: 'success' | 'error' | 'info';
    title: string;
    message: string;
  }>({ show: false, type: 'success', title: '', message: '' });
  
  const showFeedback = (type: 'success' | 'error' | 'info', title: string, message: string) => {
    setFeedbackDialog({ show: true, type, title, message });
  };

  const loadWalletBalance = async () => {
    try {
      const app = getApp();
      const auth = getAuth(app);
      const db = getFirestore(app);
      const currentUser = auth.currentUser;
      if (currentUser) {
        const userDoc = await getDocs(query(collection(db, 'users'), where('email', '==', currentUser.email)));
        if (!userDoc.empty) {
          const data = userDoc.docs[0].data();
          setWalletBalance(data?.walletBalance || 0);
        }
      }
    } catch (error) {
      console.error('Error loading wallet:', error);
    }
  };

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    
    const initAndLoad = async () => {
      // Inizializza Firebase se necessario
      let app;
      try {
        app = getApp();
      } catch (error) {
        const { initializeFirebase } = await import('../services/firebaseAuth');
        await initializeFirebase();
        app = getApp();
      }
      
      const auth = getAuth(app);
      
      // Aspetta che l'auth state sia pronto
      unsubscribe = onAuthStateChanged(auth, (user) => {
        if (user) {
          loadRestaurantData(user);
        } else {
          navigate('/login');
        }
      });
    };
    
    initAndLoad();
    
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [navigate]);

  const loadRestaurantData = async (user: any) => {
    try {
      const app = getApp();
      const db = getFirestore(app);

      if (!user) {
        console.error('User not authenticated');
        navigate('/login');
        return;
      }

      // Ottieni dati utente per trovare restaurantId
      const userDoc = await getDocs(query(collection(db, 'users'), where('email', '==', user.email)));
      if (userDoc.empty) return;

      const userData = userDoc.docs[0].data();
      const restaurantId = userData.restaurantId;

      // Salva profilo utente
      setUserProfile({
        id: userDoc.docs[0].id,
        firstName: userData.firstName || '',
        lastName: userData.lastName || '',
        email: userData.email || user.email,
        photoURL: userData.photoURL || user.photoURL,
      });

      // Verifica se setup completato
      if (!userData.isSetupComplete) {
        navigate('/setup/restaurant');
        return;
      }

      if (!restaurantId) {
        console.error('No restaurant ID found');
        navigate('/setup/restaurant');
        return;
      }

      // Carica dati ristorante - prima cerca per restaurantId dell'utente
      let restaurantDocData: any = null;
      let restaurantDocId = '';
      
      // Cerca prima usando il restaurantId dell'utente
      if (restaurantId) {
        const { getDoc: getDocFn } = await import('firebase/firestore');
        const directDoc = await getDocFn(doc(db, 'restaurants', restaurantId));
        if (directDoc.exists()) {
          restaurantDocData = directDoc.data();
          restaurantDocId = directDoc.id;
        }
      }
      
      // Se non trovato, cerca per ownerId
      if (!restaurantDocData) {
        const restaurantQuery = await getDocs(query(collection(db, 'restaurants'), where('ownerId', '==', user.uid)));
        if (!restaurantQuery.empty) {
          restaurantDocData = restaurantQuery.docs[0].data();
          restaurantDocId = restaurantQuery.docs[0].id;
        }
      }
      
      if (restaurantDocData) {
        setRestaurant({
          id: restaurantDocId,
          name: restaurantDocData.name || 'La Mia Attività',
          description: restaurantDocData.description || '',
          rating: restaurantDocData.rating || 0,
          totalReviews: restaurantDocData.totalReviews || 0,
          isOpen: restaurantDocData.isActive || false,
          image: restaurantDocData.image || '',
          heroImage: restaurantDocData.heroImage || '',
          cardImage: restaurantDocData.cardImage || '',
          coverImage: restaurantDocData.coverImage || '',
          logo: restaurantDocData.logo || '',
          cuisineTypes: restaurantDocData.cuisineTypes || restaurantDocData.cuisineType || ['Vario'],
          deliveryFee: restaurantDocData.deliveryFee || 2.50,
          inviteCode: userData.inviteCode || restaurantDocData.inviteCode || '',
          openTime: restaurantDocData.openTime || '09:00',
          closeTime: restaurantDocData.closeTime || '22:00',
          zoneId: restaurantDocData.zoneId || '',
          zoneName: restaurantDocData.zoneName || '',
          customCity: restaurantDocData.customCity || '',
          customProvince: restaurantDocData.customProvince || '',
          customCap: restaurantDocData.customCap || '',
          coverageArea: restaurantDocData.coverageArea || '',
          deliveryRadius: restaurantDocData.deliveryRadius || 5,
          minOrder: restaurantDocData.minOrder || 10,
          latitude: restaurantDocData.latitude || null,
          longitude: restaurantDocData.longitude || null,
          address: restaurantDocData.address || {},
          selfDelivery: restaurantDocData.selfDelivery || false, // Consegna autonoma
        });
        
        // Se ha zona personalizzata, attiva modalità manuale
        if (restaurantDocData.customCity) {
          setUseManualZone(true);
        }
        
        // Check subscription status - per tutti i ristoranti
        try {
          const subStatus = await checkSubscriptionStatus(restaurantDocId);
          if (subStatus.subscription) {
            setSubscriptionDaysRemaining(subStatus.daysRemaining);
            setSubscriptionStatus(subStatus.subscription?.status as 'trial' | 'active' | 'expired' || null);
            
            // Mostra dialog se abbonamento scaduto (solo per selfDelivery)
            if (restaurantDocData.selfDelivery && !subStatus.isValid && subStatus.subscription) {
              setShowSubscriptionExpired(true);
            }
          } else {
            // Nessuna subscription - calcola trial da createdAt del ristorante
            const createdAt = restaurantDocData.createdAt;
            if (createdAt) {
              const createdDate = createdAt.toDate ? createdAt.toDate() : new Date(createdAt);
              const now = new Date();
              const trialEndDate = new Date(createdDate.getTime() + 15 * 24 * 60 * 60 * 1000);
              const daysRemaining = Math.ceil((trialEndDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
              setSubscriptionDaysRemaining(Math.max(0, daysRemaining));
              setSubscriptionStatus('trial');
            }
          }
        } catch (subError) {
          console.log('Subscription check skipped:', subError);
          // Fallback: calcola trial da createdAt
          const createdAt = restaurantDocData.createdAt;
          if (createdAt) {
            const createdDate = createdAt.toDate ? createdAt.toDate() : new Date(createdAt);
            const now = new Date();
            const trialEndDate = new Date(createdDate.getTime() + 15 * 24 * 60 * 60 * 1000);
            const daysRemaining = Math.ceil((trialEndDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
            setSubscriptionDaysRemaining(Math.max(0, daysRemaining));
            setSubscriptionStatus('trial');
          }
        }
        
        // Carica ordini con listener in tempo reale
        console.log('🍽️ [RestaurantDashboard] Setting up orders listener for restaurant:', restaurantDocId);
        const { onSnapshot } = await import('firebase/firestore');
        const ordersQuery = query(collection(db, 'orders'), where('restaurantId', '==', restaurantDocId));
        
        onSnapshot(ordersQuery, (snapshot) => {
          console.log('🍽️ [RestaurantDashboard] Orders snapshot received:', snapshot.docs.length, 'orders');
          const ordersData: any[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            console.log('🍽️ [RestaurantDashboard] Order:', {
              id: docSnap.id.slice(-6).toUpperCase(),
              status: data.status,
              customerName: data.userName || data.customerName
            });
            ordersData.push({ id: docSnap.id, ...data });
          });
          setOrders(ordersData.sort((a, b) => (b.createdAt?.toDate?.() || 0) - (a.createdAt?.toDate?.() || 0)));
          
          // Calcola guadagni
          const now = new Date();
          const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          const weekStart = new Date(todayStart);
          weekStart.setDate(weekStart.getDate() - 7);
          const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
          
          let todayEarnings = 0, weekEarnings = 0, monthEarnings = 0, totalEarnings = 0;
          ordersData.forEach(order => {
            if (order.status === 'completed' || order.status === 'delivered') {
              const orderDate = order.createdAt?.toDate?.() || new Date(0);
              const amount = order.total || 0;
              totalEarnings += amount;
              if (orderDate >= monthStart) monthEarnings += amount;
              if (orderDate >= weekStart) weekEarnings += amount;
              if (orderDate >= todayStart) todayEarnings += amount;
            }
          });
          setEarnings({ today: todayEarnings, week: weekEarnings, month: monthEarnings, total: totalEarnings });
        });
        
        // Carica zone disponibili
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

        setStats({
          todayOrders: restaurantDocData.todayOrders || 0,
          todayEarnings: restaurantDocData.todayEarnings || 0,
          activeOrders: restaurantDocData.activeOrders || 0,
          rating: restaurantDocData.rating || 0,
        });

        // Carica categorie
        const categoriesSnapshot = await getDocs(collection(db, 'restaurants', restaurantDocId, 'categories'));
        const categoriesData: MenuCategory[] = [];
        categoriesSnapshot.forEach((doc) => {
          categoriesData.push({ id: doc.id, ...doc.data() } as MenuCategory);
        });
        
        // Se non ci sono categorie, crea quelle di default (usando traduzioni)
        if (categoriesData.length === 0) {
          const defaultCategories = getTranslatedCategories().map((cat, idx) => ({
            ...cat,
            order: idx + 1
          }));
          for (const cat of defaultCategories) {
            await setDoc(doc(db, 'restaurants', restaurantDocId, 'categories', cat.id), cat);
            categoriesData.push(cat);
          }
        }
        
        setCategories(categoriesData.sort((a, b) => a.order - b.order));
        if (categoriesData.length > 0) {
          setSelectedCategory(categoriesData[0].id);
        }

        // Carica menu items
        const menuSnapshot = await getDocs(collection(db, 'restaurants', restaurantDocId, 'menu'));
        const menuData: MenuItem[] = [];
        menuSnapshot.forEach((doc) => {
          menuData.push({ id: doc.id, ...doc.data() } as MenuItem);
        });
        setMenuItems(menuData);
      }
    } catch (error) {
      console.error('Error loading restaurant data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleAvailability = async (itemId: string) => {
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      const item = menuItems.find(i => i.id === itemId);
      if (!item) return;

      await updateDoc(doc(db, 'restaurants', restaurant.id, 'menu', itemId), {
        isAvailable: !item.isAvailable,
        updatedAt: new Date(),
      });

      setMenuItems(prev => prev.map(i =>
        i.id === itemId ? { ...i, isAvailable: !i.isAvailable } : i
      ));
    } catch (error) {
      console.error('Error toggling availability:', error);
    }
  };

  const handleDeleteProduct = async (itemId: string) => {
    if (!confirm('Sei sicuro di voler eliminare questo prodotto?')) return;

    try {
      const app = getApp();
      const db = getFirestore(app);
      
      await deleteDoc(doc(db, 'restaurants', restaurant.id, 'menu', itemId));
      setMenuItems(prev => prev.filter(item => item.id !== itemId));
    } catch (error) {
      console.error('Error deleting product:', error);
    }
  };

  const filteredItems = selectedCategory
    ? menuItems.filter(item => item.categoryId === selectedCategory)
    : menuItems;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Caricamento ristorante...</p>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    try {
      const app = getApp();
      const auth = getAuth(app);
      await signOut(auth);
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      navigate('/login');
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              {restaurant.image ? (
                <img src={restaurant.image} alt={restaurant.name} className="w-12 h-12 rounded-full object-cover border-2 border-orange-200" />
              ) : (
                <img src="/icon.png" alt="Ibiza" className="w-12 h-12 rounded-full object-cover" />
              )}
              <div>
                <h1 className="text-xl font-bold text-gray-900">{restaurant.name}</h1>
                <div className="flex items-center space-x-2 text-sm text-gray-500">
                  <span>⭐ {restaurant.rating.toFixed(1)}</span>
                  <span>•</span>
                  <span>{restaurant.totalReviews} {t.restaurant.reviews}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              {/* Status Toggle */}
              <button 
                onClick={async () => {
                  try {
                    const app = getApp();
                    const db = getFirestore(app);
                    const newState = !restaurant.isOpen;
                    const updateData: any = {
                      isActive: newState,
                      isApproved: true,
                      updatedAt: new Date(),
                    };
                    // Se si attiva, rimuovi i campi di disattivazione
                    if (newState) {
                      const { deleteField } = await import('firebase/firestore');
                      updateData.deactivatedAt = deleteField();
                      updateData.deactivatedBy = deleteField();
                    }
                    await updateDoc(doc(db, 'restaurants', restaurant.id), updateData);
                    setRestaurant({ ...restaurant, isOpen: newState });
                  } catch (e) {
                    console.error('Error toggling status:', e);
                  }
                }}
                className={`flex items-center space-x-2 px-4 py-2 rounded-full transition-colors ${
                  restaurant.isOpen 
                    ? 'bg-green-100 text-green-700 hover:bg-green-200' 
                    : 'bg-red-100 text-red-700 hover:bg-red-200'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${restaurant.isOpen ? 'bg-green-500' : 'bg-red-500'}`} />
                <span className="font-medium">{restaurant.isOpen ? t.restaurant.statusOpen : t.restaurant.statusClosed}</span>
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
                    <div className="w-10 h-10 rounded-full bg-orange-500 flex items-center justify-center text-white font-bold">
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
                        <span className="text-gray-900">{t.restaurant.personalProfile}</span>
                      </button>
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          navigate('/orders/received');
                        }}
                        className="w-full flex items-center space-x-3 px-4 py-3 hover:bg-gray-50 text-left"
                      >
                        <Package className="w-5 h-5 text-gray-500" />
                        <span className="text-gray-900">Order History</span>
                      </button>
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          setActiveTab('settings' as any);
                        }}
                        className="w-full flex items-center space-x-3 px-4 py-3 hover:bg-gray-50 text-left"
                      >
                        <Settings className="w-5 h-5 text-gray-500" />
                        <span className="text-gray-900">{t.restaurant.businessSettings}</span>
                      </button>
                      <hr className="my-2" />
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          handleLogout();
                        }}
                        className="w-full flex items-center space-x-3 px-4 py-3 hover:bg-gray-50 text-left text-orange-600"
                      >
                        <LogOut className="w-5 h-5" />
                        <span>{t.restaurant.disconnect}</span>
                      </button>
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          if (confirm(t.restaurant.confirmDeleteAccount)) {
                            // TODO: Implementare eliminazione account
                            showFeedback('info', 'In Arrivo', t.restaurant.featureComingSoon);
                          }
                        }}
                        className="w-full flex items-center space-x-3 px-4 py-3 hover:bg-gray-50 text-left text-red-600"
                      >
                        <UserX className="w-5 h-5" />
                        <span>{t.restaurant.removeAccount}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8">
            {[
              { id: 'dashboard', label: `📊 ${t.restaurant.dashboard}`, icon: TrendingUp },
              { id: 'mystore', label: `🏪 ${t.restaurant.myStore}`, icon: Store },
              { id: 'menu', label: `📋 ${t.nav.menu}`, icon: Package },
              { id: 'orders', label: `📦 ${t.nav.orders}`, icon: Package },
              { id: 'earnings', label: `💰 ${t.nav.earnings}`, icon: DollarSign },
              { id: 'categories', label: `📂 ${t.restaurant.categoriesTab}`, icon: Package },
              { id: 'settings', label: `⚙️ ${t.nav.settings}`, icon: Settings },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === tab.id
                    ? 'border-orange-600 text-orange-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Dashboard Tab */}
        {activeTab === 'dashboard' && (
          <div>
            {/* Subscription/Trial Banner - Per tutti i ristoranti */}
            {subscriptionStatus && (
              <div 
                onClick={() => navigate('/subscription')}
                className={`mb-6 rounded-xl p-4 border cursor-pointer hover:shadow-md transition-shadow ${
                  subscriptionStatus === 'active' 
                    ? 'bg-gradient-to-r from-green-100 to-emerald-100 border-green-200'
                    : subscriptionDaysRemaining <= 3
                      ? 'bg-gradient-to-r from-red-100 to-orange-100 border-red-200'
                      : 'bg-gradient-to-r from-purple-100 to-pink-100 border-purple-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      subscriptionStatus === 'active' ? 'bg-green-500' : subscriptionDaysRemaining <= 3 ? 'bg-red-500' : 'bg-purple-500'
                    }`}>
                      <span className="text-white text-lg">
                        {subscriptionStatus === 'active' ? '✓' : subscriptionDaysRemaining <= 3 ? '⚠️' : '🎁'}
                      </span>
                    </div>
                    <div>
                      <p className={`font-semibold ${
                        subscriptionStatus === 'active' ? 'text-green-800' : subscriptionDaysRemaining <= 3 ? 'text-red-800' : 'text-purple-800'
                      }`}>
                        {subscriptionStatus === 'active' ? t.workWithUs.subscriptionActive : t.workWithUs.subscriptionTrial}
                      </p>
                      <p className={`text-sm ${
                        subscriptionStatus === 'active' ? 'text-green-600' : subscriptionDaysRemaining <= 3 ? 'text-red-600' : 'text-purple-600'
                      }`}>
                        {subscriptionStatus === 'active' 
                          ? t.workWithUs.featureAutonomousDeliveryDesc 
                          : subscriptionDaysRemaining <= 3 
                            ? t.workWithUs.subscribeNow 
                            : t.workWithUs.manageSubscription}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`text-2xl font-bold ${
                      subscriptionStatus === 'active' ? 'text-green-800' : subscriptionDaysRemaining <= 3 ? 'text-red-800' : 'text-purple-800'
                    }`}>
                      {subscriptionDaysRemaining}
                    </p>
                    <p className={`text-xs ${
                      subscriptionStatus === 'active' ? 'text-green-600' : subscriptionDaysRemaining <= 3 ? 'text-red-600' : 'text-purple-600'
                    }`}>
                      {t.workWithUs.daysRemaining}
                    </p>
                  </div>
                </div>
              </div>
            )}
            
            <h2 className="text-2xl font-bold mb-6">{t.restaurant.todayStats}</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
              <div className="bg-white p-6 rounded-lg shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">{t.nav.orders}</p>
                    <p className="text-3xl font-bold text-gray-900">{stats.todayOrders}</p>
                  </div>
                  <Package className="w-10 h-10 text-blue-500" />
                </div>
              </div>
              <div className="bg-white p-6 rounded-lg shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">{t.nav.earnings}</p>
                    <p className="text-3xl font-bold text-green-600">€{stats.todayEarnings.toFixed(2)}</p>
                  </div>
                  <DollarSign className="w-10 h-10 text-green-500" />
                </div>
              </div>
              <div className="bg-white p-6 rounded-lg shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">{t.restaurant.activeOrders}</p>
                    <p className="text-3xl font-bold text-orange-600">{stats.activeOrders}</p>
                  </div>
                  <Bell className="w-10 h-10 text-orange-500" />
                </div>
              </div>
              <div className="bg-white p-6 rounded-lg shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">{t.restaurant.averageRating}</p>
                    <p className="text-3xl font-bold text-yellow-600">{stats.rating}</p>
                  </div>
                  <span className="text-4xl">⭐</span>
                </div>
              </div>
            </div>

            {/* Coverage Map */}
            <div className="bg-white rounded-lg shadow-sm p-6 mb-8">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <Globe className="w-5 h-5 text-orange-600" />
                {t.restaurant.coverageArea}
              </h3>
              
              {/* Info Zona */}
              <div className="mb-4 p-4 bg-orange-50 rounded-lg">
                <div className="flex items-start justify-between">
                  <div>
                    {restaurant.zoneName ? (
                      <>
                        <p className="font-medium text-orange-800">Zona Assegnata: {restaurant.zoneName}</p>
                        <p className="text-sm text-orange-600">Gestita dal Zone Manager</p>
                      </>
                    ) : restaurant.customCity ? (
                      <>
                        <p className="font-medium text-orange-800">
                          📍 {restaurant.customCity}, {restaurant.customProvince} - {restaurant.customCap}
                        </p>
                        {restaurant.coverageArea && (
                          <p className="text-sm text-orange-600">Copertura: {restaurant.coverageArea}</p>
                        )}
                      </>
                    ) : (
                      <p className="text-orange-600">Nessuna zona configurata. Vai nelle Impostazioni per configurarla.</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-600">Raggio: <span className="font-bold">{restaurant.deliveryRadius || 5} km</span></p>
                    <p className="text-sm text-gray-600">Ordine min: <span className="font-bold">€{restaurant.minOrder || 10}</span></p>
                  </div>
                </div>
              </div>

              {/* Mappa con cerchio di copertura */}
              <div className="relative rounded-lg overflow-hidden border border-gray-200" style={{ height: '350px' }}>
                {(restaurant.zoneName || restaurant.customCity) ? (
                  <Suspense fallback={
                    <div className="h-full flex items-center justify-center bg-gray-100">
                      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-600"></div>
                    </div>
                  }>
                    <CoverageMap
                      city={restaurant.customCity}
                      province={restaurant.customProvince}
                      zoneName={restaurant.zoneName}
                      radiusKm={restaurant.deliveryRadius || 5}
                      restaurantName={restaurant.name}
                    />
                  </Suspense>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
                    <div className="text-center">
                      <Globe className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                      <p className="text-gray-500">{t.restaurant.configureZoneDesc}</p>
                      <button
                        onClick={() => setActiveTab('settings')}
                        className="mt-4 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700"
                      >
                        {t.restaurant.configureZone}
                      </button>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Legenda */}
              {(restaurant.zoneName || restaurant.customCity) && (
                <div className="mt-3 flex items-center gap-4 text-sm text-gray-600">
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full border-2 border-orange-500 bg-orange-500/20"></div>
                    <span>{t.restaurant.coverageAreaKm} ({restaurant.deliveryRadius || 5} km)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 bg-blue-500 rounded-sm"></div>
                    <span>{t.restaurant.businessLocation}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Recent Orders */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-bold mb-4">{t.restaurant.recentOrders}</h3>
              {orders.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  {t.restaurant.noRecentOrders}
                </div>
              ) : (
                <div className="space-y-3">
                  {orders.slice(0, 5).map((order) => (
                    <div key={order.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div>
                        <span className="font-medium">#{order.id.slice(-6).toUpperCase()}</span>
                        <span className={`ml-2 px-2 py-0.5 rounded-full text-xs ${
                          order.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                          order.status === 'preparing' ? 'bg-blue-100 text-blue-800' :
                          order.status === 'ready' ? 'bg-green-100 text-green-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {order.status === 'pending' ? t.restaurant.pending :
                           order.status === 'preparing' ? t.restaurant.preparing :
                           order.status === 'ready' ? t.restaurant.ready : order.status}
                        </span>
                      </div>
                      <span className="font-bold text-green-600">€{(order.total || 0).toFixed(2)}</span>
                    </div>
                  ))}
                  {orders.length > 5 && (
                    <button
                      onClick={() => setActiveTab('orders')}
                      className="w-full text-center text-orange-600 hover:text-orange-700 font-medium py-2"
                    >
                      {t.restaurant.viewAllOrders} ({orders.length})
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* My Store Tab */}
        {activeTab === 'mystore' && restaurant && (
          <RestaurantPreview
            restaurant={{
              id: restaurant.id,
              name: restaurant.name,
              description: restaurant.description,
              cuisine: restaurant.cuisineTypes || ['Vario'],
              rating: restaurant.rating || 4.5,
              totalReviews: restaurant.totalReviews || 0,
              deliveryTime: `${Math.round(15 + (restaurant.deliveryRadius || 5) * 2)}-${Math.round(25 + (restaurant.deliveryRadius || 5) * 3)} min`,
              deliveryFee: restaurant.deliveryFee || 2.50,
              minimumOrder: restaurant.minOrder || 10,
              heroImage: restaurant.heroImage || restaurant.coverImage,
              cardImage: restaurant.cardImage || restaurant.image,
              logo: restaurant.logo,
              address: restaurant.address,
              zoneName: restaurant.zoneName || restaurant.customCity,
            }}
            onUpdate={(updatedData) => {
              setRestaurant((prev: any) => prev ? { ...prev, ...updatedData } : prev);
            }}
          />
        )}

        {/* Menu Tab */}
        {activeTab === 'menu' && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold">{t.restaurant.menuManagement}</h2>
              <button
                onClick={() => {
                  setEditingProduct(null);
                  setShowProductForm(true);
                }}
                className="flex items-center space-x-2 bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700"
              >
                <Plus className="w-5 h-5" />
                <span>{t.restaurant.newProduct}</span>
              </button>
            </div>

            {/* Categories */}
            <div className="mb-6">
              <div className="flex space-x-3 overflow-x-auto pb-2">
                {categories.map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-4 py-2 rounded-lg whitespace-nowrap transition-colors ${
                      selectedCategory === cat.id
                        ? 'bg-orange-600 text-white'
                        : 'bg-white text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Products List */}
            <div className="space-y-4">
              {filteredItems.map(item => (
                <div key={item.id} className="bg-white rounded-lg shadow-sm p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-2">
                        <h3 className="text-lg font-bold">{item.name}</h3>
                        {item.isNew && (
                          <span className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full font-bold">
                            🆕 {t.restaurant.new2}
                          </span>
                        )}
                        {item.isOffer && (
                          <span className="bg-red-100 text-red-800 text-xs px-2 py-1 rounded-full font-bold">
                            🔥 {t.restaurant.offer}
                          </span>
                        )}
                      </div>
                      <p className="text-gray-600 mb-3">{item.description}</p>
                      <div className="flex items-center space-x-4">
                        {item.isOffer && item.originalPrice ? (
                          <div className="flex items-center space-x-2">
                            <span className="text-gray-400 line-through">€{item.originalPrice.toFixed(2)}</span>
                            <span className="text-xl font-bold text-red-600">€{item.price.toFixed(2)}</span>
                            <span className="text-sm text-red-600 font-bold">
                              (-{Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)}%)
                            </span>
                          </div>
                        ) : (
                          <span className="text-xl font-bold">€{item.price.toFixed(2)}</span>
                        )}
                        <span className={`text-sm font-medium ${item.isAvailable ? 'text-green-600' : 'text-red-600'}`}>
                          {item.isAvailable ? `🟢 ${t.restaurant.available2}` : `🔴 ${t.restaurant.unavailable2}`}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <button
                        onClick={() => handleToggleAvailability(item.id)}
                        className="p-2 text-gray-600 hover:text-orange-600"
                        title={item.isAvailable ? t.restaurant.disable : t.restaurant.enable}
                      >
                        {item.isAvailable ? (
                          <ToggleRight className="w-6 h-6" />
                        ) : (
                          <ToggleLeft className="w-6 h-6" />
                        )}
                      </button>
                      <button
                        onClick={() => {
                          setEditingProduct(item);
                          setShowProductForm(true);
                        }}
                        className="p-2 text-gray-600 hover:text-blue-600"
                      >
                        <Edit2 className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => handleDeleteProduct(item.id)}
                        className="p-2 text-gray-600 hover:text-red-600"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {filteredItems.length === 0 && (
                <div className="bg-white rounded-lg shadow-sm p-12 text-center">
                  <p className="text-gray-500">{t.restaurant.noProductsInCategory}</p>
                  <button
                    onClick={() => setShowProductForm(true)}
                    className="mt-4 text-orange-600 hover:text-orange-700 font-medium"
                  >
                    {t.restaurant.addFirstProduct}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Orders Tab */}
        {activeTab === 'orders' && (
          <div>
            <h2 className="text-2xl font-bold mb-6">📦 {t.restaurant.ordersManagement}</h2>
            
            {/* Filtri */}
            <div className="bg-white rounded-lg shadow-sm p-4 mb-6 flex gap-4">
              <select className="px-4 py-2 border border-gray-300 rounded-lg">
                <option value="all">{t.restaurant.allOrders}</option>
                <option value="pending">{t.restaurant.pending}</option>
                <option value="preparing">{t.restaurant.preparing}</option>
                <option value="ready">{t.restaurant.ready}</option>
                <option value="delivered">{t.restaurant.delivered}</option>
                <option value="cancelled">{t.restaurant.cancelled}</option>
              </select>
              <input
                type="date"
                className="px-4 py-2 border border-gray-300 rounded-lg"
              />
            </div>

            {/* Lista Ordini */}
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="bg-white rounded-lg shadow-sm p-12 text-center">
                  <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 text-lg">{t.restaurant.noOrdersYet}</p>
                  <p className="text-gray-400 text-sm mt-2">{t.restaurant.ordersWillAppear}</p>
                </div>
              ) : (
                orders.map((order) => (
                  <div key={order.id} className="bg-white rounded-lg shadow-sm p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <span className="text-lg font-bold">{t.restaurant.order} #{order.id.slice(-6).toUpperCase()}</span>
                        <span className={`ml-3 px-3 py-1 rounded-full text-sm font-medium ${
                          order.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                          order.status === 'preparing' ? 'bg-blue-100 text-blue-800' :
                          order.status === 'ready' ? 'bg-green-100 text-green-800' :
                          order.status === 'delivered' ? 'bg-gray-100 text-gray-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                          {order.status === 'pending' ? `⏳ ${t.restaurant.pending}` :
                           order.status === 'preparing' ? `👨‍🍳 ${t.restaurant.preparing}` :
                           order.status === 'ready' ? `✅ ${t.restaurant.ready}` :
                           order.status === 'delivered' ? `🚀 ${t.restaurant.delivered}` :
                           `❌ ${t.restaurant.cancelled}`}
                        </span>
                      </div>
                      <span className="text-gray-500 text-sm">
                        {order.createdAt?.toDate?.()?.toLocaleString('it-IT') || 'N/A'}
                      </span>
                    </div>
                    
                    <div className="border-t border-gray-100 pt-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-gray-600">👤 {order.customerName || t.restaurant.customer}</p>
                          <p className="text-gray-500 text-sm">📍 {order.deliveryAddress || t.restaurant.addressNotSpecified}</p>
                          {order.items && (
                            <div className="mt-2">
                              {order.items.map((item: any, idx: number) => (
                                <p key={idx} className="text-sm text-gray-600">
                                  {item.quantity}x {item.name} - €{(item.price * item.quantity).toFixed(2)}
                                </p>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-2xl font-bold text-green-600">€{(order.total || 0).toFixed(2)}</p>
                          
                          {/* Info consegna */}
                          {order.riderId ? (
                            <p className="text-xs text-blue-600 flex items-center justify-end gap-1 mt-1">
                              <Bike className="w-3 h-3" />
                              Rider: {order.riderName || 'Assegnato'}
                            </p>
                          ) : restaurant.selfDelivery ? (
                            <p className="text-xs text-amber-600 flex items-center justify-end gap-1 mt-1">
                              <Truck className="w-3 h-3" />
                              Consegna autonoma
                            </p>
                          ) : (
                            <p className="text-xs text-gray-500 mt-1">
                              ⏳ In attesa rider...
                            </p>
                          )}
                          
                          {order.status === 'pending' && (
                            <div className="mt-2 space-y-2">
                              {/* Può accettare solo se ha rider O selfDelivery */}
                              {(order.riderId || restaurant.selfDelivery) ? (
                                <button
                                  onClick={async () => {
                                    const app = getApp();
                                    const db = getFirestore(app);
                                    await updateDoc(doc(db, 'orders', order.id), { 
                                      status: 'preparing',
                                      selfDelivery: restaurant.selfDelivery && !order.riderId,
                                    });
                                    setOrders(orders.map(o => o.id === order.id ? {...o, status: 'preparing'} : o));
                                  }}
                                  className="px-3 py-1 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700"
                                >
                                  {t.restaurant.accept}
                                </button>
                              ) : (
                                <p className="text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded">
                                  Attendi che un rider prenda l'ordine
                                </p>
                              )}
                              <button
                                onClick={async () => {
                                  const app = getApp();
                                  const db = getFirestore(app);
                                  await updateDoc(doc(db, 'orders', order.id), { status: 'cancelled' });
                                  setOrders(orders.map(o => o.id === order.id ? {...o, status: 'cancelled'} : o));
                                }}
                                className="px-3 py-1 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700"
                              >
                                {t.restaurant.reject}
                              </button>
                            </div>
                          )}
                          
                          {order.status === 'preparing' && (
                            <button
                              onClick={async () => {
                                const app = getApp();
                                const db = getFirestore(app);
                                await updateDoc(doc(db, 'orders', order.id), { status: 'ready' });
                                setOrders(orders.map(o => o.id === order.id ? {...o, status: 'ready'} : o));
                              }}
                              className="mt-2 px-3 py-1 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700"
                            >
                              {t.restaurant.readyForPickup}
                            </button>
                          )}
                          
                          {/* Per selfDelivery: Pulsante "Partito per la consegna" quando ready */}
                          {restaurant.selfDelivery && !order.riderId && order.status === 'ready' && (
                            <button
                              onClick={async () => {
                                const app = getApp();
                                const db = getFirestore(app);
                                await updateDoc(doc(db, 'orders', order.id), { 
                                  status: 'delivering',
                                  pickedUpAt: new Date(),
                                  deliveringAt: new Date(),
                                });
                                setOrders(orders.map(o => o.id === order.id ? {...o, status: 'delivering'} : o));
                              }}
                              className="mt-2 px-3 py-1 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 flex items-center gap-1"
                            >
                              <Truck className="w-3 h-3" />
                              🚗 Partito per la consegna
                            </button>
                          )}
                          
                          {/* Per selfDelivery: Pulsante "Consegnato" quando delivering */}
                          {restaurant.selfDelivery && !order.riderId && order.status === 'delivering' && (
                            <div className="mt-2 space-y-2">
                              <div className="bg-blue-50 p-2 rounded-lg border border-blue-200">
                                <p className="text-xs text-blue-700 font-medium flex items-center gap-1">
                                  <Truck className="w-3 h-3" />
                                  In consegna verso: {order.deliveryAddress}
                                </p>
                                {order.customerPhone && (
                                  <a 
                                    href={`tel:${order.customerPhone}`}
                                    className="text-xs text-blue-600 underline mt-1 block"
                                  >
                                    📞 Chiama cliente: {order.customerPhone}
                                  </a>
                                )}
                                <button
                                  onClick={() => {
                                    // Apri Google Maps con l'indirizzo
                                    const address = encodeURIComponent(order.deliveryAddress || '');
                                    window.open(`https://www.google.com/maps/dir/?api=1&destination=${address}`, '_blank');
                                  }}
                                  className="mt-2 w-full px-3 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 flex items-center justify-center gap-1"
                                >
                                  🗺️ Apri Navigatore
                                </button>
                              </div>
                              <button
                                onClick={async () => {
                                  const app = getApp();
                                  const db = getFirestore(app);
                                  await updateDoc(doc(db, 'orders', order.id), { 
                                    status: 'delivered',
                                    deliveredAt: new Date(),
                                  });
                                  setOrders(orders.map(o => o.id === order.id ? {...o, status: 'delivered'} : o));
                                  showFeedback('success', 'Ordine Consegnato! 🎉', 'L\'ordine è stato consegnato con successo.');
                                }}
                                className="w-full px-3 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 flex items-center justify-center gap-1"
                              >
                                ✅ Consegnato
                              </button>
                            </div>
                          )}
                          
                          {/* Pulsante Richiedi Rider per selfDelivery che non può consegnare */}
                          {restaurant.selfDelivery && !order.riderId && order.status !== 'cancelled' && order.status !== 'delivered' && order.status !== 'delivering' && (
                            <button
                              onClick={async () => {
                                // Richiedi un rider creando un'offerta
                                const { createRiderOfferForExistingOrder } = await import('../services/orderService');
                                await createRiderOfferForExistingOrder(order.id);
                                showFeedback('success', 'Richiesta Inviata!', 'Riceverai una notifica quando un rider accetta la consegna.');
                              }}
                              className="mt-2 px-3 py-1 bg-amber-500 text-white rounded-lg text-sm hover:bg-amber-600 flex items-center gap-1 justify-center"
                            >
                              <Bike className="w-3 h-3" />
                              Richiedi Rider
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Earnings Tab */}
        {activeTab === 'earnings' && (
          <div>
            <h2 className="text-2xl font-bold mb-6">💰 {t.restaurant.earningsManagement}</h2>
            
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
              <div className="bg-white p-6 rounded-lg shadow-sm">
                <p className="text-sm text-gray-600 mb-1">{t.restaurant.today}</p>
                <p className="text-3xl font-bold text-green-600">€{earnings.today.toFixed(2)}</p>
              </div>
              <div className="bg-white p-6 rounded-lg shadow-sm">
                <p className="text-sm text-gray-600 mb-1">{t.restaurant.thisWeek}</p>
                <p className="text-3xl font-bold text-blue-600">€{earnings.week.toFixed(2)}</p>
              </div>
              <div className="bg-white p-6 rounded-lg shadow-sm">
                <p className="text-sm text-gray-600 mb-1">{t.restaurant.thisMonth}</p>
                <p className="text-3xl font-bold text-purple-600">€{earnings.month.toFixed(2)}</p>
              </div>
              <div className="bg-white p-6 rounded-lg shadow-sm">
                <p className="text-sm text-gray-600 mb-1">{t.restaurant.total2}</p>
                <p className="text-3xl font-bold text-orange-600">€{earnings.total.toFixed(2)}</p>
              </div>
            </div>

            {/* Withdraw Panel - Prelievo Libero con Consiglio Settimanale */}
            {(() => {
              const today = new Date();
              const isMonday = today.getDay() === 1;
              const daysSinceMonday = (today.getDay() + 6) % 7; // 0 = lunedì
              const isWithdrawRecommended = isMonday || earnings.total === 0;
              
              return (
                <div className={`rounded-xl shadow-lg p-6 mb-8 ${
                  isWithdrawRecommended 
                    ? 'bg-gradient-to-r from-green-500 to-green-600' 
                    : 'bg-gradient-to-r from-orange-500 to-orange-600'
                }`}>
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Wallet className="w-5 h-5 text-white/80" />
                        <h3 className="text-lg font-bold text-white">{t.restaurant.availableForWithdraw}</h3>
                        {isMonday && (
                          <span className="px-2 py-1 bg-white/20 rounded-full text-xs text-white">
                            ✨ {t.restaurant.recommendedDay}
                          </span>
                        )}
                      </div>
                      <div className="flex items-baseline gap-3 mb-3">
                        <span className="text-3xl font-bold text-white">€{earnings.total.toFixed(2)}</span>
                        <span className="text-white/70">{t.restaurant.freeWithdraw}</span>
                      </div>
                      <p className="text-sm text-white/80">
                        {isMonday 
                          ? `🎉 ${t.restaurant.mondayIdeal}`
                          : `💡 ${t.restaurant.withdrawRecommendation}`
                        }
                      </p>
                    </div>
                    <div className="flex flex-col items-center gap-2">
                      <button
                        onClick={() => {
                          if (!isWithdrawRecommended && earnings.total > 0) {
                            // Mostra dialog di conferma
                            if (confirm('💡 Consigliamo di prelevare ogni lunedì per una gestione ottimale della contabilità.\n\nVuoi procedere comunque con il prelievo?')) {
                              setRestaurantBalance(earnings.total);
                              setShowWithdrawDialog(true);
                            }
                          } else {
                            setRestaurantBalance(earnings.total);
                            setShowWithdrawDialog(true);
                          }
                        }}
                        disabled={earnings.total <= 0}
                        className={`px-8 py-4 rounded-xl font-bold text-lg transition-all ${
                          earnings.total > 0
                            ? isWithdrawRecommended
                              ? 'bg-white text-green-600 hover:bg-green-50 shadow-lg hover:shadow-xl'
                              : 'bg-white text-orange-600 hover:bg-orange-50 shadow-lg hover:shadow-xl'
                            : 'bg-white/30 text-white/50 cursor-not-allowed'
                        }`}
                      >
                        💰 {t.restaurant.withdrawNow}
                      </button>
                      {!isMonday && earnings.total > 0 && (
                        <p className="text-xs text-white/70">
                          {t.restaurant.nextMonday} {7 - daysSinceMonday} {t.restaurant.days}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Storico Ordini Completati */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-bold mb-4">📊 {t.restaurant.transactionHistory2}</h3>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 text-gray-600 font-medium">{t.restaurant.date}</th>
                      <th className="text-left py-3 px-4 text-gray-600 font-medium">{t.restaurant.order}</th>
                      <th className="text-left py-3 px-4 text-gray-600 font-medium">{t.restaurant.customer}</th>
                      <th className="text-right py-3 px-4 text-gray-600 font-medium">{t.restaurant.amount}</th>
                      <th className="text-center py-3 px-4 text-gray-600 font-medium">{t.restaurant.status}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.filter(o => o.status === 'delivered' || o.status === 'completed').length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-8 text-gray-500">
                          {t.restaurant.noCompletedTransactions}
                        </td>
                      </tr>
                    ) : (
                      orders
                        .filter(o => o.status === 'delivered' || o.status === 'completed')
                        .map((order) => (
                          <tr key={order.id} className="border-b border-gray-100 hover:bg-gray-50">
                            <td className="py-3 px-4 text-gray-600">
                              {order.createdAt?.toDate?.()?.toLocaleDateString('it-IT') || 'N/A'}
                            </td>
                            <td className="py-3 px-4 font-medium">
                              #{order.id.slice(-6).toUpperCase()}
                            </td>
                            <td className="py-3 px-4 text-gray-600">
                              {order.customerName || 'Cliente'}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-green-600">
                              €{(order.total || 0).toFixed(2)}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-sm">
                                ✅ Completato
                              </span>
                            </td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Categories Tab */}
        {activeTab === 'categories' && (
          <div className="max-w-3xl mx-auto">
            <h2 className="text-2xl font-bold mb-6">📂 {t.restaurant.categoriesManagement}</h2>
            
            {/* Categorie Attive */}
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
              <h3 className="font-semibold text-lg mb-2">{t.restaurant.yourCategories}</h3>
              <p className="text-gray-500 mb-4 text-sm">
                {t.restaurant.categoriesActiveDesc}
              </p>
              
              {categories.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p>{t.restaurant.noActiveCategories}</p>
                  <p className="text-sm mt-1">{t.restaurant.addCategoriesBelow}</p>
                </div>
              ) : (
                <div className="space-y-2 mb-4">
                  {categories.map((cat, index) => (
                    <div key={cat.id} className="flex items-center justify-between p-3 bg-orange-50 border border-orange-200 rounded-lg">
                      <div className="flex items-center gap-3">
                        <span className="text-orange-400 font-mono text-sm">{index + 1}</span>
                        <span className="font-medium text-orange-900">{cat.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-orange-600">
                          {menuItems.filter(item => item.categoryId === cat.id).length} {t.restaurant.products}
                        </span>
                        <button
                          onClick={async () => {
                            if (!confirm(`Eliminare la categoria "${cat.name}"? I prodotti associati non verranno eliminati.`)) return;
                            try {
                              const app = getApp();
                              const db = getFirestore(app);
                              await deleteDoc(doc(db, 'restaurants', restaurant.id, 'categories', cat.id));
                              setCategories(categories.filter(c => c.id !== cat.id));
                            } catch (e) {
                              console.error('Error deleting category:', e);
                            }
                          }}
                          className="p-2 text-red-500 hover:bg-red-100 rounded-lg"
                          title={t.restaurant.removeCategory}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Categorie Standard Disponibili */}
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
              <h3 className="font-semibold text-lg mb-2">{t.restaurant.standardCategories}</h3>
              <p className="text-gray-500 mb-4 text-sm">
                {t.restaurant.clickToAddCategory}
              </p>
              
              <div className="flex flex-wrap gap-2">
                {getTranslatedCategories().filter(defCat => !categories.find(c => c.id === defCat.id)).map((defCat) => (
                  <button
                    key={defCat.id}
                    onClick={async () => {
                      try {
                        const app = getApp();
                        const db = getFirestore(app);
                        const newOrder = categories.length + 1;
                        await setDoc(doc(db, 'restaurants', restaurant.id, 'categories', defCat.id), {
                          id: defCat.id,
                          name: defCat.name,
                          order: newOrder,
                        });
                        setCategories([...categories, { id: defCat.id, name: defCat.name, order: newOrder }]);
                      } catch (e) {
                        console.error('Error adding default category:', e);
                      }
                    }}
                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-full hover:bg-orange-100 hover:text-orange-700 transition-colors font-medium"
                  >
                    + {defCat.name}
                  </button>
                ))}
                {getTranslatedCategories().filter(defCat => !categories.find(c => c.id === defCat.id)).length === 0 && (
                  <p className="text-gray-500 text-sm">{t.restaurant.allStandardActive}</p>
                )}
              </div>
            </div>

            {/* Aggiungi Categoria Personalizzata */}
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
              <h3 className="font-semibold text-lg mb-2">{t.restaurant.customCategory}</h3>
              <p className="text-gray-500 mb-4 text-sm">
                {t.restaurant.customCategoryDesc}
              </p>

              {/* Aggiungi Categoria */}
              {showAddCategory ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500"
                    placeholder={t.restaurant.newCategoryPlaceholder}
                    autoFocus
                  />
                  <button
                    onClick={async () => {
                      if (!newCategoryName.trim()) return;
                      try {
                        const app = getApp();
                        const db = getFirestore(app);
                        const newId = newCategoryName.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
                        const newOrder = categories.length + 1;
                        await setDoc(doc(db, 'restaurants', restaurant.id, 'categories', newId), {
                          id: newId,
                          name: newCategoryName.trim(),
                          order: newOrder,
                          isCustom: true,
                        });
                        setCategories([...categories, { id: newId, name: newCategoryName.trim(), order: newOrder }]);
                        setNewCategoryName('');
                        setShowAddCategory(false);
                      } catch (e) {
                        console.error('Error adding category:', e);
                      }
                    }}
                    className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700"
                  >
                    {t.restaurant.add}
                  </button>
                  <button
                    onClick={() => { setShowAddCategory(false); setNewCategoryName(''); }}
                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
                  >
                    {t.restaurant.cancel}
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowAddCategory(true)}
                  className="flex items-center gap-2 px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-600 hover:border-orange-500 hover:text-orange-600 w-full justify-center"
                >
                  <Plus className="w-5 h-5" />
                  {t.restaurant.addNewCategory}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <div className="max-w-3xl mx-auto">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">{t.nav.settings}</h2>

            {/* Language Settings */}
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Globe className="w-5 h-5 text-orange-600" />
                {t.settings.language}
              </h3>
              <LanguageSettingsRow onClick={() => setShowLanguageSelector(true)} />
            </div>

            {/* Payment Methods */}
            <div className="mb-6">
              <StripeConnectPanel 
                userRole="restaurant" 
                walletBalance={walletBalance}
                onBalanceUpdate={loadWalletBalance}
              />
            </div>

            {/* Self Delivery Option */}
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Truck className="w-5 h-5 text-amber-600" />
                Opzione Consegna Autonoma
              </h3>
              <div className="flex items-start gap-4">
                <button
                  onClick={async () => {
                    const newValue = !restaurant.selfDelivery;
                    try {
                      const app = getApp();
                      const db = getFirestore(app);
                      await updateDoc(doc(db, 'restaurants', restaurant.id), {
                        selfDelivery: newValue,
                        updatedAt: new Date(),
                      });
                      setRestaurant({ ...restaurant, selfDelivery: newValue });
                    } catch (e) {
                      console.error('Error updating selfDelivery:', e);
                    }
                  }}
                  className={`flex-shrink-0 w-14 h-8 rounded-full transition-colors ${
                    restaurant.selfDelivery ? 'bg-amber-500' : 'bg-gray-300'
                  }`}
                >
                  <div className={`w-6 h-6 bg-white rounded-full shadow-md transform transition-transform mt-1 ${
                    restaurant.selfDelivery ? 'translate-x-7' : 'translate-x-1'
                  }`} />
                </button>
                <div className="flex-1">
                  <p className="font-medium text-gray-900">
                    {restaurant.selfDelivery ? '✅ Consegna autonoma attiva' : '❌ Consegna autonoma disattivata'}
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    {restaurant.selfDelivery 
                      ? 'Puoi accettare ordini e consegnarli tu stesso. Se necessario, puoi richiedere un rider per singoli ordini.'
                      : 'Gli ordini possono essere accettati solo quando un rider prende in carico la consegna.'}
                  </p>
                  {restaurant.selfDelivery && (
                    <div className="mt-3 p-3 bg-amber-50 rounded-lg border border-amber-200">
                      <p className="text-sm text-amber-800 flex items-center gap-2">
                        <Bike className="w-4 h-4" />
                        <span>Puoi sempre richiedere un rider usando il pulsante "Richiedi Rider" su ogni ordine.</span>
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Nota: Logo e immagini sono gestiti nella sezione "La Mia Attività" */}
            <div className="bg-blue-50 rounded-xl p-4 mb-6 border border-blue-200">
              <p className="text-sm text-blue-700 flex items-center gap-2">
                <Store className="w-4 h-4" />
                Per modificare logo, immagini e aspetto della tua pagina, vai alla sezione <button onClick={() => setActiveTab('mystore')} className="font-semibold underline">La Mia Attività</button>
              </p>
            </div>

            {/* Business Info */}
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
              <h3 className="text-lg font-semibold mb-4">{t.restaurant.businessInfo}</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.restaurant.businessName}</label>
                  <input
                    type="text"
                    value={restaurant.name}
                    onChange={(e) => setRestaurant({ ...restaurant, name: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 bg-white text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.restaurant.description}</label>
                  <textarea
                    value={restaurant.description || ''}
                    onChange={(e) => setRestaurant({ ...restaurant, description: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 bg-white text-gray-900"
                  />
                </div>
              </div>
            </div>

            {/* Orari di Apertura */}
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
              <h3 className="text-lg font-semibold mb-4">🕐 {t.restaurant.openingHours}</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.restaurant.openTime}</label>
                  <input
                    type="time"
                    value={restaurant.openTime || '09:00'}
                    onChange={(e) => setRestaurant({ ...restaurant, openTime: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 bg-white text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.restaurant.closeTime}</label>
                  <input
                    type="time"
                    value={restaurant.closeTime || '22:00'}
                    onChange={(e) => setRestaurant({ ...restaurant, closeTime: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 bg-white text-gray-900"
                  />
                </div>
              </div>
              <p className="text-sm text-gray-500 mt-2">
                {t.restaurant.hoursShownToUsers}
              </p>
            </div>

            {/* Zona di Copertura */}
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Globe className="w-5 h-5 text-orange-600" />
                {t.restaurant.coverageZone}
              </h3>
              
              {/* Toggle zona predefinita/manuale */}
              <div className="flex items-center gap-4 mb-4">
                <button
                  type="button"
                  onClick={() => setUseManualZone(false)}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    !useManualZone ? 'bg-orange-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {t.restaurant.predefinedZone}
                </button>
                <button
                  type="button"
                  onClick={() => setUseManualZone(true)}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    useManualZone ? 'bg-orange-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {t.restaurant.manualZone}
                </button>
              </div>

              {!useManualZone ? (
                <>
                  <p className="text-sm text-gray-500 mb-4">
                    {t.restaurant.selectZone}
                  </p>
                  <div className="relative mb-4">
                    <button
                      type="button"
                      onClick={() => setShowZoneDropdown(!showZoneDropdown)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white text-left flex items-center justify-between"
                    >
                      <span className={restaurant.zoneName ? 'text-gray-900' : 'text-gray-500'}>
                        {restaurant.zoneName || t.restaurant.selectZone}
                      </span>
                      <ChevronDown className="w-5 h-5 text-gray-500" />
                    </button>
                    
                    {showZoneDropdown && (
                      <div className="absolute z-50 mt-1 w-full bg-white border border-gray-300 rounded-lg shadow-xl max-h-60 overflow-y-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setRestaurant({ ...restaurant, zoneId: '', zoneName: '' });
                            setShowZoneDropdown(false);
                          }}
                          className="w-full px-4 py-3 text-left hover:bg-gray-50 text-gray-500"
                        >
                          {t.restaurant.noZonesAvailable}
                        </button>
                        {availableZones.map((zone) => (
                          <button
                            key={zone.id}
                            type="button"
                            onClick={() => {
                              setRestaurant({ ...restaurant, zoneId: zone.id, zoneName: zone.name, customZone: '', coverageArea: '' });
                              setShowZoneDropdown(false);
                            }}
                            className="w-full px-4 py-3 text-left hover:bg-orange-50 flex items-center justify-between"
                          >
                            <span className="font-medium text-gray-900">{zone.name}</span>
                            {zone.city && <span className="text-sm text-gray-500">{zone.city}</span>}
                          </button>
                        ))}
                        {availableZones.length === 0 && (
                          <div className="px-4 py-3 text-gray-500 text-center">
                            {t.restaurant.noZonesAvailable}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-gray-500 mb-4">
                    {t.restaurant.customAddress}
                  </p>
                  <div className="space-y-4 mb-4">
                    <div className="grid grid-cols-3 gap-4">
                      <div className="col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          {t.restaurant.city} *
                        </label>
                        <input
                          type="text"
                          value={restaurant.customCity || ''}
                          onChange={(e) => setRestaurant({ ...restaurant, customCity: e.target.value, zoneId: '', zoneName: '' })}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 bg-white text-gray-900"
                          placeholder="Es: Itri"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          {t.restaurant.postalCode} *
                        </label>
                        <input
                          type="text"
                          value={restaurant.customCap || ''}
                          onChange={(e) => setRestaurant({ ...restaurant, customCap: e.target.value })}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 bg-white text-gray-900"
                          placeholder="04020"
                          maxLength={5}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t.restaurant.province} *
                      </label>
                      <input
                        type="text"
                        value={restaurant.customProvince || ''}
                        onChange={(e) => setRestaurant({ ...restaurant, customProvince: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 bg-white text-gray-900"
                        placeholder="Es: Latina, Roma, Milano..."
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Area di Copertura (zone/frazioni servite)
                      </label>
                      <textarea
                        value={restaurant.coverageArea || ''}
                        onChange={(e) => setRestaurant({ ...restaurant, coverageArea: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 bg-white text-gray-900"
                        placeholder="Es: Centro, Frazioni limitrofe, Comuni vicini entro 10km..."
                        rows={2}
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.restaurant.deliveryRadius} (km)</label>
                  <input
                    type="number"
                    value={restaurant.deliveryRadius || 5}
                    onChange={(e) => setRestaurant({ ...restaurant, deliveryRadius: parseInt(e.target.value) || 5 })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 bg-white text-gray-900"
                    min={1}
                    max={50}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Ordine Minimo (€)</label>
                  <input
                    type="number"
                    value={restaurant.minOrder || 10}
                    onChange={(e) => setRestaurant({ ...restaurant, minOrder: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 bg-white text-gray-900"
                    min={0}
                  />
                </div>
              </div>
            </div>

            {/* Salva Tutte le Modifiche */}
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
              <button
                onClick={async () => {
                  if (!restaurant.id) {
                    showFeedback('error', 'Errore', 'ID ristorante non trovato. Ricarica la pagina.');
                    return;
                  }
                  try {
                    const app = getApp();
                    const db = getFirestore(app);
                    const { deleteField } = await import('firebase/firestore');
                    await updateDoc(doc(db, 'restaurants', restaurant.id), {
                      name: restaurant.name,
                      description: restaurant.description,
                      openTime: restaurant.openTime,
                      closeTime: restaurant.closeTime,
                      zoneId: restaurant.zoneId || null,
                      zoneName: restaurant.zoneName || null,
                      customCity: restaurant.customCity || null,
                      customProvince: restaurant.customProvince || null,
                      customCap: restaurant.customCap || null,
                      coverageArea: restaurant.coverageArea || null,
                      deliveryRadius: restaurant.deliveryRadius || 5,
                      minOrder: restaurant.minOrder || 10,
                      isActive: true, // Attivo
                      isApproved: true, // Approvato
                      deactivatedAt: deleteField(), // Rimuovi campo disattivazione
                      deactivatedBy: deleteField(),
                      updatedAt: new Date(),
                    });
                    setRestaurant({ ...restaurant, isOpen: true });
                    showFeedback('success', t.restaurant.allChangesSaved, 'Le tue impostazioni sono state salvate correttamente.');
                  } catch (e) {
                    console.error('Error saving:', e);
                    showFeedback('error', 'Errore', t.restaurant.errorSavingChanges);
                  }
                }}
                className="w-full bg-orange-600 text-white px-6 py-3 rounded-lg hover:bg-orange-700 font-medium text-lg"
                disabled={!restaurant.id}
              >
                💾 {t.restaurant.saveAllChanges}
              </button>
            </div>

            {/* Invite Code */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h3 className="text-lg font-semibold mb-4">{t.restaurant.collaborationCode}</h3>
              <p className="text-gray-500 text-sm mb-4">
                {t.restaurant.collaborationCodeDesc}
              </p>
              <div className="bg-gray-100 rounded-lg p-4 flex items-center justify-between">
                <code className="text-lg font-mono font-bold text-orange-600">
                  {restaurant.inviteCode || t.restaurant.noCodeAvailable}
                </code>
              </div>
            </div>
          </div>
        )}

        {/* Product Form Modal */}
        {showProductForm && (
          <ProductFormModal
            product={editingProduct}
            restaurantId={restaurant.id}
            categories={categories}
            onClose={() => {
              setShowProductForm(false);
              setEditingProduct(null);
            }}
            onSave={(newProduct: any) => {
              if (editingProduct) {
                setMenuItems(prev => prev.map(item =>
                  item.id === newProduct.id ? newProduct : item
                ));
              } else {
                setMenuItems(prev => [...prev, newProduct]);
              }
              setShowProductForm(false);
              setEditingProduct(null);
            }}
            onCategoryAdded={(newCat: any) => {
              setCategories(prev => [...prev, newCat]);
            }}
          />
        )}

        {/* Withdraw Dialog */}
        <WithdrawDialog
          isOpen={showWithdrawDialog}
          onClose={() => setShowWithdrawDialog(false)}
          currentBalance={restaurantBalance}
          minWithdraw={0}
          userRole="restaurant"
          onWithdraw={async (amount, method, details) => {
            const app = getApp();
            const db = getFirestore(app);
            const auth = getAuth(app);
            const user = auth.currentUser;
            
            if (user) {
              await addDoc(collection(db, 'withdrawRequests'), {
                userId: user.uid,
                userEmail: user.email,
                userRole: 'restaurant',
                restaurantId: restaurant.id,
                restaurantName: restaurant.name,
                amount,
                method,
                accountDetails: details,
                status: 'pending',
                createdAt: new Date().toISOString(),
              });
            }
          }}
        />

        {/* Language Selector Modal */}
        <LanguageSelector 
          isOpen={showLanguageSelector} 
          onClose={() => setShowLanguageSelector(false)}
          forceLightTheme={true}
        />

        {/* Notifications FAB */}
        <RestaurantNotificationsFAB />
        
        {/* Feedback Dialog a tema */}
        {feedbackDialog.show && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 text-center animate-in fade-in zoom-in duration-200">
              {/* Icon */}
              <div className={`w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center ${
                feedbackDialog.type === 'success' ? 'bg-green-100' :
                feedbackDialog.type === 'error' ? 'bg-red-100' : 'bg-blue-100'
              }`}>
                {feedbackDialog.type === 'success' && <CheckCircle2 className="w-8 h-8 text-green-600" />}
                {feedbackDialog.type === 'error' && <XCircle className="w-8 h-8 text-red-600" />}
                {feedbackDialog.type === 'info' && <AlertCircle className="w-8 h-8 text-blue-600" />}
              </div>
              
              {/* Title */}
              <h3 className={`text-xl font-bold mb-2 ${
                feedbackDialog.type === 'success' ? 'text-green-700' :
                feedbackDialog.type === 'error' ? 'text-red-700' : 'text-blue-700'
              }`}>
                {feedbackDialog.title}
              </h3>
              
              {/* Message */}
              <p className="text-gray-600 mb-6">
                {feedbackDialog.message}
              </p>
              
              {/* Button */}
              <button
                onClick={() => setFeedbackDialog({ ...feedbackDialog, show: false })}
                className={`w-full py-3 rounded-xl font-medium transition-colors ${
                  feedbackDialog.type === 'success' ? 'bg-green-600 hover:bg-green-700 text-white' :
                  feedbackDialog.type === 'error' ? 'bg-red-600 hover:bg-red-700 text-white' :
                  'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                OK
              </button>
            </div>
          </div>
        )}
        
        {/* Subscription Expired Dialog - Persistente */}
        <SubscriptionExpiredDialog
          isOpen={showSubscriptionExpired}
          daysOverdue={subscriptionDaysRemaining < 0 ? Math.abs(subscriptionDaysRemaining) : 0}
          restaurantName={restaurant?.name}
          onDowngrade={async () => {
            try {
              const app = getApp();
              const auth = getAuth(app);
              const user = auth.currentUser;
              if (user && restaurant?.id) {
                await downgradeToUser(user.uid, restaurant.id);
                // Redirect to user app after downgrade
                navigate('/app');
              }
            } catch (error) {
              console.error('Error downgrading:', error);
            }
          }}
        />
      </div>
    </div>
  );
}

// Categorie di default disponibili
const DEFAULT_CATEGORIES = [
  { id: 'antipasti', name: 'Antipasti', order: 1 },
  { id: 'contorni', name: 'Contorni', order: 2 },
  { id: 'primi', name: 'Primi Piatti', order: 3 },
  { id: 'secondi', name: 'Secondi Piatti', order: 4 },
  { id: 'panini', name: 'Panini', order: 5 },
  { id: 'pizze', name: 'Pizze', order: 6 },
  { id: 'hamburger', name: 'Hamburger', order: 7 },
  { id: 'insalate', name: 'Insalate', order: 8 },
  { id: 'asiatico', name: 'Asiatico', order: 9 },
  { id: 'sushi', name: 'Sushi', order: 10 },
  { id: 'dolci', name: 'Dolci', order: 11 },
  { id: 'bevande', name: 'Bevande', order: 12 },
];

// Product Form Modal Component
function ProductFormModal({ product, restaurantId, categories, onClose, onSave, onCategoryAdded }: any) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  
  // Categorie tradotte
  const translatedDefaultCategories = [
    { id: 'antipasti', name: t.restaurant.appetizers, order: 1 },
    { id: 'contorni', name: t.restaurant.sides, order: 2 },
    { id: 'primi', name: t.restaurant.firstCourses, order: 3 },
    { id: 'secondi', name: t.restaurant.secondCourses, order: 4 },
    { id: 'panini', name: t.restaurant.sandwiches, order: 5 },
    { id: 'pizze', name: t.restaurant.pizzas, order: 6 },
    { id: 'hamburger', name: t.restaurant.burgers, order: 7 },
    { id: 'insalate', name: t.restaurant.salads, order: 8 },
    { id: 'asiatico', name: t.restaurant.asian, order: 9 },
    { id: 'sushi', name: t.restaurant.sushi, order: 10 },
    { id: 'dolci', name: t.restaurant.desserts, order: 11 },
    { id: 'bevande', name: t.restaurant.drinks, order: 12 },
  ];
  
  // Unisci categorie esistenti con quelle di default (senza duplicati)
  const mergedCategories = [...(categories || [])];
  translatedDefaultCategories.forEach(defCat => {
    if (!mergedCategories.find((c: any) => c.id === defCat.id)) {
      mergedCategories.push({ ...defCat, isDefault: true });
    }
  });
  mergedCategories.sort((a, b) => (a.order || 99) - (b.order || 99));
  
  const [localCategories, setLocalCategories] = useState(mergedCategories);
  const [formData, setFormData] = useState({
    name: product?.name || '',
    description: product?.description || '',
    price: product?.price || 0,
    originalPrice: product?.originalPrice || 0,
    categoryId: product?.categoryId || mergedCategories[0]?.id || '',
    isNew: product?.isNew || false,
    isOffer: product?.isOffer || false,
    notifyUsers: false,
    image: product?.image || '',
    ingredients: (product?.ingredients || []).map((ing: any) => 
      typeof ing === 'string' ? { name: ing, price: 0 } : ing
    ) as { name: string; price: number }[],
  });
  const [newIngredient, setNewIngredient] = useState('');
  const [newIngredientPrice, setNewIngredientPrice] = useState(0);
  
  // Sincronizza categorie quando cambiano
  useEffect(() => {
    const merged = [...(categories || [])];
    DEFAULT_CATEGORIES.forEach(defCat => {
      if (!merged.find((c: any) => c.id === defCat.id)) {
        merged.push({ ...defCat, isDefault: true });
      }
    });
    merged.sort((a, b) => (a.order || 99) - (b.order || 99));
    setLocalCategories(merged);
  }, [categories]);
  
  // Trova nome categoria selezionata
  const selectedCategoryName = localCategories.find((c: any) => c.id === formData.categoryId)?.name || 'Seleziona categoria';
  
  // Quando si seleziona una categoria default, la crea in Firestore
  const handleSelectCategory = async (cat: any) => {
    setFormData({ ...formData, categoryId: cat.id });
    setShowCategoryDropdown(false);
    
    // Se è una categoria default non ancora salvata, la salva
    if (cat.isDefault) {
      try {
        const app = getApp();
        const db = getFirestore(app);
        await setDoc(doc(db, 'restaurants', restaurantId, 'categories', cat.id), {
          id: cat.id,
          name: cat.name,
          order: cat.order,
        });
        // Aggiorna localCategories per rimuovere flag isDefault
        setLocalCategories(prev => prev.map(c => c.id === cat.id ? { ...c, isDefault: false } : c));
        if (onCategoryAdded) onCategoryAdded({ id: cat.id, name: cat.name, order: cat.order });
      } catch (e) {
        console.error('Error saving default category:', e);
      }
    }
  };

  const handleAddCategory = async () => {
    if (!newCatName.trim()) return;
    try {
      const app = getApp();
      const db = getFirestore(app);
      const newId = newCatName.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
      const newOrder = localCategories.length + 1;
      await setDoc(doc(db, 'restaurants', restaurantId, 'categories', newId), {
        id: newId,
        name: newCatName.trim(),
        order: newOrder,
        isCustom: true,
      });
      const newCat = { id: newId, name: newCatName.trim(), order: newOrder };
      setLocalCategories([...localCategories, newCat]);
      setFormData({ ...formData, categoryId: newId });
      setNewCatName('');
      setShowNewCategory(false);
      if (onCategoryAdded) onCategoryAdded(newCat);
    } catch (e) {
      console.error('Error adding category:', e);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const app = getApp();
      const db = getFirestore(app);
      
      const productId = product?.id || `prod_${Date.now()}`;
      const productData = {
        id: productId,
        name: formData.name,
        description: formData.description,
        price: formData.price,
        originalPrice: formData.isOffer ? formData.originalPrice : null,
        categoryId: formData.categoryId,
        isNew: formData.isNew,
        isOffer: formData.isOffer,
        isAvailable: product?.isAvailable ?? true,
        image: formData.image || null,
        ingredients: formData.ingredients || [],
        restaurantId: restaurantId,
        updatedAt: new Date(),
        createdAt: product?.createdAt || new Date(),
      };

      // Salva in Firestore
      await setDoc(doc(db, 'restaurants', restaurantId, 'menu', productId), productData, { merge: true });

      onSave(productData);
      
      if (formData.notifyUsers && (formData.isNew || formData.isOffer)) {
        // TODO: Invia notifica push
        console.log('Notifica utenti per nuovo prodotto/offerta');
      }
    } catch (error) {
      console.error('Error saving product:', error);
      alert('Errore nel salvare il prodotto');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <h3 className="text-2xl font-bold mb-6">
            {product ? 'Modifica Prodotto' : 'Nuovo Prodotto'}
          </h3>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Immagine Prodotto */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Immagine Prodotto</label>
              <ImageUpload
                currentImage={formData.image}
                onImageUploaded={(url) => setFormData({ ...formData, image: url })}
                folder={`restaurants/${restaurantId}/products`}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Descrizione</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500"
                rows={3}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Categoria</label>
              {!showNewCategory ? (
                <div className="flex gap-2">
                  {/* Dropdown Custom */}
                  <div className="flex-1 relative">
                    <button
                      type="button"
                      onClick={() => setShowCategoryDropdown(!showCategoryDropdown)}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg bg-white text-left flex items-center justify-between hover:border-orange-400 focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                    >
                      <span className={formData.categoryId ? 'text-gray-900' : 'text-gray-500'}>
                        {selectedCategoryName}
                      </span>
                      <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${showCategoryDropdown ? 'rotate-180' : ''}`} />
                    </button>
                    
                    {showCategoryDropdown && (
                      <div className="absolute z-50 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-xl max-h-60 overflow-y-auto">
                        {localCategories.map((cat: any) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => handleSelectCategory(cat)}
                            className={`w-full px-4 py-3 text-left hover:bg-orange-50 flex items-center justify-between transition-colors ${
                              formData.categoryId === cat.id ? 'bg-orange-50 text-orange-600' : 'text-gray-700'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{cat.name}</span>
                              {cat.isDefault && (
                                <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded">default</span>
                              )}
                            </div>
                            {formData.categoryId === cat.id && (
                              <span className="text-orange-600">✓</span>
                            )}
                          </button>
                        ))}
                        {localCategories.length === 0 && (
                          <div className="px-4 py-4 text-center">
                            <p className="text-gray-500 mb-2">Nessuna categoria disponibile</p>
                            <button
                              type="button"
                              onClick={() => { setShowNewCategory(true); setShowCategoryDropdown(false); }}
                              className="text-orange-600 font-medium hover:text-orange-700"
                            >
                              + Aggiungi la prima categoria
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  
                  <button
                    type="button"
                    onClick={() => { setShowNewCategory(true); setShowCategoryDropdown(false); }}
                    className="px-4 py-2.5 bg-orange-100 text-orange-600 rounded-lg hover:bg-orange-200 font-medium whitespace-nowrap transition-colors"
                  >
                    + Nuova
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                    placeholder={t.restaurant.newCategoryPlaceholder}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="px-4 py-2.5 bg-orange-600 text-white rounded-lg hover:bg-orange-700 font-medium transition-colors"
                  >
                    Aggiungi
                  </button>
                  <button
                    type="button"
                    onClick={() => { setShowNewCategory(false); setNewCatName(''); }}
                    className="px-4 py-2.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 font-medium transition-colors"
                  >
                    Annulla
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Prezzo (€)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500"
                  required
                />
              </div>
              {formData.isOffer && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Prezzo Originale (€)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.originalPrice}
                    onChange={(e) => setFormData({ ...formData, originalPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              )}
            </div>

            {/* Ingredienti con Prezzo */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                🥗 {t.restaurant.ingredients} ({t.restaurant.extraCost})
              </label>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={newIngredient}
                  onChange={(e) => setNewIngredient(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (newIngredient.trim() && !formData.ingredients.find(i => i.name === newIngredient.trim())) {
                        setFormData({ 
                          ...formData, 
                          ingredients: [...formData.ingredients, { name: newIngredient.trim(), price: newIngredientPrice }] 
                        });
                        setNewIngredient('');
                        setNewIngredientPrice(0);
                      }
                    }
                  }}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500"
                  placeholder="Es: Pomodoro, Mozzarella, Basilico..."
                />
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">€</span>
                  <input
                    type="number"
                    step="0.10"
                    min="0"
                    value={newIngredientPrice}
                    onChange={(e) => setNewIngredientPrice(parseFloat(e.target.value) || 0)}
                    className="w-24 pl-7 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500"
                    placeholder="0.00"
                    title={t.restaurant.ingredientPrice}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (newIngredient.trim() && !formData.ingredients.find(i => i.name === newIngredient.trim())) {
                      setFormData({ 
                        ...formData, 
                        ingredients: [...formData.ingredients, { name: newIngredient.trim(), price: newIngredientPrice }] 
                      });
                      setNewIngredient('');
                      setNewIngredientPrice(0);
                    }
                  }}
                  className="px-4 py-2 bg-orange-100 text-orange-600 rounded-lg hover:bg-orange-200 font-medium"
                >
                  + {t.common.add}
                </button>
              </div>
              {formData.ingredients.length > 0 && (
                <div className="space-y-2 p-3 bg-gray-50 rounded-lg">
                  {formData.ingredients.map((ing, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 bg-white border border-gray-200 rounded-lg"
                    >
                      <span className="font-medium">{ing.name}</span>
                      <div className="flex items-center gap-3">
                        {ing.price > 0 ? (
                          <span className="text-green-600 font-semibold">+€{ing.price.toFixed(2)}</span>
                        ) : (
                          <span className="text-gray-400 text-sm">{t.restaurant.noExtraCost}</span>
                        )}
                        <button
                          type="button"
                          onClick={() => setFormData({
                            ...formData,
                            ingredients: formData.ingredients.filter((_, i) => i !== idx)
                          })}
                          className="p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-xs text-gray-500 mt-1">
                💡 {t.restaurant.noExtraCost}: €0.00 • {t.restaurant.extraCost}: €0.50+
              </p>
            </div>

            <div className="space-y-3 pt-4 border-t">
              <label className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  checked={formData.isNew}
                  onChange={(e) => setFormData({ ...formData, isNew: e.target.checked })}
                  className="w-4 h-4 text-orange-600 rounded focus:ring-orange-500"
                />
                <span className="text-sm font-medium">🆕 Questo è un nuovo prodotto</span>
              </label>

              <label className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  checked={formData.isOffer}
                  onChange={(e) => setFormData({ ...formData, isOffer: e.target.checked })}
                  className="w-4 h-4 text-orange-600 rounded focus:ring-orange-500"
                />
                <span className="text-sm font-medium">🔥 Questo è un'offerta speciale</span>
              </label>

              {(formData.isNew || formData.isOffer) && (
                <label className="flex items-center space-x-3 ml-4">
                  <input
                    type="checkbox"
                    checked={formData.notifyUsers}
                    onChange={(e) => setFormData({ ...formData, notifyUsers: e.target.checked })}
                    className="w-4 h-4 text-orange-600 rounded focus:ring-orange-500"
                  />
                  <span className="text-sm font-medium">🔔 Notifica utenti (invia push notification)</span>
                </label>
              )}
            </div>

            <div className="flex space-x-3 pt-6">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-orange-600 text-white py-3 rounded-lg hover:bg-orange-700 font-medium disabled:opacity-50"
              >
                {loading ? `⏳ ${t.restaurant.savingProgress}` : `💾 ${t.restaurant.save}`}
              </button>
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="flex-1 bg-gray-200 text-gray-700 py-3 rounded-lg hover:bg-gray-300 font-medium disabled:opacity-50"
              >
                ❌ {t.restaurant.cancel}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
