import React from 'react';
import { ScrollView, View, Text, Image, TouchableOpacity, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Type definitions
interface NewPhonesData {
  total: number;
  topBrand: string;
  lowStock: number;
}

interface OldPhonesData {
  total: number;
  avgCondition: string;
}

interface SalesData {
  total: number;
  revenue: number;
  topStore: string;
}

interface CustomersData {
  total: number;
  activeLeads: number;
}

interface PurchasesData {
  total: number;
  recentSupplier: string;
}

interface DashboardData {
  newPhones: NewPhonesData;
  oldPhones: OldPhonesData;
  sales: SalesData;
  customers: CustomersData;
  purchases: PurchasesData;
}

interface StatCardProps {
  title: string;
  icon: string;
  children: React.ReactNode;
  bgColor?: string;
  borderColor?: string;
}

interface StatItemProps {
  label: string;
  value: string | number;
  isHighlight?: boolean;
  color?: string;
}

const EmployeeHome: React.FC = () => {
  // Original data structure maintained
  const dashboardData: DashboardData = {
    newPhones: {
      total: 120,
      topBrand: 'Samsung',
      lowStock: 8,
    },
    oldPhones: {
      total: 45,
      avgCondition: 'Good',
    },
    sales: {
      total: 320,
      revenue: 52450.75,
      topStore: 'Downtown Branch',
    },
    customers: {
      total: 280,
      activeLeads: 15,
    },
    purchases: {
      total: 90,
      recentSupplier: 'TechDistributors Inc.',
    },
  };

  const StatCard: React.FC<StatCardProps> = ({
    title,
    icon,
    children,
    bgColor = 'bg-white dark:bg-gray-800',
    borderColor = 'border-gray-100 dark:border-gray-700',
  }) => (
    <TouchableOpacity
      className={`${bgColor} rounded-2xl p-5 border ${borderColor} shadow-lg mb-4`}
      activeOpacity={0.95}
    >
      <View className="flex-row items-center mb-3">
        <Text className="text-2xl mr-3">{icon}</Text>
        <Text className="text-xl font-bold text-gray-900 dark:text-white flex-1">{title}</Text>
      </View>
      {children}
    </TouchableOpacity>
  );

  const StatItem: React.FC<StatItemProps> = ({
    label,
    value,
    isHighlight = false,
    color = 'text-gray-600 dark:text-gray-300',
  }) => (
    <View className="flex-row justify-between items-center py-2">
      <Text className={`text-sm font-medium ${color}`}>{label}</Text>
      <Text
        className={`text-sm font-bold ${
          isHighlight ? 'text-blue-600 dark:text-blue-400' : 'text-gray-900 dark:text-white'
        }`}
      >
        {value}
      </Text>
    </View>
  );

  // Calculate total revenue for quick stats
  const totalRevenue = dashboardData.sales.revenue;
  const totalUnits = dashboardData.newPhones.total + dashboardData.oldPhones.total;
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const imgSrc = isDark ? require('@/assets/images/dark-logo.png') : require('@/assets/images/light-logo.png');

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-black">
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {/* Enhanced Header Section */}
        <View className="bg-gradient-to-br from-blue-600 to-purple-700 dark:from-blue-800 dark:to-purple-900 px-4 pt-8 pb-8 rounded-b-3xl">
          {/* Logo */}
          <View className="items-center mb-4">
            <Image source={imgSrc} className="w-56 h-36 mt-4 mb-2" resizeMode="contain" />
          </View>

          {/* Dashboard Title */}
          <View className="items-center mb-6">
            <Text className="text-3xl font-extrabold dark:text-white text-black text-center">TalkTime Dashboard</Text>
            <Text className="text-sm font-normal dark:text-white text-black text-center mt-2">
              Your store management overview
            </Text>
          </View>

          {/* Quick Overview Stats */}
          <View className="flex-row gap-6 space-x-3">
            <View className="flex-1 bg-white/10 backdrop-blur-sm rounded-xl p-3">
              <Text className=" dark:text-white text-black text-lg font-bold">{totalUnits}</Text>
              <Text className=" dark:text-white text-black text-xs">Total Phones</Text>
            </View>
            {/* <View className="flex-1 bg-white/10 backdrop-blur-sm rounded-xl p-3">
              <Text className=" dark:text-white text-black text-lg font-bold">
                ₹{(totalRevenue / 1000).toFixed(0)}K
              </Text>
              <Text className=" dark:text-white text-black text-xs">Revenue</Text>
            </View> */}
            <View className="flex-1 bg-white/10 backdrop-blur-sm rounded-xl p-3">
              <Text className=" dark:text-white text-black text-lg font-bold">{dashboardData.customers.total}</Text>
              <Text className=" dark:text-white text-black text-xs">Customers</Text>
            </View>
          </View>
        </View>

        {/* Dashboard Cards */}
        <View className="px-4 pt-6 pb-8">
          {/* Sales Card - Featured */}
          {/* <StatCard
            title="Sales Overview"
            icon="📊"
            bgColor="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20"
            borderColor="border-green-200 dark:border-green-700"
          >
            <View className="space-y-1">
              <StatItem label="Total Sales" value={dashboardData.sales.total} isHighlight />
              <StatItem label="Revenue" value={`₹${dashboardData.sales.revenue.toFixed(2)}`} isHighlight />
              <StatItem label="Top Store" value={dashboardData.sales.topStore} />
            </View>
          </StatCard> */}

          {/* New Phones Card */}
          <StatCard title="New Phones" icon="📱">
            <View className="space-y-1">
              <StatItem label="Total" value={`${dashboardData.newPhones.total} units`} isHighlight />
              <StatItem label="Top Brand" value={dashboardData.newPhones.topBrand} />
              <StatItem
                label="Low Stock"
                value={`${dashboardData.newPhones.lowStock} units`}
                color="text-red-500 dark:text-red-400"
              />
            </View>
          </StatCard>

          {/* Old Phones Card */}
          <StatCard title="Old Phones" icon="♻️">
            <View className="space-y-1">
              <StatItem label="Total" value={`${dashboardData.oldPhones.total} units`} isHighlight />
              <StatItem label="Avg. Condition" value={dashboardData.oldPhones.avgCondition} />
            </View>
          </StatCard>

          {/* Customers Card */}
          {/* <StatCard title="Customers" icon="👥">
            <View className="space-y-1">
              <StatItem label="Total" value={dashboardData.customers.total} isHighlight />
              <StatItem
                label="Active Leads"
                value={dashboardData.customers.activeLeads}
                color="text-blue-600 dark:text-blue-400"
              />
            </View>
          </StatCard> */}

          {/* Purchases Card */}
          <StatCard title="Purchases" icon="📦">
            <View className="space-y-1">
              <StatItem label="Total" value={dashboardData.purchases.total} isHighlight />
              <StatItem label="Recent Supplier" value={dashboardData.purchases.recentSupplier} />
            </View>
          </StatCard>

          {/* Summary Stats Grid */}
          <View className="flex-row mt-2">
            <View className="flex-1 bg-blue-500 rounded-xl p-4 ">
              <Text className="text-white text-xl font-bold">{dashboardData.newPhones.lowStock}</Text>
              <Text className="text-white/80 text-xs">Low Stock Items</Text>
            </View>
            <View className="flex-1 bg-orange-500 rounded-xl p-4 ml-4 mr-4">
              <Text className="text-white text-xl font-bold">{dashboardData.customers.activeLeads}</Text>
              <Text className="text-white/80 text-xs">Active Leads</Text>
            </View>
            <View className="flex-1 bg-purple-500 rounded-xl p-4">
              <Text className="text-white text-xl font-bold">{dashboardData.purchases.total}</Text>
              <Text className="text-white/80 text-xs">Total Purchases</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default EmployeeHome;
