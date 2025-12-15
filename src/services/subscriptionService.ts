/**
 * Subscription Service - Gestione abbonamenti per attività
 * Integrazione con Stripe per pagamenti ricorrenti
 */

import { getFirestore, doc, getDoc, setDoc, updateDoc, Timestamp, collection, query, where, getDocs } from 'firebase/firestore';
import { getApp } from 'firebase/app';

// Tipi di abbonamento
export type SubscriptionPlan = 'free_trial' | 'monthly' | 'annual';
export type SubscriptionStatus = 'trial' | 'active' | 'expired' | 'cancelled' | 'pending';

export interface Subscription {
  id: string;
  restaurantId: string;
  userId: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  // Date
  createdAt: Date;
  trialStartDate: Date;
  trialEndDate: Date;
  currentPeriodStart?: Date;
  currentPeriodEnd?: Date;
  // Stripe
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  stripePriceId?: string;
  // Features
  selfDeliveryEnabled: boolean;
  serviceProviderEnabled: boolean;
  // Metadata
  businessType: 'restaurant' | 'service_provider' | 'rental';
  lastPaymentDate?: Date;
  nextPaymentDate?: Date;
}

// Piani disponibili
export const SUBSCRIPTION_PLANS = {
  free_trial: {
    id: 'free_trial',
    name: 'Prova Gratuita',
    description: '15 giorni di prova gratuita',
    price: 0,
    duration: 15, // giorni
    features: [
      'Consegna autonoma',
      'Servizio di persona',
      'Dashboard completa',
      'Supporto base',
    ],
  },
  monthly: {
    id: 'monthly',
    name: 'Mensile',
    description: 'Abbonamento mensile',
    price: 29.99,
    stripePriceId: 'price_demo_monthly', // Da configurare in Stripe
    duration: 30,
    features: [
      'Consegna autonoma illimitata',
      'Servizio di persona illimitato',
      'Dashboard completa',
      'Statistiche avanzate',
      'Supporto prioritario',
      'Nessuna commissione extra',
    ],
  },
  annual: {
    id: 'annual',
    name: 'Annuale',
    description: 'Abbonamento annuale (2 mesi gratis!)',
    price: 299.99,
    stripePriceId: 'price_demo_annual', // Da configurare in Stripe
    duration: 365,
    savings: '€59.89',
    features: [
      'Tutto il piano Mensile',
      '2 mesi gratis',
      'Supporto dedicato',
      'Funzionalità beta in anteprima',
    ],
  },
};

/**
 * Verifica se un'attività ha un abbonamento valido
 */
export async function checkSubscriptionStatus(restaurantId: string): Promise<{
  isValid: boolean;
  subscription: Subscription | null;
  daysRemaining: number;
  needsPayment: boolean;
}> {
  try {
    const app = getApp();
    const db = getFirestore(app);
    
    const subDoc = await getDoc(doc(db, 'subscriptions', restaurantId));
    
    if (!subDoc.exists()) {
      return {
        isValid: false,
        subscription: null,
        daysRemaining: 0,
        needsPayment: true,
      };
    }
    
    const subscription = { id: subDoc.id, ...subDoc.data() } as Subscription;
    const now = new Date();
    
    // Controlla stato trial
    if (subscription.status === 'trial') {
      const trialEnd = subscription.trialEndDate instanceof Timestamp 
        ? subscription.trialEndDate.toDate() 
        : new Date(subscription.trialEndDate);
      const daysRemaining = Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      
      if (daysRemaining > 0) {
        return {
          isValid: true,
          subscription,
          daysRemaining,
          needsPayment: daysRemaining <= 3, // Mostra avviso ultimi 3 giorni
        };
      } else {
        // Trial scaduto
        await updateDoc(doc(db, 'subscriptions', restaurantId), {
          status: 'expired',
        });
        return {
          isValid: false,
          subscription: { ...subscription, status: 'expired' },
          daysRemaining: 0,
          needsPayment: true,
        };
      }
    }
    
    // Controlla abbonamento attivo
    if (subscription.status === 'active' && subscription.currentPeriodEnd) {
      const periodEnd = subscription.currentPeriodEnd instanceof Timestamp
        ? subscription.currentPeriodEnd.toDate()
        : new Date(subscription.currentPeriodEnd);
      const daysRemaining = Math.ceil((periodEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      
      return {
        isValid: daysRemaining > 0,
        subscription,
        daysRemaining: Math.max(0, daysRemaining),
        needsPayment: daysRemaining <= 5,
      };
    }
    
    return {
      isValid: false,
      subscription,
      daysRemaining: 0,
      needsPayment: true,
    };
  } catch (error) {
    console.error('Error checking subscription:', error);
    return {
      isValid: false,
      subscription: null,
      daysRemaining: 0,
      needsPayment: true,
    };
  }
}

/**
 * Crea un nuovo abbonamento trial per un'attività
 */
export async function createTrialSubscription(
  restaurantId: string,
  userId: string,
  businessType: 'restaurant' | 'service_provider' | 'rental'
): Promise<Subscription> {
  const app = getApp();
  const db = getFirestore(app);
  
  const now = new Date();
  const trialEnd = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000); // 15 giorni
  
  const subscription: Omit<Subscription, 'id'> = {
    restaurantId,
    userId,
    plan: 'free_trial',
    status: 'trial',
    createdAt: now,
    trialStartDate: now,
    trialEndDate: trialEnd,
    selfDeliveryEnabled: true,
    serviceProviderEnabled: true,
    businessType,
  };
  
  await setDoc(doc(db, 'subscriptions', restaurantId), subscription);
  
  console.log('✅ Trial subscription created for:', restaurantId);
  
  return { id: restaurantId, ...subscription };
}

/**
 * Crea una sessione di checkout Stripe
 */
export async function createCheckoutSession(
  restaurantId: string,
  plan: 'monthly' | 'annual',
  _successUrl: string,
  _cancelUrl: string
): Promise<{ sessionUrl: string }> {
  // In produzione, questa chiamata andrebbe a un backend/Cloud Function
  // Per demo, simuliamo la creazione della sessione
  // _successUrl e _cancelUrl saranno usati quando integriamo Stripe reale
  
  const planDetails = SUBSCRIPTION_PLANS[plan];
  
  console.log('Creating Stripe checkout session:', {
    restaurantId,
    plan,
    price: planDetails.price,
    stripePriceId: planDetails.stripePriceId,
    successUrl: _successUrl,
    cancelUrl: _cancelUrl,
  });
  
  // DEMO: Simula URL di checkout
  // In produzione: chiamare Cloud Function che crea la sessione Stripe
  const demoSessionUrl = `/subscription/checkout?plan=${plan}&restaurant=${restaurantId}&demo=true`;
  
  return { sessionUrl: demoSessionUrl };
}

/**
 * Attiva un abbonamento dopo il pagamento
 */
export async function activateSubscription(
  restaurantId: string,
  plan: 'monthly' | 'annual',
  stripeSubscriptionId?: string,
  stripeCustomerId?: string
): Promise<void> {
  const app = getApp();
  const db = getFirestore(app);
  
  const now = new Date();
  const planDetails = SUBSCRIPTION_PLANS[plan];
  const periodEnd = new Date(now.getTime() + planDetails.duration * 24 * 60 * 60 * 1000);
  
  await updateDoc(doc(db, 'subscriptions', restaurantId), {
    plan,
    status: 'active',
    currentPeriodStart: now,
    currentPeriodEnd: periodEnd,
    stripeSubscriptionId: stripeSubscriptionId || 'demo_sub_' + Date.now(),
    stripeCustomerId: stripeCustomerId || 'demo_cus_' + Date.now(),
    stripePriceId: planDetails.stripePriceId,
    lastPaymentDate: now,
    nextPaymentDate: periodEnd,
  });
  
  // Aggiorna anche il documento del ristorante
  await updateDoc(doc(db, 'restaurants', restaurantId), {
    subscriptionStatus: 'active',
    subscriptionPlan: plan,
    subscriptionExpiry: periodEnd,
  });
  
  console.log('✅ Subscription activated:', restaurantId, plan);
}

/**
 * Cancella un abbonamento
 */
export async function cancelSubscription(restaurantId: string): Promise<void> {
  const app = getApp();
  const db = getFirestore(app);
  
  await updateDoc(doc(db, 'subscriptions', restaurantId), {
    status: 'cancelled',
    cancelledAt: new Date(),
  });
  
  await updateDoc(doc(db, 'restaurants', restaurantId), {
    subscriptionStatus: 'cancelled',
  });
  
  console.log('❌ Subscription cancelled:', restaurantId);
}

/**
 * Downgrade utente da attività a utente semplice
 * Disattiva l'account attività e riporta l'utente a ruolo 'user'
 */
export async function downgradeToUser(userId: string, restaurantId: string): Promise<void> {
  const app = getApp();
  const db = getFirestore(app);
  
  // Disattiva il ristorante/attività
  await updateDoc(doc(db, 'restaurants', restaurantId), {
    isActive: false,
    subscriptionStatus: 'downgraded',
    downgradedAt: new Date(),
  });
  
  // Aggiorna l'abbonamento
  const subRef = doc(db, 'subscriptions', restaurantId);
  try {
    await updateDoc(subRef, {
      status: 'downgraded',
      downgradedAt: new Date(),
    });
  } catch (e) {
    // Subscription might not exist
    console.log('No subscription to update');
  }
  
  // Riporta l'utente a ruolo 'user'
  await updateDoc(doc(db, 'users', userId), {
    role: 'user',
    previousRole: 'restaurant', // Salva il ruolo precedente per eventuale ripristino
    restaurantId: null, // Rimuovi associazione
    downgradedAt: new Date(),
  });
  
  console.log('⬇️ User downgraded to simple user:', userId);
}

/**
 * Verifica se un'attività richiede abbonamento
 * (selfDelivery o service_provider senza rider)
 */
export function requiresSubscription(
  selfDelivery: boolean,
  businessType: string
): boolean {
  // Attività con consegna autonoma o servizi di persona richiedono abbonamento
  if (selfDelivery) return true;
  if (['service_provider', 'rental'].includes(businessType)) return true;
  return false;
}

/**
 * Ottieni tutte le sottoscrizioni in scadenza (per notifiche admin)
 */
export async function getExpiringSubscriptions(daysThreshold: number = 3): Promise<Subscription[]> {
  const app = getApp();
  const db = getFirestore(app);
  
  const now = new Date();
  const thresholdDate = new Date(now.getTime() + daysThreshold * 24 * 60 * 60 * 1000);
  
  const q = query(
    collection(db, 'subscriptions'),
    where('status', 'in', ['trial', 'active'])
  );
  
  const snapshot = await getDocs(q);
  const expiring: Subscription[] = [];
  
  snapshot.forEach((docSnap) => {
    const sub = { id: docSnap.id, ...docSnap.data() } as Subscription;
    const endDate = sub.status === 'trial' ? sub.trialEndDate : sub.currentPeriodEnd;
    
    if (endDate) {
      const end = endDate instanceof Timestamp ? endDate.toDate() : new Date(endDate);
      if (end <= thresholdDate && end > now) {
        expiring.push(sub);
      }
    }
  });
  
  return expiring;
}
