import { useState, useEffect } from 'react';
import { Users, Shield, Bike, Trash2, Plus, Store, MapPin, ToggleLeft, ToggleRight, Save, X, ChevronLeft, ChevronRight, Package } from 'lucide-react';
import { getFirestore, collection, getDocs, doc, setDoc, getDoc, updateDoc, query, where, deleteDoc } from 'firebase/firestore';
import { getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import UserHeader from '../components/UserHeader';
import BrandLogo from '../components/BrandLogo';
import { generateInviteCode, sendInviteEmail } from '../services/emailService';
import InviteCodeDialog from '../components/InviteCodeDialog';
import UserDetailsDialog from '../components/UserDetailsDialog';
import RemoveRoleDialog from '../components/RemoveRoleDialog';
import RestaurantDetailsDialog from '../components/RestaurantDetailsDialog';
import CoverageMap from '../components/CoverageMap';
import ZonesWorldMap from '../components/ZonesWorldMap';
import UserAccountDialog from '../components/UserAccountDialog';
import { useLanguage } from '../i18n';
import NotificationsFAB from '../components/NotificationsFAB';

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  zoneId?: string;
  zoneName?: string;
  country?: string;
  lastLogin?: string;
  createdAt?: string;
  phone?: string;
  totalOrders?: number;
  isSetupComplete?: boolean;
  isPending?: boolean;
  inviteCode?: string;
}

interface Rider {
  id: string;
  email: string;
  name: string;
  status: string;
  totalDeliveries: number;
  rating: number;
}

interface Restaurant {
  id: string;
  name: string;
  email: string;
  zoneId?: string;
  zoneName?: string;
  customCity?: string;
  customProvince?: string;
  isActive: boolean;
  isApproved: boolean;
  rating: number;
  totalOrders: number;
  cuisineType?: string[];
}

interface Zone {
  id: string;
  name: string;
  city: string;
  postalCode?: string;
  region?: string;
  country?: string;
  isActive: boolean;
  createdAt?: any;
  managerId?: string;
  managerEmail?: string;
  managerName?: string;
  type: 'superuser' | 'zone_manager'; // Tipo di zona
  ownerName?: string; // Nome del proprietario (SuperUser o Zone Manager)
}

export default function SuperUserDashboard() {
  const { t } = useLanguage();
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'users' | 'riders' | 'managers' | 'superusers' | 'restaurants' | 'services' | 'zones' | 'requests'>('users');
  const [serviceProviders, setServiceProviders] = useState<User[]>([]);
  
  // Zone management states
  const [showAddZone, setShowAddZone] = useState(false);
  const [newZone, setNewZone] = useState({ name: '', city: '', postalCode: '', region: '' });
  const [savingZone, setSavingZone] = useState(false);
  const [showAssignManager, setShowAssignManager] = useState(false);
  const [selectedZoneForManager, setSelectedZoneForManager] = useState<string>('');
  const [selectedManagerId, setSelectedManagerId] = useState<string>('');
  
  // Dialog states
  const [showAddRider, setShowAddRider] = useState(false);
  const [showAddManager, setShowAddManager] = useState(false);
  const [showAddSuperUser, setShowAddSuperUser] = useState(false);
  const [showAddRestaurant, setShowAddRestaurant] = useState(false);
  const [showAddService, setShowAddService] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newRestaurantName, setNewRestaurantName] = useState('');
  const [newServiceName, setNewServiceName] = useState('');
  
  // Invite Code Dialog state
  const [inviteDialogData, setInviteDialogData] = useState<{
    isOpen: boolean;
    email: string;
    code: string;
    role: 'zone_manager' | 'rider' | 'restaurant' | 'service_provider';
    inviterName: string;
    zoneName?: string;
    restaurantName?: string;
    serviceName?: string;
  }>({ isOpen: false, email: '', code: '', role: 'rider', inviterName: '' });
  
  // User Details Dialog state
  const [userDetailsData, setUserDetailsData] = useState<{
    isOpen: boolean;
    userId?: string;
    userEmail?: string;
    userRole: 'zone_manager' | 'rider' | 'superuser' | 'service_provider';
  }>({ isOpen: false, userRole: 'rider' });
  
  // Remove Role Dialog state
  const [removeRoleData, setRemoveRoleData] = useState<{
    isOpen: boolean;
    userId: string;
    userName: string;
    userEmail: string;
    currentRole: 'rider' | 'zone_manager' | 'superuser' | 'restaurant';
  }>({ isOpen: false, userId: '', userName: '', userEmail: '', currentRole: 'rider' });

  // Restaurant Details Dialog state
  const [selectedRestaurant, setSelectedRestaurant] = useState<any>(null);
  const [showRestaurantDetails, setShowRestaurantDetails] = useState(false);
  
  // User Account Dialog state
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showUserDialog, setShowUserDialog] = useState(false);
  
  // SuperUser coverage data
  const [superUserZone, setSuperUserZone] = useState<string>('');
  const [superUserCountry, setSuperUserCountry] = useState<string>('');
  
  // Paginazione zone
  const [zonesCurrentPage, setZonesCurrentPage] = useState(0);
  const ZONES_PER_PAGE = 10;
  
  // Zona selezionata per fly-to sulla mappa
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  useEffect(() => {
    loadDataFromFirestore();
    loadSuperUserData();
  }, []);
  
  // Quando superUserZone viene caricato, aggiungi la zona del SuperUser corrente alle zone
  useEffect(() => {
    const addCurrentSuperUserZone = async () => {
      if (!superUserZone) return; // Skip if not loaded yet
      
      try {
        const app = getApp();
        const auth = getAuth(app);
        const currentUser = auth.currentUser;
        if (!currentUser) return;
        
        const db = getFirestore(app);
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        const userData = userDoc.data();
        
        if (userData && userData.role === 'superuser') {
          const currentZoneId = `superuser-${currentUser.uid}`;
          
          // Aggiungi la zona del SuperUser corrente
          setZones(prev => {
            // Verifica se la zona esiste già
            const zoneExists = prev.some(z => z.id === currentZoneId);
            if (zoneExists) return prev;
            
            const newZone: Zone = {
              id: currentZoneId,
              name: superUserZone,
              city: superUserZone,
              postalCode: '',
              region: '',
              country: superUserCountry || '',
              isActive: true,
              createdAt: userData.createdAt || new Date(),
              type: 'superuser',
              ownerName: userData.displayName || `${userData.firstName || ''} ${userData.lastName || ''}`.trim() || userData.email,
            };
            
            console.log('Added SuperUser zone from state:', newZone);
            return [...prev, newZone].sort((a, b) => a.name.localeCompare(b.name));
          });
        }
      } catch (error) {
        console.error('Error adding SuperUser zone:', error);
      }
    };
    
    addCurrentSuperUserZone();
  }, [superUserZone, superUserCountry]);
  
  const loadSuperUserData = async () => {
    try {
      let app;
      try {
        app = getApp();
      } catch {
        return;
      }
      const auth = getAuth(app);
      const user = auth.currentUser;
      if (!user) return;
      
      const db = getFirestore(app);
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      const userData = userDoc.data();
      
      if (userData) {
        const zoneName = userData.zoneName || userData.zone;
        console.log('SuperUser data loaded:', { zoneName, country: userData.country, role: userData.role });
        if (zoneName) {
          setSuperUserZone(zoneName);
        }
        if (userData.country) {
          setSuperUserCountry(userData.country);
        }
      }
    } catch (error) {
      console.error('Error loading superuser data:', error);
    }
  };

  const loadDataFromFirestore = async () => {
    try {
      // Inizializza Firebase se necessario
      let app;
      try {
        app = getApp();
      } catch (error) {
        const { initializeFirebase } = await import('../services/firebaseAuth');
        await initializeFirebase();
        app = getApp();
      }
      
      const db = getFirestore(app);
      
      // Carica tutti gli utenti
      const usersSnapshot = await getDocs(collection(db, 'users'));
      const usersData: User[] = [];
      const ridersData: Rider[] = [];
      
      usersSnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const isPending = data.isSetupComplete === false;
        // Gestisci date in modo sicuro
        let lastLoginStr = '';
        if (data.lastLogin) {
          if (typeof data.lastLogin === 'string') {
            lastLoginStr = data.lastLogin;
          } else if (data.lastLogin?.toDate) {
            lastLoginStr = data.lastLogin.toDate().toISOString();
          }
        } else if (data.updatedAt) {
          if (typeof data.updatedAt === 'string') {
            lastLoginStr = data.updatedAt;
          } else if (data.updatedAt?.toDate) {
            lastLoginStr = data.updatedAt.toDate().toISOString();
          }
        }
        
        let createdAtStr = '';
        if (data.createdAt) {
          if (typeof data.createdAt === 'string') {
            createdAtStr = data.createdAt;
          } else if (data.createdAt?.toDate) {
            createdAtStr = data.createdAt.toDate().toISOString();
          }
        }
        
        const user: User = {
          id: docSnap.id,
          email: data.email || '',
          name: data.displayName || (data.firstName && data.lastName ? `${data.firstName} ${data.lastName}` : data.email?.split('@')[0] || 'Utente'),
          role: data.role || 'user',
          status: isPending ? 'pending' : (data.isActive === false ? 'disabled' : (data.isActive ? 'active' : 'inactive')),
          zoneId: data.zoneId,
          zoneName: data.zoneName || data.zone, // Supporta entrambi i campi
          country: data.country,
          lastLogin: lastLoginStr,
          createdAt: createdAtStr,
          phone: data.phone || data.phoneNumber || '',
          totalOrders: data.totalOrders || 0,
          isSetupComplete: data.isSetupComplete,
          isPending: isPending,
          inviteCode: data.inviteCode,
        };
        
        if (data.role === 'rider') {
          ridersData.push({
            id: docSnap.id,
            email: data.email || '',
            name: data.displayName || (data.firstName && data.lastName ? `${data.firstName} ${data.lastName}` : 'Rider'),
            status: isPending ? 'pending' : (data.isActive ? 'active' : 'inactive'),
            totalDeliveries: 0,
            rating: 4.5,
          });
        }
        
        // Aggiungi tutti gli utenti alla lista (anche rider e manager)
        usersData.push(user);
      });
      
      // Carica anche i pending users (utenti non ancora registrati)
      // Ma solo se non esistono già nella collection users
      const existingEmails = new Set(usersData.map(u => u.email.toLowerCase()));
      
      const pendingUsersSnapshot = await getDocs(collection(db, 'pendingUsers'));
      pendingUsersSnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const email = (data.email || docSnap.id).toLowerCase();
        
        // Salta se l'utente esiste già nella collection users
        if (existingEmails.has(email)) {
          return;
        }
        
        const pendingUser: User = {
          id: `pending_${docSnap.id}`,
          email: email,
          name: email.split('@')[0] || 'In attesa',
          role: data.role || 'user',
          status: 'pending',
          zoneId: data.zoneId,
          zoneName: data.zoneName,
          isSetupComplete: false,
          isPending: true,
          inviteCode: data.inviteCode,
        };
        
        usersData.push(pendingUser);
        
        if (data.role === 'rider') {
          ridersData.push({
            id: `pending_${docSnap.id}`,
            email: email,
            name: email.split('@')[0] || 'In attesa',
            status: 'pending',
            totalDeliveries: 0,
            rating: 0,
          });
        }
      });
      
      setAllUsers(usersData);
      setRiders(ridersData);
      
      // Carica ristoranti (escludi quelli disattivati/rimossi)
      const restaurantsSnapshot = await getDocs(collection(db, 'restaurants'));
      const restaurantsData: Restaurant[] = [];
      
      restaurantsSnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        
        // Escludi ristoranti che sono stati rimossi E non sono stati riattivati
        // Se isActive è true o isApproved è true, il ristorante è stato riattivato
        if (data.deactivatedAt && !data.isActive && !data.isApproved) {
          return;
        }
        restaurantsData.push({
          id: docSnap.id,
          name: data.name || 'Ristorante',
          email: data.email || '',
          zoneId: data.zoneId,
          zoneName: data.zoneName,
          customCity: data.customCity,
          customProvince: data.customProvince,
          isActive: data.isActive || false,
          isApproved: data.isApproved || false,
          rating: data.rating || 0,
          totalOrders: data.totalOrders || 0,
          cuisineType: data.cuisineType || [],
        });
      });
      
      // Carica anche pending restaurants
      const pendingRestaurantsSnapshot = await getDocs(collection(db, 'pendingRestaurants'));
      pendingRestaurantsSnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        // Controlla se non esiste già un ristorante con questa email
        const existingRestaurant = restaurantsData.find(r => r.email.toLowerCase() === (data.email || docSnap.id).toLowerCase());
        if (!existingRestaurant) {
          restaurantsData.push({
            id: `pending_${docSnap.id}`,
            name: data.restaurantName || 'In attesa di setup',
            email: data.email || docSnap.id,
            zoneId: undefined,
            zoneName: undefined,
            isActive: false,
            isApproved: false,
            rating: 0,
            totalOrders: 0,
            cuisineType: [],
          });
        }
      });
      
      // Aggiungi anche utenti con ruolo restaurant che non hanno ancora completato il setup
      const restaurantUsersQuery = query(collection(db, 'users'), where('role', '==', 'restaurant'));
      const restaurantUsersSnapshot = await getDocs(restaurantUsersQuery);
      restaurantUsersSnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        // Controlla se non esiste già un ristorante con questo utente
        const existingRestaurant = restaurantsData.find(r => 
          r.email.toLowerCase() === (data.email || '').toLowerCase() ||
          r.id === data.restaurantId
        );
        if (!existingRestaurant && !data.isSetupComplete) {
          restaurantsData.push({
            id: `user_${docSnap.id}`,
            name: data.restaurantName || 'In attesa di setup',
            email: data.email || '',
            zoneId: undefined,
            zoneName: undefined,
            isActive: false,
            isApproved: false,
            rating: 0,
            totalOrders: 0,
            cuisineType: [],
          });
        }
      });
      
      setRestaurants(restaurantsData);
      
      // Carica service providers
      const serviceProvidersData = usersData.filter(u => u.role === 'service_provider');
      setServiceProviders(serviceProvidersData);
      
      // Carica zone dalla collection zones
      const zonesSnapshot = await getDocs(collection(db, 'zones'));
      const zonesMap = new Map<string, Zone>();
      
      zonesSnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const zoneType: 'superuser' | 'zone_manager' = data.type === 'superuser' ? 'superuser' : 'zone_manager';
        zonesMap.set(docSnap.id, {
          id: docSnap.id,
          name: data.name || docSnap.id,
          city: data.city || '',
          postalCode: data.postalCode || '',
          region: data.region || '',
          country: data.country || '',
          isActive: data.isActive !== false,
          createdAt: data.createdAt,
          managerId: data.managerId,
          managerEmail: data.managerEmail,
          type: zoneType,
        });
      });
      
      // Recupera zone anche dai Zone Manager (per zone non nella collection zones)
      const zoneManagersData = usersData.filter(u => u.role === 'zone_manager' && u.zoneName);
      for (const manager of zoneManagersData) {
        const zoneId = manager.zoneId || `zone-${manager.zoneName?.toLowerCase().replace(/\s+/g, '-')}`;
        
        // Se la zona non esiste già nella map, creala
        if (!zonesMap.has(zoneId) && manager.zoneName) {
          // Crea la zona nella collection zones per sincronizzare
          const zoneData: Zone = {
            id: zoneId,
            name: manager.zoneName,
            city: manager.zoneName, // Usa zoneName come city se non disponibile
            postalCode: '',
            region: '',
            isActive: true,
            createdAt: manager.createdAt || new Date(),
            managerId: manager.id,
            managerEmail: manager.email,
            managerName: manager.name,
            type: 'zone_manager',
            ownerName: manager.name,
          };
          
          zonesMap.set(zoneId, zoneData);
          
          // Salva la zona nella collection zones per persistenza
          try {
            await setDoc(doc(db, 'zones', zoneId), {
              name: manager.zoneName,
              city: manager.zoneName,
              postalCode: '',
              region: '',
              isActive: true,
              createdAt: new Date(),
              managerId: manager.id,
              managerEmail: manager.email,
              syncedFromManager: true,
              type: 'zone_manager',
            });
          } catch (err) {
            console.warn('Could not sync zone to collection:', err);
          }
        } else if (zonesMap.has(zoneId)) {
          // Aggiorna info manager se la zona esiste ma non ha manager
          const existingZone = zonesMap.get(zoneId)!;
          if (!existingZone.managerId) {
            existingZone.managerId = manager.id;
            existingZone.managerEmail = manager.email;
            existingZone.managerName = manager.name;
          }
          existingZone.type = 'zone_manager';
          existingZone.ownerName = manager.name;
        }
      }
      
      // Recupera zone di copertura di TUTTI i SuperUser
      // Leggi direttamente i documenti di tutti i SuperUser per ottenere zoneName/zone
      const allSuperUsers = usersData.filter(u => u.role === 'superuser');
      console.log('All SuperUsers found:', allSuperUsers.length);
      
      for (const superUser of allSuperUsers) {
        // Leggi il documento completo del SuperUser per ottenere zoneName e zone
        const superUserDoc = await getDoc(doc(db, 'users', superUser.id));
        const superUserData = superUserDoc.data();
        
        if (superUserData) {
          const zoneName = superUserData.zoneName || superUserData.zone;
          const country = superUserData.country || '';
          
          console.log(`SuperUser ${superUser.name} (${superUser.id}):`, { zoneName, country });
          
          if (zoneName) {
            const zoneId = `superuser-${superUser.id}`;
            
            // Aggiungi zona SuperUser se non esiste già
            if (!zonesMap.has(zoneId)) {
              const zoneData: Zone = {
                id: zoneId,
                name: zoneName,
                city: zoneName,
                postalCode: '',
                region: '',
                country: country,
                isActive: true,
                createdAt: superUser.createdAt || new Date(),
                type: 'superuser',
                ownerName: superUser.name,
              };
              
              zonesMap.set(zoneId, zoneData);
              console.log('Added SuperUser zone:', zoneData);
            }
          }
        }
      }
      
      // Fallback per il SuperUser corrente (nel caso non sia nella lista)
      const auth = getAuth(app);
      const currentUser = auth.currentUser;
      if (currentUser) {
        const currentUserDoc = await getDoc(doc(db, 'users', currentUser.uid));
        const currentUserData = currentUserDoc.data();
        if (currentUserData && currentUserData.role === 'superuser') {
          const currentZoneName = currentUserData.zoneName || currentUserData.zone;
          const currentZoneId = `superuser-${currentUser.uid}`;
          
          if (currentZoneName && !zonesMap.has(currentZoneId)) {
            const zoneData: Zone = {
              id: currentZoneId,
              name: currentZoneName,
              city: currentZoneName,
              postalCode: '',
              region: '',
              country: currentUserData.country || '',
              isActive: true,
              createdAt: currentUserData.createdAt || new Date(),
              type: 'superuser',
              ownerName: currentUserData.displayName || `${currentUserData.firstName || ''} ${currentUserData.lastName || ''}`.trim() || currentUserData.email,
            };
            
            zonesMap.set(currentZoneId, zoneData);
            console.log('Added current SuperUser zone:', zoneData);
          }
        }
      }
      
      // Arricchisci zone con info manager
      const zonesData = Array.from(zonesMap.values());
      for (const zone of zonesData) {
        if (zone.managerId && !zone.managerName) {
          const manager = usersData.find(u => u.id === zone.managerId);
          if (manager) {
            zone.managerName = manager.name;
          }
        }
      }
      
      setZones(zonesData.sort((a, b) => a.name.localeCompare(b.name)));
      
      // Carica conteggio ordini totali
      try {
        const ordersSnapshot = await getDocs(collection(db, 'orders'));
        setTotalOrders(ordersSnapshot.size);
        console.log('📊 Total orders loaded:', ordersSnapshot.size);
      } catch (error) {
        console.error('Error loading orders count:', error);
        setTotalOrders(0);
      }
    } catch (error) {
      console.error('Error loading data from Firestore:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddRider = async () => {
    if (!newEmail) return;
    
    try {
      const app = getApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      
      // Genera codice univoco per Rider
      const inviteCode = generateInviteCode('rider');
      
      // Ottieni nome invitante
      const currentUserDoc = await getDoc(doc(db, 'users', auth.currentUser?.uid || ''));
      const currentUserData = currentUserDoc.data();
      const inviterName = currentUserData?.firstName 
        ? `${currentUserData.firstName} ${currentUserData.lastName || ''}`
        : 'Ibiza Admin';
      
      // Controlla se l'utente esiste già
      const existingUserQuery = query(collection(db, 'users'), where('email', '==', newEmail.toLowerCase()));
      const existingUserSnapshot = await getDocs(existingUserQuery);
      
      if (!existingUserSnapshot.empty) {
        // Utente esiste già - aggiorna il suo ruolo
        const existingUserDoc = existingUserSnapshot.docs[0];
        await updateDoc(doc(db, 'users', existingUserDoc.id), {
          role: 'rider',
          previousRole: existingUserDoc.data().role,
          isSetupComplete: false, // Deve rifare il setup
          inviteCode: inviteCode,
          invitedBy: auth.currentUser?.uid,
          invitedByName: inviterName,
          roleAssignedAt: new Date(),
          updatedAt: new Date(),
        });
        
        // Elimina eventuale pending user esistente
        try {
          await deleteDoc(doc(db, 'pendingUsers', newEmail.toLowerCase()));
        } catch (e) {
          // Ignora se non esiste
        }
      } else {
        // Nuovo utente - crea pending user
        await setDoc(doc(db, 'pendingUsers', newEmail.toLowerCase()), {
          email: newEmail.toLowerCase(),
          role: 'rider',
          inviteCode: inviteCode,
          invitedBy: auth.currentUser?.uid,
          invitedByName: inviterName,
          invitedAt: new Date(),
          status: 'pending',
        });
      }
      
      // Invia email con codice
      const emailSent = await sendInviteEmail(newEmail, inviteCode, 'rider', inviterName);
      
      setShowAddRider(false);
      const savedEmail = newEmail;
      setNewEmail('');
      
      // Mostra dialog con codice
      setInviteDialogData({
        isOpen: true,
        email: savedEmail,
        code: inviteCode,
        role: 'rider',
        inviterName: inviterName,
      });
      
      if (!emailSent) {
        console.warn('Email non inviata, ma codice generato');
      }
      
      loadDataFromFirestore();
    } catch (error) {
      console.error('Error adding rider:', error);
      alert('Errore durante l\'aggiunta del rider');
    }
  };

  // Apre il dialog di conferma rimozione
  const openRemoveDialog = (id: string, name: string, email: string, role: 'rider' | 'zone_manager' | 'superuser' | 'restaurant') => {
    // Non permettere di rimuovere se stessi (per superuser)
    if (role === 'superuser' && id === getAuth().currentUser?.uid) {
      alert('⚠️ Non puoi rimuovere te stesso!');
      return;
    }
    
    setRemoveRoleData({
      isOpen: true,
      userId: id,
      userName: name,
      userEmail: email,
      currentRole: role,
    });
  };
  
  // Esegue la rimozione effettiva del ruolo
  const executeRemoveRole = async () => {
    const { userId, userEmail, currentRole } = removeRoleData;
    
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      let actualUserId = userId;
      let userData: any = null;
      
      // Per i ristoranti, l'ID potrebbe essere l'ID del ristorante, non dell'utente
      // Dobbiamo cercare l'utente tramite email
      if (currentRole === 'restaurant') {
        // Cerca l'utente tramite email
        const userQuery = query(collection(db, 'users'), where('email', '==', userEmail.toLowerCase()));
        const userSnapshot = await getDocs(userQuery);
        
        if (!userSnapshot.empty) {
          actualUserId = userSnapshot.docs[0].id;
          userData = userSnapshot.docs[0].data();
        } else {
          // Prova a cercare tramite ownerId nel ristorante
          if (userId.startsWith('rest_')) {
            const restaurantDoc = await getDoc(doc(db, 'restaurants', userId));
            if (restaurantDoc.exists()) {
              const restData = restaurantDoc.data();
              if (restData.ownerId) {
                actualUserId = restData.ownerId;
                const ownerDoc = await getDoc(doc(db, 'users', restData.ownerId));
                userData = ownerDoc.data();
              }
            }
          }
        }
      } else {
        // Per altri ruoli, leggi direttamente
        const userDoc = await getDoc(doc(db, 'users', userId));
        userData = userDoc.data();
      }
      
      if (!userData) {
        console.error('User not found');
        throw new Error('Utente non trovato');
      }
      
      // Controlla se l'utente aveva già completato il setup come utente normale
      const hadUserSetupComplete = !!(userData?.firstName && userData?.lastName);
      
      // Prepara i dati da aggiornare
      const updateData: any = {
        role: 'user',
        previousRole: currentRole,
        roleRemovedAt: new Date(),
        roleRemovedBy: getAuth(app).currentUser?.uid,
        roleRemovalProcessed: true,
        isActive: true,
        isSetupComplete: hadUserSetupComplete,
        inviteCode: null,
        zoneId: null,
        vehicleType: null,
        licensePlate: null,
        restaurantId: null,
      };
      
      await updateDoc(doc(db, 'users', actualUserId), updateData);
      
      // Se è un ristorante, disattiva anche il ristorante
      if (currentRole === 'restaurant') {
        const restaurantId = userData?.restaurantId || (userId.startsWith('rest_') ? userId : null);
        if (restaurantId) {
          await updateDoc(doc(db, 'restaurants', restaurantId), {
            isActive: false,
            isApproved: false,
            deactivatedAt: new Date(),
            deactivatedBy: getAuth(app).currentUser?.uid,
          });
        }
      }
      
      // Elimina le richieste di lavoro approvate per questo utente
      // così può fare nuove richieste se torna utente standard
      try {
        const workRequestsQuery = query(
          collection(db, 'workRequests'),
          where('userId', '==', actualUserId)
        );
        const workRequestsSnapshot = await getDocs(workRequestsQuery);
        
        // Elimina tutte le richieste di lavoro dell'utente
        const deletePromises = workRequestsSnapshot.docs.map(docSnap => 
          deleteDoc(doc(db, 'workRequests', docSnap.id))
        );
        await Promise.all(deletePromises);
        
        console.log(`Deleted ${workRequestsSnapshot.size} work requests for user ${actualUserId}`);
      } catch (workReqError) {
        console.error('Error deleting work requests:', workReqError);
        // Non bloccare se fallisce
      }
      
      loadDataFromFirestore();
    } catch (error) {
      console.error('Error removing role:', error);
      throw error;
    }
  };

  // Visualizza dettagli ristorante
  const handleViewRestaurantDetails = async (restaurant: Restaurant) => {
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      // Cerca dati completi del ristorante
      let fullRestaurantData: any = { ...restaurant };
      
      // Se l'ID inizia con pending_ o user_, cerca i dati dall'utente
      if (restaurant.id.startsWith('pending_') || restaurant.id.startsWith('user_')) {
        const email = restaurant.email.toLowerCase();
        const userQuery = query(collection(db, 'users'), where('email', '==', email));
        const userSnapshot = await getDocs(userQuery);
        if (!userSnapshot.empty) {
          const userData = userSnapshot.docs[0].data();
          fullRestaurantData = {
            ...fullRestaurantData,
            inviteCode: userData.inviteCode,
            phone: userData.phoneNumber,
          };
        }
        
        // Cerca anche in pendingRestaurants
        const pendingQuery = query(collection(db, 'pendingRestaurants'), where('email', '==', email));
        const pendingSnapshot = await getDocs(pendingQuery);
        if (!pendingSnapshot.empty) {
          const pendingData = pendingSnapshot.docs[0].data();
          fullRestaurantData = {
            ...fullRestaurantData,
            inviteCode: pendingData.inviteCode || fullRestaurantData.inviteCode,
          };
        }
      } else {
        // Ristorante reale - cerca dati completi
        const restaurantDoc = await getDoc(doc(db, 'restaurants', restaurant.id));
        if (restaurantDoc.exists()) {
          const restData = restaurantDoc.data();
          fullRestaurantData = {
            ...fullRestaurantData,
            ...restData,
            id: restaurant.id,
          };
          
          // Cerca anche l'inviteCode dall'utente proprietario
          if (restData.ownerId) {
            const ownerDoc = await getDoc(doc(db, 'users', restData.ownerId));
            if (ownerDoc.exists()) {
              const ownerData = ownerDoc.data();
              fullRestaurantData.inviteCode = ownerData.inviteCode || fullRestaurantData.inviteCode;
            }
          }
        }
      }
      
      console.log('Restaurant details loaded (SuperUser):', fullRestaurantData);
      setSelectedRestaurant(fullRestaurantData);
      setShowRestaurantDetails(true);
    } catch (error) {
      console.error('Error loading restaurant details:', error);
    }
  };

  // Legacy functions per compatibilità (ora usano il dialog)
  const handleRemoveRider = (id: string, name: string) => {
    const rider = riders.find(r => r.id === id);
    openRemoveDialog(id, name, rider?.email || '', 'rider');
  };

  const handleRemoveManager = (id: string, name: string) => {
    const manager = allUsers.find(u => u.id === id);
    openRemoveDialog(id, name, manager?.email || '', 'zone_manager');
  };

  const handleRemoveSuperUser = (id: string, name: string) => {
    const superuser = allUsers.find(u => u.id === id);
    openRemoveDialog(id, name, superuser?.email || '', 'superuser');
  };
  
  const handleRemoveRestaurant = (id: string, name: string, email: string) => {
    openRemoveDialog(id, name, email, 'restaurant');
  };

  const handleAddManager = async () => {
    if (!newEmail) return;
    
    try {
      const app = getApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      
      // Genera codice univoco per Zone Manager
      const inviteCode = generateInviteCode('zone_manager');
      
      // Ottieni nome invitante
      const currentUserDoc = await getDoc(doc(db, 'users', auth.currentUser?.uid || ''));
      const currentUserData = currentUserDoc.data();
      const inviterName = currentUserData?.firstName 
        ? `${currentUserData.firstName} ${currentUserData.lastName || ''}`
        : 'Ibiza Admin';
      
      // Controlla se l'utente esiste già
      const existingUserQuery = query(collection(db, 'users'), where('email', '==', newEmail.toLowerCase()));
      const existingUserSnapshot = await getDocs(existingUserQuery);
      
      if (!existingUserSnapshot.empty) {
        // Utente esiste già - aggiorna il suo ruolo
        const existingUserDoc = existingUserSnapshot.docs[0];
        await updateDoc(doc(db, 'users', existingUserDoc.id), {
          role: 'zone_manager',
          previousRole: existingUserDoc.data().role,
          isSetupComplete: false, // Deve rifare il setup
          inviteCode: inviteCode,
          invitedBy: auth.currentUser?.uid,
          invitedByName: inviterName,
          roleAssignedAt: new Date(),
          updatedAt: new Date(),
        });
        
        // Elimina eventuale pending user esistente
        try {
          await deleteDoc(doc(db, 'pendingUsers', newEmail.toLowerCase()));
        } catch (e) {
          // Ignora se non esiste
        }
      } else {
        // Nuovo utente - crea pending user
        await setDoc(doc(db, 'pendingUsers', newEmail.toLowerCase()), {
          email: newEmail.toLowerCase(),
          role: 'zone_manager',
          inviteCode: inviteCode,
          invitedBy: auth.currentUser?.uid,
          invitedByName: inviterName,
          invitedAt: new Date(),
          status: 'pending',
        });
      }
      
      // Invia email con codice
      const emailSent = await sendInviteEmail(newEmail, inviteCode, 'zone_manager', inviterName);
      
      setShowAddManager(false);
      const savedEmail = newEmail;
      setNewEmail('');
      
      // Mostra dialog con codice
      setInviteDialogData({
        isOpen: true,
        email: savedEmail,
        code: inviteCode,
        role: 'zone_manager',
        inviterName: inviterName,
      });
      
      if (!emailSent) {
        console.warn('Email non inviata, ma codice generato');
      }
      
      loadDataFromFirestore();
    } catch (error) {
      console.error('Error adding manager:', error);
      alert('Errore durante l\'aggiunta del manager');
    }
  };

  const handleAddSuperUser = async () => {
    if (!newEmail) return;
    
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      // Crea un "pending user" che verrà convertito in user vero al primo login
      await setDoc(doc(db, 'pendingUsers', newEmail.toLowerCase()), {
        email: newEmail.toLowerCase(),
        role: 'superuser',
        invitedBy: getAuth(app).currentUser?.uid,
        invitedAt: new Date(),
        status: 'pending',
      });
      
      setShowAddSuperUser(false);
      setNewEmail('');
      alert(`Invito inviato a ${newEmail}!\nAl primo login, l'utente sarà automaticamente SuperUser.`);
      loadDataFromFirestore();
    } catch (error) {
      console.error('Error adding superuser:', error);
      alert('Errore durante l\'aggiunta del superuser');
    }
  };

  const handleAddRestaurant = async () => {
    if (!newEmail || !newRestaurantName) return;
    
    try {
      const app = getApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      
      // Genera codice univoco per Ristorante
      const inviteCode = generateInviteCode('restaurant');
      
      // Ottieni nome invitante
      const currentUserDoc = await getDoc(doc(db, 'users', auth.currentUser?.uid || ''));
      const currentUserData = currentUserDoc.data();
      const inviterName = currentUserData?.firstName 
        ? `${currentUserData.firstName} ${currentUserData.lastName || ''}`
        : 'Ibiza Admin';
      
      // Controlla se l'utente esiste già
      const existingUserQuery = query(collection(db, 'users'), where('email', '==', newEmail.toLowerCase()));
      const existingUserSnapshot = await getDocs(existingUserQuery);
      
      if (!existingUserSnapshot.empty) {
        // Utente esiste già - aggiorna il suo ruolo
        const existingUserDoc = existingUserSnapshot.docs[0];
        await updateDoc(doc(db, 'users', existingUserDoc.id), {
          role: 'restaurant',
          previousRole: existingUserDoc.data().role,
          isSetupComplete: false,
          inviteCode: inviteCode,
          restaurantName: newRestaurantName,
          invitedBy: auth.currentUser?.uid,
          invitedByName: inviterName,
          roleAssignedAt: new Date(),
          updatedAt: new Date(),
        });
        
        // Elimina eventuale pending
        try {
          await deleteDoc(doc(db, 'pendingRestaurants', newEmail.toLowerCase()));
        } catch (e) {
          // Ignora
        }
      } else {
        // Nuovo utente - crea pending restaurant
        await setDoc(doc(db, 'pendingRestaurants', newEmail.toLowerCase()), {
          email: newEmail.toLowerCase(),
          restaurantName: newRestaurantName,
          role: 'restaurant',
          inviteCode: inviteCode,
          invitedBy: auth.currentUser?.uid,
          invitedByName: inviterName,
          invitedAt: new Date(),
          status: 'pending',
        });
      }
      
      setShowAddRestaurant(false);
      const savedEmail = newEmail;
      const savedRestaurantName = newRestaurantName;
      setNewEmail('');
      setNewRestaurantName('');
      
      // Mostra dialog con codice
      setInviteDialogData({
        isOpen: true,
        email: savedEmail,
        code: inviteCode,
        role: 'restaurant',
        inviterName: inviterName,
        restaurantName: savedRestaurantName,
      });
      
      loadDataFromFirestore();
    } catch (error) {
      console.error('Error adding restaurant:', error);
      alert('Errore durante l\'aggiunta del ristorante');
    }
  };

  const handleAddService = async () => {
    if (!newEmail || !newServiceName) return;
    
    try {
      const app = getApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      
      // Genera codice univoco per Service Provider
      const inviteCode = generateInviteCode('service_provider');
      
      // Ottieni nome invitante
      const currentUserDoc = await getDoc(doc(db, 'users', auth.currentUser?.uid || ''));
      const currentUserData = currentUserDoc.data();
      const inviterName = currentUserData?.firstName 
        ? `${currentUserData.firstName} ${currentUserData.lastName || ''}`
        : 'Ibiza Admin';
      
      // Controlla se l'utente esiste già
      const existingUserQuery = query(collection(db, 'users'), where('email', '==', newEmail.toLowerCase()));
      const existingUserSnapshot = await getDocs(existingUserQuery);
      
      if (!existingUserSnapshot.empty) {
        // Utente esiste già - aggiorna il suo ruolo
        const existingUserDoc = existingUserSnapshot.docs[0];
        await updateDoc(doc(db, 'users', existingUserDoc.id), {
          role: 'service_provider',
          previousRole: existingUserDoc.data().role,
          isSetupComplete: false,
          inviteCode: inviteCode,
          serviceName: newServiceName,
          invitedBy: auth.currentUser?.uid,
          invitedByName: inviterName,
          roleAssignedAt: new Date(),
          updatedAt: new Date(),
        });
        
        // Elimina eventuale pending
        try {
          await deleteDoc(doc(db, 'pendingUsers', newEmail.toLowerCase()));
        } catch (e) {
          // Ignora
        }
      } else {
        // Nuovo utente - crea pending service provider
        await setDoc(doc(db, 'pendingUsers', newEmail.toLowerCase()), {
          email: newEmail.toLowerCase(),
          serviceName: newServiceName,
          role: 'service_provider',
          inviteCode: inviteCode,
          invitedBy: auth.currentUser?.uid,
          invitedByName: inviterName,
          invitedAt: new Date(),
          status: 'pending',
        });
      }
      
      setShowAddService(false);
      const savedEmail = newEmail;
      const savedServiceName = newServiceName;
      setNewEmail('');
      setNewServiceName('');
      
      // Mostra dialog con codice
      setInviteDialogData({
        isOpen: true,
        email: savedEmail,
        code: inviteCode,
        role: 'service_provider',
        inviterName: inviterName,
        serviceName: savedServiceName,
      });
      
      loadDataFromFirestore();
    } catch (error) {
      console.error('Error adding service provider:', error);
      alert('Errore durante l\'aggiunta del fornitore di servizi');
    }
  };

  // Zone management functions
  const handleAddZone = async () => {
    if (!newZone.name || !newZone.city) {
      alert(t.superuser.fillRequiredFields || 'Compila i campi obbligatori');
      return;
    }
    
    setSavingZone(true);
    try {
      const app = getApp();
      const db = getFirestore(app);
      const auth = getAuth(app);
      
      const zoneId = `zone-${newZone.name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
      
      await setDoc(doc(db, 'zones', zoneId), {
        name: newZone.name,
        city: newZone.city,
        postalCode: newZone.postalCode || '',
        region: newZone.region || '',
        isActive: true,
        createdAt: new Date(),
        createdBy: auth.currentUser?.uid,
      });
      
      setShowAddZone(false);
      setNewZone({ name: '', city: '', postalCode: '', region: '' });
      loadDataFromFirestore();
    } catch (error) {
      console.error('Error adding zone:', error);
      alert('Errore durante l\'aggiunta della zona');
    } finally {
      setSavingZone(false);
    }
  };

  const handleToggleZoneStatus = async (zoneId: string, currentStatus: boolean) => {
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      await updateDoc(doc(db, 'zones', zoneId), {
        isActive: !currentStatus,
        updatedAt: new Date(),
      });
      
      loadDataFromFirestore();
    } catch (error) {
      console.error('Error toggling zone status:', error);
      alert('Errore durante l\'aggiornamento dello stato');
    }
  };

  const handleDeleteZone = async (zoneId: string) => {
    if (!confirm(t.superuser.confirmDeleteZone || 'Sei sicuro di voler eliminare questa zona?')) {
      return;
    }
    
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      await deleteDoc(doc(db, 'zones', zoneId));
      loadDataFromFirestore();
    } catch (error) {
      console.error('Error deleting zone:', error);
      alert('Errore durante l\'eliminazione della zona');
    }
  };

  const handleAssignManager = async () => {
    if (!selectedZoneForManager || !selectedManagerId) return;
    
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      const zone = zones.find(z => z.id === selectedZoneForManager);
      if (!zone) return;
      
      // Aggiorna la zona con il nuovo manager
      await updateDoc(doc(db, 'zones', selectedZoneForManager), {
        managerId: selectedManagerId,
        managerEmail: allUsers.find(u => u.id === selectedManagerId)?.email || '',
        updatedAt: new Date(),
      });
      
      // Aggiorna anche l'utente manager con la zona
      await updateDoc(doc(db, 'users', selectedManagerId), {
        zoneId: selectedZoneForManager,
        zoneName: zone.name,
        updatedAt: new Date(),
      });
      
      setShowAssignManager(false);
      setSelectedZoneForManager('');
      setSelectedManagerId('');
      loadDataFromFirestore();
    } catch (error) {
      console.error('Error assigning manager:', error);
      alert('Errore durante l\'assegnazione del manager');
    }
  };

  const handleRemoveManagerFromZone = async (zoneId: string) => {
    const zone = zones.find(z => z.id === zoneId);
    if (!zone || !zone.managerId) return;
    
    if (!confirm(t.superuser.confirmRemoveManagerFromZone || 'Sei sicuro di voler rimuovere il manager da questa zona?')) {
      return;
    }
    
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      // Rimuovi manager dalla zona
      await updateDoc(doc(db, 'zones', zoneId), {
        managerId: null,
        managerEmail: null,
        updatedAt: new Date(),
      });
      
      // Rimuovi zona dall'utente manager
      await updateDoc(doc(db, 'users', zone.managerId), {
        zoneId: null,
        zoneName: null,
        updatedAt: new Date(),
      });
      
      loadDataFromFirestore();
    } catch (error) {
      console.error('Error removing manager:', error);
      alert('Errore durante la rimozione del manager');
    }
  };

  const standardUsers = allUsers.filter(u => u.role === 'user');
  const zoneManagers = allUsers.filter(u => u.role === 'zone_manager');
  const superusers = allUsers.filter(u => u.role === 'superuser');
  const activeRiders = riders.filter(r => r.status === 'active');
  const sortedRestaurants = [...restaurants].sort((a, b) => a.name.localeCompare(b.name));
  
  // Ordina alfabeticamente
  const sortedUsers = [...standardUsers].sort((a, b) => a.name.localeCompare(b.name));
  const sortedRiders = [...riders].sort((a, b) => a.name.localeCompare(b.name));
  const sortedManagers = [...zoneManagers].sort((a, b) => a.name.localeCompare(b.name));
  const sortedSuperusers = [...superusers].sort((a, b) => a.name.localeCompare(b.name));

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <div className="text-xl text-gray-600">{t.superuser.loadingData}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <BrandLogo size="lg" textColor="text-red-600" subtitle={t.superuser.platformOverview} />
            <UserHeader forceLightTheme={true} />
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Title */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900">{t.superuser.dashboard}</h2>
          <p className="text-gray-600 mt-2">{t.superuser.platformOverview}</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">{t.superuser.allUsers}</p>
                <p className="text-3xl font-bold text-primary">{standardUsers.length}</p>
              </div>
              <Users className="w-12 h-12 text-primary opacity-20" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">{t.superuser.allRiders}</p>
                <p className="text-3xl font-bold text-green-600">{activeRiders.length}</p>
              </div>
              <Bike className="w-12 h-12 text-green-600 opacity-20" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">{t.superuser.allRestaurants}</p>
                <p className="text-3xl font-bold text-orange-600">{restaurants.length}</p>
              </div>
              <Store className="w-12 h-12 text-orange-600 opacity-20" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Ordini Totali</p>
                <p className="text-3xl font-bold text-emerald-600">{totalOrders}</p>
              </div>
              <Package className="w-12 h-12 text-emerald-600 opacity-20" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">{t.superuser.zoneManagers}</p>
                <p className="text-3xl font-bold text-blue-600">{zoneManagers.length}</p>
              </div>
              <Shield className="w-12 h-12 text-blue-600 opacity-20" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">{t.superuser.superusers}</p>
                <p className="text-3xl font-bold text-purple-600">{superusers.length}</p>
              </div>
              <Shield className="w-12 h-12 text-purple-600 opacity-20" />
            </div>
          </div>
        </div>

        {/* Coverage Map */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="lg:col-span-2 bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold mb-4">🗺️ {t.dashboard.coverageArea}</h2>
            <div className="h-[300px]">
              <CoverageMap
                zoneName={superUserZone || 'Ibiza'}
                radiusKm={25}
                restaurantName={`Piattaforma: ${superUserZone || 'Ibiza'}`}
                isSuperUser={true}
                country={superUserCountry || 'Spagna'}
              />
            </div>
            <div className="mt-4 flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-purple-500"></div>
                <span className="text-gray-600">{t.settings.coverageArea}: {superUserZone || 'Ibiza'}, {superUserCountry || 'Spagna'}</span>
              </div>
              <a href="/superuser/settings" className="text-purple-600 hover:text-purple-800 font-medium">
                ⚙️ {t.dashboard.editCoverage}
              </a>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold mb-4">📊 {t.dashboard.quickSummary}</h2>
            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-600">{t.dashboard.activeZones}</span>
                <span className="text-xl font-bold text-blue-600">{zoneManagers.length}</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-600">{t.dashboard.approvedRestaurants}</span>
                <span className="text-xl font-bold text-orange-600">{restaurants.filter(r => r.isApproved).length}</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-600">{t.dashboard.operationalRiders}</span>
                <span className="text-xl font-bold text-green-600">{activeRiders.length}</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-purple-50 rounded-lg">
                <span className="text-purple-700 font-medium">{t.dashboard.totalUsers}</span>
                <span className="text-xl font-bold text-purple-600">{allUsers.length}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-lg shadow">
          <div className="border-b border-gray-200">
            <nav className="flex -mb-px overflow-x-auto">
              <button
                onClick={() => setActiveTab('users')}
                className={`px-6 py-4 text-sm font-medium border-b-2 whitespace-nowrap ${
                  activeTab === 'users'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}>
                👥 {t.superuser.users} ({standardUsers.length})
              </button>
              <button
                onClick={() => setActiveTab('riders')}
                className={`px-6 py-4 text-sm font-medium border-b-2 whitespace-nowrap ${
                  activeTab === 'riders'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}>
                🚴 {t.superuser.riders} ({riders.length})
              </button>
              <button
                onClick={() => setActiveTab('managers')}
                className={`px-6 py-4 text-sm font-medium border-b-2 whitespace-nowrap ${
                  activeTab === 'managers'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}>
                📍 {t.superuser.zoneManagers} ({zoneManagers.length})
              </button>
              <button
                onClick={() => setActiveTab('superusers')}
                className={`px-6 py-4 text-sm font-medium border-b-2 whitespace-nowrap ${
                  activeTab === 'superusers'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}>
                🛡️ {t.superuser.superusers} ({superusers.length})
              </button>
              <button
                onClick={() => setActiveTab('restaurants')}
                className={`px-6 py-4 text-sm font-medium border-b-2 whitespace-nowrap ${
                  activeTab === 'restaurants'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}>
                🏪 {t.superuser.restaurants} ({restaurants.length})
              </button>
              <button
                onClick={() => setActiveTab('services')}
                className={`px-6 py-4 text-sm font-medium border-b-2 whitespace-nowrap ${
                  activeTab === 'services'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}>
                🔧 {t.superuser.services} ({serviceProviders.length})
              </button>
              <button
                onClick={() => setActiveTab('zones')}
                className={`px-6 py-4 text-sm font-medium border-b-2 whitespace-nowrap ${
                  activeTab === 'zones'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}>
                🗺️ {t.superuser.coverageAreas} ({zones.length})
              </button>
              <button
                onClick={() => setActiveTab('requests')}
                className={`px-6 py-4 text-sm font-medium border-b-2 whitespace-nowrap ${
                  activeTab === 'requests'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}>
                📋 {t.workWithUs?.pendingRequests || 'Richieste Lavoro'}
              </button>
            </nav>
          </div>

          <div className="p-6">
            {/* TAB UTENTI STANDARD */}
            {activeTab === 'users' && (
              <div>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold">{t.superuser.users}</h2>
                </div>

                {sortedUsers.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.name}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.email}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.orders}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.status}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.time.lastAccess}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.actions}</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {sortedUsers.map((user) => (
                          <tr 
                            key={user.id} 
                            className="hover:bg-gray-50 cursor-pointer"
                            onClick={() => {
                              setSelectedUser(user);
                              setShowUserDialog(true);
                            }}
                          >
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="font-medium text-gray-900">{user.name}</div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {user.email}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {user.totalOrders || 0}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`px-2 py-1 text-xs rounded-full ${
                                user.status === 'active' 
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-gray-100 text-gray-800'
                              }`}>
                                {user.status === 'active' ? t.superuser.statusActive : t.superuser.statusInactive}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {user.lastLogin ? (() => {
                                try {
                                  const date = new Date(user.lastLogin);
                                  return isNaN(date.getTime()) ? 'Mai' : date.toLocaleDateString('it-IT');
                                } catch {
                                  return 'Mai';
                                }
                              })() : 'Mai'}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedUser(user);
                                  setShowUserDialog(true);
                                }}
                                className="text-blue-600 hover:text-blue-800 font-medium"
                              >
                                Dettagli
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-12 text-gray-500">
                    {t.superuser.noUsers}
                  </div>
                )}
              </div>
            )}

            {/* TAB RIDERS */}
            {activeTab === 'riders' && (
              <div>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold">{t.superuser.riders}</h2>
                  <button 
                    onClick={() => setShowAddRider(true)}
                    className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 flex items-center gap-2">
                    <Plus className="w-4 h-4" />
                    {t.superuser.addRider}
                  </button>
                </div>

                {sortedRiders.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.name}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.email}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.deliveries}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.rating}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.status}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.actions}</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {sortedRiders.map((rider) => (
                          <tr 
                            key={rider.id} 
                            className="hover:bg-gray-50 cursor-pointer"
                            onClick={() => setUserDetailsData({
                              isOpen: true,
                              userId: rider.id.startsWith('pending_') ? undefined : rider.id,
                              userEmail: rider.email,
                              userRole: 'rider',
                            })}
                          >
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="font-medium text-gray-900">{rider.name}</div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {rider.email}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {rider.totalDeliveries}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              ⭐ {rider.rating.toFixed(1)}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`px-2 py-1 text-xs rounded-full ${
                                rider.status === 'active' 
                                  ? 'bg-green-100 text-green-800'
                                  : rider.status === 'pending'
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : 'bg-gray-100 text-gray-800'
                              }`}>
                                {rider.status === 'active' ? t.superuser.statusActive : rider.status === 'pending' ? t.superuser.statusPending : t.superuser.statusInactive}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                              {!rider.id.startsWith('pending_') && (
                                <button 
                                  onClick={(e) => { e.stopPropagation(); handleRemoveRider(rider.id, rider.name); }}
                                  className="text-red-600 hover:text-red-800 flex items-center gap-1">
                                  <Trash2 className="w-4 h-4" />
                                  {t.common.remove}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-12 text-gray-500">
                    {t.superuser.noRidersFound}
                  </div>
                )}
              </div>
            )}

            {/* TAB ZONE MANAGERS */}
            {activeTab === 'managers' && (
              <div>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold">{t.superuser.zoneManagers}</h2>
                  <button 
                    onClick={() => setShowAddManager(true)}
                    className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 flex items-center gap-2">
                    <Plus className="w-4 h-4" />
                    {t.superuser.addManager}
                  </button>
                </div>

                {sortedManagers.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.name}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.email}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.zone}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.status}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.time.lastAccess}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.actions}</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {sortedManagers.map((manager) => (
                          <tr 
                            key={manager.id} 
                            className="hover:bg-gray-50 cursor-pointer"
                            onClick={() => setUserDetailsData({
                              isOpen: true,
                              userId: manager.id.startsWith('pending_') ? undefined : manager.id,
                              userEmail: manager.email,
                              userRole: 'zone_manager',
                            })}
                          >
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="font-medium text-gray-900">{manager.name}</div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {manager.email}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                              {manager.zoneName ? (
                                <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-800">
                                  📍 {manager.zoneName}
                                </span>
                              ) : (
                                <span className="text-gray-400">{t.superuser.notAssigned}</span>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`px-2 py-1 text-xs rounded-full ${
                                manager.status === 'active' 
                                  ? 'bg-green-100 text-green-800'
                                  : manager.status === 'pending'
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : 'bg-gray-100 text-gray-800'
                              }`}>
                                {manager.status === 'active' ? t.superuser.statusActive : manager.status === 'pending' ? t.superuser.statusPending : t.superuser.statusInactive}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {manager.lastLogin ? new Date(manager.lastLogin).toLocaleDateString() : t.time.never}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                              {!manager.id.startsWith('pending_') && (
                                <button 
                                  onClick={(e) => { e.stopPropagation(); handleRemoveManager(manager.id, manager.name); }}
                                  className="text-red-600 hover:text-red-800 flex items-center gap-1">
                                  <Trash2 className="w-4 h-4" />
                                  {t.common.remove}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-12 text-gray-500">
                    {t.superuser.noManagers}
                  </div>
                )}
              </div>
            )}

            {/* TAB SUPERUSERS */}
            {activeTab === 'superusers' && (
              <div>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold">{t.superuser.superusers}</h2>
                  <button 
                    onClick={() => setShowAddSuperUser(true)}
                    className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 flex items-center gap-2">
                    <Plus className="w-4 h-4" />
                    {t.superuser.addSuperUser}
                  </button>
                </div>

                {sortedSuperusers.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.name}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.email}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.status}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.time.lastAccess}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.actions}</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {sortedSuperusers.map((superuser) => (
                          <tr 
                            key={superuser.id} 
                            className="hover:bg-gray-50 cursor-pointer"
                            onClick={() => setUserDetailsData({
                              isOpen: true,
                              userId: superuser.id.startsWith('pending_') ? undefined : superuser.id,
                              userEmail: superuser.email,
                              userRole: 'superuser',
                            })}
                          >
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                <Shield className="w-5 h-5 text-purple-600 mr-2" />
                                <div className="font-medium text-gray-900">{superuser.name}</div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {superuser.email}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`px-2 py-1 text-xs rounded-full ${
                                superuser.status === 'pending'
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : 'bg-purple-100 text-purple-800'
                              }`}>
                                {superuser.status === 'pending' ? t.superuser.statusPending : t.superuser.superusers}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {superuser.lastLogin ? new Date(superuser.lastLogin).toLocaleDateString() : t.time.never}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                              {!superuser.id.startsWith('pending_') && superuser.id !== getAuth().currentUser?.uid ? (
                                <button 
                                  onClick={(e) => { e.stopPropagation(); handleRemoveSuperUser(superuser.id, superuser.name); }}
                                  className="text-red-600 hover:text-red-800 flex items-center gap-1">
                                  <Trash2 className="w-4 h-4" />
                                  {t.common.remove}
                                </button>
                              ) : superuser.id === getAuth().currentUser?.uid ? (
                                <span className="text-gray-400 text-xs">Tu</span>
                              ) : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-12 text-gray-500">
                    {t.superuser.noSuperUsers}
                  </div>
                )}
              </div>
            )}

            {/* TAB RISTORANTI */}
            {activeTab === 'restaurants' && (
              <div>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold">{t.superuser.restaurants}</h2>
                  <button 
                    onClick={() => setShowAddRestaurant(true)}
                    className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 flex items-center gap-2">
                    <Plus className="w-4 h-4" />
                    {t.superuser.addRestaurant}
                  </button>
                </div>

                {sortedRestaurants.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.name}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.email}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.zone}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.status}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.rating}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.orders}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.actions}</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {sortedRestaurants.map((restaurant) => (
                          <tr 
                            key={restaurant.id} 
                            className="hover:bg-gray-50 cursor-pointer"
                            onClick={() => handleViewRestaurantDetails(restaurant)}
                          >
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                <Store className="w-5 h-5 text-orange-500 mr-2" />
                                <div>
                                  <div className="font-medium text-gray-900">{restaurant.name}</div>
                                  <div className="text-xs text-gray-500">{restaurant.cuisineType?.join(', ')}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {restaurant.email}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                              {restaurant.zoneName ? (
                                <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                  📍 {restaurant.zoneName}
                                </span>
                              ) : restaurant.customCity ? (
                                <span className="px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                                  🏙️ {restaurant.customCity}{restaurant.customProvince ? ` (${restaurant.customProvince})` : ''}
                                </span>
                              ) : (
                                <span className="text-gray-400">{t.superuser.notAssigned}</span>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              {!restaurant.isApproved ? (
                                <span className="px-2 py-1 text-xs rounded-full bg-yellow-100 text-yellow-800">
                                  🟡 {t.superuser.statusPending}
                                </span>
                              ) : restaurant.isActive ? (
                                <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-800">
                                  🟢 {t.superuser.statusActive}
                                </span>
                              ) : (
                                <span className="px-2 py-1 text-xs rounded-full bg-red-100 text-red-800">
                                  🔴 {t.common.suspended}
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              ⭐ {restaurant.rating.toFixed(1)}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              📦 {restaurant.totalOrders}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveRestaurant(restaurant.id, restaurant.name, restaurant.email);
                                }}
                                className="text-red-600 hover:text-red-800 flex items-center gap-1">
                                <Trash2 className="w-4 h-4" />
                                {t.common.remove}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-12 text-gray-500">
                    {t.superuser.noRestaurants}
                  </div>
                )}
              </div>
            )}

            {/* TAB SERVIZI */}
            {activeTab === 'services' && (
              <div>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold">🔧 {t.superuser.serviceProviders}</h2>
                  <button 
                    onClick={() => setShowAddService(true)}
                    className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 flex items-center gap-2">
                    <Plus className="w-4 h-4" />
                    {t.superuser.addService}
                  </button>
                </div>

                {serviceProviders.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.serviceName}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.serviceType}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.email}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.zone}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.hourlyRate}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.status}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.actions}</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {serviceProviders.map((provider) => (
                          <tr 
                            key={provider.id} 
                            className="hover:bg-gray-50 cursor-pointer"
                            onClick={() => setUserDetailsData({
                              isOpen: true,
                              userId: provider.id,
                              userEmail: provider.email,
                              userRole: 'service_provider',
                            })}
                          >
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center mr-3">
                                  <span className="text-lg">🔧</span>
                                </div>
                                <div>
                                  <div className="font-medium text-gray-900">{(provider as any).serviceName || provider.name}</div>
                                  <div className="text-sm text-gray-500">{(provider as any).businessAddress || '-'}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                                {(provider as any).serviceType || (provider as any).customServiceType || '-'}
                              </span>
                              {(provider as any).isOccasional && (
                                <span className="ml-1 px-2 py-1 text-xs font-medium bg-amber-100 text-amber-800 rounded-full">
                                  {t.superuser.occasional}
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{provider.email}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{(provider as any).zoneName || '-'}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {(provider as any).hourlyRate ? `€${(provider as any).hourlyRate}/h` : '-'}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                                provider.isSetupComplete 
                                  ? 'bg-green-100 text-green-800' 
                                  : 'bg-yellow-100 text-yellow-800'
                              }`}>
                                {provider.isSetupComplete ? t.superuser.active : t.superuser.pending}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setRemoveRoleData({
                                    isOpen: true,
                                    userId: provider.id,
                                    userName: (provider as any).serviceName || provider.name,
                                    userEmail: provider.email,
                                    currentRole: 'service_provider' as any,
                                  });
                                }}
                                className="text-red-600 hover:text-red-800 flex items-center gap-1">
                                <Trash2 className="w-4 h-4" />
                                {t.common.remove}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-12 text-gray-500">
                    {t.superuser.noServices}
                  </div>
                )}
              </div>
            )}

            {/* TAB COPERTURA AREA */}
            {activeTab === 'zones' && (
              <div>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold">{t.superuser.coverageAreas}</h2>
                  <button 
                    onClick={() => setShowAddZone(true)}
                    className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 flex items-center gap-2">
                    <Plus className="w-4 h-4" />
                    {t.superuser.addZone}
                  </button>
                </div>

                {zones.length > 0 ? (
                  <div>
                    {/* Paginazione Header */}
                    <div className="flex items-center justify-between mb-4 px-2">
                      <span className="text-sm text-gray-600">
                        {zones.length} {t.superuser.coverageAreas.toLowerCase()}
                      </span>
                      {Math.ceil(zones.length / ZONES_PER_PAGE) > 1 && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setZonesCurrentPage(p => Math.max(0, p - 1))}
                            disabled={zonesCurrentPage === 0}
                            className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </button>
                          <span className="text-sm text-gray-600 min-w-[60px] text-center">
                            {zonesCurrentPage + 1} / {Math.ceil(zones.length / ZONES_PER_PAGE)}
                          </span>
                          <button
                            onClick={() => setZonesCurrentPage(p => Math.min(Math.ceil(zones.length / ZONES_PER_PAGE) - 1, p + 1))}
                            disabled={zonesCurrentPage >= Math.ceil(zones.length / ZONES_PER_PAGE) - 1}
                            className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          >
                            <ChevronRight className="w-5 h-5" />
                          </button>
                        </div>
                      )}
                    </div>
                    
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.zoneName}</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.zoneType}</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.city}</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.postalCode}</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.responsible}</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.status}</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{t.superuser.actions}</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {zones.slice(zonesCurrentPage * ZONES_PER_PAGE, (zonesCurrentPage + 1) * ZONES_PER_PAGE).map((zone) => (
                          <tr 
                            key={zone.id} 
                            onClick={() => setSelectedZoneId(zone.id)}
                            className={`hover:bg-gray-100 cursor-pointer transition-colors ${
                              zone.type === 'superuser' ? 'bg-purple-50/30' : ''
                            } ${selectedZoneId === zone.id ? 'ring-2 ring-primary ring-inset' : ''}`}
                          >
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <MapPin className={`w-4 h-4 ${zone.type === 'superuser' ? 'text-purple-500' : 'text-blue-500'}`} />
                                <span className="font-medium text-gray-900">{zone.name}</span>
                                {zone.country && <span className="text-xs text-gray-400">({zone.country})</span>}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                zone.type === 'superuser' 
                                  ? 'bg-purple-100 text-purple-800' 
                                  : 'bg-blue-100 text-blue-800'
                              }`}>
                                {zone.type === 'superuser' ? `🛡️ ${t.superuser.platformCoverage}` : `📍 ${t.superuser.zoneManagerCoverage}`}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-gray-600">{zone.city}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-gray-600">{zone.postalCode || '-'}</td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              {zone.type === 'superuser' ? (
                                <span className="text-purple-700 font-medium flex items-center gap-1">
                                  <Shield className="w-4 h-4" />
                                  {zone.ownerName || 'SuperUser'}
                                </span>
                              ) : zone.managerName ? (
                                <div className="flex items-center gap-2">
                                  <span className="text-gray-900">{zone.managerName}</span>
                                  <button
                                    onClick={() => handleRemoveManagerFromZone(zone.id)}
                                    className="text-red-500 hover:text-red-700 text-xs"
                                    title={t.superuser.removeManager}
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              ) : zone.managerEmail ? (
                                <div className="flex items-center gap-2">
                                  <span className="text-gray-500 text-sm">{zone.managerEmail}</span>
                                  <button
                                    onClick={() => handleRemoveManagerFromZone(zone.id)}
                                    className="text-red-500 hover:text-red-700 text-xs"
                                    title={t.superuser.removeManager}
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => {
                                    setSelectedZoneForManager(zone.id);
                                    setShowAssignManager(true);
                                  }}
                                  className="text-blue-600 hover:text-blue-800 text-sm flex items-center gap-1"
                                >
                                  <Plus className="w-4 h-4" />
                                  {t.superuser.assignManager}
                                </button>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              {zone.type === 'superuser' ? (
                                <span className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                                  <ToggleRight className="w-4 h-4" /> {t.common.active}
                                </span>
                              ) : (
                                <button
                                  onClick={() => handleToggleZoneStatus(zone.id, zone.isActive)}
                                  className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${
                                    zone.isActive 
                                      ? 'bg-green-100 text-green-800' 
                                      : 'bg-red-100 text-red-800'
                                  }`}
                                >
                                  {zone.isActive ? (
                                    <><ToggleRight className="w-4 h-4" /> {t.common.active}</>
                                  ) : (
                                    <><ToggleLeft className="w-4 h-4" /> {t.common.inactive}</>
                                  )}
                                </button>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              {zone.type === 'superuser' ? (
                                <span className="text-gray-400 text-xs italic">{t.superuser.noActionsAvailable}</span>
                              ) : (
                                <div className="flex items-center gap-2">
                                  {zone.managerId && (
                                    <button
                                      onClick={() => {
                                        setSelectedZoneForManager(zone.id);
                                        setShowAssignManager(true);
                                      }}
                                      className="text-blue-600 hover:text-blue-800 flex items-center gap-1 text-sm"
                                      title={t.superuser.changeManager}
                                    >
                                      <Users className="w-4 h-4" />
                                    </button>
                                  )}
                                  <button
                                    onClick={() => handleDeleteZone(zone.id)}
                                    className="text-red-600 hover:text-red-800 flex items-center gap-1"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12 text-gray-500">
                    <MapPin className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                    <p>{t.superuser.noZones}</p>
                    <button 
                      onClick={() => setShowAddZone(true)}
                      className="mt-4 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90"
                    >
                      {t.superuser.addFirstZone}
                    </button>
                  </div>
                )}

                {/* Mappa Mondiale delle Zone */}
                {zones.length > 0 && (
                  <div className="mt-8 bg-white rounded-lg shadow p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-bold flex items-center gap-2">
                        🗺️ {t.superuser.worldMap}
                      </h3>
                      <div className="flex items-center gap-4 text-sm">
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 rounded-full bg-purple-500"></div>
                          <span className="text-gray-600">{t.superuser.platformCoverage}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 rounded-full bg-blue-500"></div>
                          <span className="text-gray-600">{t.superuser.zoneManagerCoverage}</span>
                        </div>
                      </div>
                    </div>
                    <div className="h-[400px] rounded-xl overflow-hidden border border-gray-200 relative z-0">
                      <ZonesWorldMap zones={zones} externalSelectedZoneId={selectedZoneId} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB RICHIESTE LAVORO */}
            {activeTab === 'requests' && (
              <div>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold">📋 {t.workWithUs?.pendingRequests || 'Richieste Lavoro'}</h2>
                </div>
                <div className="bg-gradient-to-br from-orange-50 to-amber-50 rounded-xl p-8 text-center">
                  <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <span className="text-3xl">📋</span>
                  </div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-2">
                    {t.workWithUs?.manageWorkRequests || 'Gestisci le Richieste di Lavoro'}
                  </h3>
                  <p className="text-gray-600 mb-6">
                    {t.workWithUs?.manageWorkRequestsDescSuperuser || 'Visualizza e approva le richieste di rider, zone manager e ristoranti che vogliono collaborare con noi.'}
                  </p>
                  <a
                    href="/work-requests"
                    className="inline-flex items-center gap-2 bg-orange-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-orange-700 transition-colors"
                  >
                    📋 {t.workWithUs?.openRequestsManagement || 'Apri Gestione Richieste'}
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* DIALOGS */}
      {/* Dialog Aggiungi Rider */}
      {showAddRider && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold mb-4">{t.superuser.addRider}</h3>
            <input
              type="email"
              placeholder={t.superuser.enterEmail}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg mb-4 focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <div className="flex gap-3">
              <button
                onClick={handleAddRider}
                className="flex-1 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90">
                {t.common.add}
              </button>
              <button
                onClick={() => { setShowAddRider(false); setNewEmail(''); }}
                className="flex-1 bg-gray-200 text-gray-800 px-4 py-2 rounded-lg hover:bg-gray-300">
                {t.common.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog Aggiungi Manager */}
      {showAddManager && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold mb-4">{t.superuser.addManager}</h3>
            <input
              type="email"
              placeholder={t.superuser.enterEmail}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg mb-4 focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <div className="flex gap-3">
              <button
                onClick={handleAddManager}
                className="flex-1 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90">
                {t.common.add}
              </button>
              <button
                onClick={() => { setShowAddManager(false); setNewEmail(''); }}
                className="flex-1 bg-gray-200 text-gray-800 px-4 py-2 rounded-lg hover:bg-gray-300">
                {t.common.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog Aggiungi SuperUser */}
      {showAddSuperUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold mb-4">{t.superuser.addSuperUser}</h3>
            <input
              type="email"
              placeholder={t.superuser.enterEmail}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg mb-4 focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <div className="flex gap-3">
              <button
                onClick={handleAddSuperUser}
                className="flex-1 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90">
                {t.common.add}
              </button>
              <button
                onClick={() => { setShowAddSuperUser(false); setNewEmail(''); }}
                className="flex-1 bg-gray-200 text-gray-800 px-4 py-2 rounded-lg hover:bg-gray-300">
                {t.common.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog Aggiungi Zona */}
      {showAddZone && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold">{t.superuser.addZone}</h3>
              <button onClick={() => setShowAddZone(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.superuser.zoneName} *</label>
                <input
                  type="text"
                  placeholder="Es: Centro Storico"
                  value={newZone.name}
                  onChange={(e) => setNewZone({ ...newZone, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.superuser.city} *</label>
                <input
                  type="text"
                  placeholder="Es: Roma"
                  value={newZone.city}
                  onChange={(e) => setNewZone({ ...newZone, city: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.superuser.postalCode}</label>
                  <input
                    type="text"
                    placeholder="00100"
                    value={newZone.postalCode}
                    onChange={(e) => setNewZone({ ...newZone, postalCode: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.superuser.region}</label>
                  <input
                    type="text"
                    placeholder="Lazio"
                    value={newZone.region}
                    onChange={(e) => setNewZone({ ...newZone, region: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={handleAddZone}
                disabled={savingZone || !newZone.name || !newZone.city}
                className="flex-1 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2">
                {savingZone ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {t.common.save}
              </button>
              <button
                onClick={() => { setShowAddZone(false); setNewZone({ name: '', city: '', postalCode: '', region: '' }); }}
                className="flex-1 bg-gray-200 text-gray-800 px-4 py-2 rounded-lg hover:bg-gray-300">
                {t.common.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog Assegna Manager */}
      {showAssignManager && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold">{t.superuser.assignManagerToZone}</h3>
              <button onClick={() => { setShowAssignManager(false); setSelectedZoneForManager(''); setSelectedManagerId(''); }} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.superuser.selectZone}</label>
                <select
                  value={selectedZoneForManager}
                  onChange={(e) => setSelectedZoneForManager(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">{t.superuser.selectZone}</option>
                  {zones.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.name} {zone.city && `(${zone.city})`}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.superuser.selectManager}</label>
                <select
                  value={selectedManagerId}
                  onChange={(e) => setSelectedManagerId(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">{t.superuser.selectManager}</option>
                  {allUsers.filter(u => u.role === 'zone_manager').map((manager) => (
                    <option key={manager.id} value={manager.id}>
                      {manager.name} ({manager.email})
                      {manager.zoneName && ` - ${t.common.currentZone}: ${manager.zoneName}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={handleAssignManager}
                disabled={!selectedZoneForManager || !selectedManagerId}
                className="flex-1 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 disabled:opacity-50">
                {t.common.assign}
              </button>
              <button
                onClick={() => { setShowAssignManager(false); setSelectedZoneForManager(''); setSelectedManagerId(''); }}
                className="flex-1 bg-gray-200 text-gray-800 px-4 py-2 rounded-lg hover:bg-gray-300">
                {t.common.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog Aggiungi Ristorante */}
      {showAddRestaurant && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold mb-4">{t.superuser.addRestaurant}</h3>
            <input
              type="email"
              placeholder={t.superuser.enterEmail}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg mb-3 focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <input
              type="text"
              placeholder={t.superuser.enterRestaurantName}
              value={newRestaurantName}
              onChange={(e) => setNewRestaurantName(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg mb-4 focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <div className="flex gap-3">
              <button
                onClick={handleAddRestaurant}
                className="flex-1 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90">
                {t.common.add}
              </button>
              <button
                onClick={() => { setShowAddRestaurant(false); setNewEmail(''); setNewRestaurantName(''); }}
                className="flex-1 bg-gray-200 text-gray-800 px-4 py-2 rounded-lg hover:bg-gray-300">
                {t.common.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog Aggiungi Servizio */}
      {showAddService && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold mb-4">{t.superuser.addService}</h3>
            <input
              type="email"
              placeholder={t.superuser.enterEmail}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg mb-3 focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <input
              type="text"
              placeholder={t.superuser.enterServiceName}
              value={newServiceName}
              onChange={(e) => setNewServiceName(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg mb-4 focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <div className="flex gap-3">
              <button
                onClick={handleAddService}
                className="flex-1 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90">
                {t.common.add}
              </button>
              <button
                onClick={() => { setShowAddService(false); setNewEmail(''); setNewServiceName(''); }}
                className="flex-1 bg-gray-200 text-gray-800 px-4 py-2 rounded-lg hover:bg-gray-300">
                {t.common.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invite Code Dialog */}
      <InviteCodeDialog
        isOpen={inviteDialogData.isOpen}
        onClose={() => setInviteDialogData({ ...inviteDialogData, isOpen: false })}
        email={inviteDialogData.email}
        code={inviteDialogData.code}
        role={inviteDialogData.role}
        inviterName={inviteDialogData.inviterName}
        zoneName={inviteDialogData.zoneName}
        restaurantName={inviteDialogData.restaurantName}
      />

      {/* User Details Dialog */}
      <UserDetailsDialog
        isOpen={userDetailsData.isOpen}
        onClose={() => setUserDetailsData({ ...userDetailsData, isOpen: false })}
        userId={userDetailsData.userId}
        userEmail={userDetailsData.userEmail}
        userRole={userDetailsData.userRole}
      />

      {/* Remove Role Dialog */}
      <RemoveRoleDialog
        isOpen={removeRoleData.isOpen}
        onClose={() => setRemoveRoleData({ ...removeRoleData, isOpen: false })}
        onConfirm={executeRemoveRole}
        userName={removeRoleData.userName}
        userEmail={removeRoleData.userEmail}
        currentRole={removeRoleData.currentRole}
      />

      {/* Restaurant Details Dialog */}
      <RestaurantDetailsDialog
        isOpen={showRestaurantDetails}
        onClose={() => {
          setShowRestaurantDetails(false);
          setSelectedRestaurant(null);
        }}
        onUpdate={() => {
          loadDataFromFirestore();
        }}
        restaurant={selectedRestaurant}
      />

      {/* User Account Dialog */}
      <UserAccountDialog
        isOpen={showUserDialog}
        onClose={() => {
          setShowUserDialog(false);
          setSelectedUser(null);
        }}
        user={selectedUser}
        onCloseAccount={async (userId, reason) => {
          const app = getApp();
          const db = getFirestore(app);
          
          // Disabilita l'account
          await updateDoc(doc(db, 'users', userId), {
            isActive: false,
            status: 'disabled',
            closedAt: new Date().toISOString(),
            closeReason: reason,
          });
          
          // Aggiorna la lista locale
          setAllUsers(prev => prev.map(u => 
            u.id === userId ? { ...u, status: 'disabled' } : u
          ));
        }}
      />

      {/* Notifications FAB */}
      <NotificationsFAB userRole="superuser" />
    </div>
  );
}
