import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck, Check } from 'lucide-react';

const DEFAULT_TEST_KEY = '1x00000000000000000000AA';

export default function CloudflareVerify({ onVerified }) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || DEFAULT_TEST_KEY;
  const [verified, setVerified] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current !== null) return;
      try {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'light',
          callback: (token) => {
            if (!cancelled) {
              setVerified(true);
              onVerified?.(token);
            }
          },
          'expired-callback': () => {
            if (!cancelled) {
              setVerified(false);
              onVerified?.('');
            }
          },
          'error-callback': () => {
            if (!cancelled) {
              setFallbackMode(true);
            }
          },
        });
      } catch (_) {
        if (!cancelled) setFallbackMode(true);
      }
    };

    if (window.turnstile) {
      renderWidget();
      return () => { cancelled = true; };
    }

    const existing = document.querySelector('script[data-cf-turnstile]');
    if (existing) {
      existing.addEventListener('load', renderWidget);
      existing.addEventListener('error', () => !cancelled && setFallbackMode(true));
      return () => { cancelled = true; };
    }

    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.setAttribute('data-cf-turnstile', '1');
    script.onload = renderWidget;
    script.onerror = () => {
      if (!cancelled) setFallbackMode(true);
    };
    document.head.appendChild(script);

    const timer = setTimeout(() => {
      if (!cancelled && widgetIdRef.current === null && !verified) {
        setFallbackMode(true);
      }
    }, 3500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [siteKey]);

  if (fallbackMode) {
    return (
      <button
        type="button"
        className={`cf-fallback-box ${verified ? 'verified' : ''}`}
        onClick={() => {
          const next = !verified;
          setVerified(next);
          onVerified?.(next ? 'verified' : '');
        }}
      >
        <span className="cf-checkbox">
          {verified && <Check size={14} strokeWidth={3} />}
        </span>
        <span className="cf-label">
          {verified ? 'Security check verified' : 'Verify you are human'}
        </span>
        <span className="cf-brand">
          <ShieldCheck size={16} color="#f38020" />
          <small>Cloudflare</small>
        </span>
      </button>
    );
  }

  return (
    <div className="cf-turnstile-wrap">
      <div ref={containerRef} />
    </div>
  );
}
