import { Stack } from 'expo-router';

export default function PosStackLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="client-select" />
      <Stack.Screen name="checkout" />
      <Stack.Screen name="receipt" />
    </Stack>
  );
}
