import { useEffect, useState } from 'react';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { getApp } from 'firebase/app';
import { useNavigate } from 'react-router-dom';
import UserProfile from './UserProfile';
import SuperUserProfile from './SuperUserProfile';
import ZoneManagerProfile from './ZoneManagerProfile';
import RiderProfile from './RiderProfile';
import RestaurantProfile from './RestaurantProfile';
import ServiceProviderProfile from './ServiceProviderProfile';

// Componente router che mostra il profilo corretto in base al ruolo
export default function ProfilePage() {
  const navigate = useNavigate();
  const [userRole, setUserRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUserRole();
  }, []);

  const loadUserRole = async () => {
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

      const auth = getAuth(app);
      const user = auth.currentUser;

      if (!user) {
        navigate('/login');
        return;
      }

      const db = getFirestore(app);
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      
      if (userDoc.exists()) {
        const role = userDoc.data().role || 'user';
        setUserRole(role);
      }
    } catch (error) {
      console.error('Error loading user role:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <div className="text-xl text-gray-600">Caricamento...</div>
        </div>
      </div>
    );
  }

  // Mostra il profilo corretto in base al ruolo
  switch (userRole) {
    case 'superuser':
      return <SuperUserProfile />;
    
    case 'zone_manager':
      return <ZoneManagerProfile />;
    
    case 'rider':
      return <RiderProfile />;
    
    case 'restaurant':
      return <RestaurantProfile />;
    
    case 'service_provider':
      return <ServiceProviderProfile />;
    
    case 'user':
    default:
      return <UserProfile />;
  }
}
