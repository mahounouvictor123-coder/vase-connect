import { useState, useEffect, useCallback } from 'react';
import { UserProfile } from '../types';

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isIOSNeedsHomeScreen(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(ua);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  return isIOS && !isStandalone;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function fetchVapidPublicKey(): Promise<string> {
  const resp = await fetch('/api/push/vapid-public-key');
  if (!resp.ok) {
    throw new Error('Impossible de récupérer la clé de notification du serveur.');
  }
  const data = await resp.json();
  if (!data?.publicKey) {
    throw new Error('Clé VAPID non disponible.');
  }
  return data.publicKey;
}

export async function subscribeDeviceToWebPush(user: UserProfile): Promise<{
  deviceCount: number;
  totalSubscribedMembers: number;
}> {
  if (!isWebPushSupported()) {
    throw new Error(
      isIOSNeedsHomeScreen()
        ? "Sur iPhone/iPad, installez d'abord l'app sur l'écran d'accueil pour activer les notifications Push."
        : "Votre navigateur ne supporte pas les notifications Push PWA."
    );
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    throw new Error(
      'Autorisation refusée. Activez les notifications pour Vases Connect dans les paramètres de votre navigateur.'
    );
  }

  const registration = await navigator.serviceWorker.ready;
  const publicKey = await fetchVapidPublicKey();
  const appServerKey = urlBase64ToUint8Array(publicKey);

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    try {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey,
      });
    } catch {
      // If an old key existed, clear and re-subscribe
      const stale = await registration.pushManager.getSubscription();
      if (stale) {
        await stale.unsubscribe().catch(() => {});
      }
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey,
      });
    }
  }

  const resp = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId: user.id,
      userName: `${user.firstName} ${user.lastName}`.trim(),
      role: user.role,
      subscription: subscription.toJSON(),
    }),
  });

  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data?.error || "Impossible d'enregistrer l'abonnement Push.");
  }

  window.dispatchEvent(new CustomEvent('vases:push-status-changed'));
  return {
    deviceCount: data.deviceCount || 1,
    totalSubscribedMembers: data.totalSubscribedMembers || 1,
  };
}

export async function syncExistingSubscriptionWithUser(user: UserProfile): Promise<void> {
  if (!isWebPushSupported() || Notification.permission !== 'granted') return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return;
    await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: user.id,
        userName: `${user.firstName} ${user.lastName}`.trim(),
        role: user.role,
        subscription: subscription.toJSON(),
      }),
    });
    window.dispatchEvent(new CustomEvent('vases:push-status-changed'));
  } catch {}
}

export async function unsubscribeDeviceFromWebPush(userId?: string): Promise<void> {
  if (!isWebPushSupported()) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    const endpoint = subscription?.endpoint || '';
    if (subscription) {
      await subscription.unsubscribe().catch(() => {});
    }
    await fetch('/api/push/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint, userId }),
    });
    window.dispatchEvent(new CustomEvent('vases:push-status-changed'));
  } catch {}
}

export async function sendTestWebPush(userId: string): Promise<void> {
  const resp = await fetch('/api/push/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  });
  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data?.error || 'Impossible d’envoyer la notification de test.');
  }
}

export function useWebPushStatus(currentUser: UserProfile | null) {
  const supported = isWebPushSupported();
  const needsIOSInstall = isIOSNeedsHomeScreen();
  const [permission, setPermission] = useState<string>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [deviceCount, setDeviceCount] = useState(0);
  const [totalSubscribedMembers, setTotalSubscribedMembers] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testSent, setTestSent] = useState(false);

  const refreshStatus = useCallback(async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermission(Notification.permission);
    }

    let hasBrowserSub = false;
    if (supported) {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        hasBrowserSub = Boolean(sub);
      } catch {}
    }

    try {
      const qs = currentUser?.id ? `?userId=${encodeURIComponent(currentUser.id)}` : '';
      const resp = await fetch(`/api/push/status${qs}`);
      if (resp.ok) {
        const data = await resp.json();
        setDeviceCount(data.deviceCount || 0);
        setTotalSubscribedMembers(data.totalSubscribedMembers || 0);
        setIsSubscribed(Boolean(hasBrowserSub && data.subscribed));
        return;
      }
    } catch {}

    setIsSubscribed(hasBrowserSub);
  }, [currentUser?.id, supported]);

  useEffect(() => {
    refreshStatus();
    const handler = () => {
      refreshStatus();
    };
    window.addEventListener('vases:push-status-changed', handler);
    return () => {
      window.removeEventListener('vases:push-status-changed', handler);
    };
  }, [refreshStatus]);

  useEffect(() => {
    if (currentUser) {
      syncExistingSubscriptionWithUser(currentUser);
    }
  }, [currentUser?.id]);

  const enablePush = useCallback(async () => {
    if (!currentUser) {
      setError('Connectez-vous d’abord à votre profil pour activer les notifications Push.');
      return false;
    }
    setError(null);
    setIsBusy(true);
    try {
      await subscribeDeviceToWebPush(currentUser);
      await refreshStatus();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'activation.");
      await refreshStatus();
      return false;
    } finally {
      setIsBusy(false);
    }
  }, [currentUser, refreshStatus]);

  const disablePush = useCallback(async () => {
    setError(null);
    setIsBusy(true);
    try {
      await unsubscribeDeviceFromWebPush(currentUser?.id);
      await refreshStatus();
    } finally {
      setIsBusy(false);
    }
  }, [currentUser?.id, refreshStatus]);

  const sendTestPush = useCallback(async () => {
    if (!currentUser) return;
    setError(null);
    setTestSent(false);
    setIsBusy(true);
    try {
      await sendTestWebPush(currentUser.id);
      setTestSent(true);
      setTimeout(() => setTestSent(false), 4500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Échec du test Push.');
    } finally {
      setIsBusy(false);
    }
  }, [currentUser]);

  return {
    supported,
    needsIOSInstall,
    permission,
    isSubscribed,
    deviceCount,
    totalSubscribedMembers,
    isBusy,
    error,
    testSent,
    enablePush,
    disablePush,
    sendTestPush,
    refreshStatus,
  };
}
