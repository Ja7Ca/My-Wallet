import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';

import HomeScreen from '../screens/HomeScreen';
import TransactionScreen from '../screens/TransactionScreen';
import AddTransactionScreen from '../screens/AddTransactionScreen';
import SummaryScreen from '../screens/SummaryScreen';
import DebtScreen from '../screens/DebtScreen';
import AddDebtScreen from '../screens/AddDebtScreen';
import OnboardingScreen from '../screens/OnboardingScreen';
import TutorialScreen from '../screens/TutorialScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import BudgetScreen from '../screens/BudgetScreen';
import AddBudgetScreen from '../screens/AddBudgetScreen';
import SetPinScreen from '../screens/SetPinScreen';
import RecurringScreen from '../screens/RecurringScreen';
import GoalScreen from '../screens/GoalScreen';
import AddGoalScreen from '../screens/AddGoalScreen';
import CategoryScreen from '../screens/CategoryScreen';
import AddCategoryScreen from '../screens/AddCategoryScreen';
import AccountScreen from '../screens/AccountScreen';
import AddAccountScreen from '../screens/AddAccountScreen';
import AddTransferScreen from '../screens/AddTransferScreen';

export type RootStackParamList = {
  Onboarding: undefined;
  Tutorial: { replay?: boolean } | undefined;
  MainTabs: undefined;
  AddTransaction: { transaction?: any } | undefined;
  AddDebt: { debt?: any } | undefined;
  EditProfile: undefined;
  Budget: undefined;
  AddBudget: { budget?: any } | undefined;
  SetPin: undefined;
  Recurring: undefined;
  Goal: undefined;
  AddGoal: { goal?: any } | undefined;
  Category: undefined;
  AddCategory: { category?: any } | undefined;
  Account: undefined;
  AddAccount: { account?: any } | undefined;
  AddTransfer: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Transactions: undefined;
  Summary: undefined;
  Debts: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function MainTabs() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: true,
        tabBarStyle: [styles.tabBar, { bottom: insets.bottom + 12 }],
        tabBarItemStyle: styles.tabItem,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: COLORS.textLight,
        tabBarLabelStyle: styles.tabLabel,
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'home';
          if (route.name === 'Home') iconName = focused ? 'home' : 'home-outline';
          else if (route.name === 'Transactions') iconName = focused ? 'swap-vertical' : 'swap-vertical-outline';
          else if (route.name === 'Summary') iconName = focused ? 'bar-chart' : 'bar-chart-outline';
          else if (route.name === 'Debts') iconName = focused ? 'people' : 'people-outline';
          return (
            <View style={[styles.iconContainer, focused && styles.iconActive]}>
              <Ionicons name={iconName} size={22} color={color} />
            </View>
          );
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="Transactions" component={TransactionScreen} options={{ title: 'Transaksi' }} />
      <Tab.Screen name="Summary" component={SummaryScreen} options={{ title: 'Ringkasan' }} />
      <Tab.Screen name="Debts" component={DebtScreen} options={{ title: 'Utang' }} />
    </Tab.Navigator>
  );
}

export default function AppNavigator({ initialRoute }: { initialRoute: 'Onboarding' | 'MainTabs' }) {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName={initialRoute}>
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      <Stack.Screen name="Tutorial" component={TutorialScreen} />
      <Stack.Screen name="MainTabs" component={MainTabs} />
      <Stack.Screen
        name="AddTransaction"
        component={AddTransactionScreen}
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen
        name="AddDebt"
        component={AddDebtScreen}
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen
        name="EditProfile"
        component={EditProfileScreen}
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen name="Budget" component={BudgetScreen} />
      <Stack.Screen
        name="AddBudget"
        component={AddBudgetScreen}
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen
        name="SetPin"
        component={SetPinScreen}
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen name="Recurring" component={RecurringScreen} />
      <Stack.Screen name="Goal" component={GoalScreen} />
      <Stack.Screen
        name="AddGoal"
        component={AddGoalScreen}
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen
        name="Category"
        component={CategoryScreen}
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen
        name="AddCategory"
        component={AddCategoryScreen}
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen name="Account" component={AccountScreen} options={{ presentation: 'modal' }} />
      <Stack.Screen
        name="AddAccount"
        component={AddAccountScreen}
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen
        name="AddTransfer"
        component={AddTransferScreen}
        options={{ presentation: 'modal' }}
      />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    left: 20,
    right: 20,
    backgroundColor: COLORS.white,
    borderTopWidth: 0,
    borderRadius: 32,
    elevation: 20,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    height: 68,
    paddingBottom: 8,
    paddingTop: 8,
  },
  tabItem: {
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  iconContainer: {
    padding: 4,
    borderRadius: 10,
  },
  iconActive: {
    backgroundColor: `${COLORS.primary}18`,  // fallback; tab uses dynamic tintColor
  },
});
