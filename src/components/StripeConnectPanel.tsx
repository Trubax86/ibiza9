/**
 * Stripe Connect Panel - Gestione Account Stripe per Prelievi
 * 
 * Questo componente permette a rider, ristoranti e zone manager di:
 * 1. Collegare il proprio account Stripe
 * 2. Completare la verifica identità
 * 3. Richiedere prelievi
 * 4. Accedere alla dashboard Stripe
 */

import { useState, useEffect } from 'react';
import { 
  CreditCard, 
  ExternalLink, 
  CheckCircle, 
  AlertCircle, 
  Loader2,
  Wallet,
  ArrowRight,
  RefreshCw
} from 'lucide-react';
import {
  getStripeAccountInfo,
  startStripeOnboarding,
  getStripeOnboardingLink,
  getStripeDashboardLink,
  requestPayout,
  canWithdraw,
  STRIPE_CONFIG,
  StripeAccountInfo,
} from '../services/stripeService';

interface StripeConnectPanelProps {
  userRole: 'rider' | 'zoneManager' | 'restaurant' | 'superuser';
  walletBalance: number;
  onBalanceUpdate?: () => void;
}

export default function StripeConnectPanel({ 
  userRole, 
  walletBalance,
  onBalanceUpdate 
}: StripeConnectPanelProps) {
  const [accountInfo, setAccountInfo] = useState<StripeAccountInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const withdrawInfo = canWithdraw(userRole, walletBalance);

  useEffect(() => {
    loadAccountInfo();
  }, []);

  const loadAccountInfo = async () => {
    setLoading(true);
    const info = await getStripeAccountInfo();
    setAccountInfo(info);
    setLoading(false);
  };

  const handleStartOnboarding = async () => {
    setActionLoading(true);
    setMessage(null);
    
    try {
      const result = await startStripeOnboarding();
      
      if (result?.url) {
        if (result.isDemoMode) {
          setMessage({ 
            type: 'info', 
            text: '⚠️ MODALITÀ DEMO: Per attivare i pagamenti reali, deploya le Cloud Functions. Clicca per registrarti su Stripe.' 
          });
        } else {
          setMessage({ type: 'success', text: 'Completa la registrazione nella nuova finestra' });
        }
        window.open(result.url, '_blank');
        // Ricarica info account dopo un po'
        setTimeout(() => loadAccountInfo(), 2000);
      }
    } catch (error: any) {
      setMessage({ 
        type: 'error', 
        text: error.message || 'Errore durante la creazione dell\'account. Verifica che le Cloud Functions siano deployate.' 
      });
    }
    
    setActionLoading(false);
  };

  const handleContinueOnboarding = async () => {
    setActionLoading(true);
    setMessage(null);
    
    const result = await getStripeOnboardingLink();
    
    if (result?.url) {
      window.open(result.url, '_blank');
    } else {
      setMessage({ type: 'error', text: 'Errore nel recupero del link' });
    }
    
    setActionLoading(false);
  };

  const handleOpenDashboard = async () => {
    setActionLoading(true);
    
    const result = await getStripeDashboardLink();
    
    if (result?.url) {
      window.open(result.url, '_blank');
    } else {
      setMessage({ type: 'error', text: 'Errore nel recupero della dashboard' });
    }
    
    setActionLoading(false);
  };

  const handleRequestPayout = async () => {
    const amount = parseFloat(payoutAmount);
    if (isNaN(amount) || amount <= 0) {
      setMessage({ type: 'error', text: 'Inserisci un importo valido' });
      return;
    }

    setActionLoading(true);
    setMessage(null);

    const result = await requestPayout(amount);
    
    if (result.success) {
      setMessage({ type: 'success', text: result.message });
      setPayoutAmount('');
      onBalanceUpdate?.();
    } else {
      setMessage({ type: 'error', text: result.message });
    }

    setActionLoading(false);
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl p-6 shadow-sm border">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-600 to-indigo-600 p-6 text-white">
        <div className="flex items-center gap-3 mb-2">
          <CreditCard className="w-6 h-6" />
          <h3 className="text-lg font-semibold">Stripe Connect</h3>
        </div>
        <p className="text-purple-100 text-sm">
          Collega il tuo account per ricevere i pagamenti automaticamente
        </p>
      </div>

      <div className="p-6 space-y-6">
        {/* Stato Account */}
        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div className="flex items-center gap-3">
            {accountInfo?.onboardingStatus === 'complete' ? (
              <CheckCircle className="w-6 h-6 text-green-500" />
            ) : accountInfo?.onboardingStatus === 'not_started' ? (
              <AlertCircle className="w-6 h-6 text-gray-400" />
            ) : (
              <AlertCircle className="w-6 h-6 text-yellow-500" />
            )}
            <div>
              <p className="font-medium">
                {accountInfo?.onboardingStatus === 'complete' 
                  ? 'Account Verificato' 
                  : accountInfo?.onboardingStatus === 'not_started'
                  ? 'Account Non Collegato'
                  : 'Verifica in Corso'}
              </p>
              <p className="text-sm text-gray-500">
                {accountInfo?.onboardingStatus === 'complete' 
                  ? 'Puoi ricevere pagamenti'
                  : accountInfo?.onboardingStatus === 'not_started'
                  ? 'Collega il tuo account Stripe'
                  : 'Completa la verifica per ricevere pagamenti'}
              </p>
            </div>
          </div>
          <button
            onClick={loadAccountInfo}
            className="p-2 hover:bg-gray-200 rounded-full transition-colors"
            title="Aggiorna stato"
          >
            <RefreshCw className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Azioni in base allo stato */}
        {accountInfo?.onboardingStatus === 'not_started' && (
          <button
            onClick={handleStartOnboarding}
            disabled={actionLoading}
            className="w-full flex items-center justify-center gap-2 bg-purple-600 text-white py-3 px-4 rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50"
          >
            {actionLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <CreditCard className="w-5 h-5" />
                Collega Account Stripe
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        )}

        {(accountInfo?.onboardingStatus === 'pending' || 
          accountInfo?.onboardingStatus === 'requires_info') && (
          <button
            onClick={handleContinueOnboarding}
            disabled={actionLoading}
            className="w-full flex items-center justify-center gap-2 bg-yellow-500 text-white py-3 px-4 rounded-lg hover:bg-yellow-600 transition-colors disabled:opacity-50"
          >
            {actionLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <ExternalLink className="w-5 h-5" />
                Completa Verifica
              </>
            )}
          </button>
        )}

        {accountInfo?.onboardingStatus === 'complete' && (
          <>
            {/* Saldo e Prelievo */}
            <div className="border rounded-lg p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-green-600" />
                  <span className="font-medium">Saldo Disponibile</span>
                </div>
                <span className="text-2xl font-bold text-green-600">
                  €{walletBalance.toFixed(2)}
                </span>
              </div>

              {/* Progress bar */}
              <div>
                <div className="flex justify-between text-sm text-gray-500 mb-1">
                  <span>Soglia prelievo: €{withdrawInfo.threshold}</span>
                  <span>{Math.min((walletBalance / withdrawInfo.threshold) * 100, 100).toFixed(0)}%</span>
                </div>
                <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all ${
                      withdrawInfo.canWithdraw ? 'bg-green-500' : 'bg-orange-500'
                    }`}
                    style={{ width: `${Math.min((walletBalance / withdrawInfo.threshold) * 100, 100)}%` }}
                  />
                </div>
                {!withdrawInfo.canWithdraw && (
                  <p className="text-sm text-gray-500 mt-1">
                    Mancano €{withdrawInfo.missing.toFixed(2)} per prelevare
                  </p>
                )}
              </div>

              {/* Form prelievo */}
              {withdrawInfo.canWithdraw && (
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">€</span>
                    <input
                      type="number"
                      value={payoutAmount}
                      onChange={(e) => setPayoutAmount(e.target.value)}
                      placeholder={`Min €${withdrawInfo.threshold}`}
                      className="w-full pl-8 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                      min={withdrawInfo.threshold}
                      max={walletBalance}
                      step="0.01"
                    />
                  </div>
                  <button
                    onClick={handleRequestPayout}
                    disabled={actionLoading || !payoutAmount}
                    className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center gap-2"
                  >
                    {actionLoading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      'Preleva'
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Link Dashboard */}
            <button
              onClick={handleOpenDashboard}
              disabled={actionLoading}
              className="w-full flex items-center justify-center gap-2 border border-purple-600 text-purple-600 py-3 px-4 rounded-lg hover:bg-purple-50 transition-colors disabled:opacity-50"
            >
              <ExternalLink className="w-5 h-5" />
              Apri Dashboard Stripe
            </button>
          </>
        )}

        {/* Messaggi */}
        {message && (
          <div className={`p-4 rounded-lg flex items-start gap-2 ${
            message.type === 'success' 
              ? 'bg-green-50 text-green-700' 
              : message.type === 'info'
              ? 'bg-blue-50 text-blue-700'
              : 'bg-red-50 text-red-700'
          }`}>
            {message.type === 'success' ? (
              <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            ) : message.type === 'info' ? (
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-blue-500" />
            ) : (
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            )}
            <span className="text-sm">{message.text}</span>
          </div>
        )}

        {/* Info */}
        <div className="text-xs text-gray-500 space-y-1">
          <p>• I prelievi vengono elaborati entro 2-3 giorni lavorativi</p>
          <p>• {STRIPE_CONFIG.WITHDRAWAL_THRESHOLDS[userRole] === 0 
              ? '✅ Prelievo libero - nessuna soglia minima!' 
              : `Soglia minima prelievo: €${STRIPE_CONFIG.WITHDRAWAL_THRESHOLDS[userRole]}`}</p>
          <p>• I tuoi dati sono protetti da Stripe</p>
        </div>
      </div>
    </div>
  );
}
