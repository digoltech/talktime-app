import { View, Text } from 'react-native';

type AsyncStateProps = {
  loading: boolean;
  error?: string | null;
  empty?: boolean;
  emptyNode?: React.ReactNode;
  skeleton: React.ReactNode;
  children: React.ReactNode;
};

export function AsyncState({ children, empty = false, emptyNode, error, loading, skeleton }: AsyncStateProps) {
  if (loading) return <>{skeleton}</>;

  if (error) {
    return (
      <View className="px-4 py-8 items-center">
        <Text className="text-red-600 dark:text-red-400 text-center text-sm">{error}</Text>
      </View>
    );
  }

  if (empty && emptyNode) return <>{emptyNode}</>;

  return <>{children}</>;
}
