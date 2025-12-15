/**
 * Restaurant Notifications FAB - Floating Action Button per notifiche ordini ristoranti
 * Mostra nuovi ordini ricevuti e aggiornamenti
 */

import { useState, useEffect, useRef } from 'react';
// Helper to dispatch tab change event
const dispatchTabChange = (tab: string) => {
  window.dispatchEvent(new CustomEvent('restaurant-tab-change', { detail: tab }));
};
import { Bell, X, Package, Clock, User, Euro } from 'lucide-react';
import { getAuth } from 'firebase/auth';
import { getFirestore, collection, query, where, onSnapshot } from 'firebase/firestore';
import { useLanguage } from '../i18n/LanguageContext';
import { requestNotificationPermission, playNotificationSound } from '../services/webNotificationService';
import { getFirebaseApp } from '../config/firebase';

interface RestaurantOrder {
  id: string;
  customerName: string;
  customerPhone?: string;
  total: number;
  status: string;
  createdAt: Date;
  itemsCount: number;
}

export default function RestaurantNotificationsFAB() {
  const { t } = useLanguage();
  const [newOrders, setNewOrders] = useState<RestaurantOrder[]>([]);
  const [showPanel, setShowPanel] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const prevCountRef = useRef(0);

  // Request notification permission on mount
  useEffect(() => {
    requestNotificationPermission();
  }, []);

  // Subscribe to restaurant's new orders
  useEffect(() => {
    const loadOrders = async () => {
      try {
        const app = getFirebaseApp();
        const auth = getAuth(app);
        const db = getFirestore(app);
        
        if (!auth.currentUser) return;

        // Get restaurant ID from user profile
        const { doc, getDoc } = await import('firebase/firestore');
        const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
        const restaurantId = userDoc.data()?.restaurantId;
        
        if (!restaurantId) {
          console.log('No restaurantId found for user');
          return;
        }

        // Query for restaurant's pending/confirmed orders
        const q = query(
          collection(db, 'orders'),
          where('restaurantId', '==', restaurantId),
          where('status', 'in', ['pending', 'confirmed', 'preparing'])
        );
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const ordersData = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            customerName: data.userName || data.customerName || 'Cliente',
            customerPhone: data.userPhone || data.customerPhone,
            total: data.total || 0,
            status: data.status || 'pending',
            createdAt: data.createdAt?.toDate() || new Date(),
            itemsCount: data.items?.length || 0,
          };
        });

        // Check for new orders
        const newCount = ordersData.filter(o => o.status === 'pending').length;
        if (newCount > prevCountRef.current && prevCountRef.current > 0) {
          // New order received - notify
          playNotificationSound();
          setIsAnimating(true);
          setTimeout(() => setIsAnimating(false), 1000);

          // Show browser notification
          if (Notification.permission === 'granted') {
            const latestOrder = ordersData.find(o => o.status === 'pending');
            if (latestOrder) {
              new Notification('🍽️ Nuovo Ordine!', {
                body: `${latestOrder.customerName} - €${latestOrder.total.toFixed(2)}`,
                icon: '/icon.png',
                tag: `order-${latestOrder.id}`,
              });
            }
          }
        }
        prevCountRef.current = newCount;

        // Sort by date (newest first)
        ordersData.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        setNewOrders(ordersData);
      });
      
        return () => unsubscribe();
      } catch (error) {
        console.error('Error subscribing to orders:', error);
      }
    };
    
    loadOrders();
  }, []);

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      pending: t.common.statusNewOrder || 'Nuovo Ordine',
      confirmed: t.common.statusConfirmed || 'Confermato',
      preparing: t.common.statusPreparing || 'In Preparazione',
    };
    return labels[status] || status;
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      pending: 'text-yellow-600 bg-yellow-100',
      confirmed: 'text-blue-600 bg-blue-100',
      preparing: 'text-orange-600 bg-orange-100',
    };
    return colors[status] || 'text-gray-600 bg-gray-100';
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  };

  const pendingCount = newOrders.filter(o => o.status === 'pending').length;

  return (
    <>
      {/* FAB Button */}
      <button
        onClick={() => setShowPanel(!showPanel)}
        className={`fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 ${
          isAnimating ? 'animate-bounce' : ''
        } ${showPanel ? 'bg-gray-700' : newOrders.length === 0 ? 'bg-gray-400 hover:bg-gray-500' : pendingCount > 0 ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
      >
        {showPanel ? (
          <X className="w-6 h-6 text-white" />
        ) : (
          <>
            <Bell className="w-6 h-6 text-white" />
            {newOrders.length > 0 && (
              <span className={`absolute -top-1 -right-1 w-6 h-6 text-white text-xs font-bold rounded-full flex items-center justify-center ${
                pendingCount > 0 ? 'bg-yellow-500 animate-pulse' : 'bg-emerald-800'
              }`}>
                {newOrders.length}
              </span>
            )}
          </>
        )}
      </button>

      {/* Notifications Panel */}
      {showPanel && (
        <div className="fixed bottom-24 right-6 z-50 w-80 max-h-96 bg-white rounded-xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
          {/* Header */}
          <div className={`text-white px-4 py-3 ${pendingCount > 0 ? 'bg-red-600' : 'bg-emerald-600'}`}>
            <h3 className="font-bold flex items-center gap-2">
              <Package className="w-5 h-5" />
              {t.common.ordersToManage || 'Ordini da Gestire'} ({newOrders.length})
            </h3>
            {pendingCount > 0 && (
              <p className="text-sm text-red-100 mt-1">
                ⚠️ {pendingCount} {pendingCount === 1 ? 'ordine' : 'ordini'} in attesa di conferma
              </p>
            )}
          </div>

          {/* Orders List */}
          <div className="max-h-72 overflow-y-auto">
            {newOrders.length === 0 ? (
              <div className="p-8 text-center">
                <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 font-medium">Nessun ordine da gestire</p>
                <p className="text-sm text-gray-400 mt-1">I nuovi ordini appariranno qui</p>
              </div>
            ) : (
              newOrders.map(order => (
                <div
                  key={order.id}
                  onClick={() => {
                    dispatchTabChange('orders');
                    setShowPanel(false);
                  }}
                  className={`p-4 border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors ${
                    order.status === 'pending' ? 'bg-yellow-50' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                      order.status === 'pending' ? 'bg-yellow-100' : 'bg-gray-100'
                    }`}>
                      {order.status === 'pending' ? (
                        <Clock className="w-5 h-5 text-yellow-600" />
                      ) : (
                        <User className="w-5 h-5 text-gray-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 truncate">{order.customerName}</p>
                      <p className="text-xs text-gray-500">{order.itemsCount} prodotti</p>
                      <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(order.status)}`}>
                        {getStatusLabel(order.status)}
                      </span>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-bold text-gray-900 flex items-center gap-1">
                        <Euro className="w-3 h-3" />
                        {order.total.toFixed(2)}
                      </p>
                      <p className="text-xs text-gray-500">{formatTime(order.createdAt)}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-3 bg-gray-50 border-t">
            <button
              onClick={() => {
                dispatchTabChange('orders');
                setShowPanel(false);
              }}
              className="w-full py-2 text-center text-emerald-600 font-medium hover:bg-emerald-50 rounded-lg transition-colors"
            >
              {t.common.goToOrderManagement || 'Vai a Gestione Ordini'} →
            </button>
          </div>
        </div>
      )}
    </>
  );
}
