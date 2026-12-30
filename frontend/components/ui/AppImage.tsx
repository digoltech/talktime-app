import { useState } from 'react';
import { Image, type ImageProps, type ImageSourcePropType, View } from 'react-native';

const loadedUriCache = new Set<string>();
const failedUriCache = new Set<string>();

export interface AppImageProps extends Omit<ImageProps, 'source'> {
  uri?: string | null;
  showPlaceholder?: boolean;
  containerClassName?: string;
  fallbackSource?: ImageSourcePropType;
}

/**
 * Cached image wrapper that enables aggressive HTTP/disk caching via `cache: 'force-cache'`,
 * remembers failed URIs in memory to avoid repeat retries on list scrolls, and renders a
 * subtle placeholder while remote images decode.
 */
export function AppImage({
  containerClassName,
  fallbackSource,
  onError,
  onLoadEnd,
  showPlaceholder = true,
  style,
  uri,
  ...rest
}: AppImageProps) {
  const cleanUri = typeof uri === 'string' && uri.trim().length > 0 ? uri.trim() : undefined;
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const [loadedUri, setLoadedUri] = useState<string | null>(null);

  const isFailed = Boolean(cleanUri && (failedUri === cleanUri || failedUriCache.has(cleanUri)));
  const isLoaded = Boolean(cleanUri && (loadedUri === cleanUri || loadedUriCache.has(cleanUri)));
  const isLoading = Boolean(cleanUri && !isFailed && !isLoaded);

  const source: ImageSourcePropType | undefined =
    cleanUri && !isFailed ? { cache: 'force-cache', uri: cleanUri } : fallbackSource;

  if (!source) {
    return <View className={containerClassName} style={style} />;
  }

  return (
    <View className={containerClassName} style={[style, { overflow: 'hidden', position: 'relative' }]}>
      {showPlaceholder && isLoading && (
        <View
          pointerEvents="none"
          style={{
            backgroundColor: 'rgba(148, 163, 184, 0.16)',
            bottom: 0,
            left: 0,
            position: 'absolute',
            right: 0,
            top: 0,
          }}
        />
      )}
      <Image
        {...rest}
        onError={event => {
          if (cleanUri) {
            failedUriCache.add(cleanUri);
            setFailedUri(cleanUri);
          }
          onError?.(event);
        }}
        onLoadEnd={() => {
          if (cleanUri && !failedUriCache.has(cleanUri)) {
            loadedUriCache.add(cleanUri);
            setLoadedUri(cleanUri);
          }
          onLoadEnd?.();
        }}
        resizeMethod={rest.resizeMethod ?? 'resize'}
        source={source}
        style={{ height: '100%', width: '100%' }}
      />
    </View>
  );
}

export function clearAppImageCache() {
  loadedUriCache.clear();
  failedUriCache.clear();
}
