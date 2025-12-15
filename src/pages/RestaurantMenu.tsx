import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Star, Clock, MapPin, Plus, Minus, ShoppingCart, X, Trash2, Settings2, AlertCircle } from 'lucide-react';
import { getApp } from 'firebase/app';
import { getFirestore, doc, getDoc, collection, getDocs, onSnapshot } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import PaymentModal, { PaymentDetails } from '../components/PaymentModal';
import { createOrder, OrderItem } from '../services/orderService';
import { useCart } from '../context/CartContext';
import ProductCustomizeDialog from '../components/ProductCustomizeDialog';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../context/ThemeContext';

// Prodotti demo per ristoranti senza menu
const demoProducts = [
  {
    id: 'demo1',
    name: 'Pizza Margherita',
    description: 'Pomodoro, mozzarella, basilico fresco',
    price: 8.50,
    image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=300&h=200&fit=crop',
    category: 'Pizze',
  },
  {
    id: 'demo2',
    name: 'Pizza Diavola',
    description: 'Pomodoro, mozzarella, salame piccante',
    price: 10.00,
    image: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?w=300&h=200&fit=crop',
    category: 'Pizze',
  },
  {
    id: 'demo3',
    name: 'Hamburger Classic',
    description: 'Carne 150g, insalata, pomodoro, cipolla, salse',
    price: 9.50,
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300&h=200&fit=crop',
    category: 'Burger',
  },
  {
    id: 'demo4',
    name: 'Patatine Fritte',
    description: 'Porzione grande con salse a scelta',
    price: 4.00,
    image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=300&h=200&fit=crop',
    category: 'Contorni',
  },
  {
    id: 'demo5',
    name: 'Insalata Mista',
    description: 'Lattuga, pomodori, carote, mais',
    price: 5.50,
    image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=300&h=200&fit=crop',
    category: 'Contorni',
  },
  {
    id: 'demo6',
    name: 'Coca Cola 33cl',
    description: 'Bevanda fresca',
    price: 2.50,
    image: 'https://images.unsplash.com/photo-1554866585-cd94860890b7?w=300&h=200&fit=crop',
    category: 'Bevande',
  },
  {
    id: 'demo7',
    name: 'Tiramisù',
    description: 'Dolce tradizionale italiano',
    price: 5.00,
    image: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=300&h=200&fit=crop',
    category: 'Dolci',
  },
  {
    id: 'demo8',
    name: 'Acqua Naturale 50cl',
    description: 'Acqua minerale',
    price: 1.50,
    image: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=300&h=200&fit=crop',
    category: 'Bevande',
  },
];

interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
  ingredients?: string[];
}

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
  zoneName?: string;
  customCity?: string;
  zoneId?: string;
  isActive?: boolean;
}

// Immagini placeholder
const placeholderImages = [
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=500&h=300&fit=crop',
  'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=500&h=300&fit=crop',
  'https://images.unsplash.com/photo-1466978913421-dad2ebd01d17?w=500&h=300&fit=crop',
  'https://images.unsplash.com/photo-1552566626-52f8b828add9?w=500&h=300&fit=crop',
];

const getPlaceholderImage = (id: string): string => {
  const hash = id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return placeholderImages[hash % placeholderImages.length];
};

export default function RestaurantMenu() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { isDark } = useTheme();
  const [searchParams] = useSearchParams();
  const { 
    items: cart, 
    addItem: addToCartGlobal, 
    removeItem: removeFromCartGlobal, 
    clearCart: clearCartGlobal, 
    getTotal, 
    getItemQuantity
  } = useCart();
  
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCart, setShowCart] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showPayment, setShowPayment] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [, setIsProcessingOrder] = useState(false);
  const [customizeProduct, setCustomizeProduct] = useState<Product | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [showInactiveDialog, setShowInactiveDialog] = useState(false);
  
  // Extra fees calculation
  const [distanceFee, setDistanceFee] = useState(0);
  const [peakHourFee, setPeakHourFee] = useState(0);
  
  // Calculate peak hour fee based on current time
  useEffect(() => {
    const checkPeakHours = () => {
      const now = new Date();
      const hour = now.getHours();
      // Peak hours: 12-14 (lunch) and 19-21 (dinner)
      const isPeakHour = (hour >= 12 && hour <= 14) || (hour >= 19 && hour <= 21);
      setPeakHourFee(isPeakHour ? 1.50 : 0);
    };
    checkPeakHours();
    const interval = setInterval(checkPeakHours, 60000); // Check every minute
    return () => clearInterval(interval);
  }, []);
  
  // Calculate distance fee based on delivery address (simplified estimation)
  useEffect(() => {
    if (deliveryAddress && restaurant) {
      // Simplified distance calculation based on address length/complexity
      // In production, use Google Maps Distance Matrix API
      const estimatedDistance = Math.min(Math.max(deliveryAddress.length / 10, 1), 10);
      const fee = estimatedDistance > 3 ? (estimatedDistance - 3) * 0.50 : 0;
      setDistanceFee(Math.round(fee * 100) / 100);
    } else {
      setDistanceFee(0);
    }
  }, [deliveryAddress, restaurant]);
  
  // Calculate all fees
  const getServiceFee = () => (getCartTotal() + (restaurant?.deliveryFee || 0)) * 0.05;
  const getTotalWithFees = () => {
    const subtotal = getCartTotal();
    const delivery = restaurant?.deliveryFee || 0;
    const service = getServiceFee();
    return subtotal + delivery + service + distanceFee + peakHourFee;
  };

  // Apri carrello automaticamente se richiesto dall'URL
  useEffect(() => {
    if (searchParams.get('openCart') === 'true' && cart.length > 0) {
      setShowCart(true);
    }
  }, [searchParams, cart.length]);

  // Blocca scroll del body quando un modal è aperto (carrello o pagamento)
  useEffect(() => {
    if (showCart || showPayment) {
      document.body.style.overflow = 'hidden';
      document.body.style.touchAction = 'none';
    } else {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
    }
    return () => {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
    };
  }, [showCart, showPayment]);

  // Load delivery address from localStorage on mount
  useEffect(() => {
    const savedAddress = localStorage.getItem('deliveryAddress');
    if (savedAddress) {
      setDeliveryAddress(savedAddress);
    }
  }, []);

  // Load user profile data (address and phone)
  useEffect(() => {
    const loadUserProfile = async () => {
      try {
        let app;
        try {
          app = getApp();
        } catch {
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
              if (userData.address) {
                if (typeof userData.address === 'string') {
                  addressParts.push(userData.address);
                } else if (typeof userData.address === 'object') {
                  let fullAddress = '';
                  if (userData.address.street) fullAddress += userData.address.street;
                  if (userData.address.streetNumber) fullAddress += ' ' + userData.address.streetNumber;
                  if (fullAddress) addressParts.push(fullAddress.trim());
                  if (userData.address.city) addressParts.push(userData.address.city);
                  if (userData.address.postalCode) addressParts.push(userData.address.postalCode);
                }
              }
              if (userData.city && !addressParts.some(p => p === userData.city)) addressParts.push(userData.city);
              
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
  }, []);

  // Real-time listener for isActive changes
  useEffect(() => {
    if (!id) return;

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

        // Listen to restaurant document for isActive changes
        unsubscribe = onSnapshot(doc(db, 'restaurants', id), (docSnapshot) => {
          if (docSnapshot.exists()) {
            const data = docSnapshot.data();
            const newIsActive = data.isActive !== false;
            
            setRestaurant(prev => {
              // Show dialog if restaurant becomes inactive while user is viewing
              if (prev && prev.isActive && !newIsActive) {
                setShowInactiveDialog(true);
              }
              return prev ? { ...prev, isActive: newIsActive } : null;
            });
          }
        });
      } catch (error) {
        console.error('Error setting up real-time listener:', error);
      }
    };

    setupListener();

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [id]);

  useEffect(() => {
    const loadRestaurantAndMenu = async () => {
      if (!id) return;
      
      try {
        setLoading(true);
        
        let app;
        try {
          app = getApp();
        } catch (error) {
          const { initializeFirebase } = await import('../services/firebaseAuth');
          await initializeFirebase();
          app = getApp();
        }
        const db = getFirestore(app);
        
        // Carica dati ristorante
        const restaurantDoc = await getDoc(doc(db, 'restaurants', id));
        if (restaurantDoc.exists()) {
          const data = restaurantDoc.data();
          const coverageRadius = data.coverageRadius || data.deliveryRadius || 5;
          const minTime = Math.round(15 + coverageRadius * 2);
          const maxTime = Math.round(25 + coverageRadius * 3);
          
          setRestaurant({
            id: restaurantDoc.id,
            name: data.name || 'Ristorante',
            cuisine: data.cuisineType || data.cuisineTypes || ['Vario'],
            rating: data.rating || 0,
            totalReviews: data.totalReviews || 0,
            deliveryTime: `${minTime}-${maxTime} min`,
            deliveryFee: data.deliveryFee || 2.50,
            minimumOrder: data.minimumOrder || 10,
            image: data.image || data.logo || data.coverImage || getPlaceholderImage(id),
            zoneName: data.zoneName,
            customCity: data.customCity,
            zoneId: data.zoneId,
            isActive: data.isActive !== false,
          });
          
          // Carica menu dal ristorante
          const menuSnapshot = await getDocs(collection(db, 'restaurants', id, 'menu'));
          const menuItems: Product[] = [];
          
          menuSnapshot.forEach((docSnap) => {
            const itemData = docSnap.data();
            menuItems.push({
              id: docSnap.id,
              name: itemData.name || 'Prodotto',
              description: itemData.description || '',
              price: itemData.price || 0,
              image: itemData.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=300&h=200&fit=crop',
              category: itemData.category || 'Altro',
              ingredients: itemData.ingredients || [],
            });
          });
          
          // Se non ci sono prodotti, usa quelli demo
          if (menuItems.length === 0) {
            console.log('No menu items found, using demo products');
            setProducts(demoProducts);
          } else {
            setProducts(menuItems);
          }
        }
      } catch (error) {
        console.error('Error loading restaurant:', error);
        // Fallback con dati demo
        setProducts(demoProducts);
      } finally {
        setLoading(false);
      }
    };
    
    loadRestaurantAndMenu();
  }, [id]);

  // Gestione carrello - usa il context globale
  const addToCart = (product: Product) => {
    if (!restaurant) return;
    addToCartGlobal(
      { id: product.id, name: product.name, price: product.price, image: product.image },
      restaurant.id,
      restaurant.name
    );
  };

  const removeFromCart = (productId: string) => {
    removeFromCartGlobal(productId);
  };

  const clearCart = () => clearCartGlobal();

  const getCartTotal = () => getTotal();

  // Funzione per tradurre le categorie
  const translateCategory = (cat: string): string => {
    const categoryMap: Record<string, string> = {
      'Pizze': t.common.categoryPizze,
      'Burger': t.common.categoryBurger,
      'Contorni': t.common.categoryContorni,
      'Bevande': t.common.categoryBevande,
      'Dolci': t.common.categoryDolci,
    };
    return categoryMap[cat] || cat;
  };

  // Categorie uniche dai prodotti
  const categories = ['all', ...new Set(products.map(p => p.category))];
  
  const filteredProducts = selectedCategory === 'all'
    ? products
    : products.filter(p => p.category === selectedCategory);

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
        <div className="text-center">
          <div className={`animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4 ${isDark ? 'border-amber-500' : 'border-orange-600'}`}></div>
          <p className={isDark ? 'text-gray-400' : 'text-gray-500'}>{t.common.loadingMenu}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen transition-colors ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
      {/* Header con immagine ristorante */}
      <div className={`relative h-64 ${isDark ? 'bg-gray-800' : 'bg-gray-300'}`}>
        <img
          src={restaurant?.image}
          alt={restaurant?.name}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
        
        {/* Back button */}
        <button
          onClick={() => navigate('/app')}
          className={`absolute top-4 left-4 p-2 rounded-full shadow-lg transition-colors ${isDark ? 'bg-gray-800/90 hover:bg-gray-800 text-white' : 'bg-white/90 hover:bg-white'}`}
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        
        {/* Restaurant info overlay */}
        <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
          <h1 className="text-3xl font-bold mb-2">{restaurant?.name}</h1>
          <p className="text-white/80 mb-2">{restaurant?.cuisine.join(' • ')}</p>
          <div className="flex items-center space-x-4 text-sm">
            <div className="flex items-center space-x-1">
              <Star className="w-4 h-4 text-yellow-400 fill-current" />
              <span>{restaurant?.rating.toFixed(1)}</span>
              <span className="text-white/60">({restaurant?.totalReviews})</span>
            </div>
            <div className="flex items-center space-x-1">
              <Clock className="w-4 h-4" />
              <span>{restaurant?.deliveryTime}</span>
            </div>
            <div className="flex items-center space-x-1">
              <MapPin className="w-4 h-4" />
              <span>{restaurant?.zoneName || restaurant?.customCity || t.common.zoneNotSpecified}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Info bar */}
      <div className={`border-b px-6 py-3 flex items-center justify-between ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white'}`}>
        <div className={`text-sm flex items-center gap-4 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
          {restaurant?.isActive === false ? (
            <span className="flex items-center gap-1 text-red-500 font-medium">
              <span className="w-2 h-2 bg-red-500 rounded-full"></span>
              {(t.serviceProviderDashboard as any)?.closed || 'Closed'}
            </span>
          ) : (
            <span className="flex items-center gap-1 text-green-500">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              {(t.serviceProviderDashboard as any)?.available || 'Open'}
            </span>
          )}
          <span>{t.common.delivery}: €{restaurant?.deliveryFee.toFixed(2)}</span>
          <span className="mx-2">•</span>
          <span>{t.common.minimum} €{restaurant?.minimumOrder}</span>
        </div>
      </div>

      {/* Categories */}
      <div className={`border-b px-6 py-3 overflow-x-auto ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white'}`}>
        <div className="flex space-x-2">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                selectedCategory === cat
                  ? isDark ? 'bg-amber-500 text-gray-900' : 'bg-orange-600 text-white'
                  : isDark ? 'bg-gray-700 text-gray-300 hover:bg-gray-600' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {cat === 'all' ? t.common.all : translateCategory(cat)}
            </button>
          ))}
        </div>
      </div>

      {/* Products Grid */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProducts.map(product => {
            const quantity = getItemQuantity(product.id);
            const hasIngredients = product.ingredients && product.ingredients.length > 0;
            
            return (
              <div
                key={product.id}
                className={`rounded-lg shadow-sm overflow-hidden hover:shadow-md transition-shadow ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'} ${hasIngredients && restaurant?.isActive !== false ? 'cursor-pointer' : ''} ${restaurant?.isActive === false ? 'opacity-60' : ''}`}
                onClick={() => {
                  if (restaurant?.isActive === false) {
                    setShowInactiveDialog(true);
                    return;
                  }
                  if (hasIngredients) setCustomizeProduct(product);
                }}
              >
                <div className="relative h-40">
                  <img
                    src={product.image}
                    alt={product.name}
                    className={`w-full h-full object-cover ${restaurant?.isActive === false ? 'grayscale' : ''}`}
                  />
                  <span className={`absolute top-2 left-2 px-2 py-1 rounded-full text-xs font-medium ${isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-orange-100 text-orange-700'}`}>
                    {translateCategory(product.category)}
                  </span>
                  {hasIngredients && restaurant?.isActive !== false && (
                    <span className={`absolute top-2 right-2 px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1 ${isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700'}`}>
                      <Settings2 className="w-3 h-3" />
                      {t.common.customizable}
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <h3 className={`font-bold text-lg mb-1 ${isDark ? 'text-white' : ''}`}>{product.name}</h3>
                  <p className={`text-sm mb-2 line-clamp-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{product.description}</p>
                  {hasIngredients && (
                    <p className={`text-xs mb-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                      🥗 {product.ingredients!.slice(0, 3).join(', ')}{product.ingredients!.length > 3 ? '...' : ''}
                    </p>
                  )}
                  <div className="flex items-center justify-between">
                    <span className={`text-lg font-bold ${isDark ? 'text-amber-400' : 'text-orange-600'}`}>€{product.price.toFixed(2)}</span>
                    
                    {quantity === 0 ? (
                      <div className="flex gap-2">
                        {hasIngredients && restaurant?.isActive !== false && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setCustomizeProduct(product); }}
                            className="bg-green-100 text-green-700 px-3 py-2 rounded-lg hover:bg-green-200 transition-colors flex items-center space-x-1"
                          >
                            <Settings2 className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            if (restaurant?.isActive === false) {
                              setShowInactiveDialog(true);
                              return;
                            }
                            addToCart(product); 
                          }}
                          disabled={restaurant?.isActive === false}
                          className={`px-4 py-2 rounded-lg transition-colors flex items-center space-x-1 ${
                            restaurant?.isActive === false 
                              ? 'bg-gray-400 text-white cursor-not-allowed' 
                              : 'bg-orange-600 text-white hover:bg-orange-700'
                          }`}
                        >
                          <Plus className="w-4 h-4" />
                          <span>{t.common.add}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={(e) => { e.stopPropagation(); removeFromCart(product.id); }}
                          disabled={restaurant?.isActive === false}
                          className={`p-2 rounded-lg transition-colors ${
                            restaurant?.isActive === false 
                              ? 'bg-gray-300 cursor-not-allowed' 
                              : 'bg-gray-200 hover:bg-gray-300'
                          }`}
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="font-bold text-lg w-8 text-center">{quantity}</span>
                        <button
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            if (restaurant?.isActive === false) {
                              setShowInactiveDialog(true);
                              return;
                            }
                            addToCart(product); 
                          }}
                          disabled={restaurant?.isActive === false}
                          className={`p-2 rounded-lg transition-colors ${
                            restaurant?.isActive === false 
                              ? 'bg-gray-400 text-white cursor-not-allowed' 
                              : 'bg-orange-600 text-white hover:bg-orange-700'
                          }`}
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cart Button (fixed) */}
      {cart.length > 0 && (
        <div className="fixed bottom-4 sm:bottom-6 left-1/2 transform -translate-x-1/2 z-50 px-4 w-full max-w-md">
          <button
            onClick={() => {
              if (restaurant?.isActive === false) {
                setShowInactiveDialog(true);
              } else {
                setShowCart(true);
              }
            }}
            className={`w-full px-4 sm:px-8 py-3 sm:py-4 rounded-full shadow-lg transition-colors flex items-center justify-center gap-2 sm:gap-3 ${
              restaurant?.isActive === false 
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : isDark 
                  ? 'bg-amber-500 text-gray-900 hover:bg-amber-400'
                  : 'bg-orange-600 text-white hover:bg-orange-700'
            }`}
          >
            <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6 flex-shrink-0" />
            <span className="font-bold text-sm sm:text-base whitespace-nowrap">{t.common.viewCart}</span>
            <span className={`px-2 sm:px-3 py-0.5 sm:py-1 rounded-full font-bold text-sm sm:text-base whitespace-nowrap flex-shrink-0 ${isDark ? 'bg-gray-900 text-amber-400' : 'bg-white text-orange-600'}`}>
              €{getCartTotal().toFixed(2)}
            </span>
          </button>
        </div>
      )}

      {/* Cart Modal */}
      {showCart && (
        <div 
          className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center overscroll-none"
          style={{ touchAction: 'none' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCart(false);
          }}
        >
          <div 
            className={`w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl max-h-[85vh] flex flex-col ${isDark ? 'bg-gray-800' : 'bg-white'}`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cart Header */}
            <div className={`flex items-center justify-between p-4 border-b flex-shrink-0 ${isDark ? 'border-gray-700' : ''}`}>
              <h2 className={`text-xl font-bold ${isDark ? 'text-white' : ''}`}>{t.common.yourCart}</h2>
              <button
                onClick={() => setShowCart(false)}
                className={`p-2 rounded-full transition-colors ${isDark ? 'hover:bg-gray-700 text-gray-400' : 'hover:bg-gray-100'}`}
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Cart Items - Scrollable con scrollbar moderna a scomparsa */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 overscroll-contain scrollbar-modern">
              {cart.map(item => (
                <div key={item.id} className="flex items-center space-x-4">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className={`font-medium truncate ${isDark ? 'text-white' : ''}`}>{item.name}</h3>
                    <p className={`font-bold ${isDark ? 'text-amber-400' : 'text-orange-600'}`}>€{(item.price * item.quantity).toFixed(2)}</p>
                  </div>
                  <div className="flex items-center space-x-2 flex-shrink-0">
                    <button
                      onClick={() => removeFromCart(item.id)}
                      className={`p-1 rounded ${isDark ? 'bg-gray-700 hover:bg-gray-600 text-gray-300' : 'bg-gray-200 hover:bg-gray-300'}`}
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className={`w-6 text-center font-bold ${isDark ? 'text-white' : ''}`}>{item.quantity}</span>
                    <button
                      onClick={() => {
                        const product = products.find(p => p.id === item.id);
                        if (product) addToCart(product);
                      }}
                      className={`p-1 rounded ${isDark ? 'bg-amber-500 text-gray-900 hover:bg-amber-400' : 'bg-orange-600 text-white hover:bg-orange-700'}`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Cart Footer */}
            <div className={`border-t p-4 space-y-4 ${isDark ? 'border-gray-700' : ''}`}>
              {/* Indirizzo consegna - PRIMA delle spese */}
              <div className={`rounded-lg p-3 border ${isDark ? 'bg-amber-500/10 border-amber-500/30' : 'bg-orange-50 border-orange-100'}`}>
                <div className="flex items-center gap-2 mb-2">
                  <MapPin className={`w-4 h-4 ${isDark ? 'text-amber-400' : 'text-orange-600'}`} />
                  <label className={`text-sm font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.cart.deliveryAddress}</label>
                </div>
                <input
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => {
                    const newAddress = e.target.value;
                    setDeliveryAddress(newAddress);
                    // Save to localStorage
                    localStorage.setItem('deliveryAddress', newAddress);
                  }}
                  placeholder={t.common.enterAddress}
                  className={`w-full px-3 py-2 rounded-lg focus:ring-2 focus:border-transparent text-sm ${isDark ? 'bg-gray-700 border-gray-600 text-white focus:ring-amber-500' : 'border border-gray-300 focus:ring-orange-500'}`}
                />
                {userPhone && (
                  <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                    📞 {userPhone}
                  </p>
                )}
              </div>

              {/* Riepilogo spese dettagliato */}
              <div className="space-y-2 text-sm">
                <div className={`flex justify-between ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                  <span>{t.common.subtotal}</span>
                  <span>€{getCartTotal().toFixed(2)}</span>
                </div>
                <div className={`flex justify-between ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                  <span>{t.common.delivery}</span>
                  <span>€{(restaurant?.deliveryFee || 0).toFixed(2)}</span>
                </div>
                <div className={`flex justify-between ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                  <span>{t.payments?.serviceFee || 'Service fee'} (5%)</span>
                  <span>€{getServiceFee().toFixed(2)}</span>
                </div>
                {distanceFee > 0 && (
                  <div className={`flex justify-between ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                    <span className="flex items-center gap-1">
                      📍 {t.cart?.distanceFee || 'Distance fee'}
                    </span>
                    <span>€{distanceFee.toFixed(2)}</span>
                  </div>
                )}
                {peakHourFee > 0 && (
                  <div className={`flex justify-between ${isDark ? 'text-amber-400' : 'text-orange-600'}`}>
                    <span className="flex items-center gap-1">
                      🕐 {t.cart?.peakHourFee || 'Peak hour fee'}
                    </span>
                    <span>€{peakHourFee.toFixed(2)}</span>
                  </div>
                )}
                <div className={`border-t pt-2 flex justify-between font-bold text-lg ${isDark ? 'border-gray-700 text-white' : 'text-gray-900'}`}>
                  <span>{t.common.total}</span>
                  <span className={isDark ? 'text-amber-400' : 'text-orange-600'}>€{getTotalWithFees().toFixed(2)}</span>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <button
                  onClick={clearCart}
                  className="text-red-500 flex items-center space-x-1 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{t.common.empty}</span>
                </button>
              </div>

              <button
                onClick={() => {
                  if (restaurant?.isActive === false) {
                    setShowInactiveDialog(true);
                    return;
                  }
                  setShowCart(false);
                  setShowPayment(true);
                }}
                disabled={getCartTotal() < (restaurant?.minimumOrder || 0) || !deliveryAddress.trim() || restaurant?.isActive === false}
                className={`w-full py-4 rounded-xl font-bold text-lg transition-colors ${
                  restaurant?.isActive === false
                    ? 'bg-gray-400 text-white cursor-not-allowed'
                    : getCartTotal() >= (restaurant?.minimumOrder || 0) && deliveryAddress.trim()
                      ? isDark 
                        ? 'bg-amber-500 text-gray-900 hover:bg-amber-400'
                        : 'bg-orange-600 text-white hover:bg-orange-700'
                      : isDark
                        ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
              >
                {getCartTotal() < (restaurant?.minimumOrder || 0)
                  ? `${t.common.minimumToOrder} €${restaurant?.minimumOrder}`
                  : !deliveryAddress.trim()
                  ? t.common.enterAddress
                  : `${t.common.proceedToPayment} • €${getTotalWithFees().toFixed(2)}`
                }
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      <PaymentModal
        isOpen={showPayment}
        onClose={() => setShowPayment(false)}
        onPaymentSuccess={async (paymentDetails: PaymentDetails) => {
          try {
            setIsProcessingOrder(true);
            
            const app = getApp();
            const auth = getAuth(app);
            const user = auth.currentUser;
            
            if (!user) {
              alert(t.common.mustLogin);
              navigate('/auth');
              return;
            }
            
            // Recupera telefono utente dal profilo
            const db = getFirestore(app);
            const userDoc = await getDoc(doc(db, 'users', user.uid));
            const userData = userDoc.data();
            const userPhone = userData?.phone || userData?.phoneNumber || '';
            
            // Prepara items per ordine
            const orderItems: OrderItem[] = cart.map(item => ({
              id: item.id,
              name: item.name,
              price: item.price,
              quantity: item.quantity,
              image: item.image,
              customization: item.customization,
            }));
            
            // Log restaurant zone info
            console.log('🔵 [RestaurantMenu] Restaurant zone info:', {
              restaurantId: restaurant!.id,
              restaurantName: restaurant!.name,
              zoneId: restaurant!.zoneId,
              zoneName: restaurant!.zoneName,
              customCity: restaurant!.customCity,
            });
            
            // Crea ordine
            const order = await createOrder(
              user.uid,
              user.email || '',
              user.displayName || 'Utente',
              userPhone,
              deliveryAddress,
              restaurant!.id,
              restaurant!.name,
              orderItems,
              getCartTotal(),
              restaurant!.deliveryFee,
              paymentDetails,
              restaurant!.zoneId,
              restaurant!.zoneName || restaurant!.customCity,
            );
            
            // Pulisci carrello e chiudi modali
            clearCart();
            setShowPayment(false);
            
            // Naviga al tracking
            navigate(`/order/${order.id}`);
            
          } catch (error) {
            console.error('Error creating order:', error);
            // Mostra dialog errore - il carrello rimane intatto
            setOrderError(error instanceof Error ? error.message : t.common.orderError);
            setShowPayment(false);
          } finally {
            setIsProcessingOrder(false);
          }
        }}
        total={getCartTotal() + (restaurant?.deliveryFee || 0)}
        deliveryFee={restaurant?.deliveryFee || 0}
        minimumOrder={restaurant?.minimumOrder || 10}
        restaurantName={restaurant?.name || ''}
        deliveryAddress={deliveryAddress}
        userPhone={userPhone}
      />

      {/* Product Customize Dialog */}
      {customizeProduct && restaurant && (
        <ProductCustomizeDialog
          product={customizeProduct}
          onClose={() => setCustomizeProduct(null)}
          onAddToCart={(customization) => {
            addToCartGlobal(
              { 
                id: customizeProduct.id, 
                name: customizeProduct.name, 
                price: customizeProduct.price, 
                image: customizeProduct.image,
                customization,
              },
              restaurant.id,
              restaurant.name
            );
          }}
        />
      )}

      {/* Order Error Dialog */}
      {orderError && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-red-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">
              {t.common.orderFailed || 'Order Failed'}
            </h3>
            <p className="text-gray-600 mb-6">
              {t.common.orderFailedMessage || 'Your order could not be completed. Your cart has been preserved.'}
            </p>
            <p className="text-xs text-gray-400 mb-4 break-all">
              {orderError}
            </p>
            <button
              onClick={() => {
                setOrderError(null);
                setShowCart(true);
              }}
              className="w-full py-3 bg-orange-600 text-white rounded-xl font-bold hover:bg-orange-700 transition-colors"
            >
              {t.common.backToCart || 'Back to Cart'}
            </button>
          </div>
        </div>
      )}

      {/* Inactive Restaurant Dialog */}
      {showInactiveDialog && (
        <div 
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4"
          onClick={() => setShowInactiveDialog(false)}
        >
          <div 
            className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-red-500" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">
              {(t.serviceProviderDashboard as any)?.activityUnavailable || 'Activity Unavailable'}
            </h3>
            <p className="text-gray-600 mb-6">
              {(t.serviceProviderDashboard as any)?.activityUnavailableMessage || 'This activity is not currently available'}
            </p>
            {cart.length > 0 ? (
              <div className="flex gap-3">
                <button
                  onClick={() => setShowInactiveDialog(false)}
                  className="flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-colors"
                >
                  {t.common.cancel}
                </button>
                <button
                  onClick={() => {
                    clearCartGlobal();
                    setShowInactiveDialog(false);
                    setShowCart(false);
                  }}
                  className="flex-1 px-4 py-3 bg-red-600 text-white rounded-xl font-medium hover:bg-red-700 transition-colors"
                >
                  {t.common.empty || 'Clear Cart'}
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowInactiveDialog(false)}
                className="w-full px-4 py-3 bg-orange-600 text-white rounded-xl font-medium hover:bg-orange-700 transition-colors"
              >
                {(t.serviceProviderDashboard as any)?.ok || 'OK'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
