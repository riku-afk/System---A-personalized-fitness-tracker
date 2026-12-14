import Toast from 'react-native-toast-message';

export function showSuccess(message: string, detail?: string): void {
  Toast.show({ type: 'success', text1: message, text2: detail });
}

export function showError(message: string, detail?: string): void {
  Toast.show({ type: 'error', text1: message, text2: detail, visibilityTime: 5000 });
}

export function showInfo(message: string, detail?: string): void {
  Toast.show({ type: 'info', text1: message, text2: detail });
}
