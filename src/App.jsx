import React, { useEffect, useState } from 'react';
import {
  Cloud, Menu, Search, User, Home, Folder, Image as ImageIcon,
  ArrowUpRight, Settings, Plus, KeyRound, ChevronDown, ChevronUp,
  Video, FileText, HardDrive, LogOut, ShieldCheck,
} from 'lucide-react';

const FOLDERS = [
  { name: 'Photos', icon: ImageIcon, color: '#1a82f7' },
  { name: 'Videos', icon: Video, color: '#7c3aed' },
  { name: 'Documents', icon: FileText, color: '#0891b2' },
  { name: 'Backups', icon: HardDrive, color: '#059669' },
];

export default function App() {
  const [phone, setPhone] = useState(() => localStorage.getItem('telicloud_phone') || '');
  const [loggedIn, setLoggedIn] = useState(() => localStorage.getItem('telicloud_logged_in') === '1');
  const [step, setStep] = useState(1);
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [apiId, setApiId] = useState('');
  const [apiHash, setApiHash] = useState('');
  const [error, setError] = useState('');
  const [tab, setTab] = useState('home');
  const [config, setConfig] = useState({ configured: false });

  useEffect(() => {
    fetch('/api/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) setConfig(d); })
      .catch(() => {});
  }, []);

  const maskedPhone = phone.length > 6
    ? `${phone.slice(0, 3)}••••••${phone.slice(-4)}`
    : phone;

  const handleConnect = () => {
    setError('');
    if (phone.trim().length < 8) {
      setError('Enter a valid phone number with country code.');
      return;
    }
    const hasCreds = config.configured || (apiId.trim() && apiHash.trim());
    if (!hasCreds) {
      setError('Add TG_API_ID & TG_API_HASH in Cloudflare Environment Variables or under Custom API Credentials.');
      return;
    }
    setStep(2);
  };

  const handleVerifyOtp = () => {
    setError('');
    if (otp.trim().length < 5) {
      setError('Enter the 5-digit verification code sent to your Telegram app.');
      return;
    }
    setStep(3);
  };

  const finishLogin = () => {
    localStorage.setItem('telicloud_phone', phone.trim());
    localStorage.setItem('telicloud_logged_in', '1');
    setLoggedIn(true);
  };

  const logout = () => {
    localStorage.removeItem('telicloud_logged_in');
    setLoggedIn(false);
    setStep(1);
    setOtp('');
    setPassword('');
  };

  if (!loggedIn) {
    return (
      <div className="login-shell">
        <div className="brand-hero">
          <div className="brand-logo"><Cloud size={32} /></div>
          <h1>Teli<span>Cloud</span></h1>
          <p>Unlimited Cloud Storage via Telegram</p>
        </div>

        <div className="card">
          {step === 1 && (
            <>
              <label className="field-label">Telegram Phone Number</label>
              <input
                className="input"
                type="tel"
                placeholder="+91 98765 43210 (with country code)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <p className="helper">We will send an official Telegram verification code to this account.</p>

              <button className="accordion-btn" onClick={() => setShowAdvanced(!showAdvanced)}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <KeyRound size={15} color="#1a82f7" />
                  Custom API Credentials (Advanced)
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {config.configured && <span className="badge-ok">Configured</span>}
                  {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </span>
              </button>

              {showAdvanced && (
                <div className="adv-box">
                  <div className="info-banner">
                    {config.configured
                      ? 'Default API credentials are active in the background. Leave blank to use them.'
                      : 'Enter your API ID & API Hash from my.telegram.org or set them in Cloudflare env variables.'}
                  </div>
                  <label className="field-label">Custom API ID</label>
                  <input
                    className="input"
                    style={{ marginBottom: 10 }}
                    placeholder="Leave blank to use system default"
                    value={apiId}
                    onChange={(e) => setApiId(e.target.value)}
                  />
                  <label className="field-label">Custom API Hash</label>
                  <input
                    className="input"
                    placeholder="Leave blank to use system default"
                    value={apiHash}
                    onChange={(e) => setApiHash(e.target.value)}
                  />
                </div>
              )}

              {error && <p className="error-msg">{error}</p>}
              <button className="btn-primary" onClick={handleConnect}>Connect to Telegram</button>
            </>
          )}

          {step === 2 && (
            <>
              <div className="phone-pill">Verification code sent to {maskedPhone}</div>
              <label className="field-label">Verification Code</label>
              <input
                className="input"
                type="text"
                inputMode="numeric"
                placeholder="12345"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
              />
              {error && <p className="error-msg">{error}</p>}
              <button className="btn-primary" onClick={handleVerifyOtp}>Verify Code</button>
              <div className="link-row">
                <button className="link-btn muted" onClick={() => setStep(1)}>← Change Number</button>
                <button className="link-btn" onClick={() => setError('Code request refreshed.')}>Resend Code</button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="phone-pill">Signed in: {maskedPhone}</div>
              <label className="field-label">2FA Password (Optional)</label>
              <input
                className="input"
                type="password"
                placeholder="Enter password if enabled"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button className="btn-primary" onClick={finishLogin}>Open TeliCloud</button>
              <div className="link-row" style={{ justifyContent: 'center' }}>
                <button className="link-btn muted" onClick={finishLogin}>Skip if 2FA is off</button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar-pill">
        <button className="icon-btn" onClick={() => setTab('settings')} aria-label="Menu">
          <Menu size={19} />
        </button>
        <div className="topbar-title">TELI<span>CLOUD</span></div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="icon-btn" onClick={() => setTab('files')} aria-label="Search">
            <Search size={18} />
          </button>
          <button className="icon-btn" onClick={logout} aria-label="Logout" title="Logout">
            <LogOut size={17} />
          </button>
        </div>
      </header>

      <main className="container">
        {tab === 'home' && (
          <>
            <div className="overview-card">
              <h2>STORAGE <span>OVERVIEW</span></h2>
              <p className="overview-sub">TOTAL STORAGE USED</p>
              <div className="quota-row">0 B <span>/ Unlimited Cloud</span></div>
              <p className="helper" style={{ textAlign: 'left' }}>
                Private Telegram channel storage (2.0 GB max/file, 4.0 GB with Premium).
              </p>

              <div className="ring-wrap">
                <svg width="148" height="148" viewBox="0 0 148 148">
                  <circle cx="74" cy="74" r="60" fill="none" stroke="#e9eef6" strokeWidth="12" />
                  <circle
                    cx="74" cy="74" r="60" fill="none" stroke="#1a82f7" strokeWidth="12"
                    strokeDasharray="377" strokeDashoffset="370" strokeLinecap="round"
                    transform="rotate(-90 74 74)"
                  />
                </svg>
                <div className="ring-center">
                  <strong>0.00%</strong>
                  <span>USED</span>
                </div>
              </div>
            </div>

            <div className="section-head">
              <h3>RECENT FILES</h3>
              <button className="link-btn" onClick={() => setTab('files')}>VIEW ALL</button>
            </div>

            <div className="empty-card">
              <p>No files uploaded yet</p>
              <p className="helper">Tap the + button below to upload photos, videos, or documents.</p>
            </div>
          </>
        )}

        {tab === 'files' && (
          <>
            <div className="section-head" style={{ marginTop: 6 }}><h3>FOLDERS</h3></div>
            <div className="grid-2">
              {FOLDERS.map(({ name, icon: Icon, color }) => (
                <div className="folder-tile" key={name}>
                  <Icon size={22} color={color} />
                  <strong>{name}</strong>
                  <small>0 items</small>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'gallery' && (
          <div className="empty-card" style={{ marginTop: 10 }}>
            <ImageIcon size={34} color="#1a82f7" style={{ marginBottom: 8 }} />
            <p>Your gallery is empty</p>
            <p className="helper">Uploaded photos and videos will appear here for viewing & editing.</p>
          </div>
        )}

        {tab === 'transfers' && (
          <div className="empty-card" style={{ marginTop: 10 }}>
            <ArrowUpRight size={34} color="#1a82f7" style={{ marginBottom: 8 }} />
            <p>No active transfers</p>
            <p className="helper">Upload & download progress will appear here.</p>
          </div>
        )}

        {tab === 'settings' && (
          <div className="card" style={{ maxWidth: '100%', marginTop: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <ShieldCheck size={20} color="#059669" />
              <h3 style={{ fontSize: 16 }}>TeliCloud Configuration</h3>
            </div>
            <div className="info-banner">
              {config.configured
                ? 'TG_API_ID and TG_API_HASH are active in Cloudflare Environment Variables.'
                : 'Set TG_API_ID and TG_API_HASH in Cloudflare Pages → Settings → Environment variables.'}
            </div>
            <p className="helper" style={{ marginBottom: 14 }}>
              Account: <strong>{maskedPhone}</strong> • Package: com.telicloud.android
            </p>
            <button className="btn-primary" style={{ marginTop: 6 }} onClick={logout}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <User size={16} /> Sign Out
              </span>
            </button>
          </div>
        )}
      </main>

      {(tab === 'home' || tab === 'files') && (
        <button className="fab" onClick={() => setTab('transfers')} aria-label="Upload">
          <Plus size={26} />
        </button>
      )}

      <nav className="bottom-pill">
        <button className={`nav-pill-btn ${tab === 'home' ? 'active' : ''}`} onClick={() => setTab('home')}>
          <Home size={19} /> HOME
        </button>
        <button className={`nav-pill-btn ${tab === 'files' ? 'active' : ''}`} onClick={() => setTab('files')}>
          <Folder size={19} /> FILES
        </button>
        <button className={`nav-pill-btn ${tab === 'gallery' ? 'active' : ''}`} onClick={() => setTab('gallery')}>
          <ImageIcon size={19} /> GALLERY
        </button>
        <button className={`nav-pill-btn ${tab === 'transfers' ? 'active' : ''}`} onClick={() => setTab('transfers')}>
          <ArrowUpRight size={19} /> TRANSFERS
        </button>
        <button className={`nav-pill-btn ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}>
          <Settings size={19} /> SETTINGS
        </button>
      </nav>
    </div>
  );
}
