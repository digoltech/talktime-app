import { RefObject } from 'react';
import { TextInput } from 'react-native';

export interface NewPhone {
  id: number;
  brand: string;
  model: string;
  baseRam: string;
  baseColor: string;
  basePrice: number;
  createdAt: string;
  updatedAt: string;
  totalStock: number;
  baseStorage: string;
  availability: boolean;
  baseVariantStock: string;
  basePhoto: string | null;
  phoneLink: string | null;
  store: { id: number; name: string };
  addedBy: { id: number; name: string };
  discount: {
    id: number;
    discountType: string;
    discountCardType: string | null;
    discountDuration: string | null;
    companyDiscount: number;
    shopDiscount: number;
  } | null;
}

export interface Variant {
  id?: number;
  ram: string;
  color: string;
  price: string;
  stock: string;
  storage: string;
  isBase: boolean;
  isActive?: boolean;
  discountId?: string;
  stockThreshold: string;
}

export interface PhoneDiscount {
  discountType?: string;
  shopDiscount?: string;
  companyDiscount?: string;
  discountCardType?: string;
  discountDuration?: string;
}

export interface PhoneSpec {
  os?: string;
  ram: string[];
  colors: string[];
  photos: string[];
  battery?: string;
  storage: string[];
  osVersion?: string;
  processor?: string;
  resolution?: string;
  screenType?: string;
  screenSize?: string;
  rearCamera?: string;
  frontCamera?: string;
  gamingPhone: boolean;
  refreshRate?: number | null;
  shopWarrantyPeriod?: number | null;
  companyWarrantyPeriod?: number | null;
}

export interface NewPhoneFormData {
  brand: string;
  model: string;
  baseRam: string;
  storeId: string;
  baseColor: string;
  basePrice: string;
  baseStorage: string;
  variants: Variant[];
  availability: boolean;
  baseVariantStock: string;
  basePhoto: string | undefined;
  phoneLink: string | undefined;
  discountId: string | undefined;
  baseVariantId: string | undefined;
  discount: {
    discountType: string | undefined;
    discountCardType: string | undefined;
    discountDuration: string | undefined;
    companyDiscount: string | undefined;
    shopDiscount: string | undefined;
  };
  spec: {
    ram: string[];
    storage: string[];
    colors: string[];
    photos: string[];
    resolution: string | undefined;
    screenType: string | undefined;
    screenSize: string | undefined;
    refreshRate: number | null;
    os: string | undefined;
    osVersion: string | undefined;
    battery: string | undefined;
    processor: string | undefined;
    frontCamera: string | undefined;
    rearCamera: string | undefined;
    gamingPhone: boolean;
    companyWarrantyPeriod: number | null;
    shopWarrantyPeriod: number | null;
  };
}
export interface PhoneInputRefs {
  model: RefObject<TextInput>;
  baseRam: RefObject<TextInput>;
  baseColor: RefObject<TextInput>;
  basePrice: RefObject<TextInput>;
  basePhoto: RefObject<TextInput>;
  phoneLink: RefObject<TextInput>;
  baseStorage: RefObject<TextInput>;
  baseVariantStock: RefObject<TextInput>;
}

export interface PhoneDetailsSectionProps {
  isEditMode?: boolean;
  errors: Partial<Record<keyof PhoneDetailsSectionProps['formData'], string>>;
  handleInputChange: (key: keyof PhoneDetailsSectionProps['formData'], value: string | boolean) => void;
  formData: {
    brand: string;
    model: string;
    baseRam: string;
    baseStorage: string;
    baseVariantStock: string;
    baseColor: string;
    basePrice: string;
    basePhoto: string | undefined;
    phoneLink: string | undefined;
    storeId: string;
    discountId?: string;
    availability?: boolean;
    baseVariantId?: string;
  };
  inputRefs?: {
    model?: React.RefObject<TextInput> | null;
    baseRam?: React.RefObject<TextInput> | null;
    baseStorage?: React.RefObject<TextInput> | null;
    baseVariantStock?: React.RefObject<TextInput> | null;
    baseColor?: React.RefObject<TextInput> | null;
    basePrice?: React.RefObject<TextInput> | null;
    basePhoto?: React.RefObject<TextInput> | null;
    phoneLink?: React.RefObject<TextInput> | null;
    discountId?: React.RefObject<TextInput> | null;
    baseVariantId?: React.RefObject<TextInput> | null;
  };
}

export interface DiscountSectionProps {
  handleDiscountChange: (key: keyof DiscountSectionProps['discount'], value: string) => void;
  discount: {
    discountType: string | undefined;
    discountCardType: string | undefined;
    discountDuration: string | undefined;
    companyDiscount: string | undefined;
    shopDiscount: string | undefined;
  };
}

export interface VariantInputRefs {
  ram: RefObject<TextInput>;
  color: RefObject<TextInput>;
  price: RefObject<TextInput>;
  stock: RefObject<TextInput>;
  storage: RefObject<TextInput>;
  stockThreshold: RefObject<TextInput>;
}

export interface VariantsSectionProps {
  variants: Variant[];
  isEditMode?: boolean;
  editVariant?: (index: number) => void;
  removeVariant: (index: number) => void;
  setVariantModalVisible: (visible: boolean) => void;
}

export interface VariantModalProps {
  visible: boolean;
  isEditMode?: boolean;
  currentVariant: Variant;
  addOrUpdateVariant: () => void;
  editingVariantIndex: number | null;
  setVariantModalVisible: (visible: boolean) => void;
  handleVariantChange: (key: keyof Variant, value: string | boolean) => void | void;
  inputRefs?: {
    ram?: React.RefObject<TextInput>;
    storage?: React.RefObject<TextInput>;
    color?: React.RefObject<TextInput>;
    price?: React.RefObject<TextInput>;
    stock?: React.RefObject<TextInput>;
    stockThreshold?: React.RefObject<TextInput>;
    discountId?: React.RefObject<TextInput>;
  };
}

export interface SpecificationsSectionProps {
  handleSpecChange: (
    key: keyof SpecificationsSectionProps['spec'],
    value: string | number | boolean | string[],
  ) => void;
  spec: {
    ram: string[];
    storage: string[];
    colors: string[];
    photos: string[];
    resolution: string | undefined;
    screenType: string | undefined;
    screenSize: string | undefined;
    refreshRate: number | null;
    os: string | undefined;
    osVersion: string | undefined;
    battery: string | undefined;
    processor: string | undefined;
    frontCamera: string | undefined;
    rearCamera: string | undefined;
    gamingPhone: boolean;
    companyWarrantyPeriod: number | null;
    shopWarrantyPeriod: number | null;
  };
}
