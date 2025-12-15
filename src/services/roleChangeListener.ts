// Servizio per monitorare cambi di ruolo e forzare logout
import { getFirestore, doc, onSnapshot } from 'firebase/firestore';
import { getAuth, signOut } from 'firebase/auth';
import { getApp } from 'firebase/app';

interface RoleChangeCallback {
  onRoleRemoved: (previousRole: string, newRole: string) => void;
}

let unsubscribe: (() => void) | null = null;
let currentUserRole: string | null = null;

// Ruoli con privilegi speciali
const PRIVILEGED_ROLES = ['superuser', 'zone_manager', 'rider', 'restaurant'];

export const startRoleChangeListener = (userId: string, callback: RoleChangeCallback) => {
  // Ferma listener precedente se esiste
  stopRoleChangeListener();
  
  try {
    const app = getApp();
    const db = getFirestore(app);
    
    unsubscribe = onSnapshot(doc(db, 'users', userId), (docSnapshot) => {
      if (docSnapshot.exists()) {
        const data = docSnapshot.data();
        const newRole = data.role || 'user';
        
        // Se è il primo check, salva il ruolo corrente
        if (currentUserRole === null) {
          currentUserRole = newRole;
          return;
        }
        
        // Se il ruolo è cambiato
        if (currentUserRole !== newRole) {
          const previousRole = currentUserRole;
          currentUserRole = newRole;
          
          // Se l'utente aveva un ruolo privilegiato e ora non ce l'ha più
          if (PRIVILEGED_ROLES.includes(previousRole) && 
              (!PRIVILEGED_ROLES.includes(newRole) || newRole === 'user')) {
            callback.onRoleRemoved(previousRole, newRole);
          }
        }
      }
    }, (error) => {
      console.error('Error listening to role changes:', error);
    });
  } catch (error) {
    console.error('Error starting role change listener:', error);
  }
};

export const stopRoleChangeListener = () => {
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
  currentUserRole = null;
};

// Funzione per forzare logout con messaggio
export const forceLogoutWithMessage = async (_previousRole: string) => {
  try {
    const app = getApp();
    const auth = getAuth(app);
    await signOut(auth);
  } catch (error) {
    console.error('Error during forced logout:', error);
  }
};

// Ottieni nome ruolo in italiano
export const getRoleDisplayName = (role: string): string => {
  const roleNames: Record<string, string> = {
    'superuser': 'SuperUser',
    'zone_manager': 'Responsabile di Zona',
    'rider': 'Rider',
    'restaurant': 'Ristorante',
    'user': 'Utente',
  };
  return roleNames[role] || role;
};
