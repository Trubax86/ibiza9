import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Package, Clock, CheckCircle, XCircle, MapPin, ChefHat, Bike, Store, Euro, Filter, MapPinned, Wallet, Trash2, AlertTriangle } from 'lucide-react';
import UserHeader from '../components/UserHeader';
import WithdrawDialog from '../components/WithdrawDialog';
import { PaymentMethodRequiredDialog, usePaymentMethods } from '../components/PaymentMethodsPanel';
import { useLanguage } from '../i18n/LanguageContext';
import { getApp } from 'firebase/app';
import { getFirestore, collection, query, orderBy, onSnapshot, addDoc, where, getDocs, deleteDoc, doc } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

interface Order {
  id: string;
  restaurantName: string;
  customerName: string;
  items: { name: string; quantity: number; price: number }[];
  total: number;
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'picked_up' | 'delivering' | 'delivered' | 'cancelled';
  createdAt: Date;
  deliveryAddress: string;
  riderName?: string;
  zone?: string;
  platformEarnings?: number;
}

export default function OrdersPlatform() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [orders, setOrders] = useState<Order[]>([]);
  const [, setLoading] = useState(true);
  const [filterZone, setFilterZone] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [showWithdrawDialog, setShowWithdrawDialog] = useState(false);
  const [platformBalance, setPlatformBalance] = useState(0);
  const [showPaymentRequired, setShowPaymentRequired] = useState(false);
  const { hasPaymentMethod } = usePaymentMethods();
  const [deletingOrders, setDeletingOrders] = useState(false);
  const [deleteResult, setDeleteResult] = useState<{ count: number; show: boolean }>({ count: 0, show: false });

  // Funzione per eliminare ordini cancelled/expired (non fatturati)
  const handleDeleteNonBilledOrders = async () => {
    if (!confirm('⚠️ ATTENZIONE: Questa azione eliminerà PERMANENTEMENTE tutti gli ordini annullati e scaduti.\n\nGli ordini consegnati (fatturati) NON saranno eliminati.\n\nContinuare?')) {
      return;
    }
    
    setDeletingOrders(true);
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      // Query per ordini cancelled
      const cancelledQuery = query(
        collection(db, 'orders'),
        where('status', '==', 'cancelled')
      );
      
      // Query per ordini expired
      const expiredQuery = query(
        collection(db, 'orders'),
        where('status', '==', 'expired')
      );
      
      const [cancelledSnapshot, expiredSnapshot] = await Promise.all([
        getDocs(cancelledQuery),
        getDocs(expiredQuery)
      ]);
      
      let deletedCount = 0;
      
      // Elimina ordini cancelled
      for (const orderDoc of cancelledSnapshot.docs) {
        await deleteDoc(doc(db, 'orders', orderDoc.id));
        // Elimina anche earnings associati
        const earningsQuery = query(
          collection(db, 'earnings'),
          where('orderId', '==', orderDoc.id)
        );
        const earningsSnapshot = await getDocs(earningsQuery);
        for (const earningDoc of earningsSnapshot.docs) {
          await deleteDoc(doc(db, 'earnings', earningDoc.id));
        }
        deletedCount++;
      }
      
      // Elimina ordini expired
      for (const orderDoc of expiredSnapshot.docs) {
        await deleteDoc(doc(db, 'orders', orderDoc.id));
        // Elimina anche earnings associati
        const earningsQuery = query(
          collection(db, 'earnings'),
          where('orderId', '==', orderDoc.id)
        );
        const earningsSnapshot = await getDocs(earningsQuery);
        for (const earningDoc of earningsSnapshot.docs) {
          await deleteDoc(doc(db, 'earnings', earningDoc.id));
        }
        deletedCount++;
      }
      
      setDeleteResult({ count: deletedCount, show: true });
      setTimeout(() => setDeleteResult({ count: 0, show: false }), 5000);
      
    } catch (error) {
      console.error('Error deleting orders:', error);
      alert('Errore durante l\'eliminazione degli ordini');
    } finally {
      setDeletingOrders(false);
    }
  };

  useEffect(() => {
    let unsubscribeOrders: (() => void) | undefined;
    let unsubscribeAuth: (() => void) | undefined;
    
    const initAndLoad = async () => {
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
        
        // Aspetta che l'autenticazione sia pronta
        const { onAuthStateChanged } = await import('firebase/auth');
        unsubscribeAuth = onAuthStateChanged(auth, (user) => {
          if (!user) {
            setLoading(false);
            return;
          }
          
          // Sottoscrivi a tutti gli ordini della piattaforma
          const ordersQuery = query(
            collection(db, 'orders'),
            orderBy('createdAt', 'desc')
          );
          
          unsubscribeOrders = onSnapshot(ordersQuery, (snapshot) => {
            const ordersData: Order[] = snapshot.docs.map(doc => {
              const data = doc.data();
              // Calcola guadagno piattaforma (~10% del totale)
              const platformEarnings = (data.total || 0) * 0.10;
              
              const zoneName = data.zoneName || data.zone || 'Non assegnata';
              
              // Forza status a pending se undefined/null/vuoto
              let orderStatus = data.status;
              if (!orderStatus || orderStatus === '') {
                console.warn('⚠️ [OrdersPlatform] Order has no status, using pending:', doc.id);
                orderStatus = 'pending';
              }
              
              console.log('📦 [OrdersPlatform] Order loaded:', {
                id: doc.id,
                restaurantName: data.restaurantName,
                status: orderStatus,
                zoneId: data.zoneId,
                zoneName: data.zoneName,
                zone: data.zone,
                finalZone: zoneName
              });
              
              return {
                id: doc.id,
                restaurantName: data.restaurantName || 'Ristorante',
                customerName: data.customerName || 'Cliente',
                items: data.items || [],
                total: data.total || 0,
                status: orderStatus,
                createdAt: data.createdAt?.toDate() || new Date(),
                deliveryAddress: data.deliveryAddress || '',
                riderName: data.riderName,
                zone: zoneName,
                platformEarnings,
              };
            });
            
            console.log('📊 [OrdersPlatform] Total orders loaded:', ordersData.length);
            console.log('📊 [OrdersPlatform] Zones:', [...new Set(ordersData.map(o => o.zone))]);
            
            setOrders(ordersData);
            setLoading(false);
          });
        });
      } catch (error) {
        console.error('Error loading orders:', error);
        setLoading(false);
      }
    };
    
    initAndLoad();
    
    // Cleanup function
    return () => {
      if (unsubscribeOrders) unsubscribeOrders();
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, []);

  const getStatusBadge = (status: Order['status']) => {
    const badges: Record<string, { bg: string; text: string; icon: any; label: string }> = {
      pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: Clock, label: t.orders.statusPending },
      confirmed: { bg: 'bg-blue-100', text: 'text-blue-800', icon: CheckCircle, label: t.orders.statusConfirmed },
      preparing: { bg: 'bg-orange-100', text: 'text-orange-800', icon: ChefHat, label: t.orders.statusPreparing },
      ready: { bg: 'bg-cyan-100', text: 'text-cyan-800', icon: Package, label: t.orders.statusReady },
      picked_up: { bg: 'bg-indigo-100', text: 'text-indigo-800', icon: Bike, label: t.orders.statusPickedUp },
      delivering: { bg: 'bg-purple-100', text: 'text-purple-800', icon: MapPin, label: t.orders.statusOnTheWay },
      delivered: { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircle, label: t.orders.statusDelivered },
      cancelled: { bg: 'bg-red-100', text: 'text-red-800', icon: XCircle, label: t.orders.statusCancelled },
      expired: { bg: 'bg-gray-100', text: 'text-gray-800', icon: Clock, label: 'Scaduto' },
    };

    // Controllo sicurezza: se status è undefined/null, usa pending
    if (!status) {
      console.warn('⚠️ [OrdersPlatform] Status is undefined/null, using pending as fallback');
      status = 'pending';
    }

    const badge = badges[status];
    
    // Doppio controllo: se badge non esiste, usa pending
    if (!badge) {
      console.warn('⚠️ [OrdersPlatform] Unknown status:', status, '- using pending as fallback');
      const fallbackBadge = badges.pending;
      const Icon = fallbackBadge.icon;
      return (
        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${fallbackBadge.bg} ${fallbackBadge.text}`}>
          <Icon className="w-3 h-3" />
          {fallbackBadge.label}
        </span>
      );
    }
    
    const Icon = badge.icon;

    return (
      <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${badge.bg} ${badge.text}`}>
        <Icon className="w-3 h-3" />
        {badge.label}
      </span>
    );
  };

  // Ottieni zone uniche
  const zones = [...new Set(orders.map(o => o.zone || 'Non assegnata'))].sort();
  
  // Filtra ordini
  let filteredOrders = orders;
  if (filterZone !== 'all') {
    filteredOrders = filteredOrders.filter(o => o.zone === filterZone);
  }
  if (filterStatus !== 'all') {
    if (filterStatus === 'active') {
      filteredOrders = filteredOrders.filter(o => ['pending', 'confirmed', 'preparing', 'ready', 'picked_up', 'delivering'].includes(o.status));
    } else {
      filteredOrders = filteredOrders.filter(o => ['delivered', 'cancelled'].includes(o.status));
    }
  }
  
  // Statistiche
  const totalEarnings = orders.filter(o => o.status === 'delivered').reduce((sum, o) => sum + (o.platformEarnings || 0), 0);
  const totalRevenue = orders.filter(o => o.status === 'delivered').reduce((sum, o) => sum + o.total, 0);
  const todayOrders = orders.filter(o => {
    const today = new Date();
    return o.createdAt.toDateString() === today.toDateString();
  });

  // Ordini per zona
  const ordersByZone = zones.map(zone => ({
    zone,
    count: orders.filter(o => o.zone === zone).length,
    revenue: orders.filter(o => o.zone === zone && o.status === 'delivered').reduce((sum, o) => sum + o.total, 0),
  }));

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <button
                onClick={() => navigate('/superuser')}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </button>
              <img src="/icon.png" alt="Ibiza" className="w-10 h-10" />
              <div>
                <h1 className="text-2xl font-bold text-purple-600">Ibiza SuperUser</h1>
                <p className="text-xs text-gray-500">{t.nav.ordersAndEarnings}</p>
              </div>
            </div>
            <UserHeader forceLightTheme={true} />
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-8">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                <Package className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">{t.dashboard.totalOrders}</p>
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
                <p className="text-sm text-gray-600">{t.time.today}</p>
                <p className="text-2xl font-bold text-gray-900">{todayOrders.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                <MapPinned className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">{t.zoneManager.activeRiders}</p>
                <p className="text-2xl font-bold text-gray-900">{zones.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                <Euro className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">{t.dashboard.totalRevenue}</p>
                <p className="text-2xl font-bold text-green-600">€{totalRevenue.toFixed(0)}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center">
                <Wallet className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">{t.earnings.totalEarnings}</p>
                <p className="text-2xl font-bold text-emerald-600">€{totalEarnings.toFixed(2)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Withdraw Panel - Prelievo Libero SuperUser */}
        {(() => {
          const today = new Date();
          const isMonday = today.getDay() === 1;
          const canWithdraw = totalEarnings > 0;
          
          return (
            <div className="bg-gradient-to-r from-purple-600 to-purple-700 rounded-xl shadow-lg p-6 mb-8">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <Wallet className="w-5 h-5 text-purple-200" />
                    <h3 className="text-lg font-bold text-white">💰 {t.dialogs.availableBalance}</h3>
                  </div>
                  <div className="flex items-baseline gap-3 mb-3">
                    <span className="text-3xl font-bold text-white">€{totalEarnings.toFixed(2)}</span>
                    <span className="text-purple-200">✅ {t.dialogs.freeWithdrawal}</span>
                  </div>
                  {/* Info prelievo settimanale */}
                  <div className="bg-purple-800/30 rounded-lg p-3 mt-2">
                    <p className="text-sm text-purple-200">
                      {isMonday 
                        ? `🟢 ${t.dialogs.mondayTip}`
                        : `💡 ${t.dialogs.withdrawTip}`}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-center gap-2">
                  <button
                    onClick={() => {
                      if (!hasPaymentMethod) {
                        setShowPaymentRequired(true);
                        return;
                      }
                      if (!isMonday && canWithdraw) {
                        if (!confirm('💡 Consiglio: i prelievi sono consigliati il lunedì per una gestione settimanale ottimale.\n\nVuoi procedere comunque con il prelievo oggi?')) {
                          return;
                        }
                      }
                      setPlatformBalance(totalEarnings);
                      setShowWithdrawDialog(true);
                    }}
                    disabled={!canWithdraw}
                    className={`px-8 py-4 rounded-xl font-bold text-lg transition-all ${
                      canWithdraw
                        ? isMonday
                          ? 'bg-green-500 text-white hover:bg-green-600 shadow-lg hover:shadow-xl'
                          : 'bg-orange-500 text-white hover:bg-orange-600 shadow-lg hover:shadow-xl'
                        : 'bg-purple-800/50 text-purple-300 cursor-not-allowed'
                    }`}
                  >
                    💰 {t.dialogs.withdrawNow}
                  </button>
                  {canWithdraw && (
                    <p className="text-xs text-purple-300">
                      {isMonday ? `✅ ${t.dialogs.idealDay}` : `📅 ${t.dialogs.preferMonday}`}
                    </p>
                  )}
                  {!canWithdraw && (
                    <p className="text-xs text-purple-300">{t.dialogs.noBalanceAvailable}</p>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Delete Non-Billed Orders Button */}
        {(() => {
          const cancelledCount = orders.filter(o => o.status === 'cancelled').length;
          const expiredCount = orders.filter(o => (o.status as string) === 'expired').length;
          const totalNonBilled = cancelledCount + expiredCount;
          
          if (totalNonBilled === 0) return null;
          
          return (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="w-6 h-6 text-red-500" />
                  <div>
                    <p className="font-medium text-red-800">
                      {totalNonBilled} ordini non fatturati
                    </p>
                    <p className="text-sm text-red-600">
                      {cancelledCount} annullati, {expiredCount} scaduti - possono essere eliminati
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleDeleteNonBilledOrders}
                  disabled={deletingOrders}
                  className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                  {deletingOrders ? 'Eliminazione...' : 'Elimina Tutti'}
                </button>
              </div>
              {deleteResult.show && (
                <div className="mt-3 p-2 bg-green-100 text-green-800 rounded text-sm">
                  ✅ Eliminati {deleteResult.count} ordini con successo
                </div>
              )}
            </div>
          );
        })()}

        {/* Orders by Zone Summary */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-8">
          <h3 className="font-bold text-lg mb-4">📊 {t.dialogs.ordersByZone}</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {ordersByZone.map(({ zone, count, revenue }) => (
              <button
                key={zone}
                onClick={() => setFilterZone(zone === filterZone ? 'all' : zone)}
                className={`p-4 rounded-lg border-2 transition-colors ${
                  filterZone === zone 
                    ? 'border-purple-500 bg-purple-50' 
                    : 'border-gray-200 hover:border-purple-300'
                }`}
              >
                <p className="font-medium text-gray-900 truncate">{zone}</p>
                <p className="text-2xl font-bold text-purple-600">{count}</p>
                <p className="text-xs text-gray-500">€{revenue.toFixed(0)}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-4 mb-6">
          <Filter className="w-5 h-5 text-gray-500" />
          <div className="flex gap-2">
            <button
            onClick={() => setFilterStatus('all')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              filterStatus === 'all' ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {t.common.all}
          </button>
          <button
            onClick={() => setFilterStatus('active')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              filterStatus === 'active' ? 'bg-orange-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {t.common.active}
          </button>
          <button
            onClick={() => setFilterStatus('completed')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              filterStatus === 'completed' ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {t.common.completed}
          </button>
        </div>
        {filterZone !== 'all' && (
          <span className="px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-sm flex items-center gap-2">
            <MapPinned className="w-4 h-4" />
            {filterZone}
            <button onClick={() => setFilterZone('all')} className="hover:text-purple-600">×</button>
          </span>
        )}
      </div>

      {/* Orders List */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-4">
          📋 {t.superuser.allOrders} {filterZone !== 'all' && `- ${filterZone}`}
        </h2>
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
                        <p className="text-sm text-gray-600">{t.orders.customer}: {order.customerName}</p>
                        <p className="text-sm text-gray-500">
                          {order.createdAt.toLocaleDateString('it-IT', {
                            day: 'numeric',
                            month: 'long',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        {order.riderName && (
                          <p className="text-xs text-blue-600">🚴 Rider: {order.riderName}</p>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      {getStatusBadge(order.status)}
                      <p className="text-xs text-purple-600 mt-2 flex items-center justify-end gap-1">
                        <MapPinned className="w-3 h-3" />
                        {order.zone}
                      </p>
                      <p className="text-xs text-gray-500">#{order.id.slice(-6).toUpperCase()}</p>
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
                      <p className="text-xs text-gray-500">+{order.items.length - 3} {t.orders.items}</p>
                    )}
                  </div>

                  <div className="border-t border-gray-200 pt-4 flex justify-between items-center">
                    <div className="flex items-center text-sm text-gray-600">
                      <MapPin className="w-4 h-4 mr-1" />
                      {order.deliveryAddress}
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-sm text-gray-600">{t.orders.orderTotal}</p>
                        <p className="text-lg font-bold text-gray-900">€{order.total.toFixed(2)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-600">{t.earnings.platformEarnings}</p>
                        <p className="text-lg font-bold text-emerald-600">€{order.platformEarnings?.toFixed(2)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-lg shadow-sm p-12 text-center">
              <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-lg">{t.orders.noOrders}</p>
              <p className="text-gray-400 text-sm mt-2">{t.superuser.ordersWillAppear}</p>
            </div>
          )}
        </div>
      </div>

      {/* Withdraw Dialog */}
      <WithdrawDialog
        isOpen={showWithdrawDialog}
        onClose={() => setShowWithdrawDialog(false)}
        currentBalance={platformBalance}
        minWithdraw={0}
        userRole="superuser"
        onWithdraw={async (amount, method, details) => {
          // Demo: salva richiesta prelievo
          const app = getApp();
          const db = getFirestore(app);
          const auth = getAuth(app);
          const user = auth.currentUser;
          
          if (user) {
            await addDoc(collection(db, 'withdrawRequests'), {
              userId: user.uid,
              userEmail: user.email,
              userRole: 'superuser',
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
          navigate('/superuser/settings');
        }}
        userRole="superuser"
      />
    </div>
  );
}
