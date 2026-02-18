export interface StoreForm {
  name: string;
  city: string;
  state: string;
  address: string;
  pinCode: string;
  googleMapsLink?: string;
  whatsappLink?: string;
  isActive?: boolean;
}

export interface Store {
  id: string;
  name: string;
  city: string;
  state: string;
  address: string;
  pinCode: string;
  country: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
