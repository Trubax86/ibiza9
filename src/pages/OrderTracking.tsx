import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Clock, ChefHat, Package, Bike, MapPin, Phone, AlertCircle } from 'lucide-react';
import { subscribeToOrder, Order } from '../services/orderService';
import { useTheme } from '../context/ThemeContext';

const statusSteps = [
  { key: 'pending', label: 'In attesa', icon: Clock, description: 'Ordine ricevuto' },
  { key: 'confirmed', label: 'Confermato', icon: Check, description: 'Rider assegnato' },
  { key: 'preparing', label: 'In preparazione', icon: ChefHat, description: 'Il ristorante sta preparando' },
  { key: 'ready', label: 'Pronto', icon: Package, description: 'Pronto per il ritiro' },
  { key: 'picked_up', label: 'Ritirato', icon: Bike, description: 'Il rider ha ritirato' },
  { key: 'delivering', label: 'In consegna', icon: Bike, description: 'Il rider sta arrivando' },
  { key: 'delivered', label: 'Consegnato', icon: MapPin, description: 'Ordine consegnato!' },
];

export default function OrderTracking() {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeRemaining, setTimeRemaining] = useState<string>('');

  useEffect(() => {
    if (!orderId) return;

    const unsubscribe = subscribeToOrder(orderId, (orderData) => {
      setOrder(orderData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [orderId]);

  // Timer per offerta rider
  useEffect(() => {
    if (!order?.riderOfferExpiresAt || order.riderOfferStatus !== 'pending') return;

    const interval = setInterval(() => {
      const now = new Date();
      const expires = new Date(order.riderOfferExpiresAt!);
      const diff = expires.getTime() - now.getTime();

      if (diff <= 0) {
        setTimeRemaining('Scaduto');
        clearInterval(interval);
      } else {
        const minutes = Math.floor(diff / 60000);
        const seconds = Math.floor((diff % 60000) / 1000);
        setTimeRemaining(`${minutes}:${seconds.toString().padStart(2, '0')}`);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [order?.riderOfferExpiresAt, order?.riderOfferStatus]);

  const getCurrentStepIndex = () => {
    if (!order) return 0;
    if (order.status === 'cancelled') return -1;
    return statusSteps.findIndex(s => s.key === order.status);
  };

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
        <div className="text-center">
          <div className={`animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4 ${isDark ? 'border-amber-500' : 'border-orange-600'}`}></div>
          <p className={isDark ? 'text-gray-400' : 'text-gray-500'}>Caricamento ordine...</p>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
        <div className="text-center">
          <AlertCircle className={`w-16 h-16 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
          <h2 className={`text-xl font-bold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>Ordine non trovato</h2>
          <button
            onClick={() => navigate('/orders')}
            className={`hover:underline ${isDark ? 'text-amber-400' : 'text-orange-600'}`}
          >
            Torna agli ordini
          </button>
        </div>
      </div>
    );
  }

  const currentStepIndex = getCurrentStepIndex();

  return (
    <div className={`min-h-screen ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
      {/* Header */}
      <header className={`sticky top-0 z-10 backdrop-blur-md ${isDark ? 'bg-gray-900/80 border-b border-amber-500/20' : 'bg-white/80 shadow-sm border-b border-gray-200'}`}>
        <div className="max-w-3xl mx-auto px-4 py-4">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => navigate('/orders')}
              className={`p-2 rounded-full transition-colors ${isDark ? 'hover:bg-gray-700 text-gray-300' : 'hover:bg-gray-100 text-gray-600'}`}
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <div>
              <h1 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Tracking Ordine</h1>
              <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>#{order.id.slice(-8).toUpperCase()}</p>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Status Card */}
        <div className={`rounded-xl shadow-sm p-6 ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}>
          {order.status === 'cancelled' ? (
            <div className="text-center py-8">
              <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 ${isDark ? 'bg-red-500/20' : 'bg-red-100'}`}>
                <AlertCircle className="w-10 h-10 text-red-600" />
              </div>
              <h2 className="text-2xl font-bold text-red-600 mb-2">Ordine Annullato</h2>
              <p className={isDark ? 'text-gray-400' : 'text-gray-500'}>{order.cancellationReason || 'L\'ordine è stato annullato'}</p>
            </div>
          ) : (
            <>
              {/* Waiting for rider */}
              {order.status === 'pending' && order.riderOfferStatus === 'pending' && (
                <div className={`rounded-lg p-4 mb-6 ${isDark ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-orange-50 border border-orange-200'}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className={`font-bold ${isDark ? 'text-amber-400' : 'text-orange-800'}`}>In attesa di un rider</h3>
                      <p className={`text-sm ${isDark ? 'text-amber-400/80' : 'text-orange-600'}`}>Un rider accetterà presto la consegna</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm ${isDark ? 'text-amber-400/80' : 'text-orange-600'}`}>Tempo rimanente</p>
                      <p className={`text-2xl font-bold ${isDark ? 'text-amber-400' : 'text-orange-800'}`}>{timeRemaining}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Progress Steps */}
              <div className="relative">
                {statusSteps.map((step, index) => {
                  const StepIcon = step.icon;
                  const isCompleted = index < currentStepIndex;
                  const isCurrent = index === currentStepIndex;
                  void (index > currentStepIndex); // isPending - used for styling logic

                  return (
                    <div key={step.key} className="flex items-start mb-6 last:mb-0">
                      {/* Line */}
                      {index < statusSteps.length - 1 && (
                        <div
                          className={`absolute left-5 w-0.5 h-12 mt-10 ${
                            isCompleted ? 'bg-green-500' : isDark ? 'bg-gray-700' : 'bg-gray-200'
                          }`}
                          style={{ marginLeft: '-1px' }}
                        />
                      )}

                      {/* Icon */}
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                          isCompleted
                            ? 'bg-green-500 text-white'
                            : isCurrent
                            ? isDark ? 'bg-amber-500 text-gray-900 animate-pulse' : 'bg-orange-500 text-white animate-pulse'
                            : isDark ? 'bg-gray-700 text-gray-500' : 'bg-gray-200 text-gray-400'
                        }`}
                      >
                        {isCompleted ? (
                          <Check className="w-5 h-5" />
                        ) : (
                          <StepIcon className="w-5 h-5" />
                        )}
                      </div>

                      {/* Text */}
                      <div className="ml-4">
                        <h4
                          className={`font-medium ${
                            isCompleted || isCurrent ? (isDark ? 'text-white' : 'text-gray-900') : (isDark ? 'text-gray-500' : 'text-gray-400')
                          }`}
                        >
                          {step.label}
                        </h4>
                        <p className={`text-sm ${isCurrent ? (isDark ? 'text-amber-400' : 'text-orange-600') : (isDark ? 'text-gray-400' : 'text-gray-500')}`}>
                          {step.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Rider Info */}
        {order.riderId && order.status !== 'cancelled' && (
          <div className={`rounded-xl shadow-sm p-6 ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}>
            <h3 className={`font-bold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Il tuo Rider</h3>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className={`w-14 h-14 rounded-full flex items-center justify-center ${isDark ? 'bg-amber-500/20' : 'bg-orange-100'}`}>
                  <Bike className={`w-7 h-7 ${isDark ? 'text-amber-400' : 'text-orange-600'}`} />
                </div>
                <div>
                  <p className={`font-bold text-lg ${isDark ? 'text-white' : 'text-gray-900'}`}>{order.riderName}</p>
                  <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Rider Ibiza</p>
                </div>
              </div>
              {order.riderPhone && (
                <a
                  href={`tel:${order.riderPhone}`}
                  className="bg-green-500 text-white p-3 rounded-full hover:bg-green-600 transition-colors"
                >
                  <Phone className="w-6 h-6" />
                </a>
              )}
            </div>
          </div>
        )}

        {/* Order Details */}
        <div className={`rounded-xl shadow-sm p-6 ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}>
          <h3 className={`font-bold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Dettagli Ordine</h3>
          
          <div className="space-y-4">
            <div>
              <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Ristorante</p>
              <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{order.restaurantName}</p>
            </div>
            
            <div>
              <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Indirizzo di consegna</p>
              <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{order.deliveryAddress}</p>
            </div>

            <div className={`border-t pt-4 ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
              <p className={`text-sm mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Prodotti</p>
              {order.items.map((item, index) => (
                <div key={index} className="flex justify-between py-1">
                  <span className={isDark ? 'text-gray-300' : 'text-gray-900'}>{item.quantity}x {item.name}</span>
                  <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>€{(item.price * item.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className={`border-t pt-4 space-y-2 ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
              <div className="flex justify-between text-sm">
                <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Subtotale</span>
                <span className={isDark ? 'text-gray-300' : 'text-gray-900'}>€{order.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Consegna</span>
                <span className={isDark ? 'text-gray-300' : 'text-gray-900'}>€{order.deliveryFee.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Commissione servizio</span>
                <span className={isDark ? 'text-gray-300' : 'text-gray-900'}>€{order.serviceFee.toFixed(2)}</span>
              </div>
              <div className={`flex justify-between font-bold text-lg pt-2 border-t ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
                <span className={isDark ? 'text-white' : 'text-gray-900'}>Totale</span>
                <span className={isDark ? 'text-amber-400' : 'text-orange-600'}>€{order.total.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Payment Info */}
        <div className={`rounded-xl shadow-sm p-6 ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}>
          <h3 className={`font-bold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Pagamento</h3>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isDark ? 'bg-green-500/20' : 'bg-green-100'}`}>
                <Check className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>Pagamento completato</p>
                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>ID: {order.paymentId}</p>
              </div>
            </div>
            <span className="text-green-600 font-bold">€{order.total.toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
