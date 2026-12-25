import React from 'react';
import { Modal } from 'react-native';

import { CustomerFormScreen } from '@/components/customers/CustomerFormScreen';

interface AddCustomerModalProps {
  isDark: boolean;
  visible: boolean;
  onClose: () => void;
  onCustomerAdded: (customerId: string) => void;
}

export const AddCustomerModal: React.FC<AddCustomerModalProps> = ({ onClose, onCustomerAdded, visible }) => {
  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <CustomerFormScreen
        mode="create"
        routeBase="/(tabs)/customers"
        onClose={onClose}
        onCustomerAdded={onCustomerAdded}
      />
    </Modal>
  );
};
