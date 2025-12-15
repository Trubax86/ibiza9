import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Package, Clock, CheckCircle, XCircle, MapPin, ChefHat, Bike, Store, Euro, Filter, Wallet, UserPlus, RefreshCw, X, AlertTriangle, Truck } from 'lucide-react';
import UserHeader from '../components/UserHeader';
import WithdrawDialog from '../components/WithdrawDialog';
import { PaymentMethodRequiredDialog, usePaymentMethods } from '../components/PaymentMethodsPanel';
import { useLanguage } from '../i18n/LanguageContext';
import { getApp } from 'firebase/app';
import { getFirestore, collection, query, where, onSnapshot, doc, getDoc, addDoc, updateDoc, getDocs } from 'firebase/firestore';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { calculateDeliveryDistance, getRestaurantAddress } from '../services/distanceService';

interface Order {
  id: string;
  restaurantId: string;
  restaurantName: string;
  customerName: string;
  customerPhone?: string;
  items: { name: string; quantity: number; price: number }[];
  total: number;
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'picked_up' | 'delivering' | 'delivered' | 'cancelled';
  createdAt: Date;
  deliveryAddress: string;
  riderName?: string;
  riderId?: string;
  zoneManagerEarnings: number;
  distanceKm?: number;
  distanceBonus?: number;
  takenByManager?: boolean;
  managerCombinedEarnings?: number;
  selfDelivery?: boolean; // Consegna autonoma del ristorante
  riderRequested?: boolean; // Ristorante ha richiesto un rider
}

interface Rider {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  isActive: boolean;
  isAvailable?: boolean;
  currentOrderId?: string;
}

export default function OrdersZone() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [orders, setOrders] = useState<Order[]>([]);
  const [, setLoading] = useState(true);
  const [zoneName, setZoneName] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [showWithdrawDialog, setShowWithdrawDialog] = useState(false);
  const [zoneBalance, setZoneBalance] = useState(0);
  const [showPaymentRequired, setShowPaymentRequired] = useState(false);
  const { hasPaymentMethod } = usePaymentMethods();
  
  // Rider management
  const [riders, setRiders] = useState<Rider[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [, setUserZoneId] = useState('');

  useEffect(() => {
    const initAndLoad = async () => {
      try {
        // Inizializza Firebase
        let app;
        try {
          app = getApp();
        } catch {
          const { initializeFirebase } = await import('../services/firebaseAuth');
          await initializeFirebase();
          app = getApp();
        }
        
        const auth = getAuth(app);
        
        // Aspetta che l'utente sia autenticato
        const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
          if (!user) {
            setLoading(false);
            return;
          }
          
          await loadOrders(app, user);
        });
        
        return () => unsubscribeAuth();
      } catch (error) {
        console.error('Error initializing:', error);
        setLoading(false);
      }
    };
    
    initAndLoad();
  }, []);

  const loadOrders = async (app: any, user: any) => {
    try {
        
        const db = getFirestore(app);
        
        // Ottieni dati zone manager
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        const userData = userDoc.data();
        const userZone = userData?.zone || userData?.zoneName || '';
        const zoneId = userData?.zoneId || '';
        setZoneName(userZone);
        setUserZoneId(zoneId);
        
        if (!userZone) {
          setLoading(false);
          return;
        }

        // Carica riders della zona
        const ridersQuery = query(
          collection(db, 'users'),
          where('role', '==', 'rider'),
          where('zoneId', '==', zoneId || userZone)
        );
        
        const ridersSnapshot = await getDocs(ridersQuery);
        const ridersData: Rider[] = ridersSnapshot.docs.map(doc => ({
          id: doc.id,
          email: doc.data().email || '',
          firstName: doc.data().firstName,
          lastName: doc.data().lastName,
          isActive: doc.data().isActive !== false,
          isAvailable: doc.data().isAvailable !== false,
          currentOrderId: doc.data().currentOrderId,
        }));
        setRiders(ridersData);
        
        // Sottoscrivi agli ordini della zona usando zoneId
        console.log('🔵 [OrdersZone] Loading orders for zone:', { zoneId, zoneName: userZone });
        
        const ordersQuery = query(
          collection(db, 'orders'),
          where('zoneId', '==', zoneId)
        );
        
        const unsubscribe = onSnapshot(ordersQuery, (snapshot) => {
          console.log('📦 [OrdersZone] Orders snapshot received:', snapshot.docs.length, 'orders');
          
          const ordersData: Order[] = snapshot.docs.map(doc => {
            const data = doc.data();
            
            // Calcola guadagno zone manager
            // Se l'ordine è stato preso dal manager, mostra il guadagno combinato
            // Altrimenti mostra solo €0.50 (5% standard)
            let zoneManagerEarnings = 0.50; // Default: solo commissione zone manager
            
            if (data.takenByManager && data.managerCombinedEarnings) {
              // Manager ha preso l'ordine: mostra guadagno combinato (rider + zm + bonus km)
              zoneManagerEarnings = data.managerCombinedEarnings;
            }
            
            console.log('📦 [OrdersZone] Order loaded:', {
              id: doc.id,
              restaurantName: data.restaurantName,
              status: data.status,
              takenByManager: data.takenByManager,
              managerCombinedEarnings: data.managerCombinedEarnings,
              distanceKm: data.distanceKm,
              distanceBonus: data.distanceBonus
            });
            
            return {
              id: doc.id,
              restaurantId: data.restaurantId || '',
              restaurantName: data.restaurantName || 'Ristorante',
              customerName: data.userName || data.customerName || 'Cliente',
              customerPhone: data.userPhone || data.customerPhone || '',
              items: data.items || [],
              total: data.total || 0,
              status: data.status || 'pending',
              createdAt: data.createdAt?.toDate() || new Date(),
              deliveryAddress: data.deliveryAddress || '',
              riderName: data.riderName,
              riderId: data.riderId,
              zoneManagerEarnings,
              distanceKm: data.distanceKm,
              distanceBonus: data.distanceBonus,
              takenByManager: data.takenByManager,
              managerCombinedEarnings: data.managerCombinedEarnings,
              selfDelivery: data.selfDelivery,
              riderRequested: data.riderRequested,
            };
          });
          
          // Ordina per data decrescente lato client
          ordersData.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          
          console.log('✅ [OrdersZone] Total orders loaded:', ordersData.length);
          setOrders(ordersData);
          setLoading(false);
        }, (error) => {
          console.error('❌ [OrdersZone] Error loading orders:', error);
          setLoading(false);
        });
        
        return () => unsubscribe();
    } catch (error) {
      console.error('Error loading orders:', error);
      setLoading(false);
    }
  };

  // Funzioni per gestione rider
  const handleAssignRider = async (orderId: string, rider: Rider) => {
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      const riderName = rider.firstName && rider.lastName 
        ? `${rider.firstName} ${rider.lastName}` 
        : rider.email;
      
      // Aggiorna ordine con nuovo rider
      await updateDoc(doc(db, 'orders', orderId), {
        riderId: rider.id,
        riderName: riderName,
        riderAssignedAt: new Date(),
        status: 'confirmed',
      });

      // Aggiorna stato rider (occupato)
      await updateDoc(doc(db, 'users', rider.id), {
        currentOrderId: orderId,
        isAvailable: false,
      });

      setShowAssignDialog(false);
      setSelectedOrder(null);
    } catch (error) {
      console.error('Error assigning rider:', error);
    }
  };

  const handleRemoveRider = async (order: Order) => {
    if (!order.riderId) return;
    
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      // Rimuovi rider dall'ordine
      await updateDoc(doc(db, 'orders', order.id), {
        riderId: null,
        riderName: null,
        riderRemovedAt: new Date(),
        status: 'ready', // Torna a pronto per ritiro
      });

      // Libera il rider
      await updateDoc(doc(db, 'users', order.riderId), {
        currentOrderId: null,
        isAvailable: true,
      });
    } catch (error) {
      console.error('Error removing rider:', error);
    }
  };

  const handleReassignRider = (order: Order) => {
    setSelectedOrder(order);
    setShowAssignDialog(true);
  };

  // Zone Manager prende l'ordine personalmente
  const handleTakeOrder = async (order: Order) => {
    try {
      console.log('🔵 [OrdersZone] Taking order:', order.id);
      
      const app = getApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      const user = auth.currentUser;
      
      if (!user) {
        console.error('❌ [OrdersZone] No user authenticated');
        return;
      }

      // Ottieni dati zone manager
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      const userData = userDoc.data();
      const managerName = userData?.firstName && userData?.lastName 
        ? `${userData.firstName} ${userData.lastName}` 
        : userData?.email || 'Zone Manager';

      console.log('🔵 [OrdersZone] Manager name:', managerName);

      // Se c'era un rider precedente, liberalo
      if (order.riderId) {
        try {
          console.log('🔵 [OrdersZone] Releasing previous rider:', order.riderId);
          await updateDoc(doc(db, 'users', order.riderId), {
            currentOrderId: null,
            isAvailable: true,
          });
          console.log('✅ [OrdersZone] Previous rider released');
        } catch (error) {
          console.warn('⚠️ [OrdersZone] Could not release previous rider:', error);
          // Non bloccare se il rider non esiste più
        }
      }

      // Calcola guadagno combinato per zone manager che fa da rider
      // Rider: 10% + Zone Manager: 5% = 15% totale + bonus distanza
      const riderEarnings = order.total * 0.10;
      const zoneManagerEarnings = order.total * 0.05;
      
      // Calcola bonus distanza
      let distanceBonus = 0;
      let distanceKm = 0;
      
      try {
        console.log('🗺️ [OrdersZone] Calculating distance bonus...');
        const restaurantAddress = await getRestaurantAddress(order.restaurantId);
        
        if (restaurantAddress && order.deliveryAddress) {
          const distanceResult = await calculateDeliveryDistance(
            restaurantAddress,
            order.deliveryAddress
          );
          
          if (distanceResult) {
            distanceKm = distanceResult.distanceKm;
            distanceBonus = distanceResult.bonus;
            console.log('✅ [OrdersZone] Distance calculated:', {
              distanceKm,
              distanceBonus: distanceBonus.toFixed(2)
            });
          }
        }
      } catch (error) {
        console.warn('⚠️ [OrdersZone] Could not calculate distance bonus:', error);
      }
      
      const combinedEarnings = riderEarnings + zoneManagerEarnings + distanceBonus;
      
      console.log('🔵 [OrdersZone] Combined earnings for manager:', {
        riderPart: riderEarnings.toFixed(2),
        zoneManagerPart: zoneManagerEarnings.toFixed(2),
        distanceBonus: distanceBonus.toFixed(2),
        distanceKm,
        total: combinedEarnings.toFixed(2)
      });

      // Assegna ordine al zone manager
      console.log('🔵 [OrdersZone] Updating order...');
      const { Timestamp, addDoc } = await import('firebase/firestore');
      await updateDoc(doc(db, 'orders', order.id), {
        riderId: user.uid,
        riderName: `${managerName} (Manager)`,
        riderAssignedAt: Timestamp.now(),
        takenByManager: true,
        managerCombinedEarnings: combinedEarnings,
        distanceKm: distanceKm,
        distanceBonus: distanceBonus,
        status: order.status === 'pending' ? 'confirmed' : order.status,
      });
      console.log('✅ [OrdersZone] Order updated successfully');

      // Crea earning record per il manager come rider (riceve sia rider che zone manager earnings + bonus distanza)
      try {
        await addDoc(collection(db, 'earnings'), {
          orderId: order.id,
          orderTotal: order.total,
          recipientType: 'zone_manager_as_rider',
          recipientId: user.uid,
          amount: combinedEarnings,
          riderPart: riderEarnings,
          zoneManagerPart: zoneManagerEarnings,
          distanceBonus: distanceBonus,
          distanceKm: distanceKm,
          status: 'pending',
          createdAt: Timestamp.now(),
          note: `Zone Manager ha preso in carico ordine come rider (${distanceKm}km)`
        });
        console.log('✅ [OrdersZone] Combined earnings record created');
      } catch (error) {
        console.warn('⚠️ [OrdersZone] Could not create earnings record:', error);
      }

      // Aggiorna stato zone manager
      console.log('🔵 [OrdersZone] Updating manager status...');
      await updateDoc(doc(db, 'users', user.uid), {
        currentOrderId: order.id,
        isDelivering: true,
      });
      console.log('✅ [OrdersZone] Manager status updated');
      console.log('✅ [OrdersZone] Order taken successfully!');

    } catch (error) {
      console.error('❌ [OrdersZone] Error taking order:', error);
      alert('Errore durante la presa in carico dell\'ordine. Verifica i permessi.');
    }
  };

  const getStatusBadge = (status: Order['status']) => {
    const badges: Record<string, { bg: string; text: string; icon: any; label: string }> = {
      pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: Clock, label: t.zoneManager.statusPending },
      confirmed: { bg: 'bg-blue-100', text: 'text-blue-800', icon: CheckCircle, label: t.zoneManager.statusConfirmed },
      preparing: { bg: 'bg-orange-100', text: 'text-orange-800', icon: ChefHat, label: t.zoneManager.statusPreparing },
      ready: { bg: 'bg-cyan-100', text: 'text-cyan-800', icon: Package, label: t.zoneManager.statusReady },
      picked_up: { bg: 'bg-indigo-100', text: 'text-indigo-800', icon: Bike, label: t.zoneManager.statusPickedUp },
      delivering: { bg: 'bg-purple-100', text: 'text-purple-800', icon: MapPin, label: t.zoneManager.statusDelivering },
      delivered: { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircle, label: t.zoneManager.statusDelivered },
      cancelled: { bg: 'bg-red-100', text: 'text-red-800', icon: XCircle, label: t.zoneManager.statusCancelled },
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

  const filteredOrders = filterStatus === 'all' 
    ? orders 
    : filterStatus === 'active' 
      ? orders.filter(o => ['pending', 'confirmed', 'preparing', 'ready', 'picked_up', 'delivering'].includes(o.status))
      : orders.filter(o => ['delivered', 'cancelled'].includes(o.status));
  
  const totalEarnings = orders.filter(o => o.status === 'delivered').reduce((sum, o) => sum + (o.zoneManagerEarnings || 0), 0);
  const todayOrders = orders.filter(o => {
    const today = new Date();
    return o.createdAt.toDateString() === today.toDateString();
  });

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <button
                onClick={() => navigate('/zone-manager')}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </button>
              <img src="/icon.png" alt="Ibiza" className="w-10 h-10" />
              <div>
                <h1 className="text-2xl font-bold text-blue-600">{t.zoneManager.zoneOrders}</h1>
                <p className="text-xs text-gray-500">{zoneName}</p>
              </div>
            </div>
            <UserHeader forceLightTheme={true} />
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                <Package className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">{t.zoneManager.totalOrders}</p>
                <p className="text-2xl font-bold text-gray-900">{orders.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center">
                <Clock className="w-6 h-6 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">{t.zoneManager.today}</p>
                <p className="text-2xl font-bold text-gray-900">{todayOrders.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">{t.zoneManager.delivered}</p>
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
                <p className="text-sm text-gray-600">{t.zoneManager.myEarnings} (5%)</p>
                <p className="text-2xl font-bold text-emerald-600">€{totalEarnings.toFixed(2)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Withdraw Panel */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl shadow-lg p-6 mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <Wallet className="w-5 h-5 text-blue-200" />
                <h3 className="text-lg font-bold text-white">{t.zoneManager.availableBalance}</h3>
              </div>
              <div className="flex items-baseline gap-3 mb-3">
                <span className="text-3xl font-bold text-white">€{totalEarnings.toFixed(2)}</span>
                <span className="text-blue-200">/ €250 minimo</span>
              </div>
              {/* Progress Bar */}
              <div className="relative">
                <div className="h-4 bg-blue-900/50 rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${
                      totalEarnings >= 250 
                        ? 'bg-gradient-to-r from-green-400 to-green-500' 
                        : 'bg-gradient-to-r from-blue-300 to-blue-400'
                    }`}
                    style={{ width: `${Math.min((totalEarnings / 250) * 100, 100)}%` }}
                  />
                </div>
                <div className="flex justify-between mt-1">
                  <span className="text-xs text-blue-300">€0</span>
                  <span className="text-xs text-blue-300">{Math.min((totalEarnings / 250) * 100, 100).toFixed(0)}%</span>
                  <span className="text-xs text-blue-300">€250</span>
                </div>
              </div>
            </div>
            <div className="flex flex-col items-center gap-2">
              <button
                onClick={() => {
                  if (!hasPaymentMethod) {
                    setShowPaymentRequired(true);
                    return;
                  }
                  setZoneBalance(totalEarnings);
                  setShowWithdrawDialog(true);
                }}
                disabled={totalEarnings < 250}
                className={`px-8 py-4 rounded-xl font-bold text-lg transition-all ${
                  totalEarnings >= 250
                    ? 'bg-white text-blue-600 hover:bg-blue-50 shadow-lg hover:shadow-xl'
                    : 'bg-blue-800/50 text-blue-300 cursor-not-allowed'
                }`}
              >
                💰 {t.zoneManager.withdraw}
              </button>
              {totalEarnings < 250 && (
                <p className="text-xs text-blue-300">Mancano €{(250 - totalEarnings).toFixed(2)}</p>
              )}
            </div>
          </div>
        </div>

        {/* Filter */}
        <div className="flex items-center gap-4 mb-6">
          <Filter className="w-5 h-5 text-gray-500" />
          <div className="flex gap-2">
            <button
              onClick={() => setFilterStatus('all')}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                filterStatus === 'all' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {t.zoneManager.allOrdersFilter} ({orders.length})
            </button>
            <button
              onClick={() => setFilterStatus('active')}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                filterStatus === 'active' ? 'bg-orange-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {t.zoneManager.activeOrders} ({orders.filter(o => ['pending', 'confirmed', 'preparing', 'ready', 'picked_up', 'delivering'].includes(o.status)).length})
            </button>
            <button
              onClick={() => setFilterStatus('completed')}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                filterStatus === 'completed' ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {t.zoneManager.completedOrders} ({orders.filter(o => ['delivered', 'cancelled'].includes(o.status)).length})
            </button>
          </div>
        </div>

        {/* Orders List */}
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">📋 {t.zoneManager.zoneOrders} - {zoneName}</h2>
          {filteredOrders.length > 0 ? (
            <div className="space-y-4">
              {filteredOrders.map(order => (
                <div key={order.id} className="bg-white rounded-lg shadow-sm p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-4">
                      <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center">
                        <Store className="w-6 h-6 text-orange-600" />
                      </div>
                      <div>
                        <h3 className="font-bold text-lg">{order.restaurantName}</h3>
                        <p className="text-sm text-gray-600">{t.zoneManager.customer}: {order.customerName}</p>
                        {order.customerPhone && (
                          <p className="text-sm text-gray-600">📞 {order.customerPhone}</p>
                        )}
                        <p className="text-sm text-gray-500">
                          {order.createdAt.toLocaleDateString('it-IT', {
                            day: 'numeric',
                            month: 'long',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        {order.riderName && (
                          <p className="text-xs text-blue-600">🚴 {t.zoneManager.rider}: {order.riderName}</p>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      {getStatusBadge(order.status)}
                      <p className="text-xs text-gray-500 mt-2">#{order.id.slice(-6).toUpperCase()}</p>
                      
                      {/* Rider Management Buttons */}
                      {!['delivered', 'cancelled'].includes(order.status) && (
                        <div className="flex flex-wrap gap-2 mt-3 justify-end">
                          {/* Pulsante Prendo Io - solo per ordini pending/confirmed che NON sono selfDelivery (o che hanno richiesto rider) */}
                          {['pending', 'confirmed'].includes(order.status) && (!order.selfDelivery || order.riderRequested) && (
                            <button
                              onClick={() => handleTakeOrder(order)}
                              className="flex items-center gap-1 px-3 py-1.5 bg-purple-100 text-purple-700 rounded-lg text-xs font-medium hover:bg-purple-200 transition-colors"
                            >
                              <AlertTriangle className="w-3 h-3" />
                              🙋 {t.zoneManager.takeOrder}
                            </button>
                          )}
                          
                          {/* Naviga alla Destinazione - per ordini picked_up o delivering */}
                          {['picked_up', 'delivering'].includes(order.status) && order.riderId && (
                            <button
                              onClick={() => navigate(`/navigate/${order.id}`)}
                              className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-medium hover:bg-green-700 transition-colors"
                            >
                              <MapPin className="w-3 h-3" />
                              🗺️ Naviga
                            </button>
                          )}
                          
                          {/* In Consegna - per ordini picked_up */}
                          {order.status === 'picked_up' && order.riderId && (
                            <button
                              onClick={async () => {
                                try {
                                  const app = getApp();
                                  const db = getFirestore(app);
                                  const { Timestamp } = await import('firebase/firestore');
                                  await updateDoc(doc(db, 'orders', order.id), { 
                                    status: 'delivering',
                                    deliveringAt: Timestamp.now()
                                  });
                                  console.log('✅ Order delivering:', order.id);
                                } catch (error) {
                                  console.error('Error updating order:', error);
                                }
                              }}
                              className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700 transition-colors"
                            >
                              <Bike className="w-3 h-3" />
                              🚴 In Consegna
                            </button>
                          )}
                          
                          {/* Consegnato - per ordini delivering */}
                          {order.status === 'delivering' && (
                            <button
                              onClick={async () => {
                                try {
                                  const app = getApp();
                                  const db = getFirestore(app);
                                  const { Timestamp } = await import('firebase/firestore');
                                  await updateDoc(doc(db, 'orders', order.id), { 
                                    status: 'delivered',
                                    deliveredAt: Timestamp.now()
                                  });
                                  console.log('✅ Order delivered:', order.id);
                                } catch (error) {
                                  console.error('Error updating order:', error);
                                }
                              }}
                              className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-medium hover:bg-green-700 transition-colors"
                            >
                              <CheckCircle className="w-3 h-3" />
                              ✅ Consegnato
                            </button>
                          )}
                          
                          {/* Ordini selfDelivery - solo visualizzazione */}
                          {order.selfDelivery && !order.riderRequested && !order.riderId ? (
                            <div className="flex items-center gap-1 px-3 py-1.5 bg-amber-100 text-amber-700 rounded-lg text-xs font-medium">
                              <Truck className="w-3 h-3" />
                              Consegna autonoma
                            </div>
                          ) : order.selfDelivery && order.riderRequested && !order.riderId ? (
                            // Ristorante ha richiesto rider - mostra pulsante assegna
                            <button
                              onClick={() => handleReassignRider(order)}
                              className="flex items-center gap-1 px-3 py-1.5 bg-orange-100 text-orange-700 rounded-lg text-xs font-medium hover:bg-orange-200 transition-colors"
                            >
                              <AlertTriangle className="w-3 h-3" />
                              🚨 Rider Richiesto!
                            </button>
                          ) : !order.riderId && !order.selfDelivery ? (
                            // Ordine senza rider e senza selfDelivery - mostra pulsante assegna
                            <button
                              onClick={() => handleReassignRider(order)}
                              className="flex items-center gap-1 px-3 py-1.5 bg-green-100 text-green-700 rounded-lg text-xs font-medium hover:bg-green-200 transition-colors"
                            >
                              <UserPlus className="w-3 h-3" />
                              {t.zoneManager.assignRider}
                            </button>
                          ) : order.riderId ? (
                            <>
                              <button
                                onClick={() => handleReassignRider(order)}
                                className="flex items-center gap-1 px-3 py-1.5 bg-blue-100 text-blue-700 rounded-lg text-xs font-medium hover:bg-blue-200 transition-colors"
                              >
                                <RefreshCw className="w-3 h-3" />
                                {t.zoneManager.reassignRider}
                              </button>
                              <button
                                onClick={() => handleRemoveRider(order)}
                                className="flex items-center gap-1 px-3 py-1.5 bg-red-100 text-red-700 rounded-lg text-xs font-medium hover:bg-red-200 transition-colors"
                              >
                                <X className="w-3 h-3" />
                                {t.zoneManager.removeRider}
                              </button>
                            </>
                          ) : null}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 mb-4 bg-gray-50 p-3 rounded-lg">
                    {order.items.slice(0, 3).map((item, idx) => (
                      <div key={idx} className="flex justify-between text-sm">
                        <span className="text-gray-700">
                          {item.quantity}x {item.name}
                        </span>
                        <span className="font-medium">€{(item.price * item.quantity).toFixed(2)}</span>
                      </div>
                    ))}
                    {order.items.length > 3 && (
                      <p className="text-xs text-gray-500">+{order.items.length - 3} altri prodotti</p>
                    )}
                  </div>

                  <div className="border-t border-gray-200 pt-4 flex justify-between items-center">
                    <div className="flex items-center text-sm text-gray-600">
                      <MapPin className="w-4 h-4 mr-1" />
                      {order.deliveryAddress}
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-sm text-gray-600">Totale Ordine</p>
                        <p className="text-lg font-bold text-gray-900">€{order.total.toFixed(2)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-600">
                          {order.takenByManager ? 'Guadagno Totale' : 'Tuo Guadagno'}
                        </p>
                        <p className="text-lg font-bold text-emerald-600">€{order.zoneManagerEarnings?.toFixed(2)}</p>
                        {order.takenByManager && order.distanceKm && order.distanceKm > 0 && (
                          <p className="text-xs text-gray-500">
                            {order.distanceKm.toFixed(1)}km • Bonus €{order.distanceBonus?.toFixed(2) || '0.00'}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-lg shadow-sm p-12 text-center">
              <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-lg">Nessun ordine nella zona</p>
              <p className="text-gray-400 text-sm mt-2">Gli ordini della tua zona appariranno qui</p>
            </div>
          )}
        </div>
      </div>

      {/* Withdraw Dialog */}
      <WithdrawDialog
        isOpen={showWithdrawDialog}
        onClose={() => setShowWithdrawDialog(false)}
        currentBalance={zoneBalance}
        minWithdraw={250}
        userRole="zone_manager"
        onWithdraw={async (amount, method, details) => {
          const app = getApp();
          const db = getFirestore(app);
          const auth = getAuth(app);
          const user = auth.currentUser;
          
          if (user) {
            await addDoc(collection(db, 'withdrawRequests'), {
              userId: user.uid,
              userEmail: user.email,
              userRole: 'zone_manager',
              zoneName: zoneName,
              amount,
              method,
              accountDetails: details,
              status: 'pending',
              createdAt: new Date().toISOString(),
            });
          }
        }}
      />

      {/* Payment Method Required Dialog */}
      <PaymentMethodRequiredDialog
        isOpen={showPaymentRequired}
        onClose={() => setShowPaymentRequired(false)}
        onGoToSettings={() => {
          setShowPaymentRequired(false);
          navigate('/zone-manager?tab=settings');
        }}
        userRole="zone_manager"
      />

      {/* Assign Rider Dialog */}
      {showAssignDialog && selectedOrder && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900">
                  {selectedOrder.riderId ? '🔄 Riassegna Rider' : '🚴 Assegna Rider'}
                </h2>
                <button
                  onClick={() => {
                    setShowAssignDialog(false);
                    setSelectedOrder(null);
                  }}
                  className="p-2 hover:bg-gray-100 rounded-full"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-sm text-gray-600 mt-2">
                Ordine #{selectedOrder.id.slice(-6).toUpperCase()} - {selectedOrder.restaurantName}
              </p>
              {selectedOrder.riderId && (
                <p className="text-sm text-orange-600 mt-1">
                  ⚠️ Attualmente assegnato a: {selectedOrder.riderName}
                </p>
              )}
            </div>

            <div className="p-6 max-h-96 overflow-y-auto">
              <h3 className="font-medium text-gray-900 mb-3">Riders Disponibili nella Zona</h3>
              
              {riders.filter(r => r.isActive).length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Bike className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Nessun rider disponibile</p>
                  <p className="text-sm mt-1">Tutti i rider sono occupati o offline</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {riders.filter(r => r.isActive).map(rider => {
                    const isCurrentRider = rider.id === selectedOrder.riderId;
                    const isBusy = rider.currentOrderId && rider.currentOrderId !== selectedOrder.id;
                    
                    return (
                      <div
                        key={rider.id}
                        className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all ${
                          isCurrentRider 
                            ? 'border-blue-300 bg-blue-50' 
                            : isBusy 
                              ? 'border-gray-200 bg-gray-50 opacity-60'
                              : 'border-gray-200 hover:border-green-300 hover:bg-green-50 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                            rider.isAvailable ? 'bg-green-100' : 'bg-gray-100'
                          }`}>
                            <Bike className={`w-5 h-5 ${rider.isAvailable ? 'text-green-600' : 'text-gray-500'}`} />
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">
                              {rider.firstName && rider.lastName 
                                ? `${rider.firstName} ${rider.lastName}` 
                                : rider.email}
                            </p>
                            <p className="text-xs text-gray-500">
                              {rider.isAvailable ? '🟢 Disponibile' : '🔴 Occupato'}
                              {isCurrentRider && ' (Attuale)'}
                            </p>
                          </div>
                        </div>
                        
                        {!isCurrentRider && !isBusy && (
                          <button
                            onClick={() => handleAssignRider(selectedOrder.id, rider)}
                            className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors"
                          >
                            Assegna
                          </button>
                        )}
                        {isCurrentRider && (
                          <span className="px-3 py-1 bg-blue-200 text-blue-800 rounded-full text-xs font-medium">
                            Assegnato
                          </span>
                        )}
                        {isBusy && !isCurrentRider && (
                          <span className="px-3 py-1 bg-gray-200 text-gray-600 rounded-full text-xs font-medium">
                            Occupato
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-gray-200 bg-gray-50 rounded-b-2xl">
              <button
                onClick={() => {
                  setShowAssignDialog(false);
                  setSelectedOrder(null);
                }}
                className="w-full py-3 bg-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-300 transition-colors"
              >
                Chiudi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
