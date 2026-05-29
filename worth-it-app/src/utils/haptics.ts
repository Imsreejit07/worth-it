import * as ExpoHaptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';

const VIBRATION_KEY = '@vibration_intensity';

let isVibrationEnabled: boolean = true;

export const initHaptics = async () => {
  try {
    const saved = await AsyncStorage.getItem(VIBRATION_KEY);
    if (saved !== null) {
      isVibrationEnabled = saved === 'true';
    }
  } catch (e) {
    console.error('Failed to load vibration setting', e);
  }
};

export const setVibrationIntensity = async (enabled: boolean) => {
  isVibrationEnabled = enabled;
  try {
    await AsyncStorage.setItem(VIBRATION_KEY, enabled.toString());
  } catch (e) {
    console.error('Failed to save vibration setting', e);
  }
};

export const getVibrationIntensity = () => isVibrationEnabled;

export const triggerHaptic = (type: 'selection' | 'impactLight' | 'impactMedium' | 'impactHeavy' | 'notificationSuccess' | 'notificationWarning' | 'notificationError') => {
  if (!isVibrationEnabled) return;

  switch (type) {
    case 'selection': return ExpoHaptics.selectionAsync();
    case 'impactLight': return ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Light);
    case 'impactMedium': return ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Medium);
    case 'impactHeavy': return ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Heavy);
    case 'notificationSuccess': return ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Success);
    case 'notificationWarning': return ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Warning);
    case 'notificationError': return ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Error);
  }
};

