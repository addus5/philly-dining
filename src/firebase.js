import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported, logEvent } from 'firebase/analytics';

export const firebaseConfig = {
  apiKey: 'AIzaSyBou0rqdBJd0wUQi9Thhu4xj2Vp-vuUa-o',
  authDomain: 'philly-dining.firebaseapp.com',
  projectId: 'philly-dining',
  storageBucket: 'philly-dining.firebasestorage.app',
  messagingSenderId: '227991928997',
  appId: '1:227991928997:web:ea9e77334f9107b1cf4d4c',
  measurementId: 'G-1Q74BSGCPS'
};

export const app = initializeApp(firebaseConfig);

let analyticsInstance = null;
if (firebaseConfig.measurementId) {
  isSupported()
    .then((ok) => {
      if (ok) analyticsInstance = getAnalytics(app);
    })
    .catch(() => {});
}

export function trackEvent(name, params = {}) {
  try {
    if (analyticsInstance) logEvent(analyticsInstance, name, params);
  } catch (_) {}
}
