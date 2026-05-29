export interface ScoreConfig {
  label: string;
  color: string;
  icon: any;
}

export function getScoreConfig(score: number): ScoreConfig {
  if (score >= 90) {
    return { label: 'STEAL', color: '#006400', icon: 'sparkles-outline' };
  } else if (score >= 75) {
    return { label: 'SMART BUY', color: '#00FF00', icon: 'happy-outline' };
  } else if (score >= 55) {
    return { label: 'FAIR DEAL', color: '#FFD700', icon: 'remove-circle-outline' };
  } else if (score >= 35) {
    return { label: 'OVERPAID', color: '#FF9500', icon: 'sad-outline' };
  } else if (score >= 20) {
    return { label: 'IMPULSE BUY', color: '#FF3B30', icon: 'flame-outline' };
  } else {
    return { label: 'REGRET RISK', color: '#FF3B30', icon: 'skull-outline' }; // Used as border color for #1A1A1A background
  }
}
