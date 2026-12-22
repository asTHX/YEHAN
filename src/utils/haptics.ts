export type HapticType = 'tick' | 'light' | 'medium' | 'heavy';

declare global {
  interface Window {
    AndroidBridge?: {
      haptic?: (type: HapticType) => void;
    };
  }
}

let lastTickTimestamp = 0;

const VIBRATE_PATTERNS: Record<HapticType, number | number[]> = {
  tick: 7,
  light: 14,
  medium: [18, 24, 18],
  heavy: [32, 22, 42],
};

/**
 * Trigger tactile haptic feedback.
 * Prioritizes native Android WebView bridge (`window.AndroidBridge.haptic`),
 * gracefully falling back to Web Vibration API with tick throttling.
 */
export function triggerHaptic(type: HapticType): void {
  if (typeof window === 'undefined') return;

  const now = performance.now();
  if (type === 'tick') {
    if (now - lastTickTimestamp < 32) {
      return;
    }
    lastTickTimestamp = now;
  }

  try {
    if (typeof window.AndroidBridge?.haptic === 'function') {
      window.AndroidBridge.haptic(type);
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(VIBRATE_PATTERNS[type]);
    }
  } catch {
    // Ignore unsupported platform vibration restrictions
  }
}
