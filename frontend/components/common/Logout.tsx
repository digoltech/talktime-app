import { useRouter } from 'expo-router';
import { View, Text, TouchableOpacity } from 'react-native';

import { useAuth } from '@/context/AuthContext';

const Logout = () => {
  const { logout } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.replace('/auth/login');
  };

  return (
    <View className="flex-1 items-center justify-center bg-white">
      <TouchableOpacity className="bg-purple-600 p-3 rounded-lg" onPress={handleLogout}>
        <Text className="text-white text-center text-lg">Logout</Text>
      </TouchableOpacity>
    </View>
  );
};

export default Logout;
