import { MD3LightTheme } from 'react-native-paper';

// APCC Green Brand — Material Design 3 theme
export const apccTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#1B5E20',          // Deep APCC green
    onPrimary: '#FFFFFF',
    primaryContainer: '#A5D6A7', // Light green container
    onPrimaryContainer: '#1B5E20',
    secondary: '#2E7D32',        // Medium green
    onSecondary: '#FFFFFF',
    secondaryContainer: '#C8E6C9',
    onSecondaryContainer: '#1B5E20',
    tertiary: '#F57F17',         // Amber accent (CTAs, receipts)
    onTertiary: '#FFFFFF',
    tertiaryContainer: '#FFE082',
    onTertiaryContainer: '#E65100',
    error: '#B00020',
    onError: '#FFFFFF',
    background: '#F5F5F5',
    onBackground: '#1C1B1F',
    surface: '#FFFFFF',
    onSurface: '#1C1B1F',
    surfaceVariant: '#E0E0E0',
    onSurfaceVariant: '#49454F',
    outline: '#A0A0A0',
    shadow: '#000000',
    elevation: {
      level0: 'transparent',
      level1: '#F3F3F3',
      level2: '#EEEEEE',
      level3: '#E8E8E8',
      level4: '#E6E6E6',
      level5: '#E3E3E3',
    },
  },
};
