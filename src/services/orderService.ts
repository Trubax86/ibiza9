// Order Service - Gestione ordini e notifiche
import { getApp } from 'firebase/app';
import { getFirestore, collection, doc, setDoc, getDoc, getDocs, query, where, updateDoc, onSnapshot, Timestamp, addDoc } from 'firebase/firestore';
import { PaymentDetails } from '../components/PaymentModal';

export interface OrderItemCustomization {
  ingredients: { name: string; removed: boolean; extra: boolean }[];
  notes: string;
}

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  image?: string;
  customization?: OrderItemCustomization;
}

export interface Order {
  id: string;
  
  // Info utente
  userId: string;
  userEmail: string;
  userName: string;
  userPhone?: string;
  deliveryAddress: string;
  
  // Info ristorante
  restaurantId: string;
  restaurantName: string;
  restaurantEmail?: string;
  
  // Info zona
  zoneId?: string;
  zoneName?: string;
  
  // Prodotti
  items: OrderItem[];
  
  // Prezzi
  subtotal: number;
  deliveryFee: number;
  serviceFee: number;
  total: number;
  
  // Pagamento
  paymentId: string;
  paymentMethod: string;
  paymentStatus: 'pending' | 'completed' | 'refunded';
  
  // Guadagni
  earnings: {
    restaurant: number;
    rider: number;
    zoneManager: number;
    platform: number;
  };
  
  // Stato ordine
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'picked_up' | 'delivering' | 'delivered' | 'cancelled';
  
  // Rider
  riderId?: string;
  riderName?: string;
  riderPhone?: string;
  riderAcceptedAt?: Date;
  
  // Offerta rider
  riderOfferExpiresAt?: Date;
  riderOfferStatus?: 'pending' | 'accepted' | 'expired' | 'cancelled';
  
  // Timestamps
  createdAt: Date;
  confirmedAt?: Date;
  preparingAt?: Date;
  readyAt?: Date;
  pickedUpAt?: Date;
  deliveringAt?: Date;
  deliveredAt?: Date;
  cancelledAt?: Date;
  
  // Note
  notes?: string;
  cancellationReason?: string;
}

// Crea un nuovo ordine
export const createOrder = async (
  userId: string,
  userEmail: string,
  userName: string,
  userPhone: string,
  deliveryAddress: string,
  restaurantId: string,
  restaurantName: string,
  items: OrderItem[],
  subtotal: number,
  deliveryFee: number,
  paymentDetails: PaymentDetails,
  zoneId?: string,
  zoneName?: string,
  notes?: string
): Promise<Order> => {
  console.log('🔵 [createOrder] Starting order creation...');
  console.log('🔵 [createOrder] User:', { userId, userEmail, userName, userPhone });
  console.log('🔵 [createOrder] Restaurant:', { restaurantId, restaurantName });
  console.log('🔵 [createOrder] Zone:', { zoneId, zoneName });
  console.log('🔵 [createOrder] Items count:', items.length);
  
  const app = getApp();
  const db = getFirestore(app);
  
  // Se abbiamo zoneName ma non zoneId, cerca la zona nel database
  let finalZoneId = zoneId;
  let finalZoneName = zoneName;
  
  if (!finalZoneId && finalZoneName) {
    console.log('🔍 [createOrder] Searching for zone by name:', finalZoneName);
    try {
      // Prima prova ricerca esatta
      const zonesQuery = query(
        collection(db, 'zones'),
        where('name', '==', finalZoneName)
      );
      const zonesSnapshot = await getDocs(zonesQuery);
      
      if (!zonesSnapshot.empty) {
        const zoneDoc = zonesSnapshot.docs[0];
        finalZoneId = zoneDoc.id;
        finalZoneName = zoneDoc.data().name;
        console.log('✅ [createOrder] Zone found (exact match):', { zoneId: finalZoneId, zoneName: finalZoneName });
      } else {
        console.log('⚠️ [createOrder] Exact match not found, trying case-insensitive search...');
        // Prova ricerca case-insensitive su tutte le zone
        const allZonesSnapshot = await getDocs(collection(db, 'zones'));
        console.log('🔍 [createOrder] Total zones in database:', allZonesSnapshot.size);
        
        // Log tutte le zone per debug
        allZonesSnapshot.docs.forEach(doc => {
          console.log('  - Zone:', { id: doc.id, name: doc.data().name });
        });
        
        const matchingZone = allZonesSnapshot.docs.find(doc => 
          doc.data().name?.toLowerCase() === finalZoneName?.toLowerCase()
        );
        
        if (matchingZone) {
          finalZoneId = matchingZone.id;
          finalZoneName = matchingZone.data().name;
          console.log('✅ [createOrder] Zone found (case-insensitive):', { zoneId: finalZoneId, zoneName: finalZoneName });
        } else {
          console.log('❌ [createOrder] Zone not found in database for name:', finalZoneName);
          console.log('❌ [createOrder] Available zones:', allZonesSnapshot.docs.map(d => d.data().name).join(', '));
        }
      }
    } catch (error) {
      console.error('❌ [createOrder] Error searching for zone:', error);
    }
  } else if (!finalZoneId && !finalZoneName) {
    console.log('⚠️ [createOrder] No zone information provided (zoneId and zoneName are both null)');
  } else if (finalZoneId) {
    console.log('✅ [createOrder] Zone already provided:', { zoneId: finalZoneId, zoneName: finalZoneName });
  }
  
  // Carica dati ristorante per verificare selfDelivery
  let restaurantSelfDelivery = false;
  try {
    const restaurantDoc = await getDoc(doc(db, 'restaurants', restaurantId));
    if (restaurantDoc.exists()) {
      restaurantSelfDelivery = restaurantDoc.data().selfDelivery || false;
      console.log('🔵 [createOrder] Restaurant selfDelivery:', restaurantSelfDelivery);
    }
  } catch (error) {
    console.error('⚠️ [createOrder] Error loading restaurant data:', error);
  }
  
  const serviceFee = (subtotal + deliveryFee) * 0.05;
  const total = subtotal + deliveryFee + serviceFee;
  
  // Crea offerta per rider con scadenza 10 minuti
  const riderOfferExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  
  // Sanitize items - remove undefined values
  const sanitizedItems = items.map(item => {
    const sanitized: OrderItem = {
      id: item.id,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
    };
    if (item.image) sanitized.image = item.image;
    if (item.customization) sanitized.customization = item.customization;
    return sanitized;
  });
  
  console.log('🔵 [createOrder] Sanitized items:', sanitizedItems.length);
  
  // Build order data, filtering out undefined values
  const orderData: any = {
    userId,
    userEmail: userEmail || '',
    userName: userName || 'User',
    userPhone: userPhone || '',
    deliveryAddress: deliveryAddress || '',
    restaurantId,
    restaurantName: restaurantName || '',
    items: sanitizedItems,
    subtotal,
    deliveryFee,
    serviceFee,
    total,
    paymentId: paymentDetails.paymentId || '',
    paymentMethod: paymentDetails.method || 'card',
    paymentStatus: 'completed',
    earnings: paymentDetails.earnings || { restaurant: 0, rider: 0, platform: 0, zoneManager: 0 },
    status: 'pending',
    riderOfferExpiresAt,
    riderOfferStatus: 'pending',
    createdAt: new Date(),
  };
  
  // Aggiungi zone se disponibili
  if (finalZoneId) {
    orderData.zoneId = finalZoneId;
  }
  if (finalZoneName) {
    orderData.zoneName = finalZoneName;
  }
  if (notes) {
    orderData.notes = notes;
  }
  
  // Aggiungi flag selfDelivery se il ristorante lo ha attivo
  if (restaurantSelfDelivery) {
    orderData.selfDelivery = true;
    orderData.riderOfferStatus = 'not_required'; // Non serve offerta rider
  }
  
  console.log('🔵 [createOrder] Order data prepared:', {
    userId: orderData.userId,
    restaurantId: orderData.restaurantId,
    zoneId: orderData.zoneId,
    zoneName: orderData.zoneName,
    total: orderData.total,
    itemsCount: orderData.items.length
  });
  
  // Salva ordine in Firebase
  const orderRef = doc(collection(db, 'orders'));
  console.log('🔵 [createOrder] Saving to Firestore with ID:', orderRef.id);
  
  try {
    await setDoc(orderRef, {
      ...orderData,
      createdAt: Timestamp.fromDate(orderData.createdAt),
      riderOfferExpiresAt: Timestamp.fromDate(riderOfferExpiresAt),
    });
    console.log('✅ [createOrder] Order saved successfully');
  } catch (error) {
    console.error('❌ [createOrder] Error saving order:', error);
    throw error;
  }
  
  const order: Order = {
    id: orderRef.id,
    ...orderData,
  };
  
  console.log('🔵 [createOrder] Order object created, starting notifications...');
  
  // Crea notifica per il ristorante
  try {
    await createRestaurantNotification(order);
    console.log('✅ [createOrder] Restaurant notification created');
  } catch (error) {
    console.error('❌ [createOrder] Error creating restaurant notification:', error);
    // Non bloccare l'ordine se la notifica fallisce
  }
  
  // Crea offerta per i rider della zona (solo se il ristorante NON ha selfDelivery)
  if (!restaurantSelfDelivery) {
    try {
      await createRiderOffer(order);
      console.log('✅ [createOrder] Rider offer created');
    } catch (error) {
      console.error('❌ [createOrder] Error creating rider offer:', error);
      // Non bloccare l'ordine se l'offerta fallisce
    }
  } else {
    console.log('ℹ️ [createOrder] Skipping rider offer - restaurant has selfDelivery enabled');
  }
  
  // Registra guadagni (pending fino a consegna completata)
  try {
    await registerEarnings(order);
    console.log('✅ [createOrder] Earnings registered');
  } catch (error) {
    console.error('❌ [createOrder] Error registering earnings:', error);
    // Non bloccare l'ordine se i guadagni falliscono
  }
  
  console.log('✅ [createOrder] Order creation completed successfully');
  return order;
};

// Crea notifica per il ristorante
const createRestaurantNotification = async (order: Order) => {
  const app = getApp();
  const db = getFirestore(app);
  
  await addDoc(collection(db, 'notifications'), {
    type: 'new_order',
    recipientType: 'restaurant',
    recipientId: order.restaurantId,
    orderId: order.id,
    title: 'Nuovo Ordine!',
    message: `Hai ricevuto un nuovo ordine da ${order.userName}`,
    data: {
      orderId: order.id,
      items: order.items.length,
      total: order.total,
    },
    read: false,
    createdAt: Timestamp.now(),
    zoneId: order.zoneId || null,
    zoneName: order.zoneName || null,
  });
};

// Crea offerta per i rider della zona
const createRiderOffer = async (order: Order) => {
  const app = getApp();
  const db = getFirestore(app);
  
  console.log('🔵 [createRiderOffer] Creating rider offer for order:', order.id);
  console.log('🔵 [createRiderOffer] Zone:', order.zoneId, order.zoneName);
  
  // Trova rider attivi nella zona
  let ridersQuery;
  if (order.zoneId) {
    ridersQuery = query(
      collection(db, 'users'),
      where('role', '==', 'rider'),
      where('zoneId', '==', order.zoneId),
      where('isActive', '==', true)
    );
  } else {
    ridersQuery = query(
      collection(db, 'users'),
      where('role', '==', 'rider'),
      where('isActive', '==', true)
    );
  }
  
  const ridersSnapshot = await getDocs(ridersQuery);
  console.log('🔵 [createRiderOffer] Found riders:', ridersSnapshot.size);
  
  // Crea offerta per ogni rider
  const offerData = {
    orderId: order.id,
    restaurantId: order.restaurantId,
    restaurantName: order.restaurantName,
    deliveryAddress: order.deliveryAddress,
    zoneId: order.zoneId || null,
    zoneName: order.zoneName || '',
    earnings: order.earnings?.rider || 0,
    status: 'pending',
    expiresAt: order.riderOfferExpiresAt ? Timestamp.fromDate(order.riderOfferExpiresAt) : Timestamp.fromDate(new Date(Date.now() + 15 * 60 * 1000)),
    createdAt: Timestamp.now(),
  };
  
  console.log('🔵 [createRiderOffer] Offer data:', offerData);
  
  // Salva offerta globale
  await setDoc(doc(db, 'riderOffers', order.id), offerData);
  console.log('✅ [createRiderOffer] Rider offer created successfully');
  
  // Crea notifica per ogni rider
  ridersSnapshot.forEach(async (riderDoc) => {
    await addDoc(collection(db, 'notifications'), {
      type: 'delivery_offer',
      recipientType: 'rider',
      recipientId: riderDoc.id,
      orderId: order.id,
      title: 'Nuova Consegna Disponibile!',
      message: `Consegna da ${order.restaurantName} - Guadagno €${order.earnings.rider.toFixed(2)}`,
      data: {
        orderId: order.id,
        earnings: order.earnings.rider,
        expiresAt: order.riderOfferExpiresAt,
      },
      read: false,
      createdAt: Timestamp.now(),
      zoneId: order.zoneId || null,
      zoneName: order.zoneName || null,
    });
  });
};

// Registra guadagni (pending)
const registerEarnings = async (order: Order) => {
  console.log('🔵 [registerEarnings] Starting earnings registration for order:', order.id);
  
  const app = getApp();
  const db = getFirestore(app);
  
  const earningsBase = {
    orderId: order.id,
    orderTotal: order.total,
    status: 'pending', // Diventa 'completed' quando l'ordine è consegnato
    createdAt: Timestamp.now(),
    zoneId: order.zoneId || null, // Importante per le regole Firestore
    zoneName: order.zoneName || null,
  };
  
  try {
    // Guadagno ristorante
    console.log('🔵 [registerEarnings] Creating restaurant earning...');
    await addDoc(collection(db, 'earnings'), {
      ...earningsBase,
      recipientType: 'restaurant',
      recipientId: order.restaurantId,
      amount: order.earnings.restaurant,
    });
    console.log('✅ [registerEarnings] Restaurant earning created');
    
    // Guadagno piattaforma (superuser)
    console.log('🔵 [registerEarnings] Creating platform earning...');
    await addDoc(collection(db, 'earnings'), {
      ...earningsBase,
      recipientType: 'platform',
      recipientId: 'platform',
      amount: order.earnings.platform,
    });
    console.log('✅ [registerEarnings] Platform earning created');
    
    // Guadagno zona manager (se presente)
    if (order.zoneId) {
      console.log('🔵 [registerEarnings] Finding zone manager for zone:', order.zoneId);
      try {
        // Recupera zone manager dalla zona invece di fare query su users
        const zoneDoc = await getDoc(doc(db, 'zones', order.zoneId));
        
        if (zoneDoc.exists()) {
          const zoneData = zoneDoc.data();
          const zoneManagerId = zoneData.managerId;
          
          if (zoneManagerId) {
            console.log('🔵 [registerEarnings] Creating zone manager earning for:', zoneManagerId);
            await addDoc(collection(db, 'earnings'), {
              ...earningsBase,
              recipientType: 'zone_manager',
              recipientId: zoneManagerId,
              amount: order.earnings.zoneManager,
            });
            console.log('✅ [registerEarnings] Zone manager earning created');
          } else {
            console.log('⚠️ [registerEarnings] Zone has no manager assigned:', order.zoneId);
          }
        } else {
          console.log('⚠️ [registerEarnings] Zone not found:', order.zoneId);
        }
      } catch (error) {
        console.error('❌ [registerEarnings] Error creating zone manager earning:', error);
        // Non bloccare se fallisce solo il zone manager earning
      }
    }
    
    console.log('✅ [registerEarnings] All earnings registered successfully');
  } catch (error) {
    console.error('❌ [registerEarnings] Error registering earnings:', error);
    throw error; // Rilancia l'errore per gestirlo nel chiamante
  }
  
  // Guadagno rider (verrà aggiornato quando accetta)
  // Per ora non lo creiamo, lo creeremo quando il rider accetta
};

// Rider accetta offerta
export const acceptRiderOffer = async (orderId: string, riderId: string, riderName: string, riderPhone?: string) => {
  const app = getApp();
  const db = getFirestore(app);
  
  // Verifica che l'offerta sia ancora valida
  const offerDoc = await getDoc(doc(db, 'riderOffers', orderId));
  if (!offerDoc.exists()) {
    throw new Error('Offerta non trovata');
  }
  
  const offerData = offerDoc.data();
  if (offerData.status !== 'pending') {
    throw new Error('Offerta già accettata o scaduta');
  }
  
  const expiresAt = offerData.expiresAt.toDate();
  if (new Date() > expiresAt) {
    throw new Error('Offerta scaduta');
  }
  
  // Aggiorna offerta
  await updateDoc(doc(db, 'riderOffers', orderId), {
    status: 'accepted',
    riderId,
    riderName,
    acceptedAt: Timestamp.now(),
  });
  
  // Aggiorna ordine
  await updateDoc(doc(db, 'orders', orderId), {
    riderId,
    riderName,
    riderPhone,
    riderAcceptedAt: Timestamp.now(),
    riderOfferStatus: 'accepted',
    status: 'confirmed',
    confirmedAt: Timestamp.now(),
  });
  
  // Crea guadagno per rider
  const orderDoc = await getDoc(doc(db, 'orders', orderId));
  if (orderDoc.exists()) {
    const orderData = orderDoc.data();
    await addDoc(collection(db, 'earnings'), {
      orderId,
      orderTotal: orderData.total,
      recipientType: 'rider',
      recipientId: riderId,
      amount: orderData.earnings.rider,
      status: 'pending',
      createdAt: Timestamp.now(),
      zoneId: orderData.zoneId || null,
      zoneName: orderData.zoneName || null,
    });
    
    // Notifica al ristorante
    await addDoc(collection(db, 'notifications'), {
      type: 'rider_assigned',
      recipientType: 'restaurant',
      recipientId: offerData.restaurantId,
      orderId,
      title: 'Rider Assegnato',
      message: `${riderName} ritirerà l'ordine`,
      read: false,
      createdAt: Timestamp.now(),
      zoneId: orderData.zoneId || null,
      zoneName: orderData.zoneName || null,
    });
  }
};

// Aggiorna stato ordine
export const updateOrderStatus = async (
  orderId: string, 
  status: Order['status'],
  additionalData?: Partial<Order>
) => {
  const app = getApp();
  const db = getFirestore(app);
  
  const updateData: any = {
    status,
    ...additionalData,
  };
  
  // Aggiungi timestamp appropriato
  const now = Timestamp.now();
  switch (status) {
    case 'confirmed':
      updateData.confirmedAt = now;
      break;
    case 'preparing':
      updateData.preparingAt = now;
      break;
    case 'ready':
      updateData.readyAt = now;
      break;
    case 'picked_up':
      updateData.pickedUpAt = now;
      break;
    case 'delivering':
      updateData.deliveringAt = now;
      break;
    case 'delivered':
      updateData.deliveredAt = now;
      // Aggiorna guadagni a completed
      await completeEarnings(orderId);
      break;
    case 'cancelled':
      updateData.cancelledAt = now;
      // Annulla guadagni
      await cancelEarnings(orderId);
      break;
  }
  
  await updateDoc(doc(db, 'orders', orderId), updateData);
  
  // Crea notifica per l'utente
  const orderDoc = await getDoc(doc(db, 'orders', orderId));
  if (orderDoc.exists()) {
    const orderData = orderDoc.data();
    
    let notificationTitle = '';
    let notificationMessage = '';
    
    switch (status) {
      case 'confirmed':
        notificationTitle = 'Ordine Confermato';
        notificationMessage = 'Il ristorante ha confermato il tuo ordine';
        break;
      case 'preparing':
        notificationTitle = 'In Preparazione';
        notificationMessage = 'Il ristorante sta preparando il tuo ordine';
        break;
      case 'ready':
        notificationTitle = 'Ordine Pronto';
        notificationMessage = 'Il tuo ordine è pronto per il ritiro';
        break;
      case 'picked_up':
        notificationTitle = 'Ordine Ritirato';
        notificationMessage = 'Il rider ha ritirato il tuo ordine';
        break;
      case 'delivering':
        notificationTitle = 'In Consegna';
        notificationMessage = 'Il rider sta arrivando!';
        break;
      case 'delivered':
        notificationTitle = 'Consegnato!';
        notificationMessage = 'Il tuo ordine è stato consegnato. Buon appetito!';
        break;
      case 'cancelled':
        notificationTitle = 'Ordine Annullato';
        notificationMessage = 'Il tuo ordine è stato annullato';
        break;
    }
    
    if (notificationTitle) {
      await addDoc(collection(db, 'notifications'), {
        type: 'order_status',
        recipientType: 'user',
        recipientId: orderData.userId,
        orderId,
        title: notificationTitle,
        message: notificationMessage,
        read: false,
        createdAt: Timestamp.now(),
        zoneId: orderData.zoneId || null,
        zoneName: orderData.zoneName || null,
      });
    }
  }
};

// Completa guadagni quando ordine consegnato
const completeEarnings = async (orderId: string) => {
  const app = getApp();
  const db = getFirestore(app);
  
  const earningsQuery = query(
    collection(db, 'earnings'),
    where('orderId', '==', orderId)
  );
  
  const earningsSnapshot = await getDocs(earningsQuery);
  
  earningsSnapshot.forEach(async (earningDoc) => {
    await updateDoc(doc(db, 'earnings', earningDoc.id), {
      status: 'completed',
      completedAt: Timestamp.now(),
    });
  });
};

// Annulla guadagni quando ordine annullato
const cancelEarnings = async (orderId: string) => {
  const app = getApp();
  const db = getFirestore(app);
  
  const earningsQuery = query(
    collection(db, 'earnings'),
    where('orderId', '==', orderId)
  );
  
  const earningsSnapshot = await getDocs(earningsQuery);
  
  earningsSnapshot.forEach(async (earningDoc) => {
    await updateDoc(doc(db, 'earnings', earningDoc.id), {
      status: 'cancelled',
      cancelledAt: Timestamp.now(),
    });
  });
};

// Annulla ordine per timeout rider
export const cancelOrderForRiderTimeout = async (orderId: string) => {
  await updateOrderStatus(orderId, 'cancelled', {
    cancellationReason: 'Nessun rider disponibile',
    riderOfferStatus: 'expired',
  });
  
  // Aggiorna offerta
  const app = getApp();
  const db = getFirestore(app);
  
  await updateDoc(doc(db, 'riderOffers', orderId), {
    status: 'expired',
  });
};

// Sottoscrivi a ordine per aggiornamenti real-time
export const subscribeToOrder = (orderId: string, callback: (order: Order | null) => void) => {
  const app = getApp();
  const db = getFirestore(app);
  
  return onSnapshot(doc(db, 'orders', orderId), (docSnap) => {
    if (docSnap.exists()) {
      const data = docSnap.data();
      callback({
        id: docSnap.id,
        ...data,
        createdAt: data.createdAt?.toDate(),
        confirmedAt: data.confirmedAt?.toDate(),
        preparingAt: data.preparingAt?.toDate(),
        readyAt: data.readyAt?.toDate(),
        pickedUpAt: data.pickedUpAt?.toDate(),
        deliveringAt: data.deliveringAt?.toDate(),
        deliveredAt: data.deliveredAt?.toDate(),
        cancelledAt: data.cancelledAt?.toDate(),
        riderOfferExpiresAt: data.riderOfferExpiresAt?.toDate(),
        riderAcceptedAt: data.riderAcceptedAt?.toDate(),
      } as Order);
    } else {
      callback(null);
    }
  });
};

// Sottoscrivi a notifiche
export const subscribeToNotifications = (
  recipientType: string,
  recipientId: string,
  callback: (notifications: any[]) => void
) => {
  const app = getApp();
  const db = getFirestore(app);
  
  const notificationsQuery = query(
    collection(db, 'notifications'),
    where('recipientType', '==', recipientType),
    where('recipientId', '==', recipientId),
    where('read', '==', false)
  );
  
  return onSnapshot(notificationsQuery, (snapshot) => {
    const notifications = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate(),
    }));
    callback(notifications);
  });
};

// Segna notifica come letta
export const markNotificationAsRead = async (notificationId: string) => {
  const app = getApp();
  const db = getFirestore(app);
  
  await updateDoc(doc(db, 'notifications', notificationId), {
    read: true,
    readAt: Timestamp.now(),
  });
};

// Crea offerta rider per ordine esistente (usato da ristoranti selfDelivery che richiedono rider)
export const createRiderOfferForExistingOrder = async (orderId: string) => {
  const app = getApp();
  const db = getFirestore(app);
  
  console.log('🔵 [createRiderOfferForExistingOrder] Creating rider offer for existing order:', orderId);
  
  // Carica dati ordine
  const orderDoc = await getDoc(doc(db, 'orders', orderId));
  if (!orderDoc.exists()) {
    throw new Error('Ordine non trovato');
  }
  
  const orderData = orderDoc.data();
  
  // Verifica che non ci sia già un rider assegnato
  if (orderData.riderId) {
    throw new Error('Ordine già assegnato a un rider');
  }
  
  // Trova rider attivi nella zona
  let ridersQuery;
  if (orderData.zoneId) {
    ridersQuery = query(
      collection(db, 'users'),
      where('role', '==', 'rider'),
      where('zoneId', '==', orderData.zoneId),
      where('isActive', '==', true)
    );
  } else {
    ridersQuery = query(
      collection(db, 'users'),
      where('role', '==', 'rider'),
      where('isActive', '==', true)
    );
  }
  
  const ridersSnapshot = await getDocs(ridersQuery);
  console.log('🔵 [createRiderOfferForExistingOrder] Found riders:', ridersSnapshot.size);
  
  // Calcola guadagno rider (se non presente, usa 15% del totale)
  const riderEarnings = orderData.earnings?.rider || (orderData.total * 0.15);
  
  // Crea offerta
  const offerData = {
    orderId: orderId,
    restaurantId: orderData.restaurantId,
    restaurantName: orderData.restaurantName,
    deliveryAddress: orderData.deliveryAddress,
    zoneId: orderData.zoneId || null,
    zoneName: orderData.zoneName || '',
    earnings: riderEarnings,
    status: 'pending',
    expiresAt: Timestamp.fromDate(new Date(Date.now() + 30 * 60 * 1000)), // 30 minuti
    createdAt: Timestamp.now(),
    requestedByRestaurant: true, // Flag per indicare che è stato richiesto dal ristorante
  };
  
  console.log('🔵 [createRiderOfferForExistingOrder] Offer data:', offerData);
  
  // Salva offerta globale
  await setDoc(doc(db, 'riderOffers', orderId), offerData);
  console.log('✅ [createRiderOfferForExistingOrder] Rider offer created successfully');
  
  // Aggiorna ordine per indicare che è stata richiesta consegna rider
  await updateDoc(doc(db, 'orders', orderId), {
    riderRequested: true,
    riderRequestedAt: Timestamp.now(),
  });
  
  // Crea notifica per ogni rider
  ridersSnapshot.forEach(async (riderDoc) => {
    await addDoc(collection(db, 'notifications'), {
      type: 'delivery_offer',
      recipientType: 'rider',
      recipientId: riderDoc.id,
      orderId: orderId,
      title: '🚨 Richiesta Consegna Urgente!',
      message: `Il ristorante ${orderData.restaurantName} richiede un rider - Guadagno €${riderEarnings.toFixed(2)}`,
      data: {
        orderId: orderId,
        earnings: riderEarnings,
        urgent: true,
      },
      read: false,
      createdAt: Timestamp.now(),
      zoneId: orderData.zoneId || null,
      zoneName: orderData.zoneName || null,
    });
  });
  
  return { success: true, ridersNotified: ridersSnapshot.size };
};
