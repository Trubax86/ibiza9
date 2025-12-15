/**
 * SubscriptionExpiredDialog - Dialog persistente per abbonamento scaduto
 * Non può essere chiuso senza azione (pagamento o downgrade)
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CreditCard, UserMinus, Check } from 'lucide-react';
import { SUBSCRIPTION_PLANS } from '../services/subscriptionService';
import { useLanguage } from '../i18n/LanguageContext';

interface SubscriptionExpiredDialogProps {
  isOpen: boolean;
  daysOverdue?: number;
  restaurantName?: string;
  onDowngrade: () => void;
}

export default function SubscriptionExpiredDialog({ 
  isOpen, 
  daysOverdue = 0,
  restaurantName,
  onDowngrade 
}: SubscriptionExpiredDialogProps) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [showDowngradeConfirm, setShowDowngradeConfirm] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'annual'>('monthly');

  if (!isOpen) return null;

  const handleSubscribe = () => {
    navigate(`/subscription?plan=${selectedPlan}`);
  };

  const handleDowngrade = () => {
    setShowDowngradeConfirm(true);
  };

  const confirmDowngrade = () => {
    onDowngrade();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      {/* Overlay scuro - non cliccabile per chiudere */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      
      {/* Dialog */}
      <div className="relative bg-white rounded-2xl shadow-2xl max-w-lg w-full mx-4 overflow-hidden">
        {/* Header con warning */}
        <div className="bg-gradient-to-r from-amber-500 to-orange-500 p-6 text-white">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold">{t.workWithUs.trialEnded}</h2>
              <p className="text-white/80 text-sm">{restaurantName}</p>
            </div>
          </div>
        </div>

        {!showDowngradeConfirm ? (
          <div className="p-6">
            <p className="text-gray-700 mb-6">
              {t.workWithUs.trialEndedDesc}
              {daysOverdue > 0 && ` (${daysOverdue} ${t.workWithUs.daysRemaining})`}
            </p>

            {/* Selezione Piano */}
            <div className="space-y-3 mb-6">
              <div 
                onClick={() => setSelectedPlan('monthly')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  selectedPlan === 'monthly' 
                    ? 'border-purple-500 bg-purple-50' 
                    : 'border-gray-200 hover:border-purple-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      selectedPlan === 'monthly' ? 'border-purple-500 bg-purple-500' : 'border-gray-300'
                    }`}>
                      {selectedPlan === 'monthly' && <Check className="w-3 h-3 text-white" />}
                    </div>
                    <div>
                      <p className="font-semibold">{t.workWithUs.monthlyPlan}</p>
                      <p className="text-sm text-gray-500">{t.workWithUs.afterTrial}</p>
                    </div>
                  </div>
                  <p className="text-xl font-bold text-purple-600">€{SUBSCRIPTION_PLANS.monthly.price}{t.workWithUs.perMonth}</p>
                </div>
              </div>

              <div 
                onClick={() => setSelectedPlan('annual')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all relative ${
                  selectedPlan === 'annual' 
                    ? 'border-purple-500 bg-purple-50' 
                    : 'border-gray-200 hover:border-purple-300'
                }`}
              >
                <div className="absolute -top-2 right-4 bg-green-500 text-white text-xs px-2 py-0.5 rounded-full font-semibold">
                  {t.workWithUs.savingsLabel} €59
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      selectedPlan === 'annual' ? 'border-purple-500 bg-purple-500' : 'border-gray-300'
                    }`}>
                      {selectedPlan === 'annual' && <Check className="w-3 h-3 text-white" />}
                    </div>
                    <div>
                      <p className="font-semibold">{t.workWithUs.annualPlan}</p>
                      <p className="text-sm text-gray-500">{t.workWithUs.twoMonthsFree}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold text-purple-600">€{SUBSCRIPTION_PLANS.annual.price}{t.workWithUs.perYear}</p>
                    <p className="text-xs text-gray-500">= €24.99{t.workWithUs.perMonth}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottoni */}
            <button
              onClick={handleSubscribe}
              className="w-full py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:from-purple-700 hover:to-pink-700 transition-all mb-3"
            >
              <CreditCard className="w-5 h-5" />
              {t.workWithUs.activateSubscription}
            </button>

            <button
              onClick={handleDowngrade}
              className="w-full py-3 bg-gray-100 text-gray-600 rounded-xl font-medium flex items-center justify-center gap-2 hover:bg-gray-200 transition-all"
            >
              <UserMinus className="w-5 h-5" />
              {t.workWithUs.returnToUser}
            </button>

            <p className="text-center text-xs text-gray-400 mt-4">
              {t.workWithUs.returnToUserWarning}
            </p>
          </div>
        ) : (
          <div className="p-6">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <UserMinus className="w-8 h-8 text-red-600" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">{t.workWithUs.confirmDowngrade}</h3>
              <p className="text-gray-600">
                {t.workWithUs.confirmDowngradeQuestion}
              </p>
            </div>

            <div className="bg-red-50 rounded-xl p-4 mb-6">
              <p className="text-sm text-red-800 font-medium mb-2">{t.workWithUs.youWillLose}</p>
              <ul className="text-sm text-red-700 space-y-1">
                <li>• {t.workWithUs.loseBusinessDashboard}</li>
                <li>• {t.workWithUs.loseMenuManagement}</li>
                <li>• {t.workWithUs.loseOrderManagement}</li>
                <li>• {t.workWithUs.loseStats}</li>
                <li>• {t.workWithUs.loseAutonomousDelivery}</li>
              </ul>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowDowngradeConfirm(false)}
                className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-all"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={confirmDowngrade}
                className="flex-1 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-all"
              >
                {t.workWithUs.confirmDowngrade}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
