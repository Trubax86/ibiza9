import { useState, useEffect } from 'react';
import { Bell, X, Check, Clock, Package } from 'lucide-react';
import { subscribeToNotifications, markNotificationAsRead } from '../services/orderService';
import { getApp } from 'firebase/app';
import { getFirestore, doc, getDoc, updateDoc, Timestamp } from 'firebase/firestore';

interface Notification {
  id: string;
  type: string;
  orderId: string;
  title: string;
  message: string;
  createdAt: Date;
}

interface Props {
  restaurantId: string;
  onOrderUpdate?: () => void;
}

export default function RestaurantOrderNotification({ restaurantId, onOrderUpdate }: Props) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showPanel, setShowPanel] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);

  useEffect(() => {
    if (!restaurantId) return;
    
    const unsubscribe = subscribeToNotifications('restaurant', restaurantId, (notifs) => {
      setNotifications(notifs);
      // Auto-apri pannello se nuova notifica
      if (notifs.length > 0 && notifs.some(n => n.type === 'new_order')) {
        setShowPanel(true);
      }
    });
    
    return () => unsubscribe();
  }, [restaurantId]);

  const handleViewOrder = async (orderId: string, notificationId: string) => {
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      const orderDoc = await getDoc(doc(db, 'orders', orderId));
      if (orderDoc.exists()) {
        setSelectedOrder({ id: orderDoc.id, ...orderDoc.data() });
      }
      
      await markNotificationAsRead(notificationId);
    } catch (error) {
      console.error('Error loading order:', error);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      const updateData: any = { status };
      if (status === 'preparing') updateData.preparingAt = Timestamp.now();
      if (status === 'ready') updateData.readyAt = Timestamp.now();
      
      await updateDoc(doc(db, 'orders', orderId), updateData);
      
      setSelectedOrder(null);
      onOrderUpdate?.();
    } catch (error) {
      console.error('Error updating order:', error);
    }
  };

  return (
    <>
      {/* Bell Icon with Badge */}
      <button
        onClick={() => setShowPanel(!showPanel)}
        className="relative p-2 hover:bg-gray-100 rounded-full"
      >
        <Bell className="w-6 h-6" />
        {notifications.length > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center">
            {notifications.length}
          </span>
        )}
      </button>

      {/* Notifications Panel */}
      {showPanel && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-end">
          <div className="bg-white w-full max-w-md h-full overflow-y-auto shadow-xl">
            <div className="sticky top-0 bg-white border-b p-4 flex items-center justify-between">
              <h2 className="text-xl font-bold">Notifiche Ordini</h2>
              <button onClick={() => setShowPanel(false)} className="p-2 hover:bg-gray-100 rounded-full">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {notifications.length === 0 ? (
                <p className="text-center text-gray-500 py-8">Nessuna nuova notifica</p>
              ) : (
                notifications.map((notif) => (
                  <div
                    key={notif.id}
                    onClick={() => handleViewOrder(notif.orderId, notif.id)}
                    className="bg-orange-50 border border-orange-200 rounded-lg p-4 cursor-pointer hover:bg-orange-100"
                  >
                    <div className="flex items-start space-x-3">
                      <div className="bg-orange-500 p-2 rounded-full">
                        <Package className="w-5 h-5 text-white" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-bold text-orange-800">{notif.title}</h3>
                        <p className="text-sm text-orange-600">{notif.message}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          {notif.createdAt?.toLocaleTimeString?.() || 'Adesso'}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">Ordine #{selectedOrder.id.slice(-8).toUpperCase()}</h2>
                <button onClick={() => setSelectedOrder(null)} className="p-2 hover:bg-gray-100 rounded-full">
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <p className="text-sm text-gray-500">Cliente</p>
                <p className="font-medium">{selectedOrder.userName}</p>
              </div>

              <div>
                <p className="text-sm text-gray-500">Indirizzo</p>
                <p className="font-medium">{selectedOrder.deliveryAddress}</p>
              </div>

              <div className="border-t pt-4">
                <p className="text-sm text-gray-500 mb-2">Prodotti</p>
                {selectedOrder.items?.map((item: any, i: number) => (
                  <div key={i} className="flex justify-between py-1">
                    <span>{item.quantity}x {item.name}</span>
                    <span>€{(item.price * item.quantity).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="border-t pt-4">
                <div className="flex justify-between font-bold text-lg">
                  <span>Totale</span>
                  <span className="text-orange-600">€{selectedOrder.total?.toFixed(2)}</span>
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Il tuo guadagno: €{selectedOrder.earnings?.restaurant?.toFixed(2)}
                </p>
              </div>

              {/* Actions based on status */}
              <div className="border-t pt-4 space-y-3">
                {selectedOrder.status === 'pending' && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                    <p className="text-sm text-yellow-800 flex items-center">
                      <Clock className="w-4 h-4 mr-2" />
                      In attesa che un rider accetti la consegna
                    </p>
                  </div>
                )}

                {selectedOrder.status === 'confirmed' && (
                  <button
                    onClick={() => handleUpdateOrderStatus(selectedOrder.id, 'preparing')}
                    className="w-full bg-orange-600 text-white py-3 rounded-xl font-bold hover:bg-orange-700"
                  >
                    Inizia Preparazione
                  </button>
                )}

                {selectedOrder.status === 'preparing' && (
                  <button
                    onClick={() => handleUpdateOrderStatus(selectedOrder.id, 'ready')}
                    className="w-full bg-green-600 text-white py-3 rounded-xl font-bold hover:bg-green-700"
                  >
                    <Check className="w-5 h-5 inline mr-2" />
                    Ordine Pronto
                  </button>
                )}

                {selectedOrder.status === 'ready' && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                    <p className="text-sm text-green-800 flex items-center">
                      <Check className="w-4 h-4 mr-2" />
                      In attesa del rider per il ritiro
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
