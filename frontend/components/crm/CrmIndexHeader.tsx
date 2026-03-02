import type FontAwesome from '@expo/vector-icons/FontAwesome';
import React from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { SearchBar } from '@/components/common/SearchBar';

type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ternary'
  | 'transparent'
  | 'outline'
  | 'success'
  | 'danger'
  | 'default'
  | 'disabled';

type ActionButtonConfig = {
  title: string;
  icon: keyof typeof FontAwesome.glyphMap;
  onPress: () => void;
  disabled?: boolean;
  variant?: ButtonVariant;
};

type ActionSlot = {
  render?: React.ReactNode;
  button?: ActionButtonConfig;
};

type CrmIndexHeaderProps = {
  addAction: ActionSlot;
  importAction: ActionSlot;
  exportAction: ActionSlot;
  filterSlot?: React.ReactNode;
  isDark: boolean;
  onSearchChange: (value: string) => void;
  placeholder: string;
  search: string;
};

const renderAction = (action: ActionSlot, fallbackVariant: ButtonVariant) => {
  if (action.render) {
    return action.render;
  }

  if (!action.button) {
    return (
      <Button
        title="Unavailable"
        icon="ban"
        disabled
        variant="disabled"
        size="small"
        onPress={() => {}}
        style={{ width: '100%' }}
      />
    );
  }

  const { button } = action;
  return (
    <Button
      title={button.title}
      icon={button.icon}
      disabled={button.disabled}
      variant={button.variant ?? (button.disabled ? 'disabled' : fallbackVariant)}
      size="small"
      onPress={button.onPress}
      style={{ width: '100%' }}
    />
  );
};

export function CrmIndexHeader({
  addAction,
  importAction,
  exportAction,
  filterSlot,
  isDark,
  onSearchChange,
  placeholder,
  search,
}: CrmIndexHeaderProps) {
  return (
    <>
      <View className="mx-4 mt-4 mb-4">
        <View className="flex-row">
          <View style={{ flex: 1, marginRight: 10 }}>{renderAction(addAction, 'primary')}</View>
          <View style={{ flex: 1, marginRight: 10 }}>{renderAction(importAction, 'secondary')}</View>
          <View style={{ flex: 1 }}>{renderAction(exportAction, 'success')}</View>
        </View>
      </View>
      <SearchBar search={search} onSearchChange={onSearchChange} placeholder={placeholder} isDark={isDark} />
      {filterSlot}
    </>
  );
}
