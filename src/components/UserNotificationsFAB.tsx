/**
 * User Notifications FAB - Floating Action Button per notifiche ordini utenti
 * Mostra aggiornamenti sullo stato degli ordini attivi
 */

import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, X, Package, Clock, CheckCircle, Bike, MapPin, ChefHat } from 'lucide-react';
import { getAuth } from 'firebase/auth';
import { getFirestore, collection, query, where, onSnapshot } from 'firebase/firestore';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { requestNotificationPermission, playNotificationSound } from '../services/webNotificationService';
import { getFirebaseApp } from '../config/firebase';

interface UserOrder {
  id: string;
  restaurantName: string;
  total: number;
  status: string;
  createdAt: Date;
  riderName?: string;
}

const statusConfig: Record<string, { icon: any; color: string; bgColor: string }> = {
  pending: { icon: Clock, color: 'text-yellow-600', bgColor: 'bg-yellow-100' },
  confirmed: { icon: CheckCircle, color: 'text-blue-600', bgColor: 'bg-blue-100' },
  preparing: { icon: ChefHat, color: 'text-orange-600', bgColor: 'bg-orange-100' },
  ready: { icon: Package, color: 'text-cyan-600', bgColor: 'bg-cyan-100' },
  picked_up: { icon: Bike, color: 'text-indigo-600', bgColor: 'bg-indigo-100' },
  delivering: { icon: MapPin, color: 'text-purple-600', bgColor: 'bg-purple-100' },
  delivered: { icon: CheckCircle, color: 'text-green-600', bgColor: 'bg-green-100' },
};

export default function UserNotificationsFAB() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { isDark } = useTheme();
  const [orders, setOrders] = useState<UserOrder[]>([]);
  const [showPanel, setShowPanel] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const prevStatusRef = useRef<Record<string, string>>({});

  // Request notification permission on mount
  useEffect(() => {
    requestNotificationPermission();
  }, []);

  // Subscribe to user's active orders
  useEffect(() => {
    try {
      const app = getFirebaseApp();
      const auth = getAuth(app);
      const db = getFirestore(app);
      
      if (!auth.currentUser) return;

      // Query for user's active orders
      const q = query(
        collection(db, 'orders'),
        where('userId', '==', auth.currentUser.uid),
        where('status', 'in', ['pending', 'confirmed', 'preparing', 'ready', 'picked_up', 'delivering'])
      );
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const ordersData = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            restaurantName: data.restaurantName || 'Ristorante',
            total: data.total || 0,
            status: data.status || 'pending',
            createdAt: data.createdAt?.toDate() || new Date(),
            riderName: data.riderName,
          };
        });

        // Check for status changes and notify
        ordersData.forEach(order => {
          const prevStatus = prevStatusRef.current[order.id];
          if (prevStatus && prevStatus !== order.status) {
            // Status changed - notify user
            playNotificationSound();
            setIsAnimating(true);
            setTimeout(() => setIsAnimating(false), 1000);

            // Show browser notification
            if (Notification.permission === 'granted') {
              const statusLabel = getStatusLabel(order.status);
              new Notification(`📦 ${order.restaurantName}`, {
                body: `Il tuo ordine è ora: ${statusLabel}`,
                icon: '/icon.png',
                tag: `order-${order.id}`,
              });
            }
          }
          prevStatusRef.current[order.id] = order.status;
        });

        // Sort by date
        ordersData.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        setOrders(ordersData);
      });
      
      return () => unsubscribe();
    } catch (error) {
      console.error('Error subscribing to orders:', error);
    }
  }, []);

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      pending: t.common.statusNewOrder || 'Nuovo Ordine',
      confirmed: t.common.statusConfirmed || 'Confermato',
      preparing: t.common.statusPreparing || 'In Preparazione',
      ready: t.common.statusReady || 'Pronto',
      picked_up: t.common.statusPickedUp || 'Ritirato',
      delivering: t.common.statusDelivering || 'In Consegna',
      delivered: t.common.statusDelivered || 'Consegnato',
    };
    return labels[status] || status;
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <>
      {/* FAB Button */}
      <button
        onClick={() => setShowPanel(!showPanel)}
        className={`fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 ${
          isAnimating ? 'animate-bounce' : ''
        } ${showPanel ? (isDark ? 'bg-gray-700' : 'bg-gray-700') : orders.length > 0 ? (isDark ? 'bg-amber-500 hover:bg-amber-400' : 'bg-orange-600 hover:bg-orange-700') : (isDark ? 'bg-gray-600 hover:bg-gray-500' : 'bg-gray-400 hover:bg-gray-500')}`}
      >
        {showPanel ? (
          <X className="w-6 h-6 text-white" />
        ) : (
          <>
            <Bell className={`w-6 h-6 ${isDark && orders.length > 0 ? 'text-gray-900' : 'text-white'}`} />
            {orders.length > 0 && (
              <span className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center animate-pulse">
                {orders.length}
              </span>
            )}
          </>
        )}
      </button>

      {/* Notifications Panel */}
      {showPanel && (
        <div className={`fixed bottom-24 right-6 z-50 w-80 max-h-96 rounded-xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-300 ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}>
          {/* Header */}
          <div className={`text-white px-4 py-3 ${isDark ? 'bg-gradient-to-r from-amber-600 to-amber-500' : 'bg-orange-600'}`}>
            <h3 className="font-bold flex items-center gap-2">
              <Package className="w-5 h-5" />
              {t.common.activeOrders || 'Ordini Attivi'} ({orders.length})
            </h3>
          </div>

          {/* Orders List */}
          <div className="max-h-72 overflow-y-auto">
            {orders.length === 0 ? (
              <div className="p-8 text-center">
                <Package className={`w-12 h-12 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
                <p className={`font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Nessun ordine attivo</p>
                <p className={`text-sm mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>I tuoi ordini appariranno qui</p>
              </div>
            ) : (
              orders.map(order => {
                const config = statusConfig[order.status] || statusConfig.pending;
                const StatusIcon = config.icon;
                
                return (
                  <div
                    key={order.id}
                    onClick={() => {
                      navigate(`/order/${order.id}`);
                      setShowPanel(false);
                    }}
                    className={`p-4 border-b cursor-pointer transition-colors ${isDark ? 'border-gray-700 hover:bg-gray-700' : 'border-gray-100 hover:bg-gray-50'}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${isDark ? 'bg-gray-700' : config.bgColor}`}>
                        <StatusIcon className={`w-5 h-5 ${config.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`font-medium truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>{order.restaurantName}</p>
                        <p className={`text-sm font-medium ${config.color}`}>
                          {getStatusLabel(order.status)}
                        </p>
                        {order.riderName && (
                          <p className={`text-xs flex items-center gap-1 mt-1 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                            <Bike className="w-3 h-3" /> {order.riderName}
                          </p>
                        )}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className={`font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>€{order.total.toFixed(2)}</p>
                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{formatTime(order.createdAt)}</p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className={`p-3 border-t ${isDark ? 'bg-gray-700 border-gray-600' : 'bg-gray-50'}`}>
            <button
              onClick={() => {
                navigate('/orders');
                setShowPanel(false);
              }}
              className={`w-full py-2 text-center font-medium rounded-lg transition-colors ${isDark ? 'text-amber-400 hover:bg-gray-600' : 'text-orange-600 hover:bg-orange-50'}`}
            >
              {t.common.viewAllOrders || 'Vedi tutti gli ordini'} →
            </button>
          </div>
        </div>
      )}
    </>
  );
}
