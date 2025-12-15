/**
 * Web Notification Service - Gestisce le notifiche browser con suono
 */

let notificationPermission: NotificationPermission = 'default';

// Richiedi permesso notifiche
export async function requestNotificationPermission(): Promise<boolean> {
  if (!('Notification' in window)) {
    console.log('Browser does not support notifications');
    return false;
  }

  if (Notification.permission === 'granted') {
    notificationPermission = 'granted';
    return true;
  }

  if (Notification.permission !== 'denied') {
    const permission = await Notification.requestPermission();
    notificationPermission = permission;
    return permission === 'granted';
  }

  return false;
}

// Controlla se le notifiche sono abilitate
export function areNotificationsEnabled(): boolean {
  return notificationPermission === 'granted' || Notification.permission === 'granted';
}

// Riproduci suono di notifica
export function playNotificationSound() {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.3);

    // Second beep
    setTimeout(() => {
      const osc2 = audioContext.createOscillator();
      const gain2 = audioContext.createGain();
      osc2.connect(gain2);
      gain2.connect(audioContext.destination);
      osc2.frequency.value = 1000;
      osc2.type = 'sine';
      gain2.gain.setValueAtTime(0.3, audioContext.currentTime);
      gain2.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
      osc2.start(audioContext.currentTime);
      osc2.stop(audioContext.currentTime + 0.2);
    }, 150);
  } catch (error) {
    console.log('Could not play notification sound:', error);
  }
}

// Mostra notifica browser
export function showBrowserNotification(
  title: string,
  body: string,
  options?: {
    icon?: string;
    tag?: string;
    onClick?: () => void;
  }
) {
  if (!areNotificationsEnabled()) {
    console.log('Notifications not enabled');
    return;
  }

  try {
    const notification = new Notification(title, {
      body,
      icon: options?.icon || '/favicon.ico',
      tag: options?.tag,
      requireInteraction: true,
    });

    if (options?.onClick) {
      notification.onclick = () => {
        window.focus();
        options.onClick?.();
        notification.close();
      };
    }

    // Auto close after 10 seconds
    setTimeout(() => notification.close(), 10000);

    // Play sound
    playNotificationSound();
  } catch (error) {
    console.error('Error showing notification:', error);
  }
}

// Notifica per nuova richiesta lavoro
export function notifyNewWorkRequest(type: 'rider' | 'zone_manager' | 'restaurant' | 'service_provider', name: string) {
  let title = '📋 Nuova Richiesta';
  if (type === 'rider') {
    title = '🚴 Nuova Richiesta Rider';
  } else if (type === 'zone_manager') {
    title = '👔 Nuova Richiesta Responsabile';
  } else if (type === 'restaurant') {
    title = '🍽️ Nuova Richiesta Attività';
  } else if (type === 'service_provider') {
    title = '🔧 Nuova Richiesta Lavoratore Autonomo';
  }
  showBrowserNotification(title, `${name} ha inviato una richiesta di lavoro`, {
    tag: 'work-request',
    onClick: () => {
      window.location.href = '/work-requests';
    }
  });
}

// Notifica per nuovo ordine zona
export function notifyNewZoneOrder(restaurantName: string, total: number) {
  showBrowserNotification(
    '🍽️ Nuovo Ordine nella Zona',
    `${restaurantName} - €${total.toFixed(2)}`,
    {
      tag: 'zone-order',
      onClick: () => {
        window.location.href = '/zone-manager?tab=orders';
      }
    }
  );
}
