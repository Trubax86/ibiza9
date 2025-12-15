export enum UserRole {
  USER = 'user',
  RIDER = 'rider',
  ZONE_MANAGER = 'zone_manager',
  SUPERUSER = 'superuser',
  RESTAURANT = 'restaurant',
  SERVICE_PROVIDER = 'service_provider',
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  phoneNumber?: string;
  role: UserRole;
  firstName?: string;
  lastName?: string;
  address?: {
    street: string;
    city: string;
    postalCode: string;
    country: string;
  };
  zoneId?: string;
  zoneName?: string;
  restaurantId?: string;
  isActive: boolean;
  isSetupComplete: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SetupStep {
  id: string;
  title: string;
  description: string;
  isRequired: boolean;
  isCompleted: boolean;
}
