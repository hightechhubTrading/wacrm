export function desktopAlertKey(accountId: string, userId: string) {
  return `crm-desktop-alerts:${accountId}:${userId}`;
}

export function desktopAlertsEnabled(key: string) {
  try {
    return (
      window.isSecureContext &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      // On by default once the browser allows it; the settings toggle stores 'off'.
      localStorage.getItem(key) !== 'off'
    );
  } catch {
    return false;
  }
}
