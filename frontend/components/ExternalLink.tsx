import React from 'react';
import { Platform, Pressable, Text } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { Link, useRootNavigationState } from 'expo-router';

type Props = {
  href: string;
  children?: React.ReactNode;
  // any other styling props you pass today
};

export default function SafeLink({ href, children, ...rest }: Props) {
  const navState = useRootNavigationState();
  const routerReady = Boolean(navState?.key);
  const isExternal = /^https?:\/\//i.test(href);

  // External URLs never need the router; open directly.
  if (isExternal) {
    const open = () => {
      if (Platform.OS === 'web') {
        window.open(href, '_blank');
      } else {
        WebBrowser.openBrowserAsync(href);
      }
    };
    return (
      <Pressable onPress={open} {...rest}>
        {children ?? <Text>{href}</Text>}
      </Pressable>
    );
  }

  // Internal routes: only render <Link> if the router is mounted
  if (routerReady) {
    return (
      <Link href={href as any} {...rest}>
        {children ?? <Text>{href}</Text>}
      </Link>
    );
  }

  // Fallback while router isn’t mounted (e.g., splash/permission screens shown above the stack)
  return (
    <Pressable disabled {...rest}>
      {children ?? <Text>{href}</Text>}
    </Pressable>
  );
}
