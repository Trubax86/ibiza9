/**
 * Work Request Service - Gestisce le richieste di lavoro (Rider e Zone Manager)
 */

import { 
  getFirestore, 
  collection, 
  addDoc, 
  getDocs, 
  doc, 
  updateDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  Timestamp
} from 'firebase/firestore';
import { getFirebaseApp } from '../config/firebase';

export type WorkRequestType = 'rider' | 'zone_manager' | 'restaurant' | 'service_provider';
export type WorkRequestStatus = 'pending' | 'approved' | 'rejected';

export interface BusinessInfo {
  name: string;
  address: string;
  contact: string;
}

export interface WorkRequest {
  id: string;
  type: WorkRequestType;
  status: WorkRequestStatus;
  
  // Personal info
  userId: string;
  userEmail: string;
  fullName: string;
  phone: string;
  
  // Documents (URLs)
  idDocumentUrl?: string;
  licenseUrl?: string;
  
  // Zone info
  desiredZone: string;
  isNewZone: boolean;
  existingZoneId?: string;
  
  // For Zone Manager - list of businesses
  businesses?: BusinessInfo[];
  
  // For Restaurant
  businessName?: string;
  businessAddress?: string;
  vatNumber?: string;
  selfDelivery?: boolean;
  cuisineType?: string;
  pendingZone?: boolean; // True if zone not covered yet
  
  // For Service Provider
  serviceType?: string;
  customServiceType?: string;
  serviceDescription?: string;
  serviceCategory?: string;
  hourlyRate?: string;
  acceptsCash?: boolean;
  isOccasional?: boolean; // True if no VAT number
  
  // Metadata
  createdAt: Date;
  updatedAt: Date;
  
  // Assigned to (zone manager or superuser)
  assignedToZoneManager?: string;
  assignedToSuperUser?: string;
  
  // Notes
  notes?: string;
  rejectionReason?: string;
}

// Create a new work request
export async function createWorkRequest(
  request: Omit<WorkRequest, 'id' | 'createdAt' | 'updatedAt' | 'status'>
): Promise<string> {
  const app = getFirebaseApp();
  const db = getFirestore(app);
  
  const docRef = await addDoc(collection(db, 'workRequests'), {
    ...request,
    status: 'pending',
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  
  // Send notification to Zone Manager if existingZoneId is set
  if (request.existingZoneId && request.type !== 'zone_manager') {
    try {
      // Find zone manager for this zone
      const zoneManagerQuery = query(
        collection(db, 'users'),
        where('role', '==', 'zone_manager'),
        where('zoneId', '==', request.existingZoneId)
      );
      const zoneManagerSnapshot = await getDocs(zoneManagerQuery);
      
      // Create notification for each zone manager of this zone
      const notificationPromises = zoneManagerSnapshot.docs.map(async (zmDoc) => {
        const typeLabel = request.type === 'rider' ? 'Rider' : 
                         request.type === 'restaurant' ? 'Ristorante' : 
                         request.type === 'service_provider' ? 'Fornitore Servizi' : 'Lavoro';
        
        await addDoc(collection(db, 'notifications'), {
          type: 'work_request',
          recipientType: 'zone_manager',
          recipientId: zmDoc.id,
          title: `Nuova richiesta ${typeLabel}`,
          message: `${request.fullName} ha richiesto di lavorare come ${typeLabel} nella tua zona.`,
          read: false,
          createdAt: Timestamp.now(),
          data: {
            requestId: docRef.id,
            requestType: request.type,
            requesterName: request.fullName,
            requesterEmail: request.userEmail,
            zoneId: request.existingZoneId,
          }
        });
      });
      
      await Promise.all(notificationPromises);
    } catch (error) {
      console.error('Error sending notification to zone manager:', error);
      // Don't fail the request creation if notification fails
    }
  }
  
  return docRef.id;
}

// Get all work requests (for SuperUser)
export async function getAllWorkRequests(): Promise<WorkRequest[]> {
  const app = getFirebaseApp();
  const db = getFirestore(app);
  
  const q = query(
    collection(db, 'workRequests'),
    orderBy('createdAt', 'desc')
  );
  
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data(),
    createdAt: doc.data().createdAt?.toDate() || new Date(),
    updatedAt: doc.data().updatedAt?.toDate() || new Date(),
  })) as WorkRequest[];
}

// Get work requests for a specific zone (for Zone Manager)
// Zone Manager can see rider, restaurant and service_provider requests for their zone, NOT zone_manager requests
export async function getWorkRequestsByZone(zoneId: string): Promise<WorkRequest[]> {
  const app = getFirebaseApp();
  const db = getFirestore(app);
  
  // Query for riders in this zone
  const riderQuery = query(
    collection(db, 'workRequests'),
    where('existingZoneId', '==', zoneId),
    where('type', '==', 'rider')
  );
  
  // Query for restaurants in this zone
  const restaurantQuery = query(
    collection(db, 'workRequests'),
    where('existingZoneId', '==', zoneId),
    where('type', '==', 'restaurant')
  );
  
  // Query for service providers in this zone
  const serviceProviderQuery = query(
    collection(db, 'workRequests'),
    where('existingZoneId', '==', zoneId),
    where('type', '==', 'service_provider')
  );
  
  const [riderSnapshot, restaurantSnapshot, serviceProviderSnapshot] = await Promise.all([
    getDocs(riderQuery),
    getDocs(restaurantQuery),
    getDocs(serviceProviderQuery)
  ]);
  
  const allDocs = [...riderSnapshot.docs, ...restaurantSnapshot.docs, ...serviceProviderSnapshot.docs];
  
  const requests = allDocs.map(doc => ({
    id: doc.id,
    ...doc.data(),
    createdAt: doc.data().createdAt?.toDate() || new Date(),
    updatedAt: doc.data().updatedAt?.toDate() || new Date(),
  })) as WorkRequest[];
  
  // Sort by createdAt descending
  requests.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  
  return requests;
}

// Get pending requests count
export async function getPendingRequestsCount(
  role: 'superuser' | 'zone_manager',
  zoneId?: string
): Promise<number> {
  const app = getFirebaseApp();
  const db = getFirestore(app);
  
  if (role === 'superuser') {
    // SuperUser sees all pending requests
    const q = query(
      collection(db, 'workRequests'),
      where('status', '==', 'pending')
    );
    const snapshot = await getDocs(q);
    return snapshot.size;
  } else if (role === 'zone_manager' && zoneId) {
    // Zone Manager sees rider, restaurant and service_provider requests for their zone (NOT zone_manager)
    const riderQuery = query(
      collection(db, 'workRequests'),
      where('status', '==', 'pending'),
      where('existingZoneId', '==', zoneId),
      where('type', '==', 'rider')
    );
    const restaurantQuery = query(
      collection(db, 'workRequests'),
      where('status', '==', 'pending'),
      where('existingZoneId', '==', zoneId),
      where('type', '==', 'restaurant')
    );
    const serviceProviderQuery = query(
      collection(db, 'workRequests'),
      where('status', '==', 'pending'),
      where('existingZoneId', '==', zoneId),
      where('type', '==', 'service_provider')
    );
    
    const [riderSnapshot, restaurantSnapshot, serviceProviderSnapshot] = await Promise.all([
      getDocs(riderQuery),
      getDocs(restaurantQuery),
      getDocs(serviceProviderQuery)
    ]);
    
    return riderSnapshot.size + restaurantSnapshot.size + serviceProviderSnapshot.size;
  }
  
  return 0;
}

// Subscribe to pending requests (real-time)
export function subscribeToPendingRequests(
  role: 'superuser' | 'zone_manager',
  zoneId: string | undefined,
  callback: (count: number, requests: WorkRequest[]) => void
): () => void {
  try {
    const app = getFirebaseApp();
    const db = getFirestore(app);
    
    if (role === 'superuser') {
      // SuperUser sees all pending requests
      const q = query(
        collection(db, 'workRequests'),
        where('status', '==', 'pending')
      );
      
      return onSnapshot(q, (snapshot) => {
        let requests = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        })) as WorkRequest[];
        
        requests = requests.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        callback(requests.length, requests);
      }, (error) => {
        console.error('Error subscribing to work requests:', error);
        callback(0, []);
      });
    } else if (role === 'zone_manager' && zoneId) {
      // Zone Manager sees rider and restaurant requests for their zone (NOT zone_manager)
      const q = query(
        collection(db, 'workRequests'),
        where('status', '==', 'pending')
      );
      
      return onSnapshot(q, (snapshot) => {
        let requests = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        })) as WorkRequest[];
        
        // Filter: only rider, restaurant and service_provider for this zone
        requests = requests.filter(r => 
          (r.type === 'rider' || r.type === 'restaurant' || r.type === 'service_provider') && 
          r.existingZoneId === zoneId
        );
        
        requests = requests.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        callback(requests.length, requests);
      }, (error) => {
        console.error('Error subscribing to work requests:', error);
        callback(0, []);
      });
    } else {
      callback(0, []);
      return () => {};
    }
  } catch (error) {
    console.error('Error setting up subscription:', error);
    callback(0, []);
    return () => {};
  }
}

// Update request status
export async function updateWorkRequestStatus(
  requestId: string,
  status: WorkRequestStatus,
  notes?: string
): Promise<void> {
  const app = getFirebaseApp();
  const db = getFirestore(app);
  
  const updateData: Record<string, unknown> = {
    status,
    updatedAt: Timestamp.now(),
  };
  
  if (notes) {
    if (status === 'rejected') {
      updateData.rejectionReason = notes;
    } else {
      updateData.notes = notes;
    }
  }
  
  await updateDoc(doc(db, 'workRequests', requestId), updateData);
}

// Get user's existing request
export async function getUserWorkRequest(userId: string): Promise<WorkRequest | null> {
  const app = getFirebaseApp();
  const db = getFirestore(app);
  
  // Query without orderBy to avoid composite index requirement
  const q = query(
    collection(db, 'workRequests'),
    where('userId', '==', userId)
  );
  
  const snapshot = await getDocs(q);
  
  if (snapshot.empty) {
    return null;
  }
  
  // Sort client-side to get most recent
  const docs = snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data(),
    createdAt: doc.data().createdAt?.toDate() || new Date(),
    updatedAt: doc.data().updatedAt?.toDate() || new Date(),
  } as WorkRequest));
  
  docs.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  
  return docs[0];
}

// Check if zone exists
export async function checkZoneExists(zoneName: string): Promise<{ exists: boolean; zoneId?: string; managerId?: string }> {
  const app = getFirebaseApp();
  const db = getFirestore(app);
  
  const q = query(
    collection(db, 'zones'),
    where('name', '==', zoneName)
  );
  
  const snapshot = await getDocs(q);
  
  if (snapshot.empty) {
    return { exists: false };
  }
  
  const zoneDoc = snapshot.docs[0];
  const data = zoneDoc.data();
  
  return {
    exists: true,
    zoneId: zoneDoc.id,
    managerId: data.managerId,
  };
}

// Get all zones for selection
// Includes zones from both the 'zones' collection AND zone managers' zoneId
export async function getAvailableZones(): Promise<{ id: string; name: string; hasManager: boolean }[]> {
  const app = getFirebaseApp();
  const db = getFirestore(app);
  
  const zonesMap = new Map<string, { id: string; name: string; hasManager: boolean }>();
  
  // First, get zones from the zones collection
  const zonesSnapshot = await getDocs(collection(db, 'zones'));
  zonesSnapshot.docs.forEach(doc => {
    zonesMap.set(doc.id, {
      id: doc.id,
      name: doc.data().name || doc.id,
      hasManager: !!doc.data().managerId,
    });
  });
  
  // Then, get zone managers and add their zones if not already present
  const zoneManagersQuery = query(
    collection(db, 'users'),
    where('role', '==', 'zone_manager')
  );
  const zoneManagersSnapshot = await getDocs(zoneManagersQuery);
  
  zoneManagersSnapshot.docs.forEach(doc => {
    const data = doc.data();
    const zoneId = data.zoneId;
    const zoneName = data.zoneName || data.zoneId;
    
    if (zoneId && !zonesMap.has(zoneId)) {
      // Zone manager has a zone that's not in the zones collection
      zonesMap.set(zoneId, {
        id: zoneId,
        name: zoneName,
        hasManager: true,
      });
    } else if (zoneId && zonesMap.has(zoneId)) {
      // Update hasManager to true since we found a zone manager for this zone
      const existing = zonesMap.get(zoneId)!;
      zonesMap.set(zoneId, { ...existing, hasManager: true });
    }
  });
  
  return Array.from(zonesMap.values());
}
