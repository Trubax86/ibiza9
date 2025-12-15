import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { startRoleChangeListener, stopRoleChangeListener } from '../services/roleChangeListener';
import RoleRemovedDialog from './RoleRemovedDialog';

interface RoleChangeWatcherProps {
  children: React.ReactNode;
}

// Ruoli con privilegi speciali
const PRIVILEGED_ROLES = ['superuser', 'zone_manager', 'rider', 'restaurant'];

// Pagine che richiedono ruoli specifici
const ROLE_PAGES: Record<string, string[]> = {
  '/superuser': ['superuser'],
  '/zone-manager': ['zone_manager'],
  '/restaurant': ['restaurant'],
};

export default function RoleChangeWatcher({ children }: RoleChangeWatcherProps) {
  const [showRoleRemovedDialog, setShowRoleRemovedDialog] = useState(false);
  const [previousRole, setPreviousRole] = useState('');
  const [newRole, setNewRole] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let unsubscribeAuth: (() => void) | null = null;
    let isMounted = true;

    const checkRoleOnLoad = async (userId: string, getFirestore: any, doc: any, getDoc: any, updateDoc: any) => {
      try {
        const db = getFirestore();
        const userDoc = await getDoc(doc(db, 'users', userId));
        
        if (userDoc.exists()) {
          const userData = userDoc.data();
          const currentRole = userData.role || 'user';
          const previousRoleStored = userData.previousRole;
          const roleRemovedAt = userData.roleRemovedAt;
          const roleRemovalProcessed = userData.roleRemovalProcessed;
          const isSetupComplete = userData.isSetupComplete;
          
          // Se l'utente ha un ruolo privilegiato attivo, non mostrare il dialog
          if (PRIVILEGED_ROLES.includes(currentRole)) {
            return;
          }
          
          // Se la rimozione è già stata processata, non mostrare il dialog
          // ma reindirizza l'utente alla pagina corretta
          if (roleRemovalProcessed && currentRole === 'user') {
            // Pulisci il flag dopo averlo letto (one-time)
            await updateDoc(doc(db, 'users', userId), {
              roleRemovalProcessed: false,
              previousRole: null,
              roleRemovedAt: null,
            });
            
            // Reindirizza alla pagina utente appropriata
            if (isSetupComplete) {
              navigate('/app');
            } else {
              navigate('/setup/user');
            }
            return;
          }
          
          // Se l'utente aveva un ruolo privilegiato che è stato rimosso E ora è 'user'
          // E la rimozione NON è stata processata (cambio in tempo reale)
          if (previousRoleStored && PRIVILEGED_ROLES.includes(previousRoleStored) && currentRole === 'user' && !roleRemovalProcessed) {
            const removedTime = roleRemovedAt?.toDate?.() || (roleRemovedAt ? new Date(roleRemovedAt) : null);
            
            if (removedTime) {
              const hoursSinceRemoval = (Date.now() - removedTime.getTime()) / (1000 * 60 * 60);
              
              // Mostra dialog solo se la rimozione è molto recente (ultimi 5 minuti)
              // per catturare i cambi in tempo reale
              if (hoursSinceRemoval < 0.1 && isMounted) {
                setPreviousRole(previousRoleStored);
                setNewRole(currentRole);
                setShowRoleRemovedDialog(true);
                return;
              }
            }
          }
          
          // Controlla accesso pagine
          const currentPath = location.pathname;
          for (const [path, allowedRoles] of Object.entries(ROLE_PAGES)) {
            if (currentPath.startsWith(path) && !allowedRoles.includes(currentRole)) {
              // Utente su pagina non autorizzata, reindirizza
              if (isMounted) {
                if (isSetupComplete) {
                  navigate('/app');
                } else {
                  navigate('/setup/user');
                }
              }
              return;
            }
          }
        }
      } catch (error) {
        console.error('Error checking role on load:', error);
      }
    };

    const initListener = async () => {
      try {
        // Import dinamici per evitare errori se Firebase non è inizializzato
        const { getAuth, onAuthStateChanged } = await import('firebase/auth');
        const { getFirestore, doc, getDoc, updateDoc } = await import('firebase/firestore');
        const { getApp } = await import('firebase/app');
        
        let app;
        try {
          app = getApp();
        } catch {
          // Firebase non ancora inizializzato, aspetta
          console.log('Firebase not initialized yet, waiting...');
          return;
        }
        
        const auth = getAuth(app);

        unsubscribeAuth = onAuthStateChanged(auth, async (user: any) => {
          if (user && isMounted) {
            await checkRoleOnLoad(user.uid, getFirestore, doc, getDoc, updateDoc);
            
            startRoleChangeListener(user.uid, {
              onRoleRemoved: (prevRole, newR) => {
                if (isMounted) {
                  setPreviousRole(prevRole);
                  setNewRole(newR);
                  setShowRoleRemovedDialog(true);
                }
              },
            });
          } else {
            stopRoleChangeListener();
          }
        });
      } catch (error) {
        console.error('Error initializing role change watcher:', error);
      }
    };

    // Ritarda l'inizializzazione per dare tempo a Firebase
    const timeout = setTimeout(initListener, 500);

    return () => {
      isMounted = false;
      clearTimeout(timeout);
      if (unsubscribeAuth) {
        unsubscribeAuth();
      }
      stopRoleChangeListener();
    };
  }, [location.pathname, navigate]);

  const handleDialogClose = () => {
    setShowRoleRemovedDialog(false);
    setPreviousRole('');
    setNewRole('');
  };

  return (
    <>
      {children}
      <RoleRemovedDialog
        isOpen={showRoleRemovedDialog}
        previousRole={previousRole}
        newRole={newRole}
        onClose={handleDialogClose}
      />
    </>
  );
}
