import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Package, Clock, CheckCircle, XCircle, MapPin, ChefHat, Bike, Star, Trash2, RefreshCw } from 'lucide-react';
import UserHeader from '../components/UserHeader';
import BrandLogo from '../components/BrandLogo';
import UserNotificationsFAB from '../components/UserNotificationsFAB';
import RatingDialog from '../components/RatingDialog';
import { getApp } from 'firebase/app';
import { getFirestore, collection, query, where, orderBy, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { useLanguage } from '../i18n/LanguageContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';

interface Order {
  id: string;
  restaurantId: string;
  restaurantName: string;
  restaurantImage?: string;
  items: { name: string; quantity: number; price: number }[];
  total: number;
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'picked_up' | 'delivering' | 'delivered' | 'cancelled' | 'expired';
  createdAt: Date;
  deliveryAddress: string;
  riderName?: string;
  riderId?: string;
  riderPhoto?: string;
  rated?: boolean;
  paymentMethod?: string;
  riderOfferExpiresAt?: Date;
}

export default function OrdersPage() {
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const { isDark } = useTheme();
  const { addItem: addToCart } = useCart();
  const [orders, setOrders] = useState<Order[]>([]);
  const [, setLoading] = useState(true);
  const [ratingOrder, setRatingOrder] = useState<Order | null>(null);
  const [deleteConfirmOrder, setDeleteConfirmOrder] = useState<string | null>(null);
  const [cancelConfirmOrder, setCancelConfirmOrder] = useState<string | null>(null);
  
  // Handle reorder
  const handleReorder = (order: Order) => {
    // Add all items from the order to cart
    order.items.forEach(item => {
      addToCart(
        {
          id: item.name, // Use name as id for simplicity
          name: item.name,
          price: item.price,
        },
        order.restaurantId,
        order.restaurantName
      );
    });
    // Navigate to restaurant menu
    navigate(`/restaurant/${order.restaurantId}?openCart=true`);
  };
  
  // Handle cancel order
  const handleCancelOrder = async () => {
    if (!cancelConfirmOrder) return;
    
    try {
      const app = getApp();
      const db = getFirestore(app);
      const { updateDoc } = await import('firebase/firestore');
      
      await updateDoc(doc(db, 'orders', cancelConfirmOrder), {
        status: 'cancelled'
      });
      
      console.log('Order cancelled successfully');
      setCancelConfirmOrder(null);
    } catch (error) {
      console.error('Error cancelling order:', error);
      setCancelConfirmOrder(null);
    }
  };
  
  // Handle hide order (soft delete - l'ordine resta per fatturazione ma non è visibile all'utente)
  const handleDeleteOrder = async () => {
    if (!deleteConfirmOrder) return;
    
    try {
      const app = getApp();
      const db = getFirestore(app);
      // Soft delete: nascondi l'ordine all'utente invece di eliminarlo
      // L'ordine resta visibile a SuperUser, Zone Manager e Rider per fatturazione
      await updateDoc(doc(db, 'orders', deleteConfirmOrder), {
        hiddenFromUser: true,
        hiddenAt: new Date()
      });
      setDeleteConfirmOrder(null);
    } catch (error) {
      console.error('Error hiding order:', error);
      setDeleteConfirmOrder(null);
    }
  };

  useEffect(() => {
    const loadOrders = async () => {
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
        const user = auth.currentUser;
        
        if (!user) {
          setLoading(false);
          return;
        }
        
        const db = getFirestore(app);
        
        // Sottoscrivi agli ordini dell'utente
        const ordersQuery = query(
          collection(db, 'orders'),
          where('userId', '==', user.uid),
          orderBy('createdAt', 'desc')
        );
        
        const unsubscribe = onSnapshot(ordersQuery, async (snapshot) => {
          const ordersData: Order[] = snapshot.docs
            // Filtra ordini nascosti dall'utente (soft deleted)
            .filter(doc => !doc.data().hiddenFromUser)
            .map(doc => {
              const data = doc.data();
              return {
                id: doc.id,
                restaurantId: data.restaurantId || '',
                restaurantName: data.restaurantName || 'Ristorante',
                restaurantImage: data.restaurantImage,
                items: data.items || [],
                total: data.total || 0,
                status: data.status || 'pending',
                createdAt: data.createdAt?.toDate() || new Date(),
                deliveryAddress: data.deliveryAddress || '',
                riderName: data.riderName,
                riderId: data.riderId,
                riderPhoto: data.riderPhoto,
                rated: data.rated || false,
                paymentMethod: data.paymentMethod,
                riderOfferExpiresAt: data.riderOfferExpiresAt?.toDate(),
              };
            });
          
          // Check for expired orders and update them
          const now = new Date();
          const { updateDoc } = await import('firebase/firestore');
          
          for (const order of ordersData) {
            // If order is pending and has expired (no rider accepted after 15 minutes)
            if (order.status === 'pending' && order.riderOfferExpiresAt && order.riderOfferExpiresAt < now) {
              try {
                await updateDoc(doc(db, 'orders', order.id), {
                  status: 'expired'
                });
                console.log(`Order ${order.id} marked as expired`);
              } catch (error) {
                console.error('Error updating expired order:', error);
              }
            }
          }
          
          setOrders(ordersData);
          setLoading(false);
        });
        
        return () => unsubscribe();
      } catch (error) {
        console.error('Error loading orders:', error);
        setLoading(false);
      }
    };
    
    loadOrders();
  }, []);

  const getStatusBadge = (status: Order['status']) => {
    const badges: Record<string, { bg: string; text: string; icon: any; label: string }> = {
      pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: Clock, label: t.common.statusWaitingRider },
      confirmed: { bg: 'bg-blue-100', text: 'text-blue-800', icon: CheckCircle, label: t.common.statusConfirmed },
      preparing: { bg: 'bg-orange-100', text: 'text-orange-800', icon: ChefHat, label: t.common.statusPreparing },
      ready: { bg: 'bg-cyan-100', text: 'text-cyan-800', icon: Package, label: t.common.statusReady },
      picked_up: { bg: 'bg-indigo-100', text: 'text-indigo-800', icon: Bike, label: t.common.statusPickedUp },
      delivering: { bg: 'bg-purple-100', text: 'text-purple-800', icon: MapPin, label: t.common.statusDelivering },
      delivered: { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircle, label: t.common.statusDelivered },
      cancelled: { bg: 'bg-red-100', text: 'text-red-800', icon: XCircle, label: t.common.statusCancelled },
      expired: { bg: 'bg-gray-100', text: 'text-gray-800', icon: Clock, label: t.common.statusExpired || 'Expired' },
    };

    const badge = badges[status];
    const Icon = badge.icon;

    return (
      <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${badge.bg} ${badge.text}`}>
        <Icon className="w-3 h-3" />
        {badge.label}
      </span>
    );
  };

  const activeOrders = orders.filter(o => ['pending', 'confirmed', 'preparing', 'ready', 'picked_up', 'delivering'].includes(o.status));
  const pastOrders = orders.filter(o => ['delivered', 'cancelled', 'expired'].includes(o.status));

  return (
    <div className={`min-h-screen transition-colors ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
      {/* Header */}
      <header className={`sticky top-0 z-10 transition-colors backdrop-blur-md ${isDark ? 'bg-gray-900/80 border-b border-amber-500/20' : 'bg-white/80 border-b border-gray-200'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <button
                onClick={() => navigate('/app')}
                className={`p-2 rounded-full transition-colors ${isDark ? 'hover:bg-gray-700 text-gray-300' : 'hover:bg-gray-100 text-gray-600'}`}
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <BrandLogo size="lg" subtitle={t.common.yourOrders} />
            </div>
            <UserHeader />
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Active Orders */}
        {activeOrders.length > 0 && (
          <div className="mb-8">
            <h2 className={`text-2xl font-bold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>📦 {t.common.activeOrdersTitle}</h2>
            <div className="space-y-4">
              {activeOrders.map(order => (
                <div 
                  key={order.id} 
                  className={`rounded-lg shadow-sm p-6 hover:shadow-md transition-shadow cursor-pointer ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}
                  onClick={() => navigate(`/order/${order.id}`)}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-4">
                      <div className={`w-16 h-16 rounded-lg flex items-center justify-center ${isDark ? 'bg-amber-500/20' : 'bg-orange-100'}`}>
                        <span className="text-2xl">🍽️</span>
                      </div>
                      <div>
                        <h3 className={`font-bold text-lg ${isDark ? 'text-white' : ''}`}>{order.restaurantName}</h3>
                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                          {order.createdAt.toLocaleDateString(language === 'it' ? 'it-IT' : language === 'es' ? 'es-ES' : 'en-US', {
                            day: 'numeric',
                            month: 'long',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        {order.riderName && (
                          <p className={`text-xs ${isDark ? 'text-amber-400' : 'text-orange-600'}`}>🚴 {order.riderName}</p>
                        )}
                      </div>
                    </div>
                    {getStatusBadge(order.status)}
                  </div>

                  <div className="space-y-2 mb-4">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between text-sm">
                        <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                          {item.quantity}x {item.name}
                        </span>
                        <span className={`font-medium ${isDark ? 'text-white' : ''}`}>€{(item.price * item.quantity).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>

                  <div className={`border-t pt-4 ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
                    <div className="flex justify-between items-center mb-3">
                      <div className={`flex items-center text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                        <MapPin className={`w-4 h-4 mr-1 ${isDark ? 'text-amber-400' : ''}`} />
                        {order.deliveryAddress}
                      </div>
                      <div className="text-right">
                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{t.common.total}</p>
                        <p className={`text-xl font-bold ${isDark ? 'text-amber-400' : 'text-primary'}`}>€{order.total.toFixed(2)}</p>
                      </div>
                    </div>
                    
                    {/* Cancel button - only for pending orders with cash payment */}
                    {order.status === 'pending' && order.paymentMethod === 'cash' && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setCancelConfirmOrder(order.id);
                        }}
                        className={`w-full py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors ${isDark ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30' : 'bg-red-50 text-red-600 hover:bg-red-100'}`}
                      >
                        <XCircle className="w-4 h-4" />
                        {t.common.cancelOrder || 'Cancel Order'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Past Orders */}
        <div>
          <h2 className={`text-2xl font-bold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>📋 {t.common.orderHistoryTitle}</h2>
          {pastOrders.length > 0 ? (
            <div className="space-y-4">
              {pastOrders.map(order => (
                <div key={order.id} className={`rounded-lg shadow-sm p-6 opacity-75 hover:opacity-100 transition-opacity ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}>
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-4">
                      <div className={`w-16 h-16 rounded-lg flex items-center justify-center ${isDark ? 'bg-gray-700' : 'bg-gray-100'}`}>
                        <span className="text-2xl">🍽️</span>
                      </div>
                      <div>
                        <h3 className={`font-bold text-lg ${isDark ? 'text-white' : ''}`}>{order.restaurantName}</h3>
                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                          {order.createdAt.toLocaleDateString(language === 'it' ? 'it-IT' : language === 'es' ? 'es-ES' : 'en-US', {
                            day: 'numeric',
                            month: 'long',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>
                    {getStatusBadge(order.status)}
                  </div>

                  <div className="space-y-2 mb-4">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between text-sm">
                        <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                          {item.quantity}x {item.name}
                        </span>
                        <span className={`font-medium ${isDark ? 'text-white' : ''}`}>€{(item.price * item.quantity).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>

                  <div className={`border-t pt-4 flex justify-between items-center ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => handleReorder(order)}
                        className={`flex items-center gap-1 text-sm font-medium transition-colors ${isDark ? 'text-amber-400 hover:text-amber-300' : 'text-orange-600 hover:text-orange-700'}`}
                      >
                        <RefreshCw className="w-4 h-4" />
                        {t.common.reorder}
                      </button>
                      {(order.status === 'cancelled' || order.status === 'delivered' || order.status === 'expired') && (
                        <button
                          onClick={() => setDeleteConfirmOrder(order.id)}
                          className="flex items-center gap-1 text-red-500 hover:text-red-400 text-sm font-medium transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                          {t.common.delete}
                        </button>
                      )}
                      {order.status === 'delivered' && !order.rated && (
                        <button 
                          onClick={() => setRatingOrder(order)}
                          className={`flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium transition-colors ${isDark ? 'bg-yellow-500/20 text-yellow-400 hover:bg-yellow-500/30' : 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'}`}
                        >
                          <Star className="w-4 h-4" />
                          {t.common.rate}
                        </button>
                      )}
                      {order.rated && (
                        <span className={`flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium ${isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700'}`}>
                          <CheckCircle className="w-4 h-4" />
                          {t.common.rated}
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{t.common.total}</p>
                      <p className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>€{order.total.toFixed(2)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className={`rounded-lg shadow-sm p-12 text-center ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}>
              <Package className={`w-16 h-16 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
              <p className={`text-lg ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t.common.noPastOrders}</p>
              <p className={`text-sm mt-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{t.common.pastOrdersWillAppear}</p>
            </div>
          )}
        </div>
      </div>

      {/* Rating Dialog */}
      {ratingOrder && (
        <RatingDialog
          isOpen={!!ratingOrder}
          onClose={() => setRatingOrder(null)}
          orderId={ratingOrder.id}
          restaurantId={ratingOrder.restaurantId}
          restaurantName={ratingOrder.restaurantName}
          riderId={ratingOrder.riderId}
          riderName={ratingOrder.riderName}
          riderPhoto={ratingOrder.riderPhoto}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {deleteConfirmOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className={`rounded-2xl max-w-md w-full p-6 ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}>
            <div className="flex items-center gap-3 mb-4">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center ${isDark ? 'bg-red-500/20' : 'bg-red-100'}`}>
                <Trash2 className={`w-6 h-6 ${isDark ? 'text-red-400' : 'text-red-600'}`} />
              </div>
              <div>
                <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.common.delete}</h3>
                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t.common.confirmDelete}</p>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setDeleteConfirmOrder(null)}
                className={`flex-1 py-3 rounded-xl font-medium transition-colors ${isDark ? 'border border-gray-600 text-gray-300 hover:bg-gray-700' : 'border border-gray-300 text-gray-700 hover:bg-gray-50'}`}
              >
                {t.common.cancel}
              </button>
              <button
                onClick={handleDeleteOrder}
                className="flex-1 py-3 bg-red-600 text-white rounded-xl font-medium hover:bg-red-700 transition-colors"
              >
                {t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Order Confirmation Dialog */}
      {cancelConfirmOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className={`rounded-2xl max-w-md w-full p-6 ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}>
            <div className="flex items-center gap-3 mb-4">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center ${isDark ? 'bg-amber-500/20' : 'bg-orange-100'}`}>
                <XCircle className={`w-6 h-6 ${isDark ? 'text-amber-400' : 'text-orange-600'}`} />
              </div>
              <div>
                <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.common.cancelOrder}</h3>
                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{t.common.confirmCancelOrder}</p>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setCancelConfirmOrder(null)}
                className={`flex-1 py-3 rounded-xl font-medium transition-colors ${isDark ? 'border border-gray-600 text-gray-300 hover:bg-gray-700' : 'border border-gray-300 text-gray-700 hover:bg-gray-50'}`}
              >
                {t.common.no}
              </button>
              <button
                onClick={handleCancelOrder}
                className={`flex-1 py-3 rounded-xl font-medium transition-colors ${isDark ? 'bg-amber-500 text-gray-900 hover:bg-amber-400' : 'bg-orange-600 text-white hover:bg-orange-700'}`}
              >
                {t.common.yes}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notifications FAB */}
      <UserNotificationsFAB />
    </div>
  );
}
