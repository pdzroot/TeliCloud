import React, { useEffect, useRef, useState } from 'react';
import {
  Cloud, Menu, Home, Folder, Image as ImageIcon,
  Upload, Settings, Plus, Video, FileText, HardDrive,
  LogOut, ShieldCheck, KeyRound, ChevronDown, ChevronUp,
  RefreshCw, File, X, Download, Package, HelpCircle, BookOpen,
  Lock, Delete, AlertTriangle, ArrowLeft,
} from 'lucide-react';
import {
  sendTelegramCode,
  verifyTelegramCode,
  verifyTelegram2FA,
  uploadToSavedMessages,
  downloadThumbnail,
  downloadSavedMessage,
  listSavedMessages,
  refreshProfile,
  logoutTelegram,
  setSessionRevokedHandler,
  exportQrLoginToken,
  acceptQrLoginToken,
} from './telegram';
import PdfViewer from './PdfViewer';
import HelpPage from './HelpPage';
import CloudflareVerify from './CloudflareVerify';

const COUNTRIES = [
  { code: '+91', label: '🇮🇳 +91' },
  { code: '+1', label: '🇺🇸 +1' },
  { code: '+44', label: '🇬🇧 +44' },
  { code: '+971', label: '🇦🇪 +971' },
  { code: '+92', label: '🇵🇰 +92' },
  { code: '+880', label: '🇧🇩 +880' },
  { code: '+62', label: '🇮🇩 +62' },
  { code: '+7', label: '🇷🇺 +7' },
];

const FOLDERS = [
  { name: 'Photos', icon: ImageIcon, color: '#1a82f7' },
  { name: 'Videos', icon: Video, color: '#7c3aed' },
  { name: 'Documents', icon: FileText, color: '#0891b2' },
  { name: 'Backups', icon: HardDrive, color: '#059669' },
];

function formatBytes(bytes) {
  if (!bytes) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = bytes;
  let i = 0;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i += 1;
  }
  return `${val.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export default function App() {
  const fileInputRef = useRef(null);
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [customApiId, setCustomApiId] = useState('');
  const [customApiHash, setCustomApiHash] = useState('');
  const [step, setStep] = useState(1);
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('home');
  const [files, setFiles] = useState(() => {
    try {
      const cached = localStorage.getItem('telicloud_files_cache');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [uploadState, setUploadState] = useState(null);
  const [uploadBanner, setUploadBanner] = useState(null);
  const bannerTimerRef = useRef(null);
  const [autoBackup, setAutoBackup] = useState(() => localStorage.getItem('telicloud_auto_backup') === '1');
  const [cfToken, setCfToken] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const [thumbs, setThumbs] = useState({});
  const [helpModal, setHelpModal] = useState(null);
  const [showPin, setShowPin] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [showExpired, setShowExpired] = useState(false);
  const [backupFolders, setBackupFolders] = useState(() => {
    try {
      const saved = localStorage.getItem('telicloud_backup_folders');
      return saved ? JSON.parse(saved) : { Camera: true, Screenshots: false, 'WhatsApp Images': false, 'WhatsApp Video': false, Downloads: false, Instagram: false, Telegram: false };
    } catch {
      return { Camera: true, Screenshots: false, 'WhatsApp Images': false, 'WhatsApp Video': false, Downloads: false, Instagram: false, Telegram: false };
    }
  });
  const [perms, setPerms] = useState(() => {
    try {
      const saved = localStorage.getItem('telicloud_perms');
      return saved ? JSON.parse(saved) : { storage: false, photos: false, videos: false, notifications: false, background: false };
    } catch {
      return { storage: false, photos: false, videos: false, notifications: false, background: false };
    }
  });
  const [qrLinkInput, setQrLinkInput] = useState('');
  const [qrStatus, setQrStatus] = useState('');
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [qrLoading, setQrLoading] = useState(false);
  const [scanningQr, setScanningQr] = useState(false);
  const qrVideoRef = useRef(null);
  const qrStreamRef = useRef(null);

  const stopQrScanner = () => {
    if (qrStreamRef.current) {
      qrStreamRef.current.getTracks().forEach((t) => t.stop());
      qrStreamRef.current = null;
    }
    setScanningQr(false);
  };

  const startQrScanner = async () => {
    setQrStatus('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setQrStatus('Camera not supported on this browser. Paste the tg://login link below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      qrStreamRef.current = stream;
      setScanningQr(true);
      setTimeout(() => {
        if (qrVideoRef.current) {
          qrVideoRef.current.srcObject = stream;
          qrVideoRef.current.play().catch(() => {});
        }
      }, 100);
      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const scanLoop = async () => {
          if (!qrStreamRef.current || !qrVideoRef.current) return;
          try {
            const codes = await detector.detect(qrVideoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              const raw = codes[0].rawValue;
              stopQrScanner();
              setQrLinkInput(raw);
              setQrStatus('QR detected! Authorizing login...');
              await acceptQrLoginToken(raw);
              setQrStatus('Success! Device authorized.');
              return;
            }
          } catch (_) {}
          if (qrStreamRef.current) requestAnimationFrame(scanLoop);
        };
        requestAnimationFrame(scanLoop);
      } else {
        setQrStatus('Camera active. Live auto-detect requires Chrome/Android WebView.');
      }
    } catch (e) {
      setQrStatus('Camera permission denied. Please allow Camera access in browser/app settings.');
      setScanningQr(false);
    }
  };
  const grantPerm = async (key) => {
    if (key === 'notifications' && typeof Notification !== 'undefined' && Notification.requestPermission) {
      try { await Notification.requestPermission(); } catch (_) {}
    }
    setPerms((prev) => {
      const next = { ...prev, [key]: true };
      localStorage.setItem('telicloud_perms', JSON.stringify(next));
      return next;
    });
  };
  const toggleBackupFolder = (name) => {
    setBackupFolders((prev) => {
      const next = { ...prev, [name]: !prev[name] };
      localStorage.setItem('telicloud_backup_folders', JSON.stringify(next));
      return next;
    });
  };
  const [toast, setToast] = useState('');
  const toastTimerRef = useRef(null);
  const stateRef = useRef({});
  const [profile, setProfile] = useState(() => {
    try {
      const saved = localStorage.getItem('telicloud_profile');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const showToast = (msg) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2000);
  };

  stateRef.current = {
    profile,
    helpModal,
    step,
    preview,
    drawerOpen,
    showExpired,
    showPin,
    tab,
  };

  useEffect(() => {
    // Seed a guard history entry so pressing hardware Back never exits immediately
    try {
      window.history.pushState({ telicloud: 'root' }, '');
    } catch (_) {}

    const handlePopState = () => {
      const s = stateRef.current;

      // Always keep a guard state so back keeps working like a native app
      try {
        window.history.pushState({ telicloud: 'guard' }, '');
      } catch (_) {}

      if (!s.profile) {
        if (s.helpModal) {
          setHelpModal(null);
        } else if (s.step === 3) {
          setStep(2);
          setError('');
        } else if (s.step === 2) {
          setStep(1);
          setError('');
        }
        return;
      }

      if (s.helpModal) {
        setHelpModal(null);
      } else if (s.preview) {
        setPreview(null);
      } else if (s.drawerOpen) {
        setDrawerOpen(false);
      } else if (s.showExpired) {
        setShowExpired(false);
      } else if (s.showPin) {
        setShowPin(false);
      } else if (['photos', 'videos', 'documents', 'backups'].includes(s.tab)) {
        setTab('files');
      } else if (s.tab !== 'home') {
        setTab('home');
      } else {
        showToast('You are on Home');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const fullPhone = `${countryCode}${phoneNumber.replace(/\D/g, '')}`;
  const maskedPhone = fullPhone.length > 6
    ? `${fullPhone.slice(0, 3)}••••••${fullPhone.slice(-4)}`
    : fullPhone;

  const loadFilesAndProfile = async () => {
    setLoadingFiles(true);
    try {
      const list = await listSavedMessages(30);
      setFiles(list);
      try {
        localStorage.setItem('telicloud_files_cache', JSON.stringify(list));
      } catch (_) {}
      const updated = await refreshProfile();
      localStorage.setItem('telicloud_profile', JSON.stringify(updated));
      setProfile(updated);
    } catch (_) {
      // ignore if session offline
    } finally {
      setLoadingFiles(false);
    }
  };

  useEffect(() => {
    setSessionRevokedHandler(() => {
      localStorage.removeItem('telicloud_session');
      localStorage.removeItem('telicloud_profile');
      localStorage.removeItem('telicloud_phone');
      localStorage.removeItem('telicloud_pin');
      setFiles([]);
      setThumbs({});
      setShowExpired(true);
    });
    if (profile) loadFilesAndProfile();
  }, []);

  useEffect(() => {
    if ((tab !== 'gallery' && tab !== 'videos') || files.length === 0) return;
    let cancelled = false;
    const media = files.filter((f) => f.type?.startsWith('image/') || f.type?.startsWith('video/'));
    (async () => {
      for (const f of media) {
        if (cancelled || thumbs[f.id]) continue;
        const url = await downloadThumbnail(f.id);
        if (url && !cancelled) {
          setThumbs((prev) => ({ ...prev, [f.id]: url }));
        }
      }
    })();
    return () => { cancelled = true; };
  }, [tab, files]);

  const handleSendOtp = async () => {
    setError('');
    const digits = phoneNumber.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 12) {
      setError('Please enter a valid mobile number.');
      return;
    }
    if (step === 1 && !cfToken) {
      setError('Please complete the Cloudflare security check first.');
      return;
    }
    setBusy(true);
    try {
      await sendTelegramCode(fullPhone, customApiId.trim(), customApiHash.trim());
      setStep(2);
    } catch (e) {
      setError(e?.message || 'Could not send verification code.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    setError('');
    setBusy(true);
    try {
      await sendTelegramCode(fullPhone, customApiId.trim(), customApiHash.trim());
      setOtp('');
      showToast('New OTP sent to your Telegram app!');
    } catch (e) {
      setError(e?.message || 'Could not resend OTP. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    const code = otp.replace(/\D/g, '');
    if (code.length < 5) {
      setError('Please enter the 5 or 6 digit verification code sent by Telegram.');
      return;
    }
    setBusy(true);
    try {
      const res = await verifyTelegramCode(code);
      if (res.needsPassword) {
        setStep(3);
      } else {
        localStorage.setItem('telicloud_session', res.session);
        localStorage.setItem('telicloud_phone', fullPhone);
        localStorage.setItem('telicloud_profile', JSON.stringify(res.profile));
        setProfile(res.profile);
        setStep(1);
        setOtp('');
        setPassword('');
        setError('');
        loadFilesAndProfile();
      }
    } catch (e) {
      setError(e?.message || 'Invalid verification code.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify2FA = async () => {
    setError('');
    if (!password) {
      setError('Please enter your two-step verification password.');
      return;
    }
    setBusy(true);
    try {
      const res = await verifyTelegram2FA(password);
      localStorage.setItem('telicloud_session', res.session);
      localStorage.setItem('telicloud_phone', fullPhone);
      localStorage.setItem('telicloud_profile', JSON.stringify(res.profile));
      setProfile(res.profile);
      loadFilesAndProfile();
    } catch (e) {
      setError(e?.message || 'Incorrect password.');
    } finally {
      setBusy(false);
    }
  };

  const showUploadBanner = (data, autoClearMs = 0) => {
    setUploadBanner(data);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    if (autoClearMs > 0) {
      bannerTimerRef.current = setTimeout(() => setUploadBanner(null), autoClearMs);
    }
  };

  const toggleAutoBackup = async () => {
    const next = !autoBackup;
    setAutoBackup(next);
    localStorage.setItem('telicloud_auto_backup', next ? '1' : '0');
    if (next && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch (_) {}
    }
    showToast(next ? 'Auto-Backup enabled' : 'Auto-Backup turned off');
  };

  const handleFilePicked = async (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (picked.length === 0) return;

    const total = picked.length;
    let completed = 0;

    for (let i = 0; i < total; i += 1) {
      const file = picked[i];
      setUploadState({ name: file.name, pct: 0, error: '' });
      showUploadBanner({
        title: `Uploading ${i + 1} of ${total}`,
        name: file.name,
        pct: 0,
        done: false,
      });
      try {
        const uploaded = await uploadToSavedMessages(file, (pct) => {
          setUploadState({ name: file.name, pct, error: '' });
          showUploadBanner({
            title: `Uploading ${i + 1} of ${total}`,
            name: file.name,
            pct,
            done: false,
          });
        });
        completed += 1;
        setFiles((prev) => {
          const nextList = [uploaded, ...prev];
          try {
            localStorage.setItem('telicloud_files_cache', JSON.stringify(nextList));
          } catch (_) {}
          return nextList;
        });
        setUploadState({ name: file.name, pct: 100, done: true, error: '' });
      } catch (err) {
        setUploadState({
          name: file.name,
          pct: 0,
          error: err?.message || 'Upload failed. Please try again.',
        });
        showUploadBanner({
          title: 'Upload failed',
          name: file.name,
          pct: 0,
          error: true,
        }, 4000);
        return;
      }
    }

    const doneMsg = completed === 1
      ? `${picked[0].name} backed up`
      : `${completed} files backed up to Saved Messages`;

    showUploadBanner({
      title: 'Upload Complete',
      name: doneMsg,
      pct: 100,
      done: true,
    }, 3500);

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification('TeliCloud Backup Complete', { body: doneMsg, icon: '/logo.jpg' });
      } catch (_) {}
    }
  };

  const openFilePreview = async (file) => {
    setPreview({ file, url: '', loading: true, pct: 0, error: '' });
    try {
      const url = await downloadSavedMessage(
        file.id,
        file.type,
        (pct) => {
          setPreview((prev) => (prev && prev.file.id === file.id ? { ...prev, pct } : prev));
        },
        file.name
      );
      setPreview({ file, url, loading: false, pct: 100, error: '' });
    } catch (err) {
      setPreview({
        file,
        url: '',
        loading: false,
        pct: 0,
        error: err?.message || 'Unable to open file preview.',
      });
    }
  };

  const stepPhoto = (dir) => {
    if (!preview) return;
    const photos = files.filter((f) => f.type?.startsWith('image/'));
    const idx = photos.findIndex((f) => f.id === preview.file.id);
    if (idx === -1 || photos.length < 2) return;
    const nextIdx = (idx + dir + photos.length) % photos.length;
    openFilePreview(photos[nextIdx]);
  };

  const closePreview = () => {
    setPreview(null);
  };

  const savedPin = localStorage.getItem('telicloud_pin') || '';

  const handlePinSubmit = () => {
    setPinError('');
    if (pinInput.length < 6) {
      setPinError('Enter all 6 digits.');
      return;
    }
    if (!savedPin) {
      localStorage.setItem('telicloud_pin', pinInput);
      setPinInput('');
      setShowPin(false);
      return;
    }
    if (pinInput === savedPin) {
      setPinInput('');
      setShowPin(false);
    } else {
      setPinError('Incorrect PIN. Please try again.');
      setPinInput('');
    }
  };

  const handleLogout = async () => {
    await logoutTelegram();
    localStorage.removeItem('telicloud_session');
    localStorage.removeItem('telicloud_profile');
    localStorage.removeItem('telicloud_phone');
    localStorage.removeItem('telicloud_pin');
    setProfile(null);
    setFiles([]);
    setShowExpired(false);
    setShowPin(false);
    setStep(1);
    setOtp('');
    setPassword('');
    setError('');
  };

  if (!profile) {
    return (
      <div className="login-shell">
        <div className="brand-hero">
          <img
            src="/logo.jpg"
            alt="TeliCloud"
            className="brand-logo"
            style={{ objectFit: 'cover', display: 'block', padding: 0 }}
          />
          <h1>Teli<span>Cloud</span></h1>
          <p>Private Cloud Storage</p>
        </div>

        <div className="card">
          {step === 1 && (
            <>
              <label className="field-label">Phone Number</label>
              <div className="phone-group">
                <select
                  className="country-select"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  aria-label="Country code"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
                <input
                  className="input"
                  type="tel"
                  inputMode="numeric"
                  placeholder="98765 43210"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value.replace(/[^\d\s]/g, ''))}
                />
              </div>
              <p className="helper">
                An official verification code will be sent directly to your Telegram app.
              </p>

              <button className="accordion-btn" onClick={() => setShowAdvanced(!showAdvanced)}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <KeyRound size={14} color="#1a82f7" />
                  Custom API Credentials (Optional)
                </span>
                {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>

              {showAdvanced && (
                <div className="adv-box">
                  <label className="field-label">API ID</label>
                  <input
                    className="input"
                    style={{ marginBottom: 10 }}
                    inputMode="numeric"
                    placeholder="Optional"
                    value={customApiId}
                    onChange={(e) => setCustomApiId(e.target.value.replace(/\D/g, ''))}
                  />
                  <label className="field-label">API Hash</label>
                  <input
                    className="input"
                    placeholder="Optional"
                    value={customApiHash}
                    onChange={(e) => setCustomApiHash(e.target.value)}
                  />
                </div>
              )}

              <CloudflareVerify onVerified={(token) => { setCfToken(token); if (token && error) setError(''); }} />
              {error && <div className="alert-error">{error}</div>}
              <button className="btn-primary" disabled={busy || !cfToken} onClick={handleSendOtp}>
                {busy ? 'Sending Code...' : 'Continue'}
              </button>
              <button
                type="button"
                className="accordion-btn"
                style={{ justifyContent: 'center', marginTop: 10 }}
                disabled={qrLoading}
                onClick={async () => {
                  setError('');
                  setQrLoading(true);
                  try {
                    const res = await exportQrLoginToken(customApiId.trim(), customApiHash.trim());
                    setQrCodeUrl(res.loginUrl);
                    setStep(4);
                  } catch (e) {
                    setError(e?.message || 'Could not generate QR code.');
                  } finally {
                    setQrLoading(false);
                  }
                }}
              >
                {qrLoading ? 'Generating QR...' : 'Log in with QR Code'}
              </button>

              <div className="help-divider">NEED HELP?</div>
              <div className="help-grid">
                <button className="help-pill" type="button" onClick={() => setHelpModal('setup')}>
                  <HelpCircle size={15} /> How to Setup
                </button>
                <button className="help-pill" type="button" onClick={() => setHelpModal('docs')}>
                  <BookOpen size={15} color="#1a82f7" /> Documentation
                </button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="otp-header-row">
                <button
                  className="otp-back-btn"
                  type="button"
                  aria-label="Back"
                  onClick={() => { setStep(1); setOtp(''); setError(''); }}
                >
                  <ArrowLeft size={18} />
                </button>
                <div className="phone-pill" style={{ marginBottom: 0, flex: 1 }}>
                  Code sent to {maskedPhone}
                </div>
              </div>
              <label className="field-label">Verification Code</label>
              <input
                className="input otp-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                placeholder="• • • • • •"
                value={otp}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setOtp(val);
                  if (error) setError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !busy) handleVerifyOtp();
                }}
              />
              <p className="helper" style={{ textAlign: 'center' }}>
                Enter the 5 or 6 digit OTP received in your Telegram app.
              </p>
              {error && <div className="alert-error">{error}</div>}
              <button className="btn-primary" disabled={busy} onClick={handleVerifyOtp}>
                {busy ? 'Verifying...' : 'Verify Code'}
              </button>
              <div className="link-row">
                <button className="link-btn" disabled={busy} onClick={handleResendOtp}>
                  {busy ? 'Sending...' : 'Resend Code'}
                </button>
                <button className="link-btn muted" onClick={() => setHelpModal('docs')}>
                  Docs
                </button>
              </div>
            </>
          )}

          {step === 4 && (
            <div style={{ textAlign: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, textAlign: 'left' }}>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => { setStep(1); setQrCodeUrl(''); }}
                  aria-label="Back to Phone Login"
                >
                  <ArrowLeft size={18} />
                </button>
                <h3 style={{ fontSize: 17, margin: 0 }}>Scan with Telegram or TeliCloud</h3>
              </div>
              <p className="helper" style={{ marginTop: 0, marginBottom: 14 }}>
                Open <strong>Settings → Devices → Link Desktop Device</strong> and scan this QR code.
              </p>
              {qrCodeUrl && (
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(qrCodeUrl)}`}
                  alt="TeliCloud QR Login"
                  style={{ width: 210, height: 210, borderRadius: 16, border: '1px solid rgba(15,23,42,0.1)', background: '#fff', padding: 8 }}
                />
              )}
            </div>
          )}

          {step === 3 && (
            <>
              <div className="otp-header-row">
                <button
                  className="otp-back-btn"
                  type="button"
                  aria-label="Back"
                  onClick={() => { setStep(2); setError(''); }}
                >
                  <ArrowLeft size={18} />
                </button>
                <div className="phone-pill" style={{ marginBottom: 0, flex: 1 }}>
                  Two-step verification • {maskedPhone}
                </div>
              </div>
              <label className="field-label">Password</label>
              <input
                className="input"
                type="password"
                autoFocus
                placeholder="Enter your 2FA password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !busy) handleVerify2FA();
                }}
              />
              {error && <div className="alert-error">{error}</div>}
              <button className="btn-primary" disabled={busy} onClick={handleVerify2FA}>
                {busy ? 'Signing In...' : 'Sign In'}
              </button>
            </>
          )}
        </div>

        {helpModal && (
          <HelpPage
            mode={helpModal}
            onBack={() => setHelpModal(null)}
          />
        )}
      </div>
    );
  }

  if (showExpired) {
    return (
      <div className="expired-shell">
        <div className="expired-card">
          <div className="expired-icon"><AlertTriangle size={28} /></div>
          <span className="expired-chip">SESSION TERMINATED</span>
          <h2 style={{ fontSize: 21, marginBottom: 8 }}>Telegram Session Expired</h2>
          <p style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.5 }}>
            Your Telegram session will be cleared from this device. Your files remain safe in Telegram Saved Messages.
          </p>
          <div className="expired-warn">
            <strong>Warning:</strong> All cached downloads, thumbnails, and local session keys stored in this browser will be erased permanently upon logout.
          </div>
          <button className="btn-danger-full" onClick={handleLogout}>
            FINAL LOGOUT &amp; CLEAR SESSION →
          </button>
          <button
            className="link-btn"
            style={{ color: '#94a3b8', marginTop: 14 }}
            onClick={() => setShowExpired(false)}
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  if (showPin) {
    const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
    return (
      <div className="pin-shell">
        <Lock size={34} color="#1a82f7" style={{ marginBottom: 12 }} />
        <h2 style={{ fontSize: 20, letterSpacing: 1.2 }}>
          {savedPin ? 'ENTER MASTER PIN' : 'CREATE MASTER PIN'}
        </h2>
        <p className="helper" style={{ maxWidth: 280 }}>
          {savedPin
            ? 'Enter your 6-digit PIN to unlock TeliCloud.'
            : 'Set a 6-digit PIN to protect your vault on this device.'}
        </p>
        <div className="pin-dots">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i} className={`pin-dot ${i < pinInput.length ? 'filled' : ''}`} />
          ))}
        </div>
        {pinError && <p className="error-msg" style={{ color: '#dc2626', fontSize: 12 }}>{pinError}</p>}
        <button className="btn-primary" style={{ maxWidth: 160, marginTop: 6 }} onClick={handlePinSubmit}>
          {savedPin ? 'UNLOCK ›' : 'SAVE PIN ›'}
        </button>
        <div className="pin-pad">
          {digits.map((d) => (
            <button
              key={d}
              className="pin-key"
              onClick={() => pinInput.length < 6 && setPinInput(pinInput + d)}
            >
              {d}
            </button>
          ))}
          <span />
          <button className="pin-key" onClick={() => pinInput.length < 6 && setPinInput(pinInput + '0')}>0</button>
          <button className="pin-key" onClick={() => setPinInput(pinInput.slice(0, -1))} aria-label="Backspace">
            <Delete size={22} />
          </button>
        </div>
        <button className="link-btn" style={{ color: '#dc2626', fontSize: 12 }} onClick={() => { setShowPin(false); setShowExpired(true); }}>
          PROCEED TO LOGOUT WITHOUT PIN
        </button>
      </div>
    );
  }

  const initials = (profile.name || 'U').slice(0, 2).toUpperCase();
  const totalBytes = files.reduce((acc, f) => acc + (f.size || 0), 0);

  return (
    <div className="app-shell">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        style={{ display: 'none' }}
        onChange={handleFilePicked}
      />

      {uploadBanner && (
        <div className="top-notify">
          <div className="top-notify-row">
            <span>{uploadBanner.title}</span>
            <span>{uploadBanner.error ? '!' : uploadBanner.done ? '✓' : `${uploadBanner.pct}%`}</span>
          </div>
          <div className="top-notify-sub">{uploadBanner.name}</div>
          {!uploadBanner.done && !uploadBanner.error && (
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${Math.max(4, uploadBanner.pct)}%` }} />
            </div>
          )}
        </div>
      )}

      <header className="topbar-pill">
        <button className="icon-btn" onClick={() => setDrawerOpen(true)} aria-label="Menu">
          <Menu size={19} />
        </button>
        <div className="topbar-title">TELI<span>CLOUD</span></div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button className="icon-btn" onClick={loadFilesAndProfile} aria-label="Refresh">
            <RefreshCw size={17} />
          </button>
          <button className="avatar-btn" onClick={() => setTab('settings')} title={profile.name}>
            {profile.photoUrl ? <img src={profile.photoUrl} alt={profile.name} /> : initials}
          </button>
        </div>
      </header>

      <main className="container">
        {tab === 'home' && (
          <>
            <div className="overview-card">
              <h2>STORAGE <span>OVERVIEW</span></h2>
              <p className="overview-sub">TELEGRAM SAVED MESSAGES</p>
              <div className="quota-row">{formatBytes(totalBytes)} <span>/ Unlimited Cloud</span></div>
              <p className="helper" style={{ textAlign: 'left' }}>
                All uploaded files are saved securely in your Telegram Saved Messages.
              </p>

              <div className="ring-wrap">
                <svg width="144" height="144" viewBox="0 0 144 144">
                  <circle cx="72" cy="72" r="58" fill="none" stroke="rgba(15,23,42,0.08)" strokeWidth="12" />
                  <circle
                    cx="72" cy="72" r="58" fill="none" stroke="#1a82f7" strokeWidth="12"
                    strokeDasharray="364" strokeDashoffset={files.length ? '345' : '360'} strokeLinecap="round"
                    transform="rotate(-90 72 72)"
                  />
                </svg>
                <div className="ring-center">
                  <strong>{files.length}</strong>
                  <span>FILES</span>
                </div>
              </div>
            </div>

            <div className="section-head">
              <h3>RECENT FILES</h3>
              <button className="link-btn" onClick={() => setTab('files')}>VIEW ALL</button>
            </div>

            {loadingFiles && files.length === 0 ? (
              <div className="empty-card"><p className="helper">Loading Saved Messages...</p></div>
            ) : files.length === 0 ? (
              <div className="empty-card">
                <p>No files uploaded yet</p>
                <p className="helper">Tap the + button below to upload to Telegram Saved Messages.</p>
              </div>
            ) : (
              files.slice(0, 6).map((f) => (
                <div
                  className="file-row"
                  key={f.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => openFilePreview(f)}
                >
                  <div className="file-icon"><File size={19} /></div>
                  <div className="file-meta">
                    <strong>{f.name}</strong>
                    <small>{formatBytes(f.size)} {f.date ? `• ${f.date}` : ''}</small>
                  </div>
                </div>
              ))
            )}
          </>
        )}

        {tab === 'files' && (() => {
          const photoCount = files.filter((f) => f.type?.startsWith('image/')).length;
          const videoCount = files.filter((f) => f.type?.startsWith('video/')).length;
          const docCount = files.filter((f) => !f.type?.startsWith('image/') && !f.type?.startsWith('video/')).length;
          const backupCount = files.filter((f) => /\.(zip|rar|7z|tar|gz|bak)$/i.test(f.name || '')).length;
          const folderCards = [
            { name: 'Photos', icon: ImageIcon, color: '#1a82f7', count: photoCount, target: 'photos' },
            { name: 'Videos', icon: Video, color: '#7c3aed', count: videoCount, target: 'videos' },
            { name: 'Documents', icon: FileText, color: '#0891b2', count: docCount, target: 'documents' },
            { name: 'Backups', icon: HardDrive, color: '#059669', count: backupCount, target: 'backups' },
          ];
          return (
            <>
              <div className="section-head" style={{ marginTop: 6 }}><h3>FOLDERS</h3></div>
              <div className="grid-2" style={{ marginBottom: 18 }}>
                {folderCards.map(({ name, icon: Icon, color, count, target }) => (
                  <div
                    className="folder-tile"
                    key={name}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setTab(target)}
                  >
                    <Icon size={22} color={color} />
                    <strong>{name}</strong>
                    <small>{count} {count === 1 ? 'item' : 'items'}</small>
                  </div>
                ))}
              </div>
              <div
                className="file-row"
                style={{ cursor: 'pointer', marginBottom: 18 }}
                onClick={() => setTab('backup-folders')}
              >
                <div className="file-icon" style={{ color: '#059669' }}><HardDrive size={19} /></div>
                <div className="file-meta">
                  <strong>Folders to Backup</strong>
                  <small>
                    {Object.values(backupFolders).filter(Boolean).length} folder(s) selected • Google Photos style
                  </small>
                </div>
                <ChevronDown size={17} style={{ transform: 'rotate(-90deg)', color: '#64748b' }} />
              </div>
            </>
          );
        })()}

        {tab === 'gallery' && (() => {
          const mediaFiles = files.filter(
            (f) => f.type?.startsWith('image/') || f.type?.startsWith('video/')
          );
          if (mediaFiles.length === 0) {
            return (
              <div className="empty-card" style={{ marginTop: 10 }}>
                <ImageIcon size={34} color="#1a82f7" style={{ marginBottom: 8 }} />
                <p>Your gallery is empty</p>
                <p className="helper">Uploaded photos and videos will appear here.</p>
              </div>
            );
          }
          return (
            <>
              <div className="section-head" style={{ marginTop: 6 }}>
                <h3>GALLERY ({mediaFiles.length})</h3>
              </div>
              <div className="gallery-grid">
                {mediaFiles.map((f) => (
                  <div
                    className="gallery-tile"
                    key={f.id}
                    onClick={() => openFilePreview(f)}
                    title={f.name}
                  >
                    {thumbs[f.id] ? (
                      <img src={thumbs[f.id]} alt={f.name} loading="lazy" />
                    ) : f.type?.startsWith('video/') ? (
                      <Video size={26} color="#7c3aed" />
                    ) : (
                      <ImageIcon size={26} color="#1a82f7" />
                    )}
                    {f.type?.startsWith('video/') && (
                      <span className="gallery-badge"><Video size={10} /> VIDEO</span>
                    )}
                  </div>
                ))}
              </div>
            </>
          );
        })()}

        {tab === 'photos' && (() => {
          const photoFiles = files.filter((f) => f.type?.startsWith('image/'));
          return (
            <>
              <div className="section-head" style={{ marginTop: 6, justifyContent: 'flex-start', gap: 10 }}>
                <button className="icon-btn" onClick={() => setTab('files')} aria-label="Back">
                  <ArrowLeft size={18} />
                </button>
                <h3 style={{ borderLeft: 'none', paddingLeft: 0 }}>PHOTOS ({photoFiles.length})</h3>
              </div>
              {photoFiles.length === 0 ? (
                <div className="empty-card">
                  <ImageIcon size={34} color="#1a82f7" style={{ marginBottom: 8 }} />
                  <p>No photos yet</p>
                  <p className="helper">Uploaded photos will appear here.</p>
                </div>
              ) : (
                <div className="gallery-grid">
                  {photoFiles.map((f) => (
                    <div className="gallery-tile" key={f.id} onClick={() => openFilePreview(f)} title={f.name}>
                      {thumbs[f.id]
                        ? <img src={thumbs[f.id]} alt={f.name} loading="lazy" />
                        : <ImageIcon size={26} color="#1a82f7" />}
                    </div>
                  ))}
                </div>
              )}
            </>
          );
        })()}

        {tab === 'videos' && (() => {
          const videoFiles = files.filter((f) => f.type?.startsWith('video/'));
          if (videoFiles.length === 0) {
            return (
              <div className="empty-card" style={{ marginTop: 10 }}>
                <Video size={34} color="#7c3aed" style={{ marginBottom: 8 }} />
                <p>No videos yet</p>
                <p className="helper">Uploaded videos will appear here for playback.</p>
              </div>
            );
          }
          return (
            <>
              <div className="section-head" style={{ marginTop: 6, justifyContent: 'flex-start', gap: 10 }}>
                <button className="icon-btn" onClick={() => setTab('files')} aria-label="Back">
                  <ArrowLeft size={18} />
                </button>
                <h3 style={{ borderLeft: 'none', paddingLeft: 0 }}>VIDEOS ({videoFiles.length})</h3>
              </div>
              {videoFiles.map((f) => (
                <div className="file-row" key={f.id} style={{ cursor: 'pointer' }} onClick={() => openFilePreview(f)}>
                  <div className="file-icon" style={{ color: '#7c3aed', width: 52, height: 52, overflow: 'hidden', padding: 0 }}>
                    {thumbs[f.id]
                      ? <img src={thumbs[f.id]} alt={f.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : <Video size={21} />}
                  </div>
                  <div className="file-meta">
                    <strong>{f.name}</strong>
                    <small>{formatBytes(f.size)} {f.date ? `• ${f.date}` : ''}</small>
                  </div>
                </div>
              ))}
            </>
          );
        })()}

        {tab === 'documents' && (() => {
          const docFiles = files.filter((f) => !f.type?.startsWith('image/') && !f.type?.startsWith('video/'));
          if (docFiles.length === 0) {
            return (
              <div className="empty-card" style={{ marginTop: 10 }}>
                <FileText size={34} color="#0891b2" style={{ marginBottom: 8 }} />
                <p>No documents yet</p>
                <p className="helper">Uploaded PDFs, APKs, ZIPs, and documents will appear here.</p>
              </div>
            );
          }
          return (
            <>
              <div className="section-head" style={{ marginTop: 6, justifyContent: 'flex-start', gap: 10 }}>
                <button className="icon-btn" onClick={() => setTab('files')} aria-label="Back">
                  <ArrowLeft size={18} />
                </button>
                <h3 style={{ borderLeft: 'none', paddingLeft: 0 }}>DOCUMENTS ({docFiles.length})</h3>
              </div>
              {docFiles.map((f) => (
                <div className="file-row" key={f.id} style={{ cursor: 'pointer' }} onClick={() => openFilePreview(f)}>
                  <div className="file-icon" style={{ color: '#0891b2' }}><FileText size={19} /></div>
                  <div className="file-meta">
                    <strong>{f.name}</strong>
                    <small>{formatBytes(f.size)} {f.date ? `• ${f.date}` : ''}</small>
                  </div>
                </div>
              ))}
            </>
          );
        })()}

        {tab === 'backups' && (() => {
          const backupFiles = files.filter((f) => /\.(zip|rar|7z|tar|gz|bak)$/i.test(f.name || ''));
          return (
            <>
              <div className="section-head" style={{ marginTop: 6, justifyContent: 'flex-start', gap: 10 }}>
                <button className="icon-btn" onClick={() => setTab('files')} aria-label="Back">
                  <ArrowLeft size={18} />
                </button>
                <h3 style={{ borderLeft: 'none', paddingLeft: 0 }}>BACKUPS ({backupFiles.length})</h3>
              </div>
              {backupFiles.length === 0 ? (
                <div className="empty-card">
                  <HardDrive size={34} color="#059669" style={{ marginBottom: 8 }} />
                  <p>No backups yet</p>
                  <p className="helper">Uploaded ZIP, RAR, 7Z, and backup archives will appear here.</p>
                </div>
              ) : (
                backupFiles.map((f) => (
                  <div className="file-row" key={f.id} style={{ cursor: 'pointer' }} onClick={() => openFilePreview(f)}>
                    <div className="file-icon" style={{ color: '#059669' }}><HardDrive size={19} /></div>
                    <div className="file-meta">
                      <strong>{f.name}</strong>
                      <small>{formatBytes(f.size)} {f.date ? `• ${f.date}` : ''}</small>
                    </div>
                  </div>
                ))
              )}
            </>
          );
        })()}

        {tab === 'backup-folders' && (
          <>
            <div className="section-head" style={{ marginTop: 6, justifyContent: 'flex-start', gap: 10 }}>
              <button className="icon-btn" onClick={() => setTab('files')} aria-label="Back">
                <ArrowLeft size={18} />
              </button>
              <h3 style={{ borderLeft: 'none', paddingLeft: 0 }}>Folders to Backup</h3>
            </div>
            <p className="helper" style={{ marginBottom: 14, paddingLeft: 4 }}>
              Choose which device folders should automatically back up to your Telegram Saved Messages.
            </p>
            <div className="card" style={{ maxWidth: '100%', padding: '8px 16px' }}>
              {Object.keys(backupFolders).map((folderName) => {
                const enabled = Boolean(backupFolders[folderName]);
                return (
                  <div className="setting-toggle-row" key={folderName}>
                    <div>
                      <strong>{folderName}</strong>
                      <small>{enabled ? 'Backup ON' : 'Backup OFF'}</small>
                    </div>
                    <button
                      type="button"
                      className={`toggle-switch ${enabled ? 'on' : ''}`}
                      onClick={() => toggleBackupFolder(folderName)}
                      aria-label={`Toggle ${folderName}`}
                    />
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === 'transfers' && (
          <div style={{ marginTop: 8 }}>
            {uploadState && (
              <div className="upload-bar-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 700 }}>
                  <span>{uploadState.name}</span>
                  <span>{uploadState.error ? 'Error' : uploadState.done ? 'Done' : `${uploadState.pct}%`}</span>
                </div>
                {uploadState.error ? (
                  <p className="alert-error">{uploadState.error}</p>
                ) : (
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${uploadState.pct}%` }} />
                  </div>
                )}
              </div>
            )}
            <div className="empty-card">
              <Upload size={34} color="#1a82f7" style={{ marginBottom: 8 }} />
              <p>Upload to Saved Messages</p>
              <p className="helper">Pick any photo, video, APK, PDF, or ZIP from your device.</p>
              <button className="btn-primary" onClick={() => fileInputRef.current?.click()}>
                + Choose File to Upload
              </button>
            </div>
          </div>
        )}

        {tab === 'permissions' && (() => {
          const permList = [
            { key: 'storage', title: 'Files & Storage', desc: 'Upload, download, and manage PDFs, APKs & ZIPs', icon: HardDrive, color: '#059669' },
            { key: 'photos', title: 'Photos Access', desc: 'Show and back up photos from your device', icon: ImageIcon, color: '#1a82f7' },
            { key: 'videos', title: 'Videos Access', desc: 'Play and back up videos to Saved Messages', icon: Video, color: '#7c3aed' },
            { key: 'notifications', title: 'Notifications', desc: 'Show upload & backup progress alerts', icon: ShieldCheck, color: '#0891b2' },
            { key: 'background', title: 'Background Backup', desc: 'Allow auto-backup when the app is closed', icon: RefreshCw, color: '#f59e0b' },
          ];
          return (
            <>
              <div className="section-head" style={{ marginTop: 6, justifyContent: 'flex-start', gap: 10 }}>
                <button className="icon-btn" onClick={() => setTab('settings')} aria-label="Back">
                  <ArrowLeft size={18} />
                </button>
                <h3 style={{ borderLeft: 'none', paddingLeft: 0 }}>Permissions</h3>
              </div>
              <p className="helper" style={{ marginBottom: 14, paddingLeft: 4 }}>
                Manage app access for smooth uploads, previews, and backups.
              </p>
              {permList.map(({ key, title, desc, icon: Icon, color }) => {
                const granted = Boolean(perms[key]);
                return (
                  <div className="file-row" key={key}>
                    <div className="file-icon" style={{ color }}><Icon size={20} /></div>
                    <div className="file-meta">
                      <strong>{title}</strong>
                      <small>{desc}</small>
                    </div>
                    {granted ? (
                      <span
                        style={{
                          background: 'rgba(16,185,129,0.14)',
                          color: '#059669',
                          fontSize: 12,
                          fontWeight: 700,
                          padding: '6px 12px',
                          borderRadius: 99,
                          flexShrink: 0,
                        }}
                      >
                        Granted
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ width: 'auto', margin: 0, padding: '7px 14px', fontSize: 12, flexShrink: 0 }}
                        onClick={() => grantPerm(key)}
                      >
                        Allow
                      </button>
                    )}
                  </div>
                );
              })}
            </>
          );
        })()}

        {tab === 'qr-link' && (
          <>
            <div className="section-head" style={{ marginTop: 6, justifyContent: 'flex-start', gap: 10 }}>
              <button className="icon-btn" onClick={() => { stopQrScanner(); setTab('settings'); }} aria-label="Back">
                <ArrowLeft size={18} />
              </button>
              <h3 style={{ borderLeft: 'none', paddingLeft: 0 }}>Link Web / QR Login</h3>
            </div>
            <div className="card" style={{ maxWidth: '100%', marginTop: 10 }}>
              <button
                type="button"
                className="btn-primary"
                style={{ marginTop: 0, marginBottom: 14 }}
                onClick={scanningQr ? stopQrScanner : startQrScanner}
              >
                {scanningQr ? 'Stop Camera' : 'Scan QR with Camera'}
              </button>
              {scanningQr && (
                <div style={{ marginBottom: 14, borderRadius: 16, overflow: 'hidden', background: '#000' }}>
                  <video
                    ref={qrVideoRef}
                    playsInline
                    muted
                    style={{ width: '100%', maxHeight: 260, objectFit: 'cover', display: 'block' }}
                  />
                </div>
              )}
              <p className="helper" style={{ marginTop: 0, marginBottom: 10 }}>
                Or paste the <code>tg://login?token=...</code> link below:
              </p>
              <input
                className="input"
                placeholder="tg://login?token=..."
                value={qrLinkInput}
                onChange={(e) => setQrLinkInput(e.target.value)}
              />
              {qrStatus && (
                <div className={qrStatus.startsWith('Success') ? 'info-banner' : 'alert-error'} style={{ marginTop: 8 }}>
                  {qrStatus}
                </div>
              )}
              <button
                className="btn-primary"
                onClick={async () => {
                  setQrStatus('');
                  try {
                    await acceptQrLoginToken(qrLinkInput.trim());
                    setQrStatus('Success! Web device authorized.');
                    setQrLinkInput('');
                  } catch (e) {
                    setQrStatus(e?.message || 'Unable to authorize QR token.');
                  }
                }}
              >
                Authorize Web Login
              </button>
            </div>
          </>
        )}

        {tab === 'settings' && (
          <div className="card" style={{ maxWidth: '100%', marginTop: 8 }}>
            <div className="profile-card">
              <div className="profile-avatar-lg">
                {profile.photoUrl ? <img src={profile.photoUrl} alt={profile.name} /> : initials}
              </div>
              <div>
                <h3 style={{ fontSize: 17 }}>{profile.name}</h3>
                <p className="helper" style={{ marginTop: 2 }}>ID: {profile.id}</p>
                <p className="helper" style={{ marginTop: 1 }}>{profile.phone}</p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <ShieldCheck size={18} color="#059669" />
              <span className="helper" style={{ margin: 0 }}>
                Uploads are saved directly to your Telegram Saved Messages.
              </span>
            </div>
            <div
              className="file-row"
              style={{ cursor: 'pointer', marginBottom: 14, boxShadow: 'none', border: '1px solid rgba(15,23,42,0.08)' }}
              onClick={() => setTab('permissions')}
            >
              <div className="file-icon" style={{ color: '#059669' }}><ShieldCheck size={19} /></div>
              <div className="file-meta">
                <strong>Permissions</strong>
                <small>{Object.values(perms).filter(Boolean).length} / 5 Granted</small>
              </div>
              <ChevronDown size={17} style={{ transform: 'rotate(-90deg)', color: '#64748b' }} />
            </div>
            <div
              className="file-row"
              style={{ cursor: 'pointer', marginBottom: 14, boxShadow: 'none', border: '1px solid rgba(15,23,42,0.08)' }}
              onClick={() => { setQrStatus(''); setTab('qr-link'); }}
            >
              <div className="file-icon" style={{ color: '#1a82f7' }}><KeyRound size={19} /></div>
              <div className="file-meta">
                <strong>Link Web / QR Login</strong>
                <small>Authorize TeliCloud Web from this device</small>
              </div>
              <ChevronDown size={17} style={{ transform: 'rotate(-90deg)', color: '#64748b' }} />
            </div>
            <div className="setting-toggle-row">
              <div>
                <strong>Auto-Backup (Google Photos Style)</strong>
                <small>Queue multiple photos &amp; videos with top notification alerts</small>
              </div>
              <button
                type="button"
                className={`toggle-switch ${autoBackup ? 'on' : ''}`}
                onClick={toggleAutoBackup}
                aria-label="Toggle Auto-Backup"
              >
                <span className="toggle-knob" />
              </button>
            </div>
            <button className="setting-link-btn" type="button" onClick={() => setHelpModal('privacy')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={16} color="#059669" /> Privacy Policy
              </span>
              <ChevronDown size={16} style={{ transform: 'rotate(-90deg)', color: '#64748b' }} />
            </button>
            <button className="setting-link-btn" type="button" onClick={() => setHelpModal('docs')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <BookOpen size={16} color="#1a82f7" /> Documentation
              </span>
              <ChevronDown size={16} style={{ transform: 'rotate(-90deg)', color: '#64748b' }} />
            </button>
            <button className="btn-primary" style={{ marginTop: 6 }} onClick={() => setShowPin(true)}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Lock size={16} /> {savedPin ? 'Lock with Master PIN' : 'Set 6-Digit Master PIN'}
              </span>
            </button>
            <button
              className="btn-primary"
              style={{ marginTop: 10, background: '#ef4444', boxShadow: 'none' }}
              onClick={() => setShowExpired(true)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <LogOut size={16} /> Sign Out
              </span>
            </button>
          </div>
        )}
      </main>

      <button
        className="fab"
        onClick={() => fileInputRef.current?.click()}
        aria-label="Upload File"
        title="Upload to Saved Messages"
      >
        <Plus size={26} />
      </button>

      <nav className="bottom-pill">
        <button className={`nav-pill-btn ${tab === 'home' ? 'active' : ''}`} onClick={() => setTab('home')}>
          <Home size={19} /> HOME
        </button>
        <button className={`nav-pill-btn ${tab === 'gallery' ? 'active' : ''}`} onClick={() => setTab('gallery')}>
          <ImageIcon size={19} /> GALLERY
        </button>
        <button className={`nav-pill-btn ${tab === 'transfers' ? 'active' : ''}`} onClick={() => setTab('transfers')}>
          <Upload size={19} /> UPLOAD
        </button>
        <button className={`nav-pill-btn ${tab === 'files' ? 'active' : ''}`} onClick={() => setTab('files')}>
          <Folder size={19} /> FILES
        </button>
        <button className={`nav-pill-btn ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}>
          <Settings size={19} /> SETTINGS
        </button>
      </nav>

      {drawerOpen && (
        <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="profile-card">
              <div className="profile-avatar-lg">
                {profile.photoUrl ? <img src={profile.photoUrl} alt={profile.name} /> : initials}
              </div>
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: 'block', fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {profile.name}
                </strong>
                <small style={{ color: '#64748b', fontSize: 12 }}>ID: {profile.id}</small>
              </div>
            </div>
            <button className={`drawer-item ${tab === 'home' ? 'active' : ''}`} onClick={() => { setTab('home'); setDrawerOpen(false); }}>
              <Home size={18} /> Home
            </button>
            <button className={`drawer-item ${tab === 'files' ? 'active' : ''}`} onClick={() => { setTab('files'); setDrawerOpen(false); }}>
              <Folder size={18} /> All Files
            </button>
            <button className={`drawer-item ${tab === 'gallery' ? 'active' : ''}`} onClick={() => { setTab('gallery'); setDrawerOpen(false); }}>
              <ImageIcon size={18} /> Gallery
            </button>
            <button className={`drawer-item ${tab === 'videos' ? 'active' : ''}`} onClick={() => { setTab('videos'); setDrawerOpen(false); }}>
              <Video size={18} /> Videos
            </button>
            <button className={`drawer-item ${tab === 'documents' ? 'active' : ''}`} onClick={() => { setTab('documents'); setDrawerOpen(false); }}>
              <FileText size={18} /> Documents
            </button>
            <button className={`drawer-item ${tab === 'transfers' ? 'active' : ''}`} onClick={() => { setTab('transfers'); setDrawerOpen(false); }}>
              <Upload size={18} /> Upload
            </button>
            <button className={`drawer-item ${tab === 'settings' ? 'active' : ''}`} onClick={() => { setTab('settings'); setDrawerOpen(false); }}>
              <Settings size={18} /> Settings
            </button>
            <button className="drawer-item" onClick={() => { loadFilesAndProfile(); setDrawerOpen(false); }}>
              <RefreshCw size={18} /> Refresh Saved Messages
            </button>
            <div style={{ marginTop: 'auto' }}>
              <button className="drawer-item" style={{ color: '#dc2626' }} onClick={() => { setDrawerOpen(false); setShowExpired(true); }}>
                <LogOut size={18} /> Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {preview && (
        <div className="modal-backdrop" onClick={closePreview}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head" style={{ justifyContent: 'flex-start' }}>
              <button className="icon-btn" onClick={closePreview} aria-label="Back">
                <ArrowLeft size={19} />
              </button>
              <strong style={{ flex: 1 }}>{preview.file.name}</strong>
              {preview.url && (
                <a
                  href={preview.url}
                  download={preview.file.name}
                  className="icon-btn"
                  aria-label="Download"
                  title="Download"
                  style={{ background: '#1a82f7', color: '#fff', textDecoration: 'none' }}
                >
                  <Download size={18} />
                </a>
              )}
            </div>
            <div className="modal-body">
              {preview.loading ? (
                <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {thumbs[preview.file.id] && (preview.file.type?.startsWith('image/') || preview.file.type?.startsWith('video/')) && (
                    <img
                      src={thumbs[preview.file.id]}
                      alt={preview.file.name}
                      style={{ maxWidth: '100%', maxHeight: '78dvh', borderRadius: 10, opacity: 0.55, objectFit: 'contain' }}
                    />
                  )}
                  <div style={{ position: 'absolute', textAlign: 'center', color: '#fff', width: '72%', maxWidth: 260 }}>
                    <div className="viewer-spinner" />
                    <div className="progress-track" style={{ background: 'rgba(255,255,255,0.2)', height: 5 }}>
                      <div className="progress-fill" style={{ width: `${Math.max(6, preview.pct)}%` }} />
                    </div>
                    {preview.pct > 0 && (
                      <p style={{ fontSize: 12, marginTop: 8, opacity: 0.9, fontWeight: 700 }}>{preview.pct}%</p>
                    )}
                  </div>
                </div>
              ) : preview.error ? (
                <div className="apk-preview" style={{ maxWidth: 320 }}>
                  <p style={{ color: '#dc2626', fontSize: 14, fontWeight: 600 }}>{preview.error}</p>
                </div>
              ) : preview.file.type?.startsWith('image/') ? (
                <img src={preview.url} alt={preview.file.name} />
              ) : preview.file.type?.startsWith('video/') ? (
                <video
                  src={preview.url}
                  poster={thumbs[preview.file.id] || undefined}
                  controls
                  playsInline
                  preload="metadata"
                  autoPlay
                  onError={() => setPreview((prev) => (prev ? { ...prev, error: 'This video format cannot play in the built-in player. Tap Download below to open it.' } : prev))}
                />
              ) : preview.file.name.toLowerCase().endsWith('.apk') || preview.file.type === 'application/vnd.android.package-archive' ? (
                <div className="apk-preview">
                  <div className="apk-icon-circle"><Package size={36} /></div>
                  <h3 style={{ fontSize: 16, wordBreak: 'break-word' }}>{preview.file.name}</h3>
                  <p className="helper" style={{ marginTop: 4 }}>{formatBytes(preview.file.size)} {preview.file.date ? `• ${preview.file.date}` : ''}</p>
                  <span className="apk-chip">Android Package (.APK)</span>
                  <p className="helper" style={{ marginTop: 12 }}>
                    Tap <strong>Download &amp; Install</strong> below to save this APK to your device.
                  </p>
                </div>
              ) : preview.file.type === 'application/pdf' || preview.file.name.toLowerCase().endsWith('.pdf') ? (
                <PdfViewer url={preview.url} fileName={preview.file.name} />
              ) : (
                <div className="apk-preview">
                  <div className="apk-icon-circle" style={{ background: 'rgba(26,130,247,0.12)', color: '#1a82f7' }}>
                    <File size={34} />
                  </div>
                  <h3 style={{ fontSize: 16, wordBreak: 'break-word' }}>{preview.file.name}</h3>
                  <p className="helper" style={{ marginTop: 4 }}>{formatBytes(preview.file.size)}</p>
                  <p className="helper" style={{ marginTop: 10 }}>Tap Download below to open this file.</p>
                </div>
              )}
            </div>
            {preview.file.type?.startsWith('image/') && files.filter((f) => f.type?.startsWith('image/')).length > 1 && (
              <div className="modal-foot">
                <div style={{ display: 'flex', gap: 8, marginRight: 'auto' }}>
                  <button className="icon-btn" style={{ background: 'rgba(255,255,255,0.12)', color: '#fff' }} onClick={() => stepPhoto(-1)} aria-label="Previous photo">
                    <ArrowLeft size={18} />
                  </button>
                  <button className="icon-btn" style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', transform: 'rotate(180deg)' }} onClick={() => stepPhoto(1)} aria-label="Next photo">
                    <ArrowLeft size={18} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {helpModal && (
        <HelpPage
          mode={helpModal}
          onBack={() => setHelpModal(null)}
        />
      )}
      {toast && <div className="app-toast">{toast}</div>}
    </div>
  );
}
