"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const output = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    output[i] = rawData.charCodeAt(i);
  }
  return output;
}

const SW_PATH = "/notification-sw.js";

export function usePushSubscription() {
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window);
  }, []);

  useEffect(() => {
    if (!supported) return;
    navigator.serviceWorker
      .getRegistration(SW_PATH)
      .then(async (registration) => {
        const subscription = await registration?.pushManager.getSubscription();
        setEnabled(!!subscription);
      })
      .catch(() => setEnabled(false));
  }, [supported]);

  const enable = useCallback(async () => {
    setLoading(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast.error("Notification permission was not granted");
        return;
      }

      const registration = await navigator.serviceWorker.register(SW_PATH);
      const keyRes = await fetch("/api/notifications/vapid-public-key");
      const { publicKey } = await keyRes.json();
      if (!publicKey) {
        toast.error("Push notifications are not configured for this server");
        return;
      }

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        // The PushManager type in this TS/DOM lib version expects
        // Uint8Array<ArrayBuffer> specifically; ours is functionally
        // identical but structurally ArrayBufferLike at the type level.
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      });

      const res = await fetch("/api/notifications/push-subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!res.ok) throw new Error("Failed to save subscription");

      setEnabled(true);
      toast.success("Device notifications enabled");
    } catch (err) {
      console.error("Failed to enable push notifications:", err);
      toast.error("Could not enable device notifications");
    } finally {
      setLoading(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setLoading(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration(SW_PATH);
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await fetch("/api/notifications/push-unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        await subscription.unsubscribe();
      }
      setEnabled(false);
    } catch (err) {
      console.error("Failed to disable push notifications:", err);
      toast.error("Could not disable device notifications");
    } finally {
      setLoading(false);
    }
  }, []);

  return { supported, enabled, loading, enable, disable };
}
