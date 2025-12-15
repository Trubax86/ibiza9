import { useState, useEffect } from 'react';
import { X, Clock, Minus, Plus, Trash2, CreditCard, MessageCircle, MapPin, AlertCircle } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { getAuth } from 'firebase/auth';
import { getFirestore, collection, addDoc, serverTimestamp, doc, getDoc, onSnapshot } from 'firebase/firestore';
import { getFirebaseApp } from '../config/firebase';

interface ServiceCartPanelProps {
  onClose: () => void;
}

export default function ServiceCartPanel({ onClose }: ServiceCartPanelProps) {
  const { t } = useLanguage();
  const { isDark } = useTheme();
  const sp = (t.serviceProviderDashboard as any);
  const { serviceItems: items, providerName, removeServiceItem, updateServiceHours, updateServiceDetails, clearServiceCart, getServiceTotal } = useCart();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [step, setStep] = useState<'cart' | 'details' | 'payment'>('cart');
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [providerInactive, setProviderInactive] = useState(false);
  const [showInactiveDialog, setShowInactiveDialog] = useState(false);
  const [contactInfo, setContactInfo] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    notes: '',
  });

  // Real-time listener for provider isActive status
  useEffect(() => {
    if (items.length === 0) return;

    const providerId = items[0]?.providerId;
    if (!providerId) return;

    let unsubscribe: (() => void) | null = null;

    const setupListener = async () => {
      try {
        const app = getFirebaseApp();
        const db = getFirestore(app);

        // Listen to service provider document for isActive changes
        unsubscribe = onSnapshot(doc(db, 'serviceProviders', providerId), (docSnapshot) => {
          if (docSnapshot.exists()) {
            const data = docSnapshot.data();
            const isActive = data.isActive !== false;
            if (!isActive && !providerInactive) {
              setProviderInactive(true);
              setShowInactiveDialog(true);
            } else if (isActive) {
              setProviderInactive(false);
            }
          }
        });
      } catch (error) {
        console.error('Error setting up provider listener:', error);
      }
    };

    setupListener();

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [items]);

  // Pre-fill contact info from user profile
  useEffect(() => {
    const loadUserProfile = async () => {
      try {
        const app = getFirebaseApp();
        const auth = getAuth(app);
        const db = getFirestore(app);
        
        if (auth.currentUser) {
          const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data();
            
            // Build address from profile
            let fullAddress = '';
            if (userData.address) {
              if (typeof userData.address === 'string') {
                fullAddress = userData.address;
              } else if (typeof userData.address === 'object') {
                const parts = [];
                if (userData.address.street) parts.push(userData.address.street);
                if (userData.address.streetNumber) parts.push(userData.address.streetNumber);
                if (userData.address.city) parts.push(userData.address.city);
                if (userData.address.postalCode) parts.push(userData.address.postalCode);
                fullAddress = parts.join(', ');
              }
            }
            if (!fullAddress && userData.city) {
              fullAddress = userData.city;
            }
            
            setContactInfo({
              name: userData.firstName && userData.lastName 
                ? `${userData.firstName} ${userData.lastName}` 
                : userData.displayName || auth.currentUser.displayName || '',
              phone: userData.phone || userData.phoneNumber || '',
              email: userData.email || auth.currentUser.email || '',
              address: fullAddress,
              notes: '',
            });
          } else {
            // No user doc, use auth data
            setContactInfo(prev => ({
              ...prev,
              name: auth.currentUser?.displayName || '',
              email: auth.currentUser?.email || '',
            }));
          }
        }
      } catch (error) {
        console.error('Error loading user profile:', error);
      } finally {
        setIsLoadingProfile(false);
      }
    };
    
    loadUserProfile();
  }, []);

  const handleSubmitRequest = async () => {
    if (items.length === 0) return;
    
    // Check if provider is inactive before processing
    if (providerInactive) {
      setShowInactiveDialog(true);
      return;
    }
    
    setIsSubmitting(true);
    try {
      const app = getFirebaseApp();
      const auth = getAuth(app);
      const db = getFirestore(app);
      
      const user = auth.currentUser;
      
      // Create service request - sanitize undefined values for Firestore
      const requestData = {
        providerId: items[0].providerId || '',
        providerName: items[0].providerName || '',
        userId: user?.uid || null,
        userName: contactInfo.name || user?.displayName || 'Cliente',
        userEmail: contactInfo.email || user?.email || '',
        userPhone: contactInfo.phone || '',
        interventionAddress: contactInfo.address || '',
        items: items.map(item => ({
          serviceId: item.serviceId || '',
          serviceName: item.serviceName || '',
          title: item.title || '',
          description: item.description || '',
          price: item.price || 0,
          priceType: item.priceType || 'hourly',
          hours: item.hours || 1,
          date: item.preferredDate || '',
          time: item.preferredTime || '',
          notes: item.notes || '',
        })),
        total: getServiceTotal() || 0,
        status: 'pending',
        notes: contactInfo.notes || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      
      const requestRef = await addDoc(collection(db, 'serviceRequests'), requestData);
      
      // Send notification to service provider
      const notificationData = {
        type: 'service_request',
        title: 'Nuova Richiesta Servizio',
        message: `${contactInfo.name || 'Un cliente'} ha richiesto un servizio: ${items.map(i => i.title).join(', ')}`,
        recipientId: items[0].providerId,
        senderId: user?.uid || null,
        senderName: contactInfo.name || 'Cliente',
        requestId: requestRef.id,
        interventionAddress: contactInfo.address || '',
        total: getServiceTotal() || 0,
        read: false,
        createdAt: serverTimestamp(),
      };
      
      await addDoc(collection(db, 'notifications'), notificationData);
      
      // Don't clear cart - keep items until payment is completed
      // The cart will be cleared when the service is paid for
      alert(sp?.requestSentSuccess || 'Request sent successfully!');
      onClose();
    } catch (error) {
      console.error('Error submitting request:', error);
      alert(sp?.requestSentError || 'Error sending request. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatPrice = (item: typeof items[0]) => {
    if (item.priceType === 'hourly') {
      return `€${item.price}/h × ${item.hours}h = €${(item.price * item.hours).toFixed(2)}`;
    }
    return `€${item.price.toFixed(2)}${item.priceType === 'starting_from' ? '+' : ''}`;
  };

  return (
    <>
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      
      {/* Panel */}
      <div className={`relative w-full max-w-lg max-h-[90vh] rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col ${isDark ? 'bg-gray-800' : 'bg-white'}`}>
        {/* Header */}
        <div className={`text-white px-6 py-4 flex items-center justify-between ${isDark ? 'bg-gradient-to-r from-amber-600 to-amber-500' : 'bg-gradient-to-r from-blue-600 to-indigo-600'}`}>
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <MessageCircle className="w-5 h-5" />
              {sp?.requestServiceTitle || 'Request Service'}
            </h2>
            {providerName && (
              <p className="text-sm text-white/80">{sp?.from || 'from'} {providerName}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="text-center py-12">
                  <MessageCircle className={`w-16 h-16 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
                  <p className={isDark ? 'text-gray-400' : 'text-gray-500'}>{sp?.noServiceSelected || 'No service selected'}</p>
                  <p className={`text-sm mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{sp?.addServicesToProceed || 'Add services to proceed'}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {items.map((item) => (
                    <div key={item.serviceId} className={`rounded-xl p-4 ${isDark ? 'bg-gray-700' : 'bg-gray-50'}`}>
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{item.title}</h3>
                          <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{item.serviceName}</p>
                        </div>
                        <button
                          onClick={() => removeServiceItem(item.serviceId)}
                          className={`p-1 rounded ${isDark ? 'text-red-400 hover:bg-red-500/20' : 'text-red-500 hover:bg-red-50'}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      
                      {/* Hours selector for hourly services */}
                      {item.priceType === 'hourly' && (
                        <div className="flex items-center gap-3 mb-3">
                          <Clock className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                          <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{sp?.hoursRequired || 'Hours required'}:</span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => updateServiceHours(item.serviceId, Math.max(1, item.hours - 1))}
                              className={`w-8 h-8 flex items-center justify-center rounded-full ${isDark ? 'bg-gray-600 hover:bg-gray-500 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className={`w-8 text-center font-semibold ${isDark ? 'text-white' : ''}`}>{item.hours}</span>
                            <button
                              onClick={() => updateServiceHours(item.serviceId, item.hours + 1)}
                              className={`w-8 h-8 flex items-center justify-center rounded-full ${isDark ? 'bg-gray-600 hover:bg-gray-500 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}
                      
                      {/* Date/Time selector */}
                      <div className="grid grid-cols-2 gap-2 mb-3">
                        <div>
                          <label className={`text-xs mb-1 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{sp?.preferredDate || 'Preferred date'}</label>
                          <input
                            type="date"
                            value={item.preferredDate || ''}
                            onChange={(e) => updateServiceDetails(item.serviceId, { preferredDate: e.target.value })}
                            className={`w-full px-3 py-2 text-sm rounded-lg ${isDark ? 'bg-gray-600 border-gray-500 text-white' : 'border border-gray-200'}`}
                            min={new Date().toISOString().split('T')[0]}
                          />
                        </div>
                        <div>
                          <label className={`text-xs mb-1 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{sp?.preferredTime || 'Preferred time'}</label>
                          <input
                            type="time"
                            value={item.preferredTime || ''}
                            onChange={(e) => updateServiceDetails(item.serviceId, { preferredTime: e.target.value })}
                            className={`w-full px-3 py-2 text-sm rounded-lg ${isDark ? 'bg-gray-600 border-gray-500 text-white' : 'border border-gray-200'}`}
                          />
                        </div>
                      </div>
                      
                      {/* Notes */}
                      <div>
                        <label className={`text-xs mb-1 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{sp?.additionalNotes || 'Additional notes'}</label>
                        <textarea
                          value={item.notes || ''}
                          onChange={(e) => updateServiceDetails(item.serviceId, { notes: e.target.value })}
                          className={`w-full px-3 py-2 text-sm rounded-lg resize-none ${isDark ? 'bg-gray-600 border-gray-500 text-white placeholder-gray-400' : 'border border-gray-200'}`}
                          rows={2}
                          placeholder={sp?.describeYourNeeds || 'Describe your needs...'}
                        />
                      </div>
                      
                      {/* Price */}
                      <div className={`mt-3 pt-3 border-t flex justify-between items-center ${isDark ? 'border-gray-600' : 'border-gray-200'}`}>
                        <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{sp?.price || 'Price'}:</span>
                        <span className={`font-bold ${isDark ? 'text-amber-400' : 'text-blue-600'}`}>{formatPrice(item)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {step === 'details' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{sp?.yourContactData || 'Your contact details'}</h3>
                {isLoadingProfile && (
                  <span className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{sp?.loading || 'Loading...'}</span>
                )}
              </div>
              
              <div>
                <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{sp?.name || 'Name'} *</label>
                <input
                  type="text"
                  value={contactInfo.name}
                  onChange={(e) => setContactInfo({ ...contactInfo, name: e.target.value })}
                  className={`w-full px-4 py-2 rounded-lg focus:ring-2 ${isDark ? 'bg-gray-700 border-gray-600 text-white focus:ring-amber-500' : 'border border-gray-300 focus:ring-blue-500'}`}
                  placeholder={sp?.yourName || 'Your name'}
                  required
                />
              </div>
              
              <div>
                <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{sp?.phone || 'Phone'} *</label>
                <input
                  type="tel"
                  value={contactInfo.phone}
                  onChange={(e) => setContactInfo({ ...contactInfo, phone: e.target.value })}
                  className={`w-full px-4 py-2 rounded-lg focus:ring-2 ${isDark ? 'bg-gray-700 border-gray-600 text-white focus:ring-amber-500' : 'border border-gray-300 focus:ring-blue-500'}`}
                  placeholder="+39 123 456 7890"
                  required
                />
              </div>
              
              <div>
                <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{sp?.email || 'Email'}</label>
                <input
                  type="email"
                  value={contactInfo.email}
                  onChange={(e) => setContactInfo({ ...contactInfo, email: e.target.value })}
                  className={`w-full px-4 py-2 rounded-lg focus:ring-2 ${isDark ? 'bg-gray-700 border-gray-600 text-white focus:ring-amber-500' : 'border border-gray-300 focus:ring-blue-500'}`}
                  placeholder="email@example.com"
                />
              </div>
              
              <div>
                <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                  <span className="flex items-center gap-1">
                    <MapPin className={`w-4 h-4 ${isDark ? 'text-amber-400' : ''}`} />
                    {sp?.interventionAddress || 'Service Address'} *
                  </span>
                </label>
                <input
                  type="text"
                  value={contactInfo.address}
                  onChange={(e) => setContactInfo({ ...contactInfo, address: e.target.value })}
                  className={`w-full px-4 py-2 rounded-lg focus:ring-2 ${isDark ? 'bg-gray-700 border-gray-600 text-white focus:ring-amber-500' : 'border border-gray-300 focus:ring-blue-500'}`}
                  placeholder={sp?.addressPlaceholder || 'Street, number, city'}
                  required
                />
                <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                  {sp?.whereServicePerformed || 'Where the service should be performed'}
                </p>
              </div>
              
              <div>
                <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{sp?.generalNotes || 'General notes'}</label>
                <textarea
                  value={contactInfo.notes}
                  onChange={(e) => setContactInfo({ ...contactInfo, notes: e.target.value })}
                  className={`w-full px-4 py-2 rounded-lg focus:ring-2 resize-none ${isDark ? 'bg-gray-700 border-gray-600 text-white placeholder-gray-400 focus:ring-amber-500' : 'border border-gray-300 focus:ring-blue-500'}`}
                  rows={3}
                  placeholder={sp?.otherUsefulInfo || 'Other useful info (intercom, floor, access...)...'}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={`border-t p-4 ${isDark ? 'border-gray-700 bg-gray-700' : 'border-gray-200 bg-gray-50'}`}>
          {/* Total */}
          {items.length > 0 && (
            <div className="flex justify-between items-center mb-4">
              <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>{sp?.estimatedTotal || 'Estimated total'}:</span>
              <span className={`text-2xl font-bold ${isDark ? 'text-amber-400' : 'text-blue-600'}`}>€{getServiceTotal().toFixed(2)}</span>
            </div>
          )}
          
          {/* Actions */}
          <div className="flex gap-3">
            {step === 'cart' && items.length > 0 && (
              <>
                <button
                  onClick={clearServiceCart}
                  className={`flex-1 px-4 py-3 rounded-lg transition-colors ${isDark ? 'border border-gray-600 text-gray-300 hover:bg-gray-600' : 'border border-gray-300 text-gray-700 hover:bg-gray-100'}`}
                >
                  {sp?.emptyCart || 'Empty'}
                </button>
                <button
                  onClick={() => setStep('details')}
                  className={`flex-1 px-4 py-3 rounded-lg font-medium transition-colors ${isDark ? 'bg-amber-500 text-gray-900 hover:bg-amber-400' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
                >
                  {sp?.continue || 'Continue'}
                </button>
              </>
            )}
            
            {step === 'details' && (
              <>
                <button
                  onClick={() => setStep('cart')}
                  className={`flex-1 px-4 py-3 rounded-lg transition-colors ${isDark ? 'border border-gray-600 text-gray-300 hover:bg-gray-600' : 'border border-gray-300 text-gray-700 hover:bg-gray-100'}`}
                >
                  {sp?.back || 'Back'}
                </button>
                <button
                  onClick={handleSubmitRequest}
                  disabled={isSubmitting || !contactInfo.name || !contactInfo.phone || !contactInfo.address}
                  className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <CreditCard className="w-5 h-5" />
                      {sp?.sendRequest || 'Send Request'}
                    </>
                  )}
                </button>
              </>
            )}
          </div>
          
          <p className={`text-xs text-center mt-3 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
            💳 {sp?.paymentAfterConfirmation || 'Payment will be made after provider confirmation'}
          </p>
        </div>
      </div>
    </div>

    {/* Inactive Provider Dialog */}
    {showInactiveDialog && (
      <div 
        className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4"
        onClick={() => setShowInactiveDialog(false)}
      >
        <div 
          className={`rounded-2xl shadow-xl max-w-sm w-full p-6 text-center ${isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white'}`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${isDark ? 'bg-red-500/20' : 'bg-red-100'}`}>
            <AlertCircle className={`w-8 h-8 ${isDark ? 'text-red-400' : 'text-red-500'}`} />
          </div>
          <h3 className={`text-xl font-bold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
            {sp?.serviceUnavailable || 'Service Unavailable'}
          </h3>
          <p className={`mb-6 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
            {sp?.serviceUnavailableMessage || 'This service is not currently available. Your cart will be cleared.'}
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => {
                setShowInactiveDialog(false);
              }}
              className={`flex-1 px-4 py-3 rounded-xl font-medium transition-colors ${isDark ? 'border border-gray-600 text-gray-300 hover:bg-gray-700' : 'border border-gray-300 text-gray-700 hover:bg-gray-50'}`}
            >
              {t.common.cancel}
            </button>
            <button
              onClick={() => {
                clearServiceCart();
                setShowInactiveDialog(false);
                onClose();
              }}
              className="flex-1 px-4 py-3 bg-red-600 text-white rounded-xl font-medium hover:bg-red-700 transition-colors"
            >
              {sp?.emptyCart || 'Clear Cart'}
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
