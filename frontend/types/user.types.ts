export interface UserForm {
  name: string;
  city: string;
  email: string;
  state: string;
  address: string;
  pinCode: string;
  isActive: boolean;
  phoneNumber: string;
  dateOfBirth: string;
  storeId: string | null;
  profilePicture: string;
  storeName?: string | null;
  role: 'ADMIN' | 'EMPLOYEE' | 'STORE_MANAGER';
  aadharNumber?: string;
  aadharImage?: string[];
  panCardNumber?: string | null;
  panCardImage?: string;
  panNumber?: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  phoneNumber: string;
  storeId?: string | null;
  storeName?: string | null;
  role: 'ADMIN' | 'EMPLOYEE' | 'STORE_MANAGER';
  address?: string;
  city?: string;
  state?: string;
  pinCode?: string;
  dateOfBirth?: string;
  isActive: boolean;
  profilePicture?: string;
  aadharNumber?: string;
  aadharImage?: string[];
  aadharCardImage?: string[];
  panCardNumber?: string | null;
  panNumber?: string;
  panCardImage?: string;
}
