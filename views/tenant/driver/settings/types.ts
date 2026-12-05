export type DriverSettingsTab =
  | 'profile'
  | 'vehicle'
  | 'bank-accounts'
  | 'availability'
  | 'language'
  | 'appearance'
  | 'notifications'
  | 'security';

export interface ProfileState {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  avatar: string | null | '';
  emergencyContact: string;
  emergencyPhone: string;
}

export interface VehicleState {
  type: string;
  make: string;
  model: string;
  year: string;
  color: string;
  plate: string;
  fuelType: string;
  insurancePolicy: string;
  insuranceExpiry: string;
}

export interface AvailabilityState {
  autoAccept: boolean;
  voiceNavigation: boolean;
  shareOfflineLocation: boolean;
  maxDistance: number;
  workingHoursStart: string;
  workingHoursEnd: string;
  preferredZones: string;
}

export interface NotificationsState {
  newJob: boolean;
  earnings: boolean;
  customerMessages: boolean;
  promotions: boolean;
  systemUpdates: boolean;
  channelPush: boolean;
  channelEmail: boolean;
  channelSms: boolean;
}

export interface SecurityState {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  twoFactor: boolean;
  biometric: boolean;
}
