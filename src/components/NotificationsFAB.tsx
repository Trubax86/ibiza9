/**
 * Notifications FAB - Floating Action Button per notifiche richieste lavoro e ordini
 * Visibile solo per SuperUser e Zone Manager
 */

import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, X, Briefcase, Bike, Package } from 'lucide-react';
import { getFirestore, collection, query, where, onSnapshot } from 'firebase/firestore';
import { useLanguage } from '../i18n/LanguageContext';
import { WorkRequest } from '../services/workRequestService';
import { 
  requestNotificationPermission, 
  notifyNewWorkRequest, 
  notifyNewZoneOrder,
  playNotificationSound 
} from '../services/webNotificationService';
import { getFirebaseApp } from '../config/firebase';

interface NotificationsFABProps {
  userRole: 'superuser' | 'zone_manager';
  zoneId?: string;
}

interface ZoneOrder {
  id: string;
  restaurantName: string;
  total: number;
  status: string;
  createdAt: Date;
}

export default function NotificationsFAB({ userRole, zoneId }: NotificationsFABProps) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [workRequests, setWorkRequests] = useState<WorkRequest[]>([]);
  const [zoneOrders, setZoneOrders] = useState<ZoneOrder[]>([]);
  const [showPanel, setShowPanel] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [, setNotificationsEnabled] = useState(false);
  const prevCountRef = useRef(0);

  const totalCount = workRequests.length + zoneOrders.length;

  // Request notification permission on mount
  useEffect(() => {
    requestNotificationPermission().then(setNotificationsEnabled);
  }, []);

  // Subscribe to work requests
  useEffect(() => {
    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);
      
      // For Zone Manager, we need separate queries per type with zoneId filter
      // to comply with Firestore security rules
      if (userRole === 'zone_manager' && zoneId) {
        // Create queries for each type
        const riderQuery = query(
          collection(db, 'workRequests'),
          where('status', '==', 'pending'),
          where('existingZoneId', '==', zoneId),
          where('type', '==', 'rider')
        );
        const restaurantQuery = query(
          collection(db, 'workRequests'),
          where('status', '==', 'pending'),
          where('existingZoneId', '==', zoneId),
          where('type', '==', 'restaurant')
        );
        const serviceProviderQuery = query(
          collection(db, 'workRequests'),
          where('status', '==', 'pending'),
          where('existingZoneId', '==', zoneId),
          where('type', '==', 'service_provider')
        );
        
        // Subscribe to all three queries
        const unsubscribeRider = onSnapshot(riderQuery, () => {}, () => {});
        const unsubscribeRestaurant = onSnapshot(restaurantQuery, () => {}, () => {});
        const unsubscribeServiceProvider = onSnapshot(serviceProviderQuery, () => {}, () => {});
        
        // Combined listener using getDocs for real-time updates
        const checkRequests = async () => {
          try {
            const [riderSnap, restaurantSnap, serviceProviderSnap] = await Promise.all([
              new Promise<any>((resolve) => {
                const unsub = onSnapshot(riderQuery, (snap) => { resolve(snap); unsub(); }, () => resolve({ docs: [] }));
              }),
              new Promise<any>((resolve) => {
                const unsub = onSnapshot(restaurantQuery, (snap) => { resolve(snap); unsub(); }, () => resolve({ docs: [] }));
              }),
              new Promise<any>((resolve) => {
                const unsub = onSnapshot(serviceProviderQuery, (snap) => { resolve(snap); unsub(); }, () => resolve({ docs: [] }));
              })
            ]);
            
            const allDocs = [...riderSnap.docs, ...restaurantSnap.docs, ...serviceProviderSnap.docs];
            const requests = allDocs.map((doc: any) => ({
              id: doc.id,
              ...doc.data(),
              createdAt: doc.data().createdAt?.toDate() || new Date(),
              updatedAt: doc.data().updatedAt?.toDate() || new Date(),
            })) as WorkRequest[];
            
            // Check for new requests and notify
            if (requests.length > prevCountRef.current && prevCountRef.current > 0) {
              const newRequest = requests[0];
              if (newRequest) {
                notifyNewWorkRequest(newRequest.type, newRequest.fullName);
                playNotificationSound();
              }
            }
            
            prevCountRef.current = requests.length;
            setWorkRequests(requests);
          } catch (error) {
            console.log('Error fetching work requests:', error);
          }
        };
        
        // Initial check
        checkRequests();
        
        // Set up interval to check for updates
        const interval = setInterval(checkRequests, 10000);
        
        return () => {
          unsubscribeRider();
          unsubscribeRestaurant();
          unsubscribeServiceProvider();
          clearInterval(interval);
        };
      } else {
        // SuperUser - can query all pending requests
        const q = query(
          collection(db, 'workRequests'),
          where('status', '==', 'pending')
        );
        
        const unsubscribe = onSnapshot(q, (snapshot) => {
          const requests = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            createdAt: doc.data().createdAt?.toDate() || new Date(),
            updatedAt: doc.data().updatedAt?.toDate() || new Date(),
          })) as WorkRequest[];
          
          // Check for new requests and notify
          if (requests.length > prevCountRef.current && prevCountRef.current > 0) {
            const newRequest = requests[0];
            if (newRequest) {
              notifyNewWorkRequest(newRequest.type, newRequest.fullName);
              playNotificationSound();
            }
          }
          
          prevCountRef.current = requests.length;
          setWorkRequests(requests);
        }, (error) => {
          console.log('Work requests subscription error:', error);
          setWorkRequests([]);
        });
        
        return () => unsubscribe();
      }
    } catch (error) {
      console.log('Error setting up work requests subscription:', error);
    }
  }, [userRole, zoneId]);

  // Subscribe to orders (for both superuser and zone_manager)
  useEffect(() => {
    try {
      const app = getFirebaseApp();
      const db = getFirestore(app);
      
      let q;
      if (userRole === 'superuser') {
        // SuperUser vede tutti gli ordini pending/confirmed
        q = query(
          collection(db, 'orders'),
          where('status', 'in', ['pending', 'confirmed', 'preparing'])
        );
      } else if (userRole === 'zone_manager' && zoneId) {
        // ZoneManager vede solo ordini della sua zona
        q = query(
          collection(db, 'orders'),
          where('zoneId', '==', zoneId),
          where('status', 'in', ['pending', 'confirmed', 'preparing'])
        );
      } else {
        return;
      }
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const orders = snapshot.docs.map(doc => ({
          id: doc.id,
          restaurantName: doc.data().restaurantName || 'Ristorante',
          total: doc.data().total || 0,
          status: doc.data().status,
          createdAt: doc.data().createdAt?.toDate() || new Date(),
        })) as ZoneOrder[];
        
        // Check for new orders and notify
        if (orders.length > zoneOrders.length && zoneOrders.length > 0) {
          const newOrder = orders[0];
          if (newOrder) {
            notifyNewZoneOrder(newOrder.restaurantName, newOrder.total);
            playNotificationSound();
            setIsAnimating(true);
            setTimeout(() => setIsAnimating(false), 500);
          }
        }
        
        setZoneOrders(orders);
      }, (error) => {
        console.log('Orders subscription error:', error);
        setZoneOrders([]);
      });
      
      return () => unsubscribe();
    } catch (error) {
      console.log('Error setting up orders subscription:', error);
    }
  }, [userRole, zoneId, zoneOrders.length]);

  // Animate badge when count increases
  useEffect(() => {
    if (totalCount > prevCountRef.current && prevCountRef.current > 0) {
      setIsAnimating(true);
      playNotificationSound();
      setTimeout(() => setIsAnimating(false), 500);
    }
    prevCountRef.current = totalCount;
  }, [totalCount]);

  return (
    <>
      {/* FAB Button */}
      <button
        onClick={() => setShowPanel(!showPanel)}
        className={`fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all ${
          showPanel 
            ? 'bg-gray-600 hover:bg-gray-700' 
            : 'bg-orange-600 hover:bg-orange-700'
        } ${isAnimating ? 'animate-bounce' : ''}`}
      >
        {showPanel ? (
          <X className="w-6 h-6 text-white" />
        ) : (
          <>
            <Bell className="w-6 h-6 text-white" />
            {totalCount > 0 && (
              <span className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                {totalCount > 9 ? '9+' : totalCount}
              </span>
            )}
          </>
        )}
      </button>

      {/* Notification Panel */}
      {showPanel && (
        <div className="fixed bottom-24 right-6 z-50 w-80 bg-white rounded-2xl shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-orange-500 to-amber-500 px-4 py-3">
            <h3 className="text-white font-bold flex items-center gap-2">
              <Bell className="w-5 h-5" />
              Notifiche
            </h3>
            <p className="text-orange-100 text-sm">
              {zoneOrders.length} ordini • {workRequests.length} richieste
            </p>
          </div>

          {/* Notifications List */}
          <div className="max-h-96 overflow-y-auto">
            {totalCount === 0 ? (
              <div className="p-6 text-center text-gray-500">
                <Bell className="w-10 h-10 mx-auto mb-2 text-gray-300" />
                <p>{t.workWithUs.noRequests}</p>
              </div>
            ) : (
              <div>
                {/* Orders Section */}
                {zoneOrders.length > 0 && (
                  <div className="border-b border-gray-200">
                    <div className="bg-gray-50 px-4 py-2">
                      <h4 className="text-xs font-semibold text-gray-600 uppercase flex items-center gap-2">
                        <Package className="w-4 h-4" />
                        {t.common.orders || 'Orders'} ({zoneOrders.length})
                      </h4>
                    </div>
                    <div className="divide-y divide-gray-100">
                      {zoneOrders.slice(0, 3).map((order) => (
                        <div
                          key={order.id}
                          className="p-4 hover:bg-gray-50 cursor-pointer transition-colors"
                          onClick={() => {
                            setShowPanel(false);
                            navigate(userRole === 'superuser' ? '/orders/platform' : '/orders/zone');
                          }}
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                              <Package className="w-5 h-5 text-orange-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-gray-900 truncate">
                                {order.restaurantName}
                              </p>
                              <p className="text-sm text-gray-500">
                                €{order.total.toFixed(2)}
                              </p>
                              <p className="text-xs text-gray-400 mt-1">
                                {order.createdAt.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Work Requests Section */}
                {workRequests.length > 0 && (
                  <div>
                    <div className="bg-gray-50 px-4 py-2">
                      <h4 className="text-xs font-semibold text-gray-600 uppercase flex items-center gap-2">
                        <Briefcase className="w-4 h-4" />
                        {t.workWithUs.workRequests} ({workRequests.length})
                      </h4>
                    </div>
                    <div className="divide-y divide-gray-100">
                      {workRequests.slice(0, 3).map((request: WorkRequest) => (
                        <div
                          key={request.id}
                          className="p-4 hover:bg-gray-50 cursor-pointer transition-colors"
                          onClick={() => {
                            setShowPanel(false);
                            navigate('/work-requests');
                          }}
                        >
                          <div className="flex items-start gap-3">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                              request.type === 'rider' 
                                ? 'bg-green-100' 
                                : 'bg-purple-100'
                            }`}>
                              {request.type === 'rider' ? (
                                <Bike className="w-5 h-5 text-green-600" />
                              ) : (
                                <Briefcase className="w-5 h-5 text-purple-600" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-gray-900 truncate">
                                {request.fullName}
                              </p>
                              <p className="text-sm text-gray-500">
                                {request.type === 'rider' 
                                  ? t.workWithUs.newRiderRequest 
                                  : t.workWithUs.newZoneManagerRequest}
                              </p>
                              <p className="text-xs text-gray-400 mt-1">
                                {request.desiredZone}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          {(zoneOrders.length > 0 || workRequests.length > 0) && (
            <div className="border-t border-gray-100 p-3 space-y-2">
              {zoneOrders.length > 0 && (
                <button
                  onClick={() => {
                    setShowPanel(false);
                    navigate(userRole === 'superuser' ? '/orders/platform' : '/orders/zone');
                  }}
                  className="w-full bg-emerald-600 text-white py-2 rounded-lg font-medium hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2"
                >
                  <Package className="w-4 h-4" />
                  Vedi tutti gli ordini ({zoneOrders.length})
                </button>
              )}
              {workRequests.length > 0 && (
                <button
                  onClick={() => {
                    setShowPanel(false);
                    navigate('/work-requests');
                  }}
                  className="w-full bg-orange-600 text-white py-2 rounded-lg font-medium hover:bg-orange-700 transition-colors flex items-center justify-center gap-2"
                >
                  <Briefcase className="w-4 h-4" />
                  {t.workWithUs.viewRequests} ({workRequests.length})
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
