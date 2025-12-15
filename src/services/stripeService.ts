/**
 * Stripe Service - Gestione Pagamenti e Prelievi con Stripe Connect
 * 
 * CONFIGURAZIONE RICHIESTA:
 * 1. Crea account Stripe: https://dashboard.stripe.com
 * 2. Abilita Stripe Connect: https://dashboard.stripe.com/connect/accounts/overview
 * 3. Configura le variabili d'ambiente
 * 
 * VARIABILI D'AMBIENTE (.env):
 * VITE_STRIPE_PUBLISHABLE_KEY=pk_test_xxx
 * 
 * BACKEND (.env per Cloud Functions):
 * STRIPE_SECRET_KEY=sk_test_xxx
 */

import { getApp } from 'firebase/app';
import { getFirestore, doc, updateDoc, getDoc, collection, addDoc, Timestamp } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

// Configurazione - Tutte le chiavi da variabili d'ambiente (.env)
export const STRIPE_CONFIG = {
  // Chiave pubblica (sicura da esporre nel frontend)
  publishableKey: import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || '',
  
  // URL backend per API Stripe (Cloud Functions Firebase)
  // Configura VITE_STRIPE_API_URL nel file .env
  apiBaseUrl: import.meta.env.VITE_STRIPE_API_URL || '',
  
  // Flag per modalità demo (senza backend reale)
  isDemoMode: !import.meta.env.VITE_STRIPE_API_URL,
  
  // Tariffe Rider (stile Glovo)
  RIDER_BASE_FEE: 2.50,        // €2.50 base per ritiro
  RIDER_PER_KM: 0.50,          // €0.50 per km
  RIDER_PEAK_BONUS: 1.00,      // €1.00 bonus ora di punta (12-14, 19-22)
  RIDER_WEATHER_BONUS: 1.50,   // €1.50 bonus maltempo
  RIDER_HEAVY_BONUS: 0.50,     // €0.50 bonus ordine pesante (>5kg)
  
  // Tariffe Zone Manager (premia distanza)
  ZONE_MANAGER_BASE_FEE: 0.50, // €0.50 base per ordine
  ZONE_MANAGER_PER_KM: 0.15,   // €0.15 per km
  
  // Ristorante
  RESTAURANT_PERCENTAGE: 0.85, // 85% del subtotale
  
  // Piattaforma
  PLATFORM_PERCENTAGE: 0.15,   // 15% del subtotale
  SERVICE_FEE_PERCENTAGE: 0.10, // 10% commissione servizio
  DELIVERY_FEE: 3.50,          // €3.50 costo consegna base (visibile al cliente)
  
  // Soglie prelievo
  WITHDRAWAL_THRESHOLDS: {
    rider: 25,        // €25 minimo
    zoneManager: 50,  // €50 minimo
    restaurant: 0,    // NESSUNA SOGLIA - prelievo libero (consigliato lunedì)
    superuser: 0,     // NESSUNA SOGLIA - prelievo libero
  },
  
  // Ordine minimo
  MINIMUM_ORDER: 10.00,        // €10 minimo
};

/**
 * Calcola la distribuzione dei guadagni per un ordine
 */
export interface EarningsBreakdown {
  subtotal: number;
  deliveryFee: number;
  serviceFee: number;
  total: number;
  earnings: {
    restaurant: number;
    rider: number;
    zoneManager: number;
    platform: number;
  };
}

/**
 * Calcola il guadagno del rider basato su distanza e bonus
 */
export const calculateRiderEarning = (
  distanceKm: number = 3, 
  isPeakHour: boolean = false,
  isBadWeather: boolean = false,
  isHeavyOrder: boolean = false
): number => {
  let earning = STRIPE_CONFIG.RIDER_BASE_FEE;
  earning += distanceKm * STRIPE_CONFIG.RIDER_PER_KM;
  
  if (isPeakHour) earning += STRIPE_CONFIG.RIDER_PEAK_BONUS;
  if (isBadWeather) earning += STRIPE_CONFIG.RIDER_WEATHER_BONUS;
  if (isHeavyOrder) earning += STRIPE_CONFIG.RIDER_HEAVY_BONUS;
  
  return Math.round(earning * 100) / 100;
};

/**
 * Calcola il guadagno del zone manager basato su distanza
 */
export const calculateZoneManagerEarning = (distanceKm: number = 3): number => {
  const earning = STRIPE_CONFIG.ZONE_MANAGER_BASE_FEE + (distanceKm * STRIPE_CONFIG.ZONE_MANAGER_PER_KM);
  return Math.round(earning * 100) / 100;
};

/**
 * Verifica se è ora di punta
 */
export const isPeakHour = (): boolean => {
  const hour = new Date().getHours();
  return (hour >= 12 && hour <= 14) || (hour >= 19 && hour <= 22);
};

export const calculateEarnings = (
  subtotal: number, 
  distanceKm: number = 3,
  options: { isPeakHour?: boolean; isBadWeather?: boolean; isHeavyOrder?: boolean } = {}
): EarningsBreakdown => {
  const deliveryFee = STRIPE_CONFIG.DELIVERY_FEE;
  const serviceFee = subtotal * STRIPE_CONFIG.SERVICE_FEE_PERCENTAGE;
  const total = subtotal + deliveryFee + serviceFee;
  
  const restaurantEarning = subtotal * STRIPE_CONFIG.RESTAURANT_PERCENTAGE;
  const riderEarning = calculateRiderEarning(
    distanceKm, 
    options.isPeakHour ?? isPeakHour(), 
    options.isBadWeather ?? false, 
    options.isHeavyOrder ?? false
  );
  const zoneManagerEarning = calculateZoneManagerEarning(distanceKm);
  
  // La piattaforma prende il resto
  const platformEarning = (subtotal * STRIPE_CONFIG.PLATFORM_PERCENTAGE) + serviceFee + 
                          (deliveryFee - riderEarning - zoneManagerEarning);
  
  return {
    subtotal,
    deliveryFee,
    serviceFee: Math.round(serviceFee * 100) / 100,
    total: Math.round(total * 100) / 100,
    earnings: {
      restaurant: Math.round(restaurantEarning * 100) / 100,
      rider: Math.round(riderEarning * 100) / 100,
      zoneManager: Math.round(zoneManagerEarning * 100) / 100,
      platform: Math.round(platformEarning * 100) / 100,
    },
  };
};

/**
 * Verifica se un utente può prelevare
 * Ristoranti: nessuna soglia (threshold = 0), possono prelevare qualsiasi importo > 0
 */
export const canWithdraw = (
  role: 'rider' | 'zoneManager' | 'restaurant' | 'superuser',
  balance: number
): { canWithdraw: boolean; threshold: number; missing: number; noThreshold: boolean } => {
  const threshold = STRIPE_CONFIG.WITHDRAWAL_THRESHOLDS[role];
  
  // Se threshold è 0, l'utente può prelevare qualsiasi importo > 0
  const noThreshold = threshold === 0;
  const canWithdrawResult = noThreshold ? balance > 0 : balance >= threshold;
  const missing = canWithdrawResult ? 0 : threshold - balance;
  
  return {
    canWithdraw: canWithdrawResult,
    threshold,
    missing: Math.round(missing * 100) / 100,
    noThreshold,
  };
};

/**
 * Formatta importo per Stripe (centesimi)
 */
export const formatAmountForStripe = (amount: number): number => {
  return Math.round(amount * 100);
};

/**
 * Formatta importo da Stripe (euro)
 */
export const formatAmountFromStripe = (amountInCents: number): number => {
  return amountInCents / 100;
};

/**
 * INTEGRAZIONE STRIPE CONNECT
 * 
 * Per abilitare i pagamenti reali, segui questi passaggi:
 * 
 * 1. BACKEND (Node.js/Cloud Functions):
 * 
 * ```javascript
 * const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
 * 
 * // Crea account Stripe Connect per utente
 * async function createConnectedAccount(userId, email) {
 *   const account = await stripe.accounts.create({
 *     type: 'express',
 *     country: 'ES', // Spagna
 *     email: email,
 *     capabilities: {
 *       transfers: { requested: true },
 *     },
 *   });
 *   
 *   // Salva account.id in Firestore
 *   await db.collection('users').doc(userId).update({
 *     stripeAccountId: account.id
 *   });
 *   
 *   return account;
 * }
 * 
 * // Crea link onboarding
 * async function createOnboardingLink(accountId) {
 *   const accountLink = await stripe.accountLinks.create({
 *     account: accountId,
 *     refresh_url: 'https://yourapp.com/stripe/refresh',
 *     return_url: 'https://yourapp.com/stripe/complete',
 *     type: 'account_onboarding',
 *   });
 *   return accountLink.url;
 * }
 * 
 * // Processa pagamento e distribuisci guadagni
 * async function processPayment(orderId, amount, earnings) {
 *   // Crea PaymentIntent
 *   const paymentIntent = await stripe.paymentIntents.create({
 *     amount: formatAmountForStripe(amount),
 *     currency: 'eur',
 *     transfer_group: orderId,
 *   });
 *   
 *   // Dopo conferma pagamento, trasferisci ai destinatari
 *   // Ristorante
 *   await stripe.transfers.create({
 *     amount: formatAmountForStripe(earnings.restaurant),
 *     currency: 'eur',
 *     destination: restaurantStripeAccountId,
 *     transfer_group: orderId,
 *   });
 *   
 *   // Rider
 *   await stripe.transfers.create({
 *     amount: formatAmountForStripe(earnings.rider),
 *     currency: 'eur',
 *     destination: riderStripeAccountId,
 *     transfer_group: orderId,
 *   });
 *   
 *   // Zone Manager
 *   await stripe.transfers.create({
 *     amount: formatAmountForStripe(earnings.zoneManager),
 *     currency: 'eur',
 *     destination: zoneManagerStripeAccountId,
 *     transfer_group: orderId,
 *   });
 *   
 *   return paymentIntent;
 * }
 * ```
 * 
 * 2. FRONTEND (React):
 * 
 * ```typescript
 * import { loadStripe } from '@stripe/stripe-js';
 * import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
 * 
 * const stripePromise = loadStripe(STRIPE_CONFIG.publishableKey);
 * 
 * function CheckoutForm({ amount, onSuccess }) {
 *   const stripe = useStripe();
 *   const elements = useElements();
 *   
 *   const handleSubmit = async (e) => {
 *     e.preventDefault();
 *     
 *     // Chiama backend per creare PaymentIntent
 *     const { clientSecret } = await fetch('/api/create-payment-intent', {
 *       method: 'POST',
 *       body: JSON.stringify({ amount }),
 *     }).then(r => r.json());
 *     
 *     // Conferma pagamento
 *     const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
 *       payment_method: {
 *         card: elements.getElement(CardElement),
 *       },
 *     });
 *     
 *     if (!error && paymentIntent.status === 'succeeded') {
 *       onSuccess(paymentIntent);
 *     }
 *   };
 *   
 *   return (
 *     <form onSubmit={handleSubmit}>
 *       <CardElement />
 *       <button type="submit">Paga €{amount}</button>
 *     </form>
 *   );
 * }
 * ```
 */

/**
 * Stato onboarding Stripe Connect
 */
export type StripeOnboardingStatus = 
  | 'not_started'      // Non ha iniziato
  | 'pending'          // In corso
  | 'requires_info'    // Serve più info
  | 'complete'         // Completato
  | 'restricted';      // Account limitato

export interface StripeAccountInfo {
  accountId: string | null;
  onboardingStatus: StripeOnboardingStatus;
  payoutsEnabled: boolean;
  chargesEnabled: boolean;
  detailsSubmitted: boolean;
}

/**
 * Ottieni info account Stripe dell'utente corrente
 */
export const getStripeAccountInfo = async (): Promise<StripeAccountInfo | null> => {
  try {
    const auth = getAuth(getApp());
    const user = auth.currentUser;
    if (!user) return null;
    
    const db = getFirestore(getApp());
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    const userData = userDoc.data();
    
    if (!userData?.stripeAccountId) {
      return {
        accountId: null,
        onboardingStatus: 'not_started',
        payoutsEnabled: false,
        chargesEnabled: false,
        detailsSubmitted: false,
      };
    }
    
    return {
      accountId: userData.stripeAccountId,
      onboardingStatus: userData.stripeOnboardingStatus || 'pending',
      payoutsEnabled: userData.stripePayoutsEnabled || false,
      chargesEnabled: userData.stripeChargesEnabled || false,
      detailsSubmitted: userData.stripeDetailsSubmitted || false,
    };
  } catch (error) {
    console.error('Error getting Stripe account info:', error);
    return null;
  }
};

/**
 * Inizia onboarding Stripe Connect
 * Chiama il backend per creare account e ottenere link onboarding
 */
export const startStripeOnboarding = async (): Promise<{ url: string; isDemoMode?: boolean } | null> => {
  try {
    const auth = getAuth(getApp());
    const user = auth.currentUser;
    if (!user) throw new Error('User not authenticated');
    
    // Modalità demo: simula onboarding senza backend
    if (STRIPE_CONFIG.isDemoMode) {
      console.warn('⚠️ Stripe in modalità DEMO. Per attivare i pagamenti reali:');
      console.warn('1. cd functions && npm install');
      console.warn('2. firebase functions:config:set stripe.secret_key="sk_test_xxx"');
      console.warn('3. firebase deploy --only functions');
      
      // Simula account creato per demo
      const db = getFirestore(getApp());
      await updateDoc(doc(db, 'users', user.uid), {
        stripeAccountId: 'demo_acct_' + user.uid.substring(0, 8),
        stripeOnboardingComplete: false,
        stripeAccountStatus: 'pending',
      });
      
      return { 
        url: 'https://dashboard.stripe.com/register', 
        isDemoMode: true 
      };
    }
    
    const idToken = await user.getIdToken();
    
    const response = await fetch(`${STRIPE_CONFIG.apiBaseUrl}/createConnectAccount`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${idToken}`,
      },
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Stripe API error:', errorText);
      throw new Error('Failed to create Stripe account. Assicurati che le Cloud Functions siano deployate.');
    }
    
    const data = await response.json();
    return { url: data.onboardingUrl };
  } catch (error) {
    console.error('Error starting Stripe onboarding:', error);
    throw error; // Rilancia per mostrare errore all'utente
  }
};

/**
 * Ottieni link per completare/aggiornare onboarding
 */
export const getStripeOnboardingLink = async (): Promise<{ url: string } | null> => {
  try {
    const auth = getAuth(getApp());
    const user = auth.currentUser;
    if (!user) throw new Error('User not authenticated');
    
    const idToken = await user.getIdToken();
    
    const response = await fetch(`${STRIPE_CONFIG.apiBaseUrl}/get-onboarding-link`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${idToken}`,
      },
    });
    
    if (!response.ok) {
      throw new Error('Failed to get onboarding link');
    }
    
    const data = await response.json();
    return { url: data.onboardingUrl };
  } catch (error) {
    console.error('Error getting Stripe onboarding link:', error);
    return null;
  }
};

/**
 * Ottieni link alla dashboard Stripe Express
 */
export const getStripeDashboardLink = async (): Promise<{ url: string } | null> => {
  try {
    const auth = getAuth(getApp());
    const user = auth.currentUser;
    if (!user) throw new Error('User not authenticated');
    
    const idToken = await user.getIdToken();
    
    const response = await fetch(`${STRIPE_CONFIG.apiBaseUrl}/get-dashboard-link`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${idToken}`,
      },
    });
    
    if (!response.ok) {
      throw new Error('Failed to get dashboard link');
    }
    
    const data = await response.json();
    return { url: data.dashboardUrl };
  } catch (error) {
    console.error('Error getting Stripe dashboard link:', error);
    return null;
  }
};

/**
 * Richiedi prelievo (payout)
 */
export const requestPayout = async (amount: number): Promise<{ success: boolean; message: string }> => {
  try {
    const auth = getAuth(getApp());
    const user = auth.currentUser;
    if (!user) throw new Error('User not authenticated');
    
    const db = getFirestore(getApp());
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    const userData = userDoc.data();
    
    if (!userData?.stripeAccountId) {
      return { success: false, message: 'Devi prima collegare il tuo account Stripe' };
    }
    
    if (!userData?.stripePayoutsEnabled) {
      return { success: false, message: 'Completa la verifica del tuo account Stripe' };
    }
    
    const balance = userData.walletBalance || 0;
    if (balance < amount) {
      return { success: false, message: 'Saldo insufficiente' };
    }
    
    const role = userData.role as 'rider' | 'zoneManager' | 'restaurant' | 'superuser';
    const threshold = STRIPE_CONFIG.WITHDRAWAL_THRESHOLDS[role] || 25;
    if (amount < threshold) {
      return { success: false, message: `Importo minimo: €${threshold}` };
    }
    
    const idToken = await user.getIdToken();
    
    const response = await fetch(`${STRIPE_CONFIG.apiBaseUrl}/request-payout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${idToken}`,
      },
      body: JSON.stringify({ amount: formatAmountForStripe(amount) }),
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Payout failed');
    }
    
    // Registra richiesta prelievo in Firestore
    await addDoc(collection(db, 'payouts'), {
      userId: user.uid,
      amount,
      status: 'processing',
      requestedAt: Timestamp.now(),
    });
    
    // Aggiorna saldo wallet
    await updateDoc(doc(db, 'users', user.uid), {
      walletBalance: balance - amount,
    });
    
    return { success: true, message: 'Prelievo richiesto con successo!' };
  } catch (error: any) {
    console.error('Error requesting payout:', error);
    return { success: false, message: error.message || 'Errore durante il prelievo' };
  }
};

/**
 * Crea PaymentIntent per pagamento ordine
 */
export const createPaymentIntent = async (
  amount: number,
  orderId: string,
  earnings: EarningsBreakdown['earnings']
): Promise<{ clientSecret: string } | null> => {
  try {
    const auth = getAuth(getApp());
    const user = auth.currentUser;
    if (!user) throw new Error('User not authenticated');
    
    const idToken = await user.getIdToken();
    
    const response = await fetch(`${STRIPE_CONFIG.apiBaseUrl}/create-payment-intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        amount: formatAmountForStripe(amount),
        orderId,
        earnings: {
          restaurant: formatAmountForStripe(earnings.restaurant),
          rider: formatAmountForStripe(earnings.rider),
          zoneManager: formatAmountForStripe(earnings.zoneManager),
          platform: formatAmountForStripe(earnings.platform),
        },
      }),
    });
    
    if (!response.ok) {
      throw new Error('Failed to create payment intent');
    }
    
    const data = await response.json();
    return { clientSecret: data.clientSecret };
  } catch (error) {
    console.error('Error creating payment intent:', error);
    return null;
  }
};

export default {
  STRIPE_CONFIG,
  calculateEarnings,
  canWithdraw,
  formatAmountForStripe,
  formatAmountFromStripe,
  getStripeAccountInfo,
  startStripeOnboarding,
  getStripeOnboardingLink,
  getStripeDashboardLink,
  requestPayout,
  createPaymentIntent,
};
