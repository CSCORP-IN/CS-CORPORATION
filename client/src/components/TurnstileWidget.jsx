import React, { useEffect, useRef, useState } from 'react';
import API_BASE_URL from '../config';

let cachedConfigPromise = null;
let turnstileScriptPromise = null;

export const fetchSecurityConfig = () => {
    if (!cachedConfigPromise) {
        cachedConfigPromise = fetch(`${API_BASE_URL}/api/security/config`)
            .then((r) => (r.ok ? r.json() : { turnstileEnabled: false, turnstileSiteKey: '' }))
            .catch(() => ({
                turnstileEnabled: Boolean(import.meta.env?.VITE_TURNSTILE_SITE_KEY),
                turnstileSiteKey: import.meta.env?.VITE_TURNSTILE_SITE_KEY || ''
            }));
    }
    return cachedConfigPromise;
};

const loadTurnstileScript = () => {
    if (typeof window === 'undefined') return Promise.resolve(null);
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (!turnstileScriptPromise) {
        turnstileScriptPromise = new Promise((resolve) => {
            const existing = document.querySelector('script[data-cf-turnstile="true"]');
            if (existing) {
                existing.addEventListener('load', () => resolve(window.turnstile || null));
                existing.addEventListener('error', () => resolve(null));
                return;
            }
            const script = document.createElement('script');
            script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
            script.async = true;
            script.defer = true;
            script.dataset.cfTurnstile = 'true';
            script.onload = () => resolve(window.turnstile || null);
            script.onerror = () => resolve(null);
            document.head.appendChild(script);
        });
    }
    return turnstileScriptPromise;
};

/**
 * Invisible anti-bot honeypot field.
 * Real humans never see or interact with it; automated spam bots auto-fill it and get rejected.
 */
export const BotHoneypot = ({ value, onChange }) => (
    <div
        aria-hidden="true"
        style={{
            position: 'absolute',
            left: '-9999px',
            width: '1px',
            height: '1px',
            overflow: 'hidden',
            opacity: 0,
            pointerEvents: 'none'
        }}
    >
        <label htmlFor="website_url_hp">Website</label>
        <input
            id="website_url_hp"
            type="text"
            name="website_url"
            tabIndex={-1}
            autoComplete="off"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
        />
    </div>
);

/**
 * Cloudflare Turnstile widget that automatically activates as soon as
 * TURNSTILE_SITE_KEY + TURNSTILE_SECRET_KEY are configured on the backend.
 * Renders nothing when Turnstile is not yet enabled so existing forms stay unaffected.
 */
const TurnstileWidget = ({ onVerify, onEnabledChange, resetKey = 0, theme = 'auto', size = 'flexible' }) => {
    const containerRef = useRef(null);
    const widgetIdRef = useRef(null);
    const onVerifyRef = useRef(onVerify);
    const [siteKey, setSiteKey] = useState('');

    useEffect(() => {
        onVerifyRef.current = onVerify;
    }, [onVerify]);

    useEffect(() => {
        let mounted = true;
        fetchSecurityConfig().then((cfg) => {
            if (!mounted) return;
            const enabled = Boolean(cfg?.turnstileEnabled && cfg?.turnstileSiteKey);
            setSiteKey(enabled ? cfg.turnstileSiteKey : '');
            if (typeof onEnabledChange === 'function') {
                onEnabledChange(enabled);
            }
        });
        return () => { mounted = false; };
    }, [onEnabledChange]);

    useEffect(() => {
        if (!siteKey || !containerRef.current) return;
        let cancelled = false;

        loadTurnstileScript().then((turnstile) => {
            if (cancelled || !turnstile || !containerRef.current) return;
            if (widgetIdRef.current !== null) {
                try { turnstile.remove(widgetIdRef.current); } catch {}
                widgetIdRef.current = null;
            }
            try {
                widgetIdRef.current = turnstile.render(containerRef.current, {
                    sitekey: siteKey,
                    theme,
                    size,
                    callback: (token) => onVerifyRef.current?.(token || ''),
                    'expired-callback': () => onVerifyRef.current?.(''),
                    'error-callback': () => onVerifyRef.current?.('')
                });
            } catch (e) {
                console.error('Turnstile render error:', e);
            }
        });

        return () => {
            cancelled = true;
            if (widgetIdRef.current !== null && window.turnstile) {
                try { window.turnstile.remove(widgetIdRef.current); } catch {}
                widgetIdRef.current = null;
            }
        };
    }, [siteKey, theme, size]);

    useEffect(() => {
        if (resetKey > 0 && widgetIdRef.current !== null && window.turnstile) {
            try {
                window.turnstile.reset(widgetIdRef.current);
                onVerifyRef.current?.('');
            } catch {}
        }
    }, [resetKey]);

    if (!siteKey) return null;

    return (
        <div style={{ margin: '10px 0', display: 'flex', justifyContent: 'center', width: '100%' }}>
            <div ref={containerRef} style={{ width: '100%' }} />
        </div>
    );
};

export default TurnstileWidget;
