// Firebase Auth Service per Web App
// Configurazione Firebase caricata da variabili d'ambiente (.env)

import { UserRole } from '../types/auth';
import { getFirebaseApp, getFirebaseAuth, getGoogleProvider } from '../config/firebase';

// ==================== FIREBASE INITIALIZATION ====================

let auth: any = null;
let googleProvider: any = null;

export const initializeFirebase = async () => {
  try {
    // Usa la configurazione centralizzata
    getFirebaseApp();
    auth = getFirebaseAuth();
    googleProvider = getGoogleProvider();
    
    console.log('Firebase initialized successfully');
    return true;
  } catch (error) {
    console.error('Error initializing Firebase:', error);
    return false;
  }
};

// ==================== GOOGLE SIGN IN ====================

export const signInWithGoogle = async () => {
  try {
    if (!auth || !googleProvider) {
      await initializeFirebase();
    }
    
    const { signInWithPopup } = await import('firebase/auth');
    const result = await signInWithPopup(auth, googleProvider);
    
    const user = result.user;
    const token = await user.getIdToken();
    
    // Importa servizi Firestore e config SuperUser
    const { getUserFromFirestore, createUserInFirestore } = await import('./firestoreService');
    const { getAutoRole } = await import('../config/superusers');
    const { getFirestore, doc, getDoc, deleteDoc } = await import('firebase/firestore');
    
    // Verifica se utente esiste in Firestore
    let userData = await getUserFromFirestore(user.uid);
    
    if (!userData) {
      // Controlla se c'è un pending user (invito da SuperUser)
      const db = getFirestore();
      const pendingUserDoc = await getDoc(doc(db, 'pendingUsers', user.email!.toLowerCase()));
      const pendingRestaurantDoc = await getDoc(doc(db, 'pendingRestaurants', user.email!.toLowerCase()));
      
      let assignedRole: UserRole;
      let restaurantName: string | undefined;
      
      if (pendingRestaurantDoc.exists()) {
        // Ristorante invitato - crea account restaurant
        assignedRole = 'restaurant' as UserRole;
        restaurantName = pendingRestaurantDoc.data().restaurantName;
        console.log(`🏪 Ristorante invitato trovato: ${restaurantName}`, user.email);
        
        // Elimina il pending restaurant dopo averlo processato
        await deleteDoc(doc(db, 'pendingRestaurants', user.email!.toLowerCase()));
        
        // Crea anche il documento restaurant
        const { setDoc } = await import('firebase/firestore');
        const restaurantId = `rest_${user.uid}`;
        await setDoc(doc(db, 'restaurants', restaurantId), {
          name: restaurantName,
          ownerId: user.uid,
          email: user.email,
          isActive: false,
          isApproved: false,
          rating: 0,
          totalOrders: 0,
          totalReviews: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        
        console.log(`✅ Documento restaurant creato: ${restaurantId}`);
      } else if (pendingUserDoc.exists()) {
        // Utente invitato - usa il ruolo assegnato
        const pendingData = pendingUserDoc.data();
        assignedRole = pendingData.role as UserRole;
        console.log(`✉️ Utente invitato trovato con ruolo: ${assignedRole}`, user.email);
        
        // Se è un service provider, crea anche il documento nella collection pubblica
        if (assignedRole === 'service_provider') {
          const { setDoc } = await import('firebase/firestore');
          await setDoc(doc(db, 'serviceProviders', user.uid), {
            serviceName: pendingData.serviceName || '',
            serviceType: pendingData.serviceType || '',
            customServiceType: pendingData.customServiceType || '',
            serviceDescription: pendingData.serviceDescription || '',
            hourlyRate: pendingData.hourlyRate || null,
            businessAddress: pendingData.businessAddress || '',
            email: user.email!.toLowerCase(),
            firstName: pendingData.fullName?.split(' ')[0] || user.displayName?.split(' ')[0] || '',
            lastName: pendingData.fullName?.split(' ').slice(1).join(' ') || user.displayName?.split(' ').slice(1).join(' ') || '',
            phone: pendingData.phone || '',
            zoneName: pendingData.zoneName || '',
            zoneId: pendingData.zoneId || '',
            isActive: true,
            isApproved: true,
            rating: 0,
            totalJobs: 0,
            totalEarnings: 0,
            acceptsCash: pendingData.acceptsCash !== false,
            isOccasional: pendingData.isOccasional || false,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
          console.log(`✅ Documento serviceProviders creato per: ${user.uid}`);
        }
        
        // Elimina il pending user dopo averlo processato
        await deleteDoc(doc(db, 'pendingUsers', user.email!.toLowerCase()));
      } else {
        // Nuovo utente normale - determina ruolo automatico basato su email
        assignedRole = getAutoRole(user.email!) as UserRole;
        console.log(`🎯 Nuovo utente con ruolo auto: ${assignedRole}`, user.email);
      }
      
      userData = await createUserInFirestore(
        user.uid,
        user.email!,
        user.displayName || undefined,
        user.photoURL || undefined,
        assignedRole
      );
      
      // Se è un restaurant, aggiungi restaurantId al documento user
      if (assignedRole === 'restaurant') {
        const { updateDoc } = await import('firebase/firestore');
        await updateDoc(doc(db, 'users', user.uid), {
          restaurantId: `rest_${user.uid}`,
          restaurantName: restaurantName,
        });
      }
    }
    
    // Salva in localStorage
    localStorage.setItem('user', JSON.stringify(userData));
    localStorage.setItem('token', token);
    
    return {
      success: true,
      user: userData,
      requiresSetup: !userData.isSetupComplete,
    };
  } catch (error: any) {
    console.error('Google Sign-In Error:', error);
    return {
      success: false,
      error: error.message || 'Google Sign-In failed',
    };
  }
};

// ==================== EMAIL/PASSWORD SIGN UP ====================

export const signUpWithEmail = async (email: string, password: string, role: UserRole) => {
  try {
    if (!auth) {
      await initializeFirebase();
    }
    
    const { createUserWithEmailAndPassword } = await import('firebase/auth');
    const result = await createUserWithEmailAndPassword(auth, email, password);
    
    const user = result.user;
    const token = await user.getIdToken();
    
    // Crea utente in Firestore
    const { createUserInFirestore } = await import('./firestoreService');
    const userData = await createUserInFirestore(
      user.uid,
      user.email!,
      undefined,
      undefined,
      role
    );
    
    localStorage.setItem('user', JSON.stringify(userData));
    localStorage.setItem('token', token);
    
    return {
      success: true,
      user: userData,
      requiresSetup: true,
    };
  } catch (error: any) {
    console.error('Sign Up Error:', error);
    return {
      success: false,
      error: error.message || 'Sign up failed',
    };
  }
};

// ==================== EMAIL/PASSWORD SIGN IN ====================

export const signInWithEmail = async (email: string, password: string) => {
  try {
    if (!auth) {
      await initializeFirebase();
    }
    
    const { signInWithEmailAndPassword } = await import('firebase/auth');
    const result = await signInWithEmailAndPassword(auth, email, password);
    
    const user = result.user;
    const token = await user.getIdToken();
    
    // Ottieni dati utente da Firestore
    const { getUserFromFirestore } = await import('./firestoreService');
    let userData = await getUserFromFirestore(user.uid);
    
    if (!userData) {
      // Utente non ha profilo, crealo
      const { createUserInFirestore } = await import('./firestoreService');
      userData = await createUserInFirestore(
        user.uid,
        user.email!,
        user.displayName || undefined,
        user.photoURL || undefined,
        'user' as UserRole
      );
    }
    
    localStorage.setItem('user', JSON.stringify(userData));
    localStorage.setItem('token', token);
    
    return {
      success: true,
      user: userData,
      requiresSetup: !userData.isSetupComplete,
    };
  } catch (error: any) {
    console.error('Sign In Error:', error);
    return {
      success: false,
      error: error.message || 'Sign in failed',
    };
  }
};

// ==================== SIGN OUT ====================

export const signOut = async () => {
  try {
    if (!auth) {
      await initializeFirebase();
    }
    
    const { signOut: firebaseSignOut } = await import('firebase/auth');
    await firebaseSignOut(auth);
    
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    
    return { success: true };
  } catch (error: any) {
    console.error('Sign Out Error:', error);
    return {
      success: false,
      error: error.message || 'Sign out failed',
    };
  }
};

// ==================== GET CURRENT USER ====================

export const getCurrentUser = () => {
  const userStr = localStorage.getItem('user');
  if (userStr) {
    try {
      return JSON.parse(userStr);
    } catch (error) {
      return null;
    }
  }
  return null;
};

// ==================== CHECK AUTH STATE ====================

export const checkAuthState = async (callback: (user: any) => void) => {
  try {
    if (!auth) {
      await initializeFirebase();
    }
    
    const { onAuthStateChanged } = await import('firebase/auth');
    const { getFirestore, doc, getDoc } = await import('firebase/firestore');
    
    return onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // User is signed in - ottieni dati da Firestore
        try {
          const db = getFirestore();
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          
          if (userDoc.exists()) {
            const userData = userDoc.data();
            const user = {
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              ...userData,
            };
            
            const token = await firebaseUser.getIdToken();
            localStorage.setItem('user', JSON.stringify(user));
            localStorage.setItem('token', token);
            callback(user);
          } else {
            // Utente non ha ancora profilo in Firestore
            const user = {
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              role: 'user',
            };
            localStorage.setItem('user', JSON.stringify(user));
            callback(user);
          }
        } catch (error) {
          console.error('Error fetching user data:', error);
          // Fallback: usa solo dati Firebase Auth
          const user = {
            uid: firebaseUser.uid,
            email: firebaseUser.email,
          };
          callback(user);
        }
      } else {
        // User is signed out
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        callback(null);
      }
    });
  } catch (error) {
    console.error('Auth State Error:', error);
    callback(null);
  }
};

// ==================== SEND EMAIL VERIFICATION ====================

export const sendEmailVerification = async () => {
  try {
    if (!auth) {
      await initializeFirebase();
    }
    
    const { sendEmailVerification: firebaseSendEmailVerification } = await import('firebase/auth');
    
    if (auth.currentUser) {
      await firebaseSendEmailVerification(auth.currentUser);
      return { success: true };
    }
    
    return {
      success: false,
      error: 'No user logged in',
    };
  } catch (error: any) {
    console.error('Send Email Verification Error:', error);
    return {
      success: false,
      error: error.message || 'Failed to send verification email',
    };
  }
};

// ==================== RESET PASSWORD ====================

export const sendPasswordResetEmail = async (email: string) => {
  try {
    if (!auth) {
      await initializeFirebase();
    }
    
    const { sendPasswordResetEmail: firebaseSendPasswordResetEmail } = await import('firebase/auth');
    await firebaseSendPasswordResetEmail(auth, email);
    
    return { success: true };
  } catch (error: any) {
    console.error('Password Reset Error:', error);
    return {
      success: false,
      error: error.message || 'Failed to send password reset email',
    };
  }
};

// ==================== UPDATE PROFILE ====================

export const updateUserProfile = async (displayName?: string, photoURL?: string) => {
  try {
    if (!auth || !auth.currentUser) {
      return {
        success: false,
        error: 'No user logged in',
      };
    }
    
    const { updateProfile } = await import('firebase/auth');
    await updateProfile(auth.currentUser, {
      displayName,
      photoURL,
    });
    
    return { success: true };
  } catch (error: any) {
    console.error('Update Profile Error:', error);
    return {
      success: false,
      error: error.message || 'Failed to update profile',
    };
  }
};
