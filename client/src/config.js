const isBrowser = typeof window !== 'undefined';
const hostname = isBrowser ? window.location.hostname : '';
const protocol = isBrowser ? window.location.protocol : '';

const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
const isNativeApp = isBrowser && (
    protocol === 'capacitor:' ||
    protocol === 'ionic:' ||
    protocol === 'file:' ||
    Boolean(window.Capacitor?.isNativePlatform?.())
);
const isSeparateFrontendHost = hostname.endsWith('.netlify.app');

const rawBaseUrl = import.meta.env.VITE_API_URL || (
    isNativeApp || isSeparateFrontendHost
        ? 'https://ankitchaudhary.onrender.com'
        : isLocalhost
            ? 'http://localhost:5000'
            : (isBrowser ? window.location.origin : 'https://ankitchaudhary.onrender.com')
);

const API_BASE_URL = rawBaseUrl.replace(/\/$/, '');

export default API_BASE_URL;
