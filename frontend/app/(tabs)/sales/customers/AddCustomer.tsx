import React from 'react';

import { CustomerFormScreen } from '@/components/customers/CustomerFormScreen';

interface AddCustomerProps {
  isDark?: boolean;
  visible?: boolean;
  onClose?: () => void;
  onCustomerAdded?: (customerId: string) => void;
}

const AddCustomer: React.FC<AddCustomerProps> = ({ onClose, onCustomerAdded }) => {
  return (
    <CustomerFormScreen
      mode="create"
      routeBase="/(tabs)/sales/customers"
      onClose={onClose}
      onCustomerAdded={onCustomerAdded}
    />
  );
};

export default AddCustomer;
