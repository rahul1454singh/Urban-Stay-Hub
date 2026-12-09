const FOCUS_THROTTLE_MS = 2000;

const createCrossTabSync = (channelName, storageKey) => {
  const notify = (detail = {}) => {
    const payload = { ...detail, timestamp: Date.now() };
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel(channelName);
        channel.postMessage(payload);
        channel.close();
      }
    } catch {
      // Ignore BroadcastChannel errors in restricted contexts
    }

    try {
      localStorage.setItem(storageKey, String(payload.timestamp));
    } catch {
      // Ignore storage errors in privacy mode
    }
  };

  const subscribe = (onChange) => {
    let channel = null;
    let lastFocusSync = 0;

    const triggerImmediate = () => {
      lastFocusSync = Date.now();
      onChange();
    };

    const triggerThrottled = () => {
      const now = Date.now();
      if (now - lastFocusSync < FOCUS_THROTTLE_MS) return;
      lastFocusSync = now;
      onChange();
    };

    const handleStorage = (e) => {
      if (e.key === storageKey) {
        triggerImmediate();
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerThrottled();
      }
    };

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(channelName);
        channel.onmessage = triggerImmediate;
      }
    } catch {
      channel = null;
    }

    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', triggerThrottled);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      channel?.close();
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', triggerThrottled);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  };

  return { notify, subscribe };
};

const propertySync = createCrossTabSync(
  'urban-stay-hub-properties',
  'urbanStayPropertiesUpdatedAt'
);
const enquirySync = createCrossTabSync(
  'urban-stay-hub-enquiries',
  'urbanStayEnquiriesUpdatedAt'
);
const adminMessageSync = createCrossTabSync(
  'urban-stay-hub-admin-messages',
  'urbanStayAdminMessagesUpdatedAt'
);

export const notifyPropertiesChanged = propertySync.notify;
export const subscribePropertiesChanged = propertySync.subscribe;

export const notifyEnquiriesChanged = enquirySync.notify;
export const subscribeEnquiriesChanged = enquirySync.subscribe;

export const notifyAdminMessagesChanged = adminMessageSync.notify;
export const subscribeAdminMessagesChanged = adminMessageSync.subscribe;
