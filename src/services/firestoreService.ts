// Firestore Service per gestione dati utenti
import { UserRole, UserProfile } from '../types/auth';

let db: any = null;

const initializeFirestore = async () => {
  if (db) return db;

  try {
    const { getFirestore } = await import('firebase/firestore');
    const { initializeFirebase } = await import('./firebaseAuth');
    
    await initializeFirebase();
    db = getFirestore();
    
    return db;
  } catch (error) {
    console.error('Error initializing Firestore:', error);
    throw error;
  }
};

// ==================== GET USER ====================

export const getUserFromFirestore = async (uid: string): Promise<UserProfile | null> => {
  try {
    const firestore = await initializeFirestore();
    const { doc, getDoc } = await import('firebase/firestore');
    
    const userDoc = await getDoc(doc(firestore, 'users', uid));
    
    if (userDoc.exists()) {
      return userDoc.data() as UserProfile;
    }
    
    return null;
  } catch (error) {
    console.error('Error getting user from Firestore:', error);
    return null;
  }
};

// ==================== CREATE USER ====================

export const createUserInFirestore = async (
  uid: string,
  email: string,
  displayName?: string,
  photoURL?: string,
  role: UserRole = UserRole.USER
): Promise<UserProfile> => {
  try {
    const firestore = await initializeFirestore();
    const { doc, setDoc } = await import('firebase/firestore');
    
    const userData: UserProfile = {
      uid,
      email,
      displayName: displayName || '',
      photoURL: photoURL || '',
      role,
      isActive: true,
      isSetupComplete: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    await setDoc(doc(firestore, 'users', uid), userData);
    
    return userData;
  } catch (error) {
    console.error('Error creating user in Firestore:', error);
    throw error;
  }
};

// ==================== UPDATE USER ====================

export const updateUserInFirestore = async (
  uid: string,
  data: Partial<UserProfile>
): Promise<void> => {
  try {
    const firestore = await initializeFirestore();
    const { doc, updateDoc } = await import('firebase/firestore');
    
    await updateDoc(doc(firestore, 'users', uid), {
      ...data,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error updating user in Firestore:', error);
    throw error;
  }
};

// ==================== COMPLETE SETUP ====================

export const completeUserSetup = async (
  uid: string,
  setupData: any
): Promise<void> => {
  try {
    const firestore = await initializeFirestore();
    const { doc, updateDoc } = await import('firebase/firestore');
    
    await updateDoc(doc(firestore, 'users', uid), {
      ...setupData,
      isSetupComplete: true,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error completing setup:', error);
    throw error;
  }
};

// ==================== CHECK USER EXISTS ====================

export const checkUserExists = async (email: string): Promise<boolean> => {
  try {
    const firestore = await initializeFirestore();
    const { collection, query, where, getDocs } = await import('firebase/firestore');
    
    const q = query(
      collection(firestore, 'users'),
      where('email', '==', email)
    );
    
    const querySnapshot = await getDocs(q);
    return !querySnapshot.empty;
  } catch (error) {
    console.error('Error checking user exists:', error);
    return false;
  }
};

// ==================== GET USER BY EMAIL ====================

export const getUserByEmail = async (email: string): Promise<UserProfile | null> => {
  try {
    const firestore = await initializeFirestore();
    const { collection, query, where, getDocs } = await import('firebase/firestore');
    
    const q = query(
      collection(firestore, 'users'),
      where('email', '==', email)
    );
    
    const querySnapshot = await getDocs(q);
    
    if (!querySnapshot.empty) {
      return querySnapshot.docs[0].data() as UserProfile;
    }
    
    return null;
  } catch (error) {
    console.error('Error getting user by email:', error);
    return null;
  }
};

// ==================== GET USERS BY ROLE ====================

export const getUsersByRole = async (role: UserRole): Promise<UserProfile[]> => {
  try {
    const firestore = await initializeFirestore();
    const { collection, query, where, getDocs } = await import('firebase/firestore');
    
    const q = query(
      collection(firestore, 'users'),
      where('role', '==', role)
    );
    
    const querySnapshot = await getDocs(q);
    
    return querySnapshot.docs.map(doc => doc.data() as UserProfile);
  } catch (error) {
    console.error('Error getting users by role:', error);
    return [];
  }
};

// ==================== ACTIVATE/DEACTIVATE USER ====================

export const toggleUserActive = async (
  uid: string,
  isActive: boolean
): Promise<void> => {
  try {
    const firestore = await initializeFirestore();
    const { doc, updateDoc } = await import('firebase/firestore');
    
    await updateDoc(doc(firestore, 'users', uid), {
      isActive,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error toggling user active:', error);
    throw error;
  }
};
