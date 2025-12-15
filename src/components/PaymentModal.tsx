import { useState, useEffect } from 'react';
import { X, CreditCard, Check, Loader2, AlertCircle, Bitcoin, Copy, CheckCircle, Banknote, MapPin, Phone } from 'lucide-react';
import { calculateEarnings } from '../services/stripeService';
import { getApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../context/ThemeContext';

export type PaymentMethod = 'card' | 'paypal' | 'crypto' | 'cash';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPaymentSuccess: (paymentDetails: PaymentDetails) => void;
  total: number;
  deliveryFee: number;
  minimumOrder: number;
  restaurantName: string;
  defaultMethod?: PaymentMethod;
  deliveryAddress?: string;
  userPhone?: string;
}

export interface PaymentDetails {
  paymentId: string;
  amount: number;
  method: string;
  timestamp: Date;
  // Per pagamento in contanti
  cashPayment?: {
    billsUsed: number[];  // Banconote usate
    totalGiven: number;   // Totale dato
    change: number;       // Resto da dare
  };
  // Split dei guadagni
  earnings: {
    restaurant: number;  // 85% del subtotale
    rider: number;       // €2.50 fisso per consegna
    zoneManager: number; // €0.50 fisso per ordine
    platform: number;    // 15% subtotale + commissione servizio
  };
}

export default function PaymentModal({
  isOpen,
  onClose,
  onPaymentSuccess,
  total,
  deliveryFee,
  minimumOrder,
  restaurantName,
  defaultMethod,
  deliveryAddress: initialAddress = '',
  userPhone: initialPhone = '',
}: PaymentModalProps) {
  const { t } = useLanguage();
  const { isDark } = useTheme();
  const [step, setStep] = useState<'form' | 'processing' | 'success' | 'error'>('form');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(defaultMethod || 'card');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [paypalEmail, setPaypalEmail] = useState('');
  const [cryptoCopied, setCryptoCopied] = useState(false);
  const [error, setError] = useState('');
  // Cash payment state
  const [selectedBills, setSelectedBills] = useState<number[]>([]);
  // Delivery address state
  const [address, setAddress] = useState(initialAddress);
  const [phone, setPhone] = useState(initialPhone);
  
  // Demo crypto wallet address
  const cryptoWalletAddress = '0x742d35Cc6634C0532925a3b844Bc454e4438f44e';
  
  // Update address/phone when props change
  useEffect(() => {
    if (initialAddress) setAddress(initialAddress);
    if (initialPhone) setPhone(initialPhone);
  }, [initialAddress, initialPhone]);
  
  // Available bill denominations
  const billDenominations = [5, 10, 20, 50, 100, 200];

  // Usa il servizio centralizzato per i calcoli
  const subtotal = total - deliveryFee;
  const earningsData = calculateEarnings(subtotal);
  const serviceFee = earningsData.serviceFee;
  const finalTotal = earningsData.total;
  
  // Calculate cash total and change
  const cashTotal = selectedBills.reduce((sum, bill) => sum + bill, 0);
  const cashChange = cashTotal - finalTotal;
  
  // Load user's default payment method
  useEffect(() => {
    const loadDefaultMethod = async () => {
      if (defaultMethod) {
        setPaymentMethod(defaultMethod);
        return;
      }
      
      try {
        const app = getApp();
        const auth = getAuth(app);
        const db = getFirestore(app);
        
        if (auth.currentUser) {
          const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
          if (userDoc.exists()) {
            const data = userDoc.data();
            if (data.paymentMethod?.type) {
              setPaymentMethod(data.paymentMethod.type as PaymentMethod);
              if (data.paymentMethod.paypalEmail) {
                setPaypalEmail(data.paymentMethod.paypalEmail);
              }
            }
          }
        }
      } catch (err) {
        console.error('Error loading default payment method:', err);
      }
    };
    
    if (isOpen) {
      loadDefaultMethod();
    }
  }, [isOpen, defaultMethod]);

  // Calcolo split guadagni usando il servizio
  const getEarnings = () => earningsData.earnings;

  const formatCardNumber = (value: string) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    const matches = v.match(/\d{4,16}/g);
    const match = (matches && matches[0]) || '';
    const parts = [];
    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }
    return parts.length ? parts.join(' ') : value;
  };

  const formatExpiry = (value: string) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    if (v.length >= 2) {
      return v.substring(0, 2) + '/' + v.substring(2, 4);
    }
    return v;
  };

  const validateForm = () => {
    if (subtotal < minimumOrder) {
      setError(`Ordine minimo €${minimumOrder}`);
      return false;
    }
    
    if (paymentMethod === 'card') {
      if (cardNumber.replace(/\s/g, '').length < 16) {
        setError('Numero carta non valido');
        return false;
      }
      if (expiry.length < 5) {
        setError('Data scadenza non valida');
        return false;
      }
      if (cvv.length < 3) {
        setError('CVV non valido');
        return false;
      }
      if (cardHolder.length < 3) {
        setError('Nome titolare non valido');
        return false;
      }
    }
    
    if (paymentMethod === 'paypal') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(paypalEmail)) {
        setError('Email PayPal non valida');
        return false;
      }
    }
    
    if (paymentMethod === 'cash') {
      if (cashTotal < finalTotal) {
        setError(`Seleziona banconote per almeno €${finalTotal.toFixed(2)}`);
        return false;
      }
    }
    
    // Crypto doesn't need validation - user confirms they sent payment
    return true;
  };
  
  const addBill = (bill: number) => {
    setSelectedBills([...selectedBills, bill]);
  };
  
  const removeBill = (index: number) => {
    setSelectedBills(selectedBills.filter((_, i) => i !== index));
  };
  
  const clearBills = () => {
    setSelectedBills([]);
  };
  
  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCryptoCopied(true);
      setTimeout(() => setCryptoCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handlePayment = async () => {
    setError('');
    
    if (!validateForm()) return;
    
    setStep('processing');
    
    // Simula elaborazione pagamento (2 secondi)
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Demo: pagamento sempre riuscito
    const paymentDetails: PaymentDetails = {
      paymentId: `PAY_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      amount: finalTotal,
      method: paymentMethod,
      timestamp: new Date(),
      earnings: getEarnings(),
      ...(paymentMethod === 'cash' && {
        cashPayment: {
          billsUsed: selectedBills,
          totalGiven: cashTotal,
          change: cashChange,
        },
      }),
    };
    
    setStep('success');
    
    // Dopo 1.5 secondi, chiudi e notifica successo
    setTimeout(() => {
      onPaymentSuccess(paymentDetails);
    }, 1500);
  };

  const resetForm = () => {
    setStep('form');
    setPaymentMethod(defaultMethod || 'card');
    setCardNumber('');
    setExpiry('');
    setCvv('');
    setCardHolder('');
    setPaypalEmail('');
    setCryptoCopied(false);
    setSelectedBills([]);
    setError('');
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overscroll-none"
      style={{ touchAction: 'none' }}
      onClick={(e) => {
        if (e.target === e.currentTarget && step === 'form') {
          resetForm();
          onClose();
        }
      }}
    >
      <div 
        className={`rounded-2xl max-w-md w-full max-h-[90vh] flex flex-col shadow-2xl ${isDark ? 'bg-gray-800' : 'bg-white'}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header - Fixed */}
        <div className={`p-6 text-white flex-shrink-0 rounded-t-2xl ${isDark ? 'bg-gradient-to-r from-amber-600 to-amber-500' : 'bg-gradient-to-r from-orange-500 to-orange-600'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <CreditCard className="w-8 h-8" />
              <div>
                <h2 className="text-xl font-bold">{t.payments.completePayment}</h2>
                <p className={`text-sm ${isDark ? 'text-amber-100' : 'text-orange-100'}`}>{restaurantName}</p>
              </div>
            </div>
            {step === 'form' && (
              <button
                onClick={() => { resetForm(); onClose(); }}
                className="p-2 hover:bg-white/20 rounded-full transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            )}
          </div>
        </div>

        {/* Content - Scrollable */}
        <div className="p-6 overflow-y-auto flex-1 overscroll-contain scrollbar-modern">
          {step === 'form' && (
            <>
              {/* Delivery Address Section - Read Only */}
              <div className={`rounded-lg p-4 mb-4 border ${isDark ? 'bg-amber-500/10 border-amber-500/30' : 'bg-orange-50 border-orange-100'}`}>
                <div className="flex items-center gap-2 mb-2">
                  <MapPin className={`w-5 h-5 ${isDark ? 'text-amber-400' : 'text-orange-600'}`} />
                  <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{t.cart.deliveryAddress}</span>
                </div>
                <div className="space-y-1">
                  <p className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                    {address || <span className={`italic ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{t.common.noAddressSet || 'No address set'}</span>}
                  </p>
                  {phone && (
                    <div className="flex items-center gap-1.5 text-sm text-gray-500">
                      <Phone className="w-3.5 h-3.5" />
                      <span>{phone}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Riepilogo */}
              <div className={`rounded-lg p-4 mb-6 ${isDark ? 'bg-gray-700' : 'bg-gray-50'}`}>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>{t.payments.orderTotal}</span>
                    <span>€{subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>{t.payments.deliveryFee}</span>
                    <span>€{deliveryFee.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>{t.payments.serviceFee} (5%)</span>
                    <span>€{serviceFee.toFixed(2)}</span>
                  </div>
                  <div className={`border-t pt-2 flex justify-between font-bold text-lg ${isDark ? 'border-gray-600' : ''}`}>
                    <span className={isDark ? 'text-white' : ''}>{t.payments.total}</span>
                    <span className={isDark ? 'text-amber-400' : 'text-orange-600'}>€{finalTotal.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Payment Method Selector */}
              <div className="mb-6">
                <label className={`block text-sm font-medium mb-3 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                  {t.payments.selectPaymentMethod}
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {/* Carta di Credito */}
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1 ${
                      paymentMethod === 'card'
                        ? isDark ? 'border-amber-500 bg-amber-500/10 shadow-md' : 'border-orange-500 bg-orange-50 shadow-md'
                        : isDark ? 'border-gray-600 hover:border-gray-500 bg-gray-700' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <CreditCard className={`w-5 h-5 ${paymentMethod === 'card' ? (isDark ? 'text-amber-400' : 'text-orange-600') : (isDark ? 'text-gray-400' : 'text-gray-500')}`} />
                    <span className={`text-xs font-medium ${paymentMethod === 'card' ? (isDark ? 'text-amber-400' : 'text-orange-600') : (isDark ? 'text-gray-400' : 'text-gray-600')}`}>
                      {t.payments.creditCard}
                    </span>
                  </button>
                  
                  {/* PayPal */}
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('paypal')}
                    className={`p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1 ${
                      paymentMethod === 'paypal'
                        ? isDark ? 'border-blue-500 bg-blue-500/10 shadow-md' : 'border-blue-500 bg-blue-50 shadow-md'
                        : isDark ? 'border-gray-600 hover:border-gray-500 bg-gray-700' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <svg className={`w-5 h-5 ${paymentMethod === 'paypal' ? 'text-blue-600' : (isDark ? 'text-gray-400' : 'text-gray-500')}`} viewBox="0 0 24 24" fill="currentColor">
                      <path d="M7.076 21.337H2.47a.641.641 0 0 1-.633-.74L4.944 3.72a.77.77 0 0 1 .757-.629h6.724c2.332 0 4.058.625 5.13 1.86.972 1.12 1.258 2.574.85 4.32-.014.06-.03.12-.044.18-.014.06-.03.12-.046.177l-.002.008c-.68 2.88-2.592 4.72-5.396 5.19-.386.065-.8.097-1.236.097H9.13a.77.77 0 0 0-.758.63l-.93 5.784a.641.641 0 0 1-.633.54h-.733v-.54zm12.59-13.147c-.06.25-.13.5-.21.75-.68 2.13-2.13 3.49-4.33 4.05-.39.1-.8.15-1.24.15H11.3l-1.04 6.58h2.87a.64.64 0 0 0 .63-.54l.78-4.94a.77.77 0 0 1 .76-.63h1.55c2.8-.47 4.72-2.31 5.4-5.19.01-.06.03-.12.04-.18.41-1.75.12-3.2-.85-4.32-.97-1.12-2.8-1.86-5.13-1.86h-.52c.8.94 1.22 2.17 1.08 3.71-.03.31-.08.62-.14.93-.01.05-.02.1-.03.15l-.01.05c-.02.08-.04.16-.06.24z"/>
                    </svg>
                    <span className={`text-xs font-medium ${paymentMethod === 'paypal' ? 'text-blue-600' : (isDark ? 'text-gray-400' : 'text-gray-600')}`}>
                      PayPal
                    </span>
                  </button>
                  
                  {/* Crypto */}
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('crypto')}
                    className={`p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1 ${
                      paymentMethod === 'crypto'
                        ? isDark ? 'border-yellow-500 bg-yellow-500/10 shadow-md' : 'border-yellow-500 bg-yellow-50 shadow-md'
                        : isDark ? 'border-gray-600 hover:border-gray-500 bg-gray-700' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <Bitcoin className={`w-5 h-5 ${paymentMethod === 'crypto' ? 'text-yellow-600' : (isDark ? 'text-gray-400' : 'text-gray-500')}`} />
                    <span className={`text-xs font-medium ${paymentMethod === 'crypto' ? 'text-yellow-600' : (isDark ? 'text-gray-400' : 'text-gray-600')}`}>
                      Crypto
                    </span>
                  </button>
                  
                  {/* Contanti */}
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cash')}
                    className={`p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1 ${
                      paymentMethod === 'cash'
                        ? isDark ? 'border-green-500 bg-green-500/10 shadow-md' : 'border-green-500 bg-green-50 shadow-md'
                        : isDark ? 'border-gray-600 hover:border-gray-500 bg-gray-700' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <Banknote className={`w-5 h-5 ${paymentMethod === 'cash' ? 'text-green-600' : (isDark ? 'text-gray-400' : 'text-gray-500')}`} />
                    <span className={`text-xs font-medium ${paymentMethod === 'cash' ? 'text-green-600' : (isDark ? 'text-gray-400' : 'text-gray-600')}`}>
                      {t.payments.cash}
                    </span>
                  </button>
                </div>
              </div>

              {/* Card Payment Form */}
              {paymentMethod === 'card' && (
                <div className="space-y-4">
                  <div>
                    <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      {t.payments.cardNumber}
                    </label>
                    <input
                      type="text"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                      placeholder="1234 5678 9012 3456"
                      maxLength={19}
                      className={`w-full px-4 py-3 rounded-lg focus:ring-2 focus:border-transparent ${isDark ? 'bg-gray-700 border-gray-600 text-white focus:ring-amber-500' : 'border border-gray-300 focus:ring-orange-500'}`}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                        {t.payments.expiryDate}
                      </label>
                      <input
                        type="text"
                        value={expiry}
                        onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                        placeholder="MM/YY"
                        maxLength={5}
                        className={`w-full px-4 py-3 rounded-lg focus:ring-2 focus:border-transparent ${isDark ? 'bg-gray-700 border-gray-600 text-white focus:ring-amber-500' : 'border border-gray-300 focus:ring-orange-500'}`}
                      />
                    </div>
                    <div>
                      <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                        CVV
                      </label>
                      <input
                        type="text"
                        value={cvv}
                        onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="123"
                        maxLength={4}
                        className={`w-full px-4 py-3 rounded-lg focus:ring-2 focus:border-transparent ${isDark ? 'bg-gray-700 border-gray-600 text-white focus:ring-amber-500' : 'border border-gray-300 focus:ring-orange-500'}`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      {t.payments.nameOnCard}
                    </label>
                    <input
                      type="text"
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                      placeholder="MARIO ROSSI"
                      className={`w-full px-4 py-3 rounded-lg focus:ring-2 focus:border-transparent ${isDark ? 'bg-gray-700 border-gray-600 text-white focus:ring-amber-500' : 'border border-gray-300 focus:ring-orange-500'}`}
                    />
                  </div>
                </div>
              )}

              {/* PayPal Payment Form */}
              {paymentMethod === 'paypal' && (
                <div className="space-y-4">
                  <div className="bg-blue-50 rounded-lg p-4 mb-4">
                    <div className="flex items-center gap-3 mb-2">
                      <img 
                        src="https://www.paypalobjects.com/webstatic/mktg/logo/pp_cc_mark_37x23.jpg" 
                        alt="PayPal" 
                        className="h-6"
                      />
                      <span className="font-medium text-blue-800">{t.payments.paypalPayment}</span>
                    </div>
                    <p className="text-sm text-blue-600">
                      {t.payments.paypalRedirect}
                    </p>
                  </div>
                  <div>
                    <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      PayPal Email
                    </label>
                    <input
                      type="email"
                      value={paypalEmail}
                      onChange={(e) => setPaypalEmail(e.target.value)}
                      placeholder={t.payments.paypalEmailPlaceholder}
                      className={`w-full px-4 py-3 rounded-lg focus:ring-2 focus:border-transparent ${isDark ? 'bg-gray-700 border-gray-600 text-white focus:ring-blue-500' : 'border border-gray-300 focus:ring-blue-500'}`}
                    />
                  </div>
                </div>
              )}

              {/* Crypto Payment Form */}
              {paymentMethod === 'crypto' && (
                <div className="space-y-4">
                  <div className="bg-gradient-to-br from-yellow-50 to-orange-50 rounded-xl p-4 border border-yellow-200">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center">
                        <Bitcoin className="w-5 h-5 text-yellow-600" />
                      </div>
                      <div>
                        <span className="font-bold text-yellow-800 block">{t.payments.cryptoPayment}</span>
                        <span className="text-xs text-yellow-600">Bitcoin, Ethereum, USDT, USDC</span>
                      </div>
                    </div>
                    
                    {/* Crypto Options */}
                    <div className="grid grid-cols-4 gap-2 mb-4">
                      <div className="bg-white rounded-lg p-2 text-center border border-yellow-200">
                        <span className="text-lg">₿</span>
                        <p className="text-[10px] text-gray-500">BTC</p>
                      </div>
                      <div className="bg-white rounded-lg p-2 text-center border border-yellow-200">
                        <span className="text-lg">Ξ</span>
                        <p className="text-[10px] text-gray-500">ETH</p>
                      </div>
                      <div className="bg-white rounded-lg p-2 text-center border border-yellow-200">
                        <span className="text-lg text-green-600">₮</span>
                        <p className="text-[10px] text-gray-500">USDT</p>
                      </div>
                      <div className="bg-white rounded-lg p-2 text-center border border-yellow-200">
                        <span className="text-lg text-blue-600">$</span>
                        <p className="text-[10px] text-gray-500">USDC</p>
                      </div>
                    </div>
                    
                    <p className="text-sm text-yellow-700 mb-3">
                      {t.payments.sendToWallet}
                    </p>
                    
                    <div className="bg-white rounded-lg p-3 border border-yellow-200">
                      <p className="text-xs text-gray-500 mb-1">Indirizzo Wallet (ETH/ERC-20/BEP-20)</p>
                      <div className="flex items-center gap-2">
                        <code className="text-xs font-mono text-gray-800 flex-1 break-all bg-gray-50 p-2 rounded">
                          {cryptoWalletAddress}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(cryptoWalletAddress)}
                          className="p-2 bg-yellow-100 hover:bg-yellow-200 rounded-lg transition-colors flex-shrink-0"
                        >
                          {cryptoCopied ? (
                            <CheckCircle className="w-5 h-5 text-green-600" />
                          ) : (
                            <Copy className="w-5 h-5 text-yellow-600" />
                          )}
                        </button>
                      </div>
                      {cryptoCopied && (
                        <p className="text-xs text-green-600 mt-1">✓ {t.payments.addressCopied}</p>
                      )}
                    </div>
                    
                    <div className="mt-3 p-3 bg-yellow-100 rounded-lg">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-yellow-800">Importo da inviare:</span>
                        <span className="font-bold text-yellow-900">€{finalTotal.toFixed(2)}</span>
                      </div>
                      <p className="text-[10px] text-yellow-700 mt-1">
                        💡 Converti in crypto al tasso di cambio attuale
                      </p>
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-600">
                    <p className="font-medium mb-1">📋 Come procedere:</p>
                    <ol className="list-decimal list-inside space-y-1 text-xs">
                      <li>Copia l'indirizzo wallet sopra</li>
                      <li>Invia l'importo equivalente in crypto</li>
                      <li>Clicca "Conferma Pagamento" dopo l'invio</li>
                    </ol>
                  </div>
                </div>
              )}

              {/* Cash Payment Form */}
              {paymentMethod === 'cash' && (
                <div className="space-y-4">
                  <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-4 border border-green-200">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                        <Banknote className="w-5 h-5 text-green-600" />
                      </div>
                      <div>
                        <span className="font-bold text-green-800 block">{t.payments.cashPayment}</span>
                        <span className="text-xs text-green-600">Paga al rider alla consegna</span>
                      </div>
                    </div>
                    
                    <p className="text-sm text-green-700 mb-3">
                      {t.payments.selectBills} {t.payments.riderWillBringChange}
                    </p>
                    
                    {/* Bill Selection */}
                    <div className="mb-4">
                      <p className="text-xs text-gray-600 mb-2">Seleziona banconote:</p>
                      <div className="grid grid-cols-6 gap-2">
                        {billDenominations.map((bill) => (
                          <button
                            key={bill}
                            type="button"
                            onClick={() => addBill(bill)}
                            className="p-2 bg-white border border-green-200 rounded-lg hover:bg-green-50 transition-colors text-center"
                          >
                            <span className="text-sm font-bold text-green-700">€{bill}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    
                    {/* Selected Bills */}
                    {selectedBills.length > 0 && (
                      <div className="bg-white rounded-lg p-3 border border-green-200 mb-3">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-xs text-gray-600">Banconote selezionate:</p>
                          <button
                            type="button"
                            onClick={clearBills}
                            className="text-xs text-red-500 hover:text-red-700"
                          >
                            {t.payments.clearSelection}
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {selectedBills.map((bill, index) => (
                            <span
                              key={index}
                              onClick={() => removeBill(index)}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 rounded-full text-sm cursor-pointer hover:bg-red-100 hover:text-red-700 transition-colors"
                            >
                              €{bill}
                              <X className="w-3 h-3" />
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {/* Total and Change */}
                    <div className="bg-green-100 rounded-lg p-3 space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-green-800">Da pagare:</span>
                        <span className="font-bold text-green-900">€{finalTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-green-800">Banconote:</span>
                        <span className="font-bold text-green-900">€{cashTotal.toFixed(2)}</span>
                      </div>
                      {cashTotal >= finalTotal && (
                        <div className="flex justify-between items-center pt-2 border-t border-green-200">
                          <span className="text-sm font-medium text-green-800">💰 Resto:</span>
                          <span className="font-bold text-lg text-green-700">€{cashChange.toFixed(2)}</span>
                        </div>
                      )}
                      {cashTotal < finalTotal && cashTotal > 0 && (
                        <div className="flex justify-between items-center pt-2 border-t border-green-200">
                          <span className="text-sm text-red-600">Mancano:</span>
                          <span className="font-bold text-red-600">€{(finalTotal - cashTotal).toFixed(2)}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-600">
                    <p className="font-medium mb-1">📋 Come funziona:</p>
                    <ol className="list-decimal list-inside space-y-1 text-xs">
                      <li>Seleziona le banconote che darai al rider</li>
                      <li>Il rider porterà il resto indicato</li>
                      <li>Paga alla consegna dell'ordine</li>
                    </ol>
                  </div>
                </div>
              )}

              {error && (
                <div className="flex items-center space-x-2 text-red-600 bg-red-50 p-3 rounded-lg mt-4">
                  <AlertCircle className="w-5 h-5" />
                  <span className="text-sm">{error}</span>
                </div>
              )}

              <button
                onClick={handlePayment}
                disabled={subtotal < minimumOrder || (paymentMethod === 'cash' && cashTotal < finalTotal)}
                className={`w-full py-4 rounded-xl font-bold text-lg transition-colors mt-4 ${
                  subtotal >= minimumOrder && !(paymentMethod === 'cash' && cashTotal < finalTotal)
                    ? paymentMethod === 'paypal' 
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : paymentMethod === 'crypto'
                        ? 'bg-yellow-500 text-white hover:bg-yellow-600'
                        : paymentMethod === 'cash'
                          ? 'bg-green-600 text-white hover:bg-green-700'
                          : 'bg-orange-600 text-white hover:bg-orange-700'
                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
              >
                {subtotal < minimumOrder
                  ? `Ordine minimo €${minimumOrder}`
                  : paymentMethod === 'cash'
                    ? cashTotal < finalTotal
                      ? `Seleziona almeno €${finalTotal.toFixed(2)}`
                      : `Conferma Ordine (Resto: €${cashChange.toFixed(2)})`
                    : paymentMethod === 'crypto'
                      ? `Conferma Pagamento €${finalTotal.toFixed(2)}`
                      : `Paga €${finalTotal.toFixed(2)}`
                }
              </button>

              <p className="text-xs text-gray-500 text-center mt-4">
                🔒 Pagamento sicuro demo - Nessun addebito reale
              </p>
            </>
          )}

          {step === 'processing' && (
            <div className="text-center py-12">
              <Loader2 className="w-16 h-16 text-orange-500 animate-spin mx-auto mb-4" />
              <h3 className="text-xl font-bold mb-2">{t.payments.processing}</h3>
              <p className="text-gray-500">Attendere prego</p>
            </div>
          )}

          {step === 'success' && (
            <div className="text-center py-12">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check className="w-10 h-10 text-green-600" />
              </div>
              <h3 className="text-xl font-bold text-green-600 mb-2">{t.payments.paymentCompleted || 'Payment Completed!'}</h3>
              <p className="text-gray-500 mb-6">{t.payments.orderSentToRestaurant || 'Your order has been sent to the restaurant'}</p>
              <button
                onClick={onClose}
                className="bg-green-600 text-white px-8 py-3 rounded-lg hover:bg-green-700 font-medium transition-colors"
              >
                {t.common.ok || 'OK'}
              </button>
            </div>
          )}

          {step === 'error' && (
            <div className="text-center py-12">
              <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <X className="w-10 h-10 text-red-600" />
              </div>
              <h3 className="text-xl font-bold text-red-600 mb-2">Pagamento fallito</h3>
              <p className="text-gray-500 mb-4">Si è verificato un errore</p>
              <button
                onClick={() => setStep('form')}
                className="bg-orange-600 text-white px-6 py-2 rounded-lg hover:bg-orange-700"
              >
                {t.common.retry}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
