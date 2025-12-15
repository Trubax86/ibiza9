import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Package, Clock, CheckCircle, XCircle, MapPin, ChefHat, Bike, User, Euro, Ban, Truck, CheckCircle2, AlertCircle } from 'lucide-react';
import UserHeader from '../components/UserHeader';
import CancelOrderDialog from '../components/CancelOrderDialog';
import { getApp } from 'firebase/app';
import { getFirestore, collection, query, where, orderBy, onSnapshot, doc, getDoc, updateDoc, Timestamp, getDocs } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { useLanguage } from '../i18n/LanguageContext';

interface Order {
  id: string;
  customerName: string;
  customerPhone?: string;
  items: { name: string; quantity: number; price: number }[];
  total: number;
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'picked_up' | 'delivering' | 'delivered' | 'cancelled';
  createdAt: Date;
  deliveryAddress: string;
  riderName?: string;
  riderId?: string;
  earnings?: number;
  selfDelivery?: boolean;
  riderRequested?: boolean;
}

export default function OrdersReceived() {
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const [orders, setOrders] = useState<Order[]>([]);
  const [, setLoading] = useState(true);
  const [restaurantName, setRestaurantName] = useState('');
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [orderToCancel, setOrderToCancel] = useState<Order | null>(null);
  const [restaurantSelfDelivery, setRestaurantSelfDelivery] = useState(false);
  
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
        
        // Ottieni dati ristorante
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        const userData = userDoc.data();
        setRestaurantName(userData?.restaurantName || userData?.businessName || t.common.yourBusiness);
        
        console.log('🍽️ [OrdersReceived] User data:', {
          uid: user.uid,
          email: user.email,
          restaurantName: userData?.restaurantName,
          businessName: userData?.businessName,
          role: userData?.role
        });
        
        // Trova il ristorante associato a questo utente
        console.log('🔍 [OrdersReceived] Searching for restaurant owned by user:', user.uid);
        const restaurantsQuery = query(
          collection(db, 'restaurants'),
          where('ownerId', '==', user.uid)
        );
        const restaurantsSnapshot = await getDocs(restaurantsQuery);
        
        if (restaurantsSnapshot.empty) {
          console.error('❌ [OrdersReceived] No restaurant found for user:', user.uid);
          setLoading(false);
          return;
        }
        
        const restaurantId = restaurantsSnapshot.docs[0].id;
        const restaurantData = restaurantsSnapshot.docs[0].data();
        console.log('✅ [OrdersReceived] Restaurant found:', restaurantId);
        
        // Carica flag selfDelivery
        setRestaurantSelfDelivery(restaurantData.selfDelivery || false);
        console.log('🚚 [OrdersReceived] Restaurant selfDelivery:', restaurantData.selfDelivery || false);
        
        // Sottoscrivi agli ordini del ristorante
        console.log('🍽️ [OrdersReceived] Querying orders with restaurantId:', restaurantId);
        const ordersQuery = query(
          collection(db, 'orders'),
          where('restaurantId', '==', restaurantId),
          orderBy('createdAt', 'desc')
        );
        
        const unsubscribe = onSnapshot(ordersQuery, (snapshot) => {
          console.log('🍽️ [OrdersReceived] Orders snapshot received:', snapshot.docs.length, 'orders');
          
          const ordersData: Order[] = snapshot.docs.map(doc => {
            const data = doc.data();
            // Calcola guadagno ristorante (85% del subtotale prodotti)
            const subtotal = data.items?.reduce((sum: number, item: any) => sum + (item.price * item.quantity), 0) || 0;
            const earnings = subtotal * 0.85;
            
            console.log('🍽️ [OrdersReceived] Order loaded:', {
              id: doc.id.slice(-6).toUpperCase(),
              status: data.status,
              riderName: data.riderName,
              takenByManager: data.takenByManager,
              customerName: data.userName || data.customerName
            });
            
            return {
              id: doc.id,
              customerName: data.userName || data.customerName || 'Cliente',
              customerPhone: data.userPhone || data.customerPhone || '',
              items: data.items || [],
              total: data.total || 0,
              status: data.status || 'pending',
              createdAt: data.createdAt?.toDate() || new Date(),
              deliveryAddress: data.deliveryAddress || '',
              riderName: data.riderName,
              riderId: data.riderId,
              earnings,
              selfDelivery: data.selfDelivery,
              riderRequested: data.riderRequested,
            };
          });
          
          console.log('✅ [OrdersReceived] Total orders loaded:', ordersData.length);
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
      pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: Clock, label: t.common.statusNewOrder },
      confirmed: { bg: 'bg-blue-100', text: 'text-blue-800', icon: CheckCircle, label: t.common.statusConfirmed },
      preparing: { bg: 'bg-orange-100', text: 'text-orange-800', icon: ChefHat, label: t.common.statusPreparing },
      ready: { bg: 'bg-cyan-100', text: 'text-cyan-800', icon: Package, label: t.common.statusReady },
      picked_up: { bg: 'bg-indigo-100', text: 'text-indigo-800', icon: Bike, label: t.common.statusPickedUp },
      delivering: { bg: 'bg-purple-100', text: 'text-purple-800', icon: MapPin, label: t.common.statusDelivering },
      delivered: { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircle, label: t.common.statusDelivered },
      cancelled: { bg: 'bg-red-100', text: 'text-red-800', icon: XCircle, label: t.common.statusCancelled },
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

  const handleCancelOrder = async (reason: string) => {
    if (!orderToCancel) return;

    try {
      const app = getApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      const user = auth.currentUser;

      if (!user) return;

      await updateDoc(doc(db, 'orders', orderToCancel.id), {
        status: 'cancelled',
        cancellationReason: reason,
        cancelledBy: 'restaurant',
        cancelledAt: Timestamp.now(),
      });

      console.log('✅ Order cancelled:', orderToCancel.id, 'Reason:', reason);
    } catch (error) {
      console.error('❌ Error cancelling order:', error);
      showFeedback('error', 'Errore', 'Errore durante l\'annullamento dell\'ordine');
    }
  };

  const activeOrders = orders.filter(o => ['pending', 'confirmed', 'preparing', 'ready', 'picked_up', 'delivering'].includes(o.status));
  const pastOrders = orders.filter(o => ['delivered', 'cancelled'].includes(o.status));
  
  const totalEarnings = orders.filter(o => o.status === 'delivered').reduce((sum, o) => sum + (o.earnings || 0), 0);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <button
                onClick={() => navigate('/restaurant')}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </button>
              <img src="/icon.png" alt="Ibiza" className="w-10 h-10" />
              <div>
                <h1 className="text-2xl font-bold text-orange-600">Ibiza</h1>
                <p className="text-xs text-gray-500">{t.common.orderHistory} - {restaurantName}</p>
              </div>
            </div>
            <UserHeader forceLightTheme={true} />
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center">
                <Package className="w-6 h-6 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">{t.common.totalOrders}</p>
                <p className="text-2xl font-bold text-gray-900">{orders.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">{t.common.delivered}</p>
                <p className="text-2xl font-bold text-gray-900">{orders.filter(o => o.status === 'delivered').length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center">
                <Euro className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">{t.common.totalEarnings} (85%)</p>
                <p className="text-2xl font-bold text-emerald-600">€{totalEarnings.toFixed(2)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Active Orders */}
        {activeOrders.length > 0 && (
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">🔥 {t.common.activeOrders}</h2>
            <div className="space-y-4">
              {activeOrders.map(order => (
                <div key={order.id} className="bg-white rounded-lg shadow-sm p-6 border-l-4 border-orange-500">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-4">
                      <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
                        <User className="w-6 h-6 text-gray-600" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-lg">{order.customerName}</h3>
                          <span className="text-xs bg-gray-200 text-gray-700 px-2 py-0.5 rounded font-mono">
                            #{order.id.slice(-6).toUpperCase()}
                          </span>
                        </div>
                        {order.customerPhone && (
                          <p className="text-sm text-gray-600">📞 {order.customerPhone}</p>
                        )}
                        <p className="text-sm text-gray-500">
                          {order.createdAt.toLocaleDateString(language === 'it' ? 'it-IT' : language === 'es' ? 'es-ES' : 'en-US', {
                            day: 'numeric',
                            month: 'long',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        {order.riderName && (
                          <p className="text-xs text-blue-600">🚴 {t.common.rider}: {order.riderName}</p>
                        )}
                      </div>
                    </div>
                    {getStatusBadge(order.status)}
                  </div>

                  <div className="space-y-2 mb-4 bg-gray-50 p-3 rounded-lg">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between text-sm">
                        <span className="text-gray-700">
                          {item.quantity}x {item.name}
                        </span>
                        <span className="font-medium">€{(item.price * item.quantity).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-gray-200 pt-4">
                    <div className="flex justify-between items-center mb-3">
                      <div className="flex items-center text-sm text-gray-600">
                        <MapPin className="w-4 h-4 mr-1" />
                        {order.deliveryAddress}
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-600">{t.common.yourEarning}</p>
                        <p className="text-xl font-bold text-emerald-600">€{order.earnings?.toFixed(2)}</p>
                      </div>
                    </div>
                    {/* Info consegna */}
                    {order.status === 'pending' && (
                      <div className="mb-3">
                        {order.riderId ? (
                          <p className="text-sm text-blue-600 flex items-center gap-1">
                            <Bike className="w-4 h-4" />
                            Rider: {order.riderName || 'Assegnato'}
                          </p>
                        ) : restaurantSelfDelivery ? (
                          <p className="text-sm text-amber-600 flex items-center gap-1">
                            <Truck className="w-4 h-4" />
                            Consegna autonoma attiva
                          </p>
                        ) : (
                          <p className="text-sm text-gray-500 flex items-center gap-1">
                            ⏳ In attesa che un rider prenda l'ordine...
                          </p>
                        )}
                      </div>
                    )}
                    
                    {/* Action Buttons */}
                    <div className="flex flex-wrap gap-2 mt-3">
                      {/* Accept Order - for pending orders */}
                      {order.status === 'pending' && (
                        <>
                          {/* Può accettare solo se ha rider O selfDelivery */}
                          {(order.riderId || restaurantSelfDelivery) ? (
                            <button
                              onClick={async () => {
                                try {
                                  const app = getApp();
                                  const db = getFirestore(app);
                                  await updateDoc(doc(db, 'orders', order.id), { 
                                    status: 'confirmed',
                                    confirmedAt: Timestamp.now(),
                                    selfDelivery: restaurantSelfDelivery && !order.riderId,
                                  });
                                  console.log('✅ Order confirmed:', order.id);
                                } catch (error) {
                                  console.error('Error confirming order:', error);
                                }
                              }}
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
                            >
                              <CheckCircle className="w-4 h-4" />
                              Accetta
                            </button>
                          ) : (
                            <div className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-amber-50 text-amber-700 rounded-lg font-medium border border-amber-200">
                              ⏳ Attendi che un rider prenda l'ordine
                            </div>
                          )}
                          
                          {/* Pulsante Richiedi Rider per selfDelivery */}
                          {restaurantSelfDelivery && !order.riderId && (
                            <button
                              onClick={async () => {
                                try {
                                  const { createRiderOfferForExistingOrder } = await import('../services/orderService');
                                  await createRiderOfferForExistingOrder(order.id);
                                  showFeedback('success', 'Richiesta Inviata!', 'Riceverai una notifica quando un rider accetta la consegna.');
                                } catch (error) {
                                  console.error('Error requesting rider:', error);
                                  showFeedback('error', 'Errore', 'Errore nella richiesta rider');
                                }
                              }}
                              className="flex items-center justify-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-lg font-medium hover:bg-amber-600 transition-colors"
                            >
                              <Bike className="w-4 h-4" />
                              Richiedi Rider
                            </button>
                          )}
                        </>
                      )}
                      
                      {/* Start Preparing - for confirmed orders */}
                      {order.status === 'confirmed' && (
                        <button
                          onClick={async () => {
                            try {
                              const app = getApp();
                              const db = getFirestore(app);
                              await updateDoc(doc(db, 'orders', order.id), { 
                                status: 'preparing',
                                preparingAt: Timestamp.now()
                              });
                              console.log('✅ Order preparing:', order.id);
                            } catch (error) {
                              console.error('Error updating order:', error);
                            }
                          }}
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg font-medium hover:bg-orange-700 transition-colors"
                        >
                          <ChefHat className="w-4 h-4" />
                          In Preparazione
                        </button>
                      )}
                      
                      {/* Ready for Pickup - for preparing orders */}
                      {order.status === 'preparing' && (
                        <button
                          onClick={async () => {
                            try {
                              const app = getApp();
                              const db = getFirestore(app);
                              await updateDoc(doc(db, 'orders', order.id), { 
                                status: 'ready',
                                readyAt: Timestamp.now()
                              });
                              console.log('✅ Order ready for pickup:', order.id);
                            } catch (error) {
                              console.error('Error updating order:', error);
                            }
                          }}
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors"
                        >
                          <Package className="w-4 h-4" />
                          Pronto per Ritiro
                        </button>
                      )}
                      
                      {/* Picked Up - for ready orders (solo se c'è un rider) */}
                      {order.status === 'ready' && order.riderId && (
                        <button
                          onClick={async () => {
                            try {
                              const app = getApp();
                              const db = getFirestore(app);
                              await updateDoc(doc(db, 'orders', order.id), { 
                                status: 'picked_up',
                                pickedUpAt: Timestamp.now()
                              });
                              console.log('✅ Order picked up:', order.id);
                            } catch (error) {
                              console.error('Error updating order:', error);
                            }
                          }}
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 transition-colors"
                        >
                          <Bike className="w-4 h-4" />
                          Ritirato dal Rider
                        </button>
                      )}
                      
                      {/* Per selfDelivery: Pulsante "Partito per la consegna" quando ready */}
                      {order.status === 'ready' && restaurantSelfDelivery && !order.riderId && (
                        <button
                          onClick={async () => {
                            try {
                              const app = getApp();
                              const db = getFirestore(app);
                              await updateDoc(doc(db, 'orders', order.id), { 
                                status: 'delivering',
                                pickedUpAt: Timestamp.now(),
                                deliveringAt: Timestamp.now(),
                              });
                              console.log('✅ Order delivering:', order.id);
                            } catch (error) {
                              console.error('Error updating order:', error);
                            }
                          }}
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
                        >
                          <Truck className="w-4 h-4" />
                          🚗 Partito per la consegna
                        </button>
                      )}
                      
                      {/* Per selfDelivery: Sezione "In consegna" con mappa e pulsante consegnato */}
                      {order.status === 'delivering' && restaurantSelfDelivery && !order.riderId && (
                        <div className="w-full space-y-3">
                          <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
                            <p className="text-sm text-blue-700 font-medium flex items-center gap-2 mb-2">
                              <Truck className="w-4 h-4" />
                              🚗 In consegna...
                            </p>
                            <p className="text-xs text-blue-600 mb-2">
                              📍 {order.deliveryAddress}
                            </p>
                            {order.customerPhone && (
                              <a 
                                href={`tel:${order.customerPhone}`}
                                className="text-sm text-blue-600 underline flex items-center gap-1 mb-2"
                              >
                                📞 Chiama: {order.customerPhone}
                              </a>
                            )}
                            <button
                              onClick={() => {
                                const address = encodeURIComponent(order.deliveryAddress || '');
                                window.open(`https://www.google.com/maps/dir/?api=1&destination=${address}`, '_blank');
                              }}
                              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
                            >
                              🗺️ Apri Navigatore
                            </button>
                          </div>
                          <button
                            onClick={async () => {
                              try {
                                const app = getApp();
                                const db = getFirestore(app);
                                await updateDoc(doc(db, 'orders', order.id), { 
                                  status: 'delivered',
                                  deliveredAt: Timestamp.now(),
                                });
                                console.log('✅ Order delivered:', order.id);
                                showFeedback('success', 'Ordine Consegnato! 🎉', 'L\'ordine è stato consegnato con successo.');
                              } catch (error) {
                                console.error('Error updating order:', error);
                                showFeedback('error', 'Errore', 'Errore durante l\'aggiornamento dell\'ordine');
                              }
                            }}
                            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors"
                          >
                            <CheckCircle className="w-5 h-5" />
                            ✅ Consegnato
                          </button>
                        </div>
                      )}
                      
                      {/* Cancel Button - always visible for active orders */}
                      <button
                        onClick={() => {
                          setOrderToCancel(order);
                          setShowCancelDialog(true);
                        }}
                        className="flex items-center justify-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded-lg font-medium hover:bg-red-100 transition-colors"
                      >
                        <Ban className="w-4 h-4" />
                        Annulla
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Past Orders */}
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">📋 {t.common.receivedOrdersHistory}</h2>
          {pastOrders.length > 0 ? (
            <div className="space-y-4">
              {pastOrders.map(order => (
                <div key={order.id} className="bg-white rounded-lg shadow-sm p-6 opacity-75 hover:opacity-100 transition-opacity">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-4">
                      <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
                        <User className="w-6 h-6 text-gray-400" />
                      </div>
                      <div>
                        <h3 className="font-bold text-lg">{order.customerName}</h3>
                        {order.customerPhone && (
                          <p className="text-sm text-gray-500">📞 {order.customerPhone}</p>
                        )}
                        <p className="text-sm text-gray-500">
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
                        <span className="text-gray-700">
                          {item.quantity}x {item.name}
                        </span>
                        <span className="font-medium">€{(item.price * item.quantity).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-gray-200 pt-4 flex justify-between items-center">
                    <div className="text-sm text-gray-500">
                      {t.common.order} #{order.id.slice(-6).toUpperCase()}
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-600">{t.common.earned}</p>
                      <p className="text-xl font-bold text-gray-900">€{order.earnings?.toFixed(2)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-lg shadow-sm p-12 text-center">
              <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-lg">{t.common.noOrdersReceived}</p>
              <p className="text-gray-400 text-sm mt-2">{t.common.ordersWillAppearHere}</p>
            </div>
          )}
        </div>
      </div>

      {/* Cancel Order Dialog */}
      <CancelOrderDialog
        isOpen={showCancelDialog}
        onClose={() => {
          setShowCancelDialog(false);
          setOrderToCancel(null);
        }}
        onConfirm={handleCancelOrder}
        orderNumber={orderToCancel?.id.slice(-6).toUpperCase() || ''}
      />
      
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
    </div>
  );
}
