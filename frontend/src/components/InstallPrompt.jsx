import React, { useEffect, useState } from 'react';
import { Download, X, Share } from 'lucide-react';

// "Install app" bottom popup for mobile visitors.
// Android/Chrome: uses the real beforeinstallprompt event.
// iPhone/Safari: shows Add-to-Home-Screen instructions (Apple has no prompt API).
// Dismissal is remembered for 7 days; never shows when already installed.
const DISMISS_KEY = 'px-install-dismissed-at';
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}
function isIOS() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}
function recentlyDismissed() {
  const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
  return at && Date.now() - at < SEVEN_DAYS;
}

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isStandalone() || recentlyDismissed()) return;
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    // iOS Safari never fires beforeinstallprompt — show instructions instead.
    let timer;
    if (isIOS()) timer = setTimeout(() => setVisible(true), 2500);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setVisible(false);
  };

  const install = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (outcome === 'accepted') setVisible(false);
    else dismiss();
  };

  return (
    <div style={{
      position: 'fixed', left: '12px', right: '12px', bottom: '12px', zIndex: 2000,
      background: '#ffffff', border: '1px solid #fed7aa', borderRadius: '16px',
      boxShadow: '0 18px 45px -10px rgba(234,88,12,0.35)', padding: '14px 16px',
      display: 'flex', alignItems: 'center', gap: '12px', maxWidth: '520px', margin: '0 auto'
    }} role="dialog" aria-label="Install PadhaiXpress app">
      <span style={{
        width: '44px', height: '44px', flex: 'none', borderRadius: '12px',
        background: 'linear-gradient(135deg,#f97316,#ea580c)', color: '#fff',
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900
      }}>PX</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.95rem' }}>Install the PadhaiXpress App</div>
        <div style={{ color: '#64748b', fontSize: '0.82rem', lineHeight: 1.4 }}>
          {deferredPrompt
            ? 'Opens in one tap from your home screen — no need to open the website every time.'
            : <>In Safari, tap <Share size={13} style={{ verticalAlign: '-2px' }} /> Share, then choose <b>Add to Home Screen</b> .</>}
        </div>
      </div>
      {deferredPrompt && (
        <button type="button" onClick={install} style={{
          flex: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px',
          background: 'linear-gradient(135deg,#f97316,#ea580c)', color: '#fff', border: 'none',
          borderRadius: '9999px', padding: '10px 18px', fontWeight: 800, fontSize: '0.88rem', cursor: 'pointer'
        }}>
          <Download size={16} /> Install
        </button>
      )}
      <button type="button" onClick={dismiss} aria-label="Close" style={{
        flex: 'none', background: 'transparent', border: 'none', color: '#94a3b8',
        cursor: 'pointer', padding: '6px'
      }}>
        <X size={18} />
      </button>
    </div>
  );
}
