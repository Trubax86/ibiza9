import { useState, useEffect } from 'react';
import { X, User, Mail, Phone, MapPin, Calendar, Shield, Copy, Check, Clock, Building, Key, Home, Edit2, Save, Package, TrendingUp, DollarSign, Users, BarChart3, ChevronDown, Store } from 'lucide-react';
import { getFirestore, doc, getDoc, collection, query, where, getDocs, updateDoc } from 'firebase/firestore';
import { getApp } from 'firebase/app';
import { useLanguage } from '../i18n/LanguageContext';
import CoverageMap from './CoverageMap';

interface ZoneManagerStats {
  totalOrders: number;
  weeklyOrders: number;
  monthlyOrders: number;
  totalEarnings: number;
  weeklyEarnings: number;
  monthlyEarnings: number;
  totalRiders: number;
  totalRestaurants: number;
  monthlyData: { month: string; orders: number; earnings: number }[];
}

interface Zone {
  id: string;
  name: string;
  city?: string;
}

interface UserData {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  phoneNumber?: string;
  role: string;
  zoneId?: string;
  zoneName?: string;
  zone?: string;
  isActive?: boolean;
  isSetupComplete?: boolean;
  createdAt?: any;
  updatedAt?: any;
  activatedAt?: any;
  vehicleType?: string;
  licensePlate?: string;
  profilePhoto?: string;
  inviteCode?: string;
  invitedBy?: string;
  invitedByName?: string;
  // SuperUser specific fields
  companyName?: string;
  country?: string;
  address?: string | {
    street?: string;
    streetNumber?: string;
    city?: string;
    postalCode?: string;
    region?: string;
  };
  // Service Provider specific fields
  serviceName?: string;
  serviceType?: string;
  customServiceType?: string;
  serviceDescription?: string;
  businessAddress?: string;
  hourlyRate?: number;
  isOccasional?: boolean;
  acceptsCash?: boolean;
}

interface PendingUserData {
  email: string;
  role: string;
  inviteCode: string;
  invitedBy?: string;
  invitedByName?: string;
  invitedAt?: any;
  status: string;
  zoneName?: string;
}

interface UserDetailsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string;
  userEmail?: string;
  userRole: 'zone_manager' | 'rider' | 'superuser' | 'service_provider';
}

export default function UserDetailsDialog({
  isOpen,
  onClose,
  userId,
  userEmail,
  userRole,
}: UserDetailsDialogProps) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [pendingData, setPendingData] = useState<PendingUserData | null>(null);
  const [copied, setCopied] = useState(false);
  
  // Zone editing (for zone managers)
  const [availableZones, setAvailableZones] = useState<Zone[]>([]);
  const [isEditingZone, setIsEditingZone] = useState(false);
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [savingZone, setSavingZone] = useState(false);
  
  // Zone Manager Stats
  const [zoneStats, setZoneStats] = useState<ZoneManagerStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  
  // Restaurants list for Zone Manager
  const [zoneRestaurants, setZoneRestaurants] = useState<any[]>([]);
  const [showRestaurantsList, setShowRestaurantsList] = useState(false);

  useEffect(() => {
    if (isOpen && (userId || userEmail)) {
      loadUserData();
      if (userRole === 'zone_manager') {
        loadAvailableZones();
        if (userId) {
          loadZoneManagerStats(userId);
        }
      }
    }
  }, [isOpen, userId, userEmail, userRole]);

  const loadUserData = async () => {
    setLoading(true);
    try {
      const app = getApp();
      const db = getFirestore(app);

      // Se abbiamo l'ID, carica direttamente
      if (userId) {
        const userDoc = await getDoc(doc(db, 'users', userId));
        if (userDoc.exists()) {
          setUserData({ id: userDoc.id, ...userDoc.data() } as UserData);
          setPendingData(null);
        }
      }
      
      // Cerca anche nei pending users
      if (userEmail) {
        const pendingDoc = await getDoc(doc(db, 'pendingUsers', userEmail.toLowerCase()));
        if (pendingDoc.exists()) {
          setPendingData(pendingDoc.data() as PendingUserData);
        }
        
        // Se non abbiamo userId, cerca per email
        if (!userId) {
          const usersQuery = query(collection(db, 'users'), where('email', '==', userEmail.toLowerCase()));
          const usersSnapshot = await getDocs(usersQuery);
          if (!usersSnapshot.empty) {
            const userDoc = usersSnapshot.docs[0];
            setUserData({ id: userDoc.id, ...userDoc.data() } as UserData);
          }
        }
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAvailableZones = async () => {
    try {
      const app = getApp();
      const db = getFirestore(app);
      const zonesSnapshot = await getDocs(collection(db, 'zones'));
      const zones: Zone[] = [];
      zonesSnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        zones.push({
          id: docSnap.id,
          name: data.name || docSnap.id,
          city: data.city || '',
        });
      });
      setAvailableZones(zones.sort((a, b) => a.name.localeCompare(b.name)));
    } catch (error) {
      console.error('Error loading zones:', error);
    }
  };

  const loadZoneManagerStats = async (managerId: string) => {
    setLoadingStats(true);
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      // Carica ordini della zona del manager
      const userDoc = await getDoc(doc(db, 'users', managerId));
      const managerData = userDoc.data();
      const zoneId = managerData?.zoneId;
      const zoneName = managerData?.zoneName || managerData?.zone;
      
      console.log('Zone Manager Stats - zoneId:', zoneId, 'zoneName:', zoneName);
      
      if (!zoneId && !zoneName) {
        setZoneStats(null);
        return;
      }
      
      // Carica ordini della zona
      const ordersQuery = query(collection(db, 'orders'), where('zoneId', '==', zoneId));
      const ordersSnapshot = await getDocs(ordersQuery);
      
      const now = new Date();
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      
      let totalOrders = 0;
      let weeklyOrders = 0;
      let monthlyOrders = 0;
      let totalEarnings = 0;
      let weeklyEarnings = 0;
      let monthlyEarnings = 0;
      
      // Per i dati mensili degli ultimi 24 mesi
      const monthlyDataMap: { [key: string]: { orders: number; earnings: number } } = {};
      
      // Inizializza ultimi 24 mesi
      for (let i = 0; i < 24; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        monthlyDataMap[key] = { orders: 0, earnings: 0 };
      }
      
      ordersSnapshot.forEach((docSnap) => {
        const order = docSnap.data();
        const orderDate = order.createdAt?.toDate?.() || new Date(0);
        const amount = order.total || 0;
        const commission = amount * 0.15; // 15% commissione zona
        
        totalOrders++;
        totalEarnings += commission;
        
        if (orderDate >= weekAgo) {
          weeklyOrders++;
          weeklyEarnings += commission;
        }
        
        if (orderDate >= monthAgo) {
          monthlyOrders++;
          monthlyEarnings += commission;
        }
        
        // Aggiungi ai dati mensili
        const monthKey = `${orderDate.getFullYear()}-${String(orderDate.getMonth() + 1).padStart(2, '0')}`;
        if (monthlyDataMap[monthKey]) {
          monthlyDataMap[monthKey].orders++;
          monthlyDataMap[monthKey].earnings += commission;
        }
      });
      
      // Conta riders nella zona (cerca per zoneId o zoneName)
      let totalRiders = 0;
      if (zoneId) {
        const ridersQuery = query(collection(db, 'users'), where('zoneId', '==', zoneId), where('role', '==', 'rider'));
        const ridersSnapshot = await getDocs(ridersQuery);
        totalRiders = ridersSnapshot.size;
      }
      // Se non trovati con zoneId, cerca con zoneName
      if (totalRiders === 0 && zoneName) {
        const ridersQuery2 = query(collection(db, 'users'), where('zoneName', '==', zoneName), where('role', '==', 'rider'));
        const ridersSnapshot2 = await getDocs(ridersQuery2);
        totalRiders = ridersSnapshot2.size;
      }
      
      // Conta ristoranti nella zona (cerca per zoneId o zoneName)
      let totalRestaurants = 0;
      const foundRestaurants: any[] = [];
      
      // Prima cerca per zoneId
      if (zoneId) {
        const restaurantsQuery = query(collection(db, 'restaurants'), where('zoneId', '==', zoneId));
        const restaurantsSnapshot = await getDocs(restaurantsQuery);
        restaurantsSnapshot.forEach((docSnap) => {
          foundRestaurants.push({ id: docSnap.id, ...docSnap.data() });
        });
        totalRestaurants = foundRestaurants.length;
        console.log('Restaurants found by zoneId:', totalRestaurants);
      }
      
      // Se non trovati, cerca per zoneName
      if (totalRestaurants === 0 && zoneName) {
        const restaurantsQuery2 = query(collection(db, 'restaurants'), where('zoneName', '==', zoneName));
        const restaurantsSnapshot2 = await getDocs(restaurantsQuery2);
        restaurantsSnapshot2.forEach((docSnap) => {
          foundRestaurants.push({ id: docSnap.id, ...docSnap.data() });
        });
        totalRestaurants = foundRestaurants.length;
        console.log('Restaurants found by zoneName:', totalRestaurants);
      }
      
      // Se ancora non trovati, cerca tutti i ristoranti e filtra manualmente
      if (totalRestaurants === 0) {
        const allRestaurantsSnapshot = await getDocs(collection(db, 'restaurants'));
        const restaurantOwnerIds: { ownerId: string; restaurant: any }[] = [];
        
        allRestaurantsSnapshot.forEach((docSnap) => {
          const data = docSnap.data();
          // Controlla se il ristorante appartiene a questa zona
          if (data.zoneId === zoneId || 
              data.zoneName === zoneName || 
              data.zone === zoneName ||
              (zoneName && data.zoneName?.toLowerCase() === zoneName.toLowerCase())) {
            foundRestaurants.push({ id: docSnap.id, ...data });
            totalRestaurants++;
          } else if (data.ownerId) {
            // Salva ownerId per verificare dopo
            restaurantOwnerIds.push({ ownerId: data.ownerId, restaurant: { id: docSnap.id, ...data } });
          }
        });
        console.log('Restaurants found by manual filter:', totalRestaurants);
        
        // Se ancora 0, verifica se gli owner dei ristoranti appartengono a questa zona
        if (totalRestaurants === 0 && restaurantOwnerIds.length > 0) {
          for (const item of restaurantOwnerIds) {
            try {
              const ownerDoc = await getDoc(doc(db, 'users', item.ownerId));
              const ownerData = ownerDoc.data();
              if (ownerData && (
                ownerData.zoneId === zoneId || 
                ownerData.zoneName === zoneName ||
                ownerData.zone === zoneName
              )) {
                foundRestaurants.push(item.restaurant);
                totalRestaurants++;
              }
            } catch (e) {
              // Ignora errori per singoli owner
            }
          }
          console.log('Restaurants found by owner zone:', totalRestaurants);
        }
      }
      
      // Fallback: conta utenti con ruolo 'restaurant' nella stessa zona
      if (totalRestaurants === 0) {
        // Cerca per zoneId
        if (zoneId) {
          const restaurantUsersQuery = query(
            collection(db, 'users'), 
            where('zoneId', '==', zoneId), 
            where('role', '==', 'restaurant')
          );
          const restaurantUsersSnapshot = await getDocs(restaurantUsersQuery);
          restaurantUsersSnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            foundRestaurants.push({ 
              id: docSnap.id, 
              name: data.restaurantName || data.businessName || `${data.firstName || ''} ${data.lastName || ''}`.trim() || data.email,
              email: data.email,
              isActive: data.isActive !== false,
              ...data 
            });
          });
          totalRestaurants = foundRestaurants.length;
          console.log('Restaurant users found by zoneId:', totalRestaurants);
        }
        
        // Se ancora 0, cerca per zoneName
        if (totalRestaurants === 0 && zoneName) {
          const restaurantUsersQuery2 = query(
            collection(db, 'users'), 
            where('zoneName', '==', zoneName), 
            where('role', '==', 'restaurant')
          );
          const restaurantUsersSnapshot2 = await getDocs(restaurantUsersQuery2);
          restaurantUsersSnapshot2.forEach((docSnap) => {
            const data = docSnap.data();
            foundRestaurants.push({ 
              id: docSnap.id, 
              name: data.restaurantName || data.businessName || `${data.firstName || ''} ${data.lastName || ''}`.trim() || data.email,
              email: data.email,
              isActive: data.isActive !== false,
              ...data 
            });
          });
          totalRestaurants = foundRestaurants.length;
          console.log('Restaurant users found by zoneName:', totalRestaurants);
        }
      }
      
      // Salva la lista dei ristoranti trovati
      setZoneRestaurants(foundRestaurants);
      console.log('Zone restaurants:', foundRestaurants);
      
      // Converti mappa in array ordinato
      const monthlyData = Object.entries(monthlyDataMap)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([month, data]) => ({
          month,
          orders: data.orders,
          earnings: data.earnings,
        }));
      
      setZoneStats({
        totalOrders,
        weeklyOrders,
        monthlyOrders,
        totalEarnings,
        weeklyEarnings,
        monthlyEarnings,
        totalRiders,
        totalRestaurants,
        monthlyData,
      });
    } catch (error) {
      console.error('Error loading zone manager stats:', error);
    } finally {
      setLoadingStats(false);
    }
  };

  const handleSaveZone = async () => {
    if (!userId || !selectedZoneId) return;
    
    setSavingZone(true);
    try {
      const app = getApp();
      const db = getFirestore(app);
      
      const selectedZone = availableZones.find(z => z.id === selectedZoneId);
      
      await updateDoc(doc(db, 'users', userId), {
        zoneId: selectedZoneId,
        zoneName: selectedZone?.name || selectedZoneId,
        updatedAt: new Date(),
      });
      
      // Aggiorna i dati locali
      if (userData) {
        setUserData({
          ...userData,
          zoneId: selectedZoneId,
          zoneName: selectedZone?.name || selectedZoneId,
        });
      }
      
      setIsEditingZone(false);
    } catch (error) {
      console.error('Error saving zone:', error);
      alert('Errore durante il salvataggio della zona');
    } finally {
      setSavingZone(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  if (!isOpen) return null;

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'superuser': return t.profileFields.superuser;
      case 'zone_manager': return t.profileFields.zoneManager;
      case 'rider': return t.profileFields.rider;
      case 'restaurant': return t.profileFields.restaurant;
      case 'service_provider': return t.superuser.serviceProviders || 'Fornitore Servizi';
      default: return t.profileFields.user;
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'superuser': return '#9333EA';
      case 'zone_manager': return '#FF6B00';
      case 'rider': return '#4CAF50';
      case 'restaurant': return '#2196F3';
      case 'service_provider': return '#3B82F6';
      default: return '#6B7280';
    }
  };

  const roleColor = getRoleColor(userRole);
  const isPending = !userData && pendingData;
  const displayData = userData || null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div 
          className="p-6 text-white relative"
          style={{ background: `linear-gradient(135deg, ${roleColor} 0%, ${roleColor}99 100%)` }}
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/80 hover:text-white transition-colors"
          >
            <X size={24} />
          </button>
          
          <div className="flex items-center gap-4">
            {displayData?.profilePhoto ? (
              <img 
                src={displayData.profilePhoto} 
                alt="Profile"
                className="w-16 h-16 rounded-full border-2 border-white/30"
              />
            ) : (
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
                <User size={32} className="text-white" />
              </div>
            )}
            <div>
              <h2 className="text-xl font-bold">
                {displayData?.firstName && displayData?.lastName 
                  ? `${displayData.firstName} ${displayData.lastName}`
                  : userEmail || t.profileFields.user}
              </h2>
              <div className="flex items-center gap-2 mt-1">
                <span className="px-2 py-0.5 bg-white/20 rounded-full text-sm">
                  {getRoleLabel(userRole)}
                </span>
                {isPending && (
                  <span className="px-2 py-0.5 bg-yellow-400/30 text-yellow-100 rounded-full text-sm">
                    {t.common.pending}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2" style={{ borderColor: roleColor }} />
            </div>
          ) : (
            <>
              {/* Pending User Info */}
              {pendingData && (
                <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-xl">
                  <div className="flex items-center gap-2 mb-3">
                    <Clock size={18} className="text-yellow-600" />
                    <span className="font-medium text-yellow-800">{t.profileFields.pendingInvite}</span>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm text-yellow-700">{t.profileFields.code}:</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-yellow-800">{pendingData.inviteCode}</span>
                        <button
                          onClick={() => handleCopyCode(pendingData.inviteCode)}
                          className="p-1 hover:bg-yellow-200 rounded transition-colors"
                        >
                          {copied ? (
                            <Check size={16} className="text-green-600" />
                          ) : (
                            <Copy size={16} className="text-yellow-600" />
                          )}
                        </button>
                      </div>
                    </div>
                    {pendingData.invitedByName && (
                      <div className="flex justify-between">
                        <span className="text-sm text-yellow-700">{t.profileFields.invitedBy}:</span>
                        <span className="text-sm text-yellow-800">{pendingData.invitedByName}</span>
                      </div>
                    )}
                    {pendingData.invitedAt && (
                      <div className="flex justify-between">
                        <span className="text-sm text-yellow-700">{t.profileFields.inviteDate}:</span>
                        <span className="text-sm text-yellow-800">
                          {pendingData.invitedAt?.toDate?.()?.toLocaleDateString('it-IT') || 'N/A'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* User Details */}
              {displayData ? (
                <div className="space-y-4">
                  {/* Zone Manager Stats */}
                  {userRole === 'zone_manager' && zoneStats && (
                    <>
                      {/* Stats Cards */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-blue-50 rounded-xl p-4 text-center">
                          <Package className="w-6 h-6 text-blue-500 mx-auto mb-1" />
                          <p className="text-2xl font-bold text-gray-900">{zoneStats.totalOrders}</p>
                          <p className="text-xs text-gray-500">{t.zoneManager.totalOrders}</p>
                        </div>
                        <div className="bg-green-50 rounded-xl p-4 text-center">
                          <DollarSign className="w-6 h-6 text-green-500 mx-auto mb-1" />
                          <p className="text-2xl font-bold text-green-600">€{zoneStats.totalEarnings.toFixed(2)}</p>
                          <p className="text-xs text-gray-500">{t.zoneManager.totalRevenue}</p>
                        </div>
                        <div className="bg-orange-50 rounded-xl p-4 text-center">
                          <Users className="w-6 h-6 text-orange-500 mx-auto mb-1" />
                          <p className="text-2xl font-bold text-gray-900">{zoneStats.totalRiders}</p>
                          <p className="text-xs text-gray-500">{t.zoneManager.activeRiders}</p>
                        </div>
                        <button 
                          onClick={() => setShowRestaurantsList(!showRestaurantsList)}
                          className={`bg-purple-50 rounded-xl p-4 text-center transition-all hover:bg-purple-100 hover:shadow-md ${
                            showRestaurantsList ? 'ring-2 ring-purple-400' : ''
                          }`}
                        >
                          <div className="flex items-center justify-center gap-1 mb-1">
                            <Building className="w-6 h-6 text-purple-500" />
                            <ChevronDown className={`w-4 h-4 text-purple-400 transition-transform ${showRestaurantsList ? 'rotate-180' : ''}`} />
                          </div>
                          <p className="text-2xl font-bold text-gray-900">{zoneStats.totalRestaurants}</p>
                          <p className="text-xs text-gray-500">{t.zoneManager.activeRestaurants}</p>
                        </button>
                      </div>
                      
                      {/* Expandable Restaurants List */}
                      {showRestaurantsList && (
                        <div className="bg-purple-50/50 rounded-xl p-4 border border-purple-200 animate-in slide-in-from-top-2 duration-300">
                          <div className="flex items-center gap-2 mb-3">
                            <Store className="w-5 h-5 text-purple-600" />
                            <p className="font-semibold text-gray-800">{t.zoneManager.activeRestaurants}</p>
                            <span className="ml-auto text-xs text-purple-600 bg-purple-100 px-2 py-0.5 rounded-full">
                              {zoneRestaurants.length}
                            </span>
                          </div>
                          
                          {zoneRestaurants.length > 0 ? (
                            <div className="space-y-2 max-h-48 overflow-y-auto">
                              {zoneRestaurants.map((restaurant, idx) => (
                                <div 
                                  key={restaurant.id || idx}
                                  className="flex items-center gap-3 p-3 bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow"
                                >
                                  {/* Restaurant Avatar */}
                                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-400 to-purple-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                                    {restaurant.name?.[0]?.toUpperCase() || '🍽️'}
                                  </div>
                                  
                                  {/* Restaurant Info */}
                                  <div className="flex-1 min-w-0">
                                    <p className="font-medium text-gray-900 truncate">
                                      {restaurant.name || restaurant.restaurantName || restaurant.businessName || 'Ristorante'}
                                    </p>
                                    <p className="text-xs text-gray-500 truncate">
                                      {restaurant.email || restaurant.address || ''}
                                    </p>
                                  </div>
                                  
                                  {/* Status Badge */}
                                  <div className={`px-2 py-1 rounded-full text-xs font-medium flex-shrink-0 ${
                                    restaurant.isActive !== false 
                                      ? 'bg-green-100 text-green-700' 
                                      : 'bg-gray-100 text-gray-500'
                                  }`}>
                                    {restaurant.isActive !== false ? '🟢' : '⚪'}
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-center py-4 text-gray-500">
                              <Store className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                              <p className="text-sm">{t.superuser.noRestaurants}</p>
                            </div>
                          )}
                        </div>
                      )}
                      
                      {/* Weekly & Monthly Stats */}
                      <div className="bg-gradient-to-r from-blue-50 to-green-50 rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-3">
                          <TrendingUp className="w-5 h-5 text-blue-600" />
                          <p className="font-semibold text-gray-800">{t.zoneManager.recentStats}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs text-gray-500 mb-1">{t.zoneManager.thisWeek}</p>
                            <p className="font-bold text-gray-900">{zoneStats.weeklyOrders} {t.nav.orders}</p>
                            <p className="text-sm text-green-600">€{zoneStats.weeklyEarnings.toFixed(2)}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500 mb-1">{t.zoneManager.thisMonth}</p>
                            <p className="font-bold text-gray-900">{zoneStats.monthlyOrders} {t.nav.orders}</p>
                            <p className="text-sm text-green-600">€{zoneStats.monthlyEarnings.toFixed(2)}</p>
                          </div>
                        </div>
                      </div>
                      
                      {/* Monthly Chart (last 12 months) */}
                      <div className="bg-gray-50 rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-3">
                          <BarChart3 className="w-5 h-5 text-gray-600" />
                          <p className="font-semibold text-gray-800">{t.zoneManager.last12Months}</p>
                        </div>
                        <div className="space-y-2 max-h-48 overflow-y-auto">
                          {zoneStats.monthlyData.slice(-12).reverse().map((data, idx) => {
                            const maxEarnings = Math.max(...zoneStats.monthlyData.slice(-12).map(d => d.earnings), 1);
                            const percentage = (data.earnings / maxEarnings) * 100;
                            return (
                              <div key={idx} className="flex items-center gap-2 text-sm">
                                <span className="w-16 text-gray-500 text-xs">{data.month}</span>
                                <div className="flex-1 bg-gray-200 rounded-full h-4 overflow-hidden">
                                  <div 
                                    className="bg-gradient-to-r from-blue-500 to-green-500 h-full rounded-full transition-all"
                                    style={{ width: `${percentage}%` }}
                                  />
                                </div>
                                <span className="w-20 text-right text-xs font-medium">€{data.earnings.toFixed(0)}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                  
                  {userRole === 'zone_manager' && loadingStats && (
                    <div className="flex items-center justify-center py-4">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" />
                      <span className="ml-2 text-sm text-gray-500">{t.common.loading}...</span>
                    </div>
                  )}

                  {/* Invite Code (for zone managers and riders) */}
                  {(displayData.inviteCode || pendingData?.inviteCode) && (
                    <div className="flex items-center gap-3 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                      <Key size={20} className="text-orange-600" />
                      <div className="flex-1">
                        <p className="text-xs text-orange-600">{t.profileFields.collaborationCode}</p>
                        <p className="font-mono font-bold text-orange-800">
                          {displayData.inviteCode || pendingData?.inviteCode}
                        </p>
                      </div>
                      <button
                        onClick={() => handleCopyCode(displayData.inviteCode || pendingData?.inviteCode || '')}
                        className="p-2 hover:bg-orange-100 rounded-lg transition-colors"
                      >
                        {copied ? (
                          <Check size={18} className="text-green-600" />
                        ) : (
                          <Copy size={18} className="text-orange-600" />
                        )}
                      </button>
                    </div>
                  )}

                  {/* Email */}
                  <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                    <Mail size={20} className="text-gray-500" />
                    <div>
                      <p className="text-xs text-gray-500">Email</p>
                      <p className="font-medium text-gray-800">{displayData.email}</p>
                    </div>
                  </div>

                  {/* Phone */}
                  {(displayData.phone || displayData.phoneNumber) && (
                    <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                      <Phone size={20} className="text-gray-500" />
                      <div>
                        <p className="text-xs text-gray-500">{t.settings.phone}</p>
                        <p className="font-medium text-gray-800">{displayData.phone || displayData.phoneNumber}</p>
                      </div>
                    </div>
                  )}

                  {/* Address */}
                  {displayData.address && (
                    <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                      <Home size={20} className="text-gray-500" />
                      <div>
                        <p className="text-xs text-gray-500">{t.common.address}</p>
                        <p className="font-medium text-gray-800">
                          {typeof displayData.address === 'string' 
                            ? displayData.address
                            : [
                                displayData.address.street,
                                displayData.address.streetNumber,
                                displayData.address.city,
                                displayData.address.postalCode
                              ].filter(Boolean).join(', ')
                          }
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Zone - Editable for Zone Managers */}
                  {userRole === 'zone_manager' ? (
                    <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <MapPin size={20} className="text-blue-600" />
                          <p className="text-sm font-medium text-blue-800">{t.profileFields.competenceZone}</p>
                        </div>
                        {!isEditingZone && (
                          <button
                            onClick={() => {
                              setIsEditingZone(true);
                              setSelectedZoneId(displayData.zoneId || '');
                            }}
                            className="p-1.5 hover:bg-blue-100 rounded-lg transition-colors"
                            title={t.superuser.changeZone}
                          >
                            <Edit2 size={16} className="text-blue-600" />
                          </button>
                        )}
                      </div>
                      
                      {isEditingZone ? (
                        <div className="space-y-3">
                          <select
                            value={selectedZoneId}
                            onChange={(e) => setSelectedZoneId(e.target.value)}
                            className="w-full px-3 py-2 border border-blue-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                          >
                            <option value="">{t.superuser.selectZone}</option>
                            {availableZones.map((zone) => (
                              <option key={zone.id} value={zone.id}>
                                {zone.name} {zone.city && `(${zone.city})`}
                              </option>
                            ))}
                          </select>
                          <div className="flex gap-2">
                            <button
                              onClick={() => setIsEditingZone(false)}
                              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
                            >
                              {t.common.cancel}
                            </button>
                            <button
                              onClick={handleSaveZone}
                              disabled={!selectedZoneId || savingZone}
                              className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
                            >
                              {savingZone ? (
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <Save size={16} />
                              )}
                              {t.common.save}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="font-medium text-blue-800 ml-7">
                          {displayData.zoneName || displayData.zone || t.zoneManager.noZoneAssigned}
                        </p>
                      )}
                    </div>
                  ) : (displayData.zoneName || displayData.zone) ? (
                    <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                      <MapPin size={20} className="text-gray-500" />
                      <div>
                        <p className="text-xs text-gray-500">
                          {userRole === 'superuser' ? t.profileFields.coverageArea : t.profileFields.competenceZone}
                        </p>
                        <p className="font-medium text-gray-800">
                          {displayData.zoneName || displayData.zone}
                          {displayData.country && `, ${displayData.country}`}
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {/* Coverage Map for Zone Managers */}
                  {userRole === 'zone_manager' && (displayData.zoneName || displayData.zone) && (
                    <div className="border-t pt-4 mt-4">
                      <div className="flex items-center gap-2 mb-3">
                        <MapPin className="w-5 h-5 text-blue-500" />
                        <p className="font-semibold text-gray-800">{t.dialogs.coverageArea}</p>
                      </div>
                      <div className="h-48 rounded-xl overflow-hidden border border-gray-200">
                        <CoverageMap
                          zoneName={displayData.zoneName || displayData.zone}
                          radiusKm={50}
                          restaurantName={`Zona: ${displayData.zoneName || displayData.zone}`}
                          isZoneManager={true}
                        />
                      </div>
                    </div>
                  )}

                  {/* Company Name (SuperUser) */}
                  {displayData.companyName && (
                    <div className="flex items-center gap-3 p-3 bg-purple-50 rounded-lg">
                      <Building size={20} className="text-purple-500" />
                      <div>
                        <p className="text-xs text-gray-500">{t.profileFields.platformName}</p>
                        <p className="font-medium text-purple-800">{displayData.companyName}</p>
                      </div>
                    </div>
                  )}

                  {/* Activation Date (SuperUser) */}
                  {displayData.activatedAt && (
                    <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
                      <Calendar size={20} className="text-green-500" />
                      <div>
                        <p className="text-xs text-gray-500">{t.profileFields.activationDate}</p>
                        <p className="font-medium text-green-800">
                          {new Date(displayData.activatedAt).toLocaleDateString('it-IT', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric'
                          })}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Vehicle (for riders) */}
                  {displayData.vehicleType && (
                    <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                      <Building size={20} className="text-gray-500" />
                      <div>
                        <p className="text-xs text-gray-500">{t.profileFields.vehicle}</p>
                        <p className="font-medium text-gray-800">
                          {displayData.vehicleType}
                          {displayData.licensePlate && ` - ${displayData.licensePlate}`}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Service Provider Info */}
                  {userRole === 'service_provider' && (
                    <>
                      {/* Service Type */}
                      {(displayData.serviceType || displayData.customServiceType) && (
                        <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
                          <Building size={20} className="text-blue-500" />
                          <div>
                            <p className="text-xs text-gray-500">{t.superuser.serviceType}</p>
                            <p className="font-medium text-blue-800">
                              {displayData.serviceType || displayData.customServiceType}
                              {displayData.isOccasional && (
                                <span className="ml-2 px-2 py-0.5 text-xs bg-amber-100 text-amber-700 rounded-full">
                                  {t.superuser.occasional}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Hourly Rate */}
                      {displayData.hourlyRate && (
                        <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
                          <DollarSign size={20} className="text-green-500" />
                          <div>
                            <p className="text-xs text-gray-500">{t.superuser.hourlyRate}</p>
                            <p className="font-medium text-green-800">€{displayData.hourlyRate}/h</p>
                          </div>
                        </div>
                      )}

                      {/* Service Description */}
                      {displayData.serviceDescription && (
                        <div className="p-3 bg-gray-50 rounded-lg">
                          <p className="text-xs text-gray-500 mb-1">Descrizione</p>
                          <p className="text-gray-800">{displayData.serviceDescription}</p>
                        </div>
                      )}

                      {/* Business Address */}
                      {displayData.businessAddress && (
                        <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                          <Home size={20} className="text-gray-500" />
                          <div>
                            <p className="text-xs text-gray-500">{t.common.address}</p>
                            <p className="font-medium text-gray-800">{displayData.businessAddress}</p>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* Invited By */}
                  {(displayData.invitedByName || pendingData?.invitedByName) && (
                    <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                      <User size={20} className="text-gray-500" />
                      <div>
                        <p className="text-xs text-gray-500">{t.profileFields.invitedBy}</p>
                        <p className="font-medium text-gray-800">
                          {displayData.invitedByName || pendingData?.invitedByName}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Status */}
                  <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                    <Shield size={20} className="text-gray-500" />
                    <div>
                      <p className="text-xs text-gray-500">{t.superuser.status}</p>
                      <div className="flex items-center gap-2">
                        <span 
                          className={`w-2 h-2 rounded-full ${displayData.isActive !== false ? 'bg-green-500' : 'bg-red-500'}`}
                        />
                        <p className="font-medium text-gray-800">
                          {displayData.isActive !== false ? t.common.active : t.common.inactive}
                        </p>
                        {displayData.isSetupComplete === false && (
                          <span className="text-xs text-orange-500">({t.profileFields.setupIncomplete})</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Created At */}
                  <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                    <Calendar size={20} className="text-gray-500" />
                    <div>
                      <p className="text-xs text-gray-500">{t.profileFields.registeredOn}</p>
                      <p className="font-medium text-gray-800">
                        {(() => {
                          // Prova prima createdAt dell'utente
                          if (displayData.createdAt) {
                            // Se è un Timestamp Firestore
                            if (displayData.createdAt?.toDate) {
                              return displayData.createdAt.toDate().toLocaleDateString('it-IT', {
                                day: '2-digit',
                                month: 'long',
                                year: 'numeric',
                              });
                            }
                            // Se è una stringa ISO
                            if (typeof displayData.createdAt === 'string') {
                              return new Date(displayData.createdAt).toLocaleDateString('it-IT', {
                                day: '2-digit',
                                month: 'long',
                                year: 'numeric',
                              });
                            }
                          }
                          // Fallback a invitedAt dal pending
                          if (pendingData?.invitedAt?.toDate) {
                            return pendingData.invitedAt.toDate().toLocaleDateString('it-IT', {
                              day: '2-digit',
                              month: 'long',
                              year: 'numeric',
                            });
                          }
                          return t.common.unavailable;
                        })()}
                      </p>
                    </div>
                  </div>
                </div>
              ) : !pendingData ? (
                <div className="text-center py-8 text-gray-500">
                  <User size={48} className="mx-auto mb-4 opacity-50" />
                  <p>{t.profileFields.noDataAvailable}</p>
                </div>
              ) : null}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-6">
          <button
            onClick={onClose}
            className="w-full py-3 rounded-xl font-medium text-white transition-colors"
            style={{ backgroundColor: roleColor }}
          >
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}
