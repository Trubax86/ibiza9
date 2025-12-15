// Lista email SuperUser da variabili d'ambiente
// Questi utenti avranno automaticamente il ruolo 'superuser' al primo login
// Configura VITE_SUPERUSER_EMAILS nel file .env (separate da virgola)

const envSuperuserEmails = import.meta.env.VITE_SUPERUSER_EMAILS || '';

export const SUPERUSER_EMAILS: string[] = envSuperuserEmails
  .split(',')
  .map((email: string) => email.trim().toLowerCase())
  .filter((email: string) => email.length > 0);

// Verifica se un'email è SuperUser
export const isSuperUserEmail = (email: string): boolean => {
  return SUPERUSER_EMAILS.includes(email.toLowerCase());
};

// Lista email Zone Manager (opzionale)
export const ZONE_MANAGER_EMAILS: string[] = [
  // Aggiungi email Zone Manager qui
];

// Verifica se un'email è Zone Manager
export const isZoneManagerEmail = (email: string): boolean => {
  return ZONE_MANAGER_EMAILS.includes(email.toLowerCase());
};

// Lista email Restaurant (opzionale)
export const RESTAURANT_EMAILS: string[] = [
  // Aggiungi email Restaurant qui
];

// Verifica se un'email è Restaurant
export const isRestaurantEmail = (email: string): boolean => {
  return RESTAURANT_EMAILS.includes(email.toLowerCase());
};

// Determina il ruolo automatico basato sull'email
export const getAutoRole = (email: string): 'superuser' | 'zone_manager' | 'restaurant' | 'user' => {
  const emailLower = email.toLowerCase();
  
  if (isSuperUserEmail(emailLower)) {
    return 'superuser';
  }
  
  if (isZoneManagerEmail(emailLower)) {
    return 'zone_manager';
  }
  
  if (isRestaurantEmail(emailLower)) {
    return 'restaurant';
  }
  
  return 'user';
};
