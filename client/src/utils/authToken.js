// Shared JWT token storage & Authorization header helper

export const isValidJwtFormat = (token) => {
    return typeof token === 'string' && token.split('.').length === 3 && token.length > 20;
};

export const getStoredAuthToken = () => {
    if (typeof window === 'undefined') return null;
    try {
        if (window.AndroidAuthBridge && typeof window.AndroidAuthBridge.getSavedToken === 'function') {
            const nativeToken = window.AndroidAuthBridge.getSavedToken();
            if (isValidJwtFormat(nativeToken)) return nativeToken;
        }
    } catch {}
    try {
        const sessionToken = sessionStorage.getItem('auth_token');
        if (isValidJwtFormat(sessionToken)) return sessionToken;
    } catch {}
    try {
        const localToken = localStorage.getItem('auth_token');
        if (isValidJwtFormat(localToken)) return localToken;
    } catch {}
    return null;
};

export const getAuthHeaders = (extraHeaders = {}) => {
    const token = getStoredAuthToken();
    return {
        ...extraHeaders,
        ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
};
