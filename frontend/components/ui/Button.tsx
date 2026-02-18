import { LinearGradient } from 'expo-linear-gradient';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { TouchableOpacity, Text, StyleProp, TextStyle, ViewStyle, ColorValue, ActivityIndicator } from 'react-native';

type GradientButtonProps = {
  title: string;
  icon?: keyof typeof FontAwesome.glyphMap;
  iconSize?: number;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  variant?:
    | 'primary'
    | 'secondary'
    | 'ternary'
    | 'transparent'
    | 'outline'
    | 'success'
    | 'danger'
    | 'default'
    | 'disabled';
  size?: 'extra-small' | 'small' | 'medium' | 'large';
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

const Button = ({
  accessibilityHint,
  accessibilityLabel,
  disabled = false,
  icon,
  iconSize,
  loading = false,
  onPress,
  size = 'medium',
  style = {},
  textStyle = {},
  title,
  variant = 'primary',
}: GradientButtonProps) => {
  const getGradientColors = (): readonly [ColorValue, ColorValue] => {
    switch (variant) {
      case 'primary':
        return ['#7c3aed', '#6366f1'];
      case 'secondary':
        return ['#6366f1', '#4f46e5'];
      case 'ternary':
        return ['#f59e0b', '#d97706'];
      case 'transparent':
        return ['transparent', 'transparent'];
      case 'outline':
        return ['#e5e7eb', '#d1d5db'];
      case 'success':
        return ['#10b981', '#059669'];
      case 'danger':
        return ['#ef4444', '#dc2626'];
      case 'disabled':
        return ['#9ca3af', '#6b7280'];
      default:
        return ['#8b5cf6', '#7c3aed'];
    }
  };

  const getSizeStyles = () => {
    switch (size) {
      case 'extra-small':
        return { fontSize: 12, iconSize: 14, paddingHorizontal: 16, paddingVertical: 10 };
      case 'small':
        return { fontSize: 14, iconSize: 20, paddingHorizontal: 20, paddingVertical: 12 };
      case 'medium':
        return { fontSize: 18, iconSize: 22, paddingHorizontal: 24, paddingVertical: 16 };
      case 'large':
        return { fontSize: 20, iconSize: 24, paddingHorizontal: 32, paddingVertical: 20 };
      default:
        return { fontSize: 18, iconSize: 20, paddingHorizontal: 24, paddingVertical: 16 };
    }
  };

  const sizeStyles = getSizeStyles();
  const gradientColors = getGradientColors();

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading }}
      activeOpacity={0.8}
      style={[
        {
          borderRadius: 12,
          elevation: disabled || loading ? 2 : 6,
          opacity: disabled || loading ? 0.6 : 1,
          shadowColor: gradientColors[0],
          shadowOffset: { height: 4, width: 0 },
          shadowOpacity: disabled || loading ? 0.1 : 0.3,
          shadowRadius: 8,
        },
        style,
      ]}
    >
      <LinearGradient
        colors={disabled || loading ? (['#9ca3af', '#6b7280'] as const) : gradientColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          alignItems: 'center',
          borderRadius: 12,
          flexDirection: 'row',
          justifyContent: 'center',
          paddingHorizontal: sizeStyles.paddingHorizontal,
          paddingVertical: sizeStyles.paddingVertical,
        }}
      >
        {loading ? (
          <ActivityIndicator size="small" color="white" />
        ) : (
          <>
            {icon && <FontAwesome name={icon} size={iconSize} color="white" style={{ marginRight: 8 }} />}
            <Text
              style={[
                {
                  color: 'white',
                  fontSize: sizeStyles.fontSize,
                  fontWeight: '700',
                },
                textStyle,
              ]}
              accessibilityLabel={accessibilityLabel}
              accessibilityHint={accessibilityHint}
            >
              {title}
            </Text>
          </>
        )}
      </LinearGradient>
    </TouchableOpacity>
  );
};

export { Button };
