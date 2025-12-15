/**
 * Subscription Page - Gestione abbonamenti per attività
 * Mostra piani, stato abbonamento e checkout demo
 */

import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { 
  ArrowLeft, 
  Check, 
  Crown, 
  Clock, 
  CreditCard, 
  AlertTriangle,
  Sparkles,
  Shield,
  Zap,
  Gift
} from 'lucide-react';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { getApp } from 'firebase/app';
import BrandLogo from '../components/BrandLogo';
import { useLanguage } from '../i18n/LanguageContext';
import { 
  checkSubscriptionStatus, 
  activateSubscription, 
  SUBSCRIPTION_PLANS,
  Subscription
} from '../services/subscriptionService';

export default function SubscriptionPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [daysRemaining, setDaysRemaining] = useState(0);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [restaurantName, setRestaurantName] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'annual'>('monthly');
  const [processingPayment, setProcessingPayment] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  
  // Check if coming from demo checkout
  const isCheckout = searchParams.get('demo') === 'true';
  const checkoutPlan = searchParams.get('plan') as 'monthly' | 'annual' | null;

  useEffect(() => {
    loadSubscriptionData();
  }, []);

  useEffect(() => {
    // Handle demo checkout completion
    if (isCheckout && checkoutPlan && restaurantId) {
      handleDemoCheckout(checkoutPlan);
    }
  }, [isCheckout, checkoutPlan, restaurantId]);

  const loadSubscriptionData = async () => {
    try {
      const app = getApp();
      const auth = getAuth(app);
      const db = getFirestore(app);
      const user = auth.currentUser;

      if (!user) {
        navigate('/auth');
        return;
      }

      // Get user's restaurant
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        if (userData.restaurantId) {
          setRestaurantId(userData.restaurantId);
          
          // Get restaurant name
          const restDoc = await getDoc(doc(db, 'restaurants', userData.restaurantId));
          if (restDoc.exists()) {
            setRestaurantName(restDoc.data().name || 'La tua attività');
          }
          
          // Check subscription status
          const status = await checkSubscriptionStatus(userData.restaurantId);
          setSubscription(status.subscription);
          setDaysRemaining(status.daysRemaining);
        }
      }
    } catch (error) {
      console.error('Error loading subscription:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoCheckout = async (plan: 'monthly' | 'annual') => {
    if (!restaurantId) return;
    
    setProcessingPayment(true);
    
    // Simulate payment processing
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    try {
      await activateSubscription(restaurantId, plan);
      setShowSuccess(true);
      
      // Reload subscription data
      const status = await checkSubscriptionStatus(restaurantId);
      setSubscription(status.subscription);
      setDaysRemaining(status.daysRemaining);
    } catch (error) {
      console.error('Error activating subscription:', error);
    } finally {
      setProcessingPayment(false);
    }
  };

  const handleSelectPlan = async (plan: 'monthly' | 'annual') => {
    setSelectedPlan(plan);
    // In demo mode, directly activate
    // In production, redirect to Stripe checkout
    navigate(`/subscription/checkout?plan=${plan}&restaurant=${restaurantId}&demo=true`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  // Success screen
  if (showSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Check className="w-10 h-10 text-green-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">{t.workWithUs.paymentSuccess}</h1>
          <p className="text-gray-600 mb-6">
            {t.workWithUs.paymentSuccessDesc}
          </p>
          <button
            onClick={() => navigate('/restaurant/dashboard')}
            className="w-full py-3 bg-green-600 text-white rounded-xl font-semibold hover:bg-green-700 transition-colors"
          >
            {t.workWithUs.goToDashboard}
          </button>
        </div>
      </div>
    );
  }

  // Processing payment screen
  if (processingPayment) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-purple-200 border-t-purple-600 mx-auto mb-6"></div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">{t.workWithUs.processingPayment}</h2>
          <p className="text-gray-600">
            {t.workWithUs.processingPayment}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-pink-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>{t.common.back}</span>
          </button>
          <BrandLogo size="md" />
          <div className="w-20"></div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Current Status */}
        {subscription && (
          <div className={`rounded-2xl p-6 mb-8 ${
            subscription.status === 'trial' 
              ? 'bg-gradient-to-r from-amber-100 to-orange-100 border border-amber-200'
              : subscription.status === 'active'
                ? 'bg-gradient-to-r from-green-100 to-emerald-100 border border-green-200'
                : 'bg-gradient-to-r from-red-100 to-pink-100 border border-red-200'
          }`}>
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  {subscription.status === 'trial' && <Clock className="w-5 h-5 text-amber-600" />}
                  {subscription.status === 'active' && <Crown className="w-5 h-5 text-green-600" />}
                  {subscription.status === 'expired' && <AlertTriangle className="w-5 h-5 text-red-600" />}
                  <h2 className="text-lg font-bold">
                    {subscription.status === 'trial' && t.workWithUs.subscriptionTrial}
                    {subscription.status === 'active' && t.workWithUs.subscriptionActive}
                    {subscription.status === 'expired' && t.workWithUs.subscriptionExpired}
                  </h2>
                </div>
                <p className="text-gray-700">
                  {restaurantName}
                </p>
              </div>
              <div className="text-right">
                {daysRemaining > 0 && (
                  <div className={`text-2xl font-bold ${
                    daysRemaining <= 3 ? 'text-red-600' : 'text-gray-900'
                  }`}>
                    {daysRemaining} {t.workWithUs.daysRemaining}
                  </div>
                )}
                <p className="text-sm text-gray-600">
                  {subscription.status === 'trial' ? t.workWithUs.subscriptionTrial : t.workWithUs.subscriptionActive}
                </p>
              </div>
            </div>
            
            {subscription.status === 'trial' && daysRemaining <= 5 && (
              <div className="mt-4 p-3 bg-white/50 rounded-lg">
                <p className="text-sm text-amber-800">
                  ⚠️ {t.workWithUs.trialEndedDesc}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Plans */}
        <h1 className="text-2xl font-bold text-center mb-2">{t.workWithUs.subscriptionTitle}</h1>
        <p className="text-gray-600 text-center mb-8">
          {t.workWithUs.subscriptionSubtitle}
        </p>

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {/* Monthly Plan */}
          <div 
            onClick={() => setSelectedPlan('monthly')}
            className={`bg-white rounded-2xl p-6 cursor-pointer transition-all ${
              selectedPlan === 'monthly' 
                ? 'ring-2 ring-purple-500 shadow-lg' 
                : 'shadow hover:shadow-md'
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold">{t.workWithUs.monthlyPlan}</h3>
              <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                selectedPlan === 'monthly' ? 'border-purple-500 bg-purple-500' : 'border-gray-300'
              }`}>
                {selectedPlan === 'monthly' && <Check className="w-4 h-4 text-white" />}
              </div>
            </div>
            <div className="mb-4">
              <span className="text-4xl font-bold">€{SUBSCRIPTION_PLANS.monthly.price}</span>
              <span className="text-gray-600">{t.workWithUs.perMonth}</span>
            </div>
            <ul className="space-y-2">
              {SUBSCRIPTION_PLANS.monthly.features.map((feature, i) => (
                <li key={i} className="flex items-center gap-2 text-sm text-gray-700">
                  <Check className="w-4 h-4 text-green-500" />
                  {feature}
                </li>
              ))}
            </ul>
          </div>

          {/* Annual Plan */}
          <div 
            onClick={() => setSelectedPlan('annual')}
            className={`bg-white rounded-2xl p-6 cursor-pointer transition-all relative ${
              selectedPlan === 'annual' 
                ? 'ring-2 ring-purple-500 shadow-lg' 
                : 'shadow hover:shadow-md'
            }`}
          >
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-purple-500 to-pink-500 text-white px-4 py-1 rounded-full text-sm font-semibold flex items-center gap-1">
              <Sparkles className="w-4 h-4" />
              {t.workWithUs.savingsLabel} {SUBSCRIPTION_PLANS.annual.savings}
            </div>
            <div className="flex items-center justify-between mb-4 mt-2">
              <h3 className="text-xl font-bold">{t.workWithUs.annualPlan}</h3>
              <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                selectedPlan === 'annual' ? 'border-purple-500 bg-purple-500' : 'border-gray-300'
              }`}>
                {selectedPlan === 'annual' && <Check className="w-4 h-4 text-white" />}
              </div>
            </div>
            <div className="mb-4">
              <span className="text-4xl font-bold">€{SUBSCRIPTION_PLANS.annual.price}</span>
              <span className="text-gray-600">{t.workWithUs.perYear}</span>
              <p className="text-sm text-purple-600 font-medium">= €24.99{t.workWithUs.perMonth}</p>
            </div>
            <ul className="space-y-2">
              {SUBSCRIPTION_PLANS.annual.features.map((feature, i) => (
                <li key={i} className="flex items-center gap-2 text-sm text-gray-700">
                  <Check className="w-4 h-4 text-green-500" />
                  {feature}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Features */}
        <div className="bg-white rounded-2xl p-6 mb-8">
          <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
            <Gift className="w-5 h-5 text-purple-500" />
            {t.workWithUs.subscriptionSubtitle}
          </h3>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <Zap className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h4 className="font-semibold">{t.workWithUs.featureAutonomousDelivery}</h4>
                <p className="text-sm text-gray-600">{t.workWithUs.featureAutonomousDeliveryDesc}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <CreditCard className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <h4 className="font-semibold">{t.workWithUs.featureDirectPayments}</h4>
                <p className="text-sm text-gray-600">{t.workWithUs.featureDirectPaymentsDesc}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <Shield className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <h4 className="font-semibold">{t.workWithUs.featureNoCommission}</h4>
                <p className="text-sm text-gray-600">{t.workWithUs.featureNoCommissionDesc}</p>
              </div>
            </div>
          </div>
        </div>

        {/* CTA */}
        <button
          onClick={() => handleSelectPlan(selectedPlan)}
          className="w-full py-4 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl font-bold text-lg hover:from-purple-700 hover:to-pink-700 transition-all shadow-lg"
        >
          {t.workWithUs.activateSubscription} - {selectedPlan === 'monthly' ? t.workWithUs.monthlyPlan : t.workWithUs.annualPlan}
        </button>
        
        <p className="text-center text-sm text-gray-500 mt-4">
          🔒 {t.workWithUs.securePaymentStripeNote}
        </p>
      </div>
    </div>
  );
}
