import Toast from 'react-native-toast-message';

import type { ErrorContext } from '@/lib/errors/appError';
import { mapApiError } from '@/lib/errors/mapApiError';

export const notifySuccess = (title: string, message?: string) => {
  Toast.show({ type: 'success', text1: title, text2: message, visibilityTime: 2000 });
};

export const notifyInfo = (title: string, message?: string) => {
  Toast.show({ type: 'info', text1: title, text2: message, visibilityTime: 2000 });
};

export const notifyError = (
  errorOrMessage: unknown,
  options?: { title?: string; context?: ErrorContext; fallbackMessage?: string },
) => {
  const title = options?.title || 'Error';
  const context: ErrorContext = {
    action: options?.context?.action || title,
    endpoint: options?.context?.endpoint,
  };

  if (typeof errorOrMessage === 'string') {
    Toast.show({
      type: 'error',
      text1: title,
      text2: errorOrMessage || options?.fallbackMessage || 'Something went wrong. Please try again.',
      visibilityTime: 3000,
    });
    return;
  }

  const appError = mapApiError(errorOrMessage, context);
  Toast.show({
    type: 'error',
    text1: title,
    text2: appError.message || options?.fallbackMessage || 'Something went wrong. Please try again.',
    visibilityTime: 3000,
  });
};
