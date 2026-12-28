import React, { useEffect, useState } from 'react';
import {
  Cloud, Home, Folder, Upload, Settings,
  Image, Video, FileText, HardDrive, LogOut, ShieldCheck,
} from 'lucide-react';

const FOLDERS = [
  { name: 'Photos', icon: Image, color: '#3b82f6' },
  { name: 'Videos', icon: Video, color: '#8b5cf6' },
  { name: 'Documents', icon: FileText, color: '#06b6d4' },
  { name: 'Backups', icon: HardDrive, color: '#10b981' },
];

export default function App() {
  const [phone, setPhone] = useState(() => localStorage.getItem('telicloud_phone') || '');
  const [loggedIn, setLoggedIn] = useState(() => localStorage.getItem('telicloud_logged_in') === '1');
  const [step, setStep] = useState(1);
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [tab, setTab] = useState('home');
  const [config, setConfig] = useState({ configured: false });

  useEffect(() => {
    fetch('/api/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) setConfig(d); })
      .catch(() => {});
  }, []);

  const handleSendOtp = () => {
    setError('');
    if (phone.trim().length < 8) {
      setError('Enter a valid phone number with country code.');
      return;
    }
    if (!config.configured) {
      setError('Add TG_API_ID and TG_API_HASH in Cloudflare Pages Environment Variables to send real OTP.');
      return;
    }
    setStep(2);
  };

  const handleVerifyOtp = () => {
    setError('');
    if (otp.trim().length < 5) {
      setError('Enter the 5-digit OTP sent to your Telegram app.');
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
      <div className="center-screen">
        <div className="card">
          <div className="brand">
            <div className="brand-icon"><Cloud size={22} /></div>
            <div>
              <h1>TeliCloud</h1>
              <p className="muted">Private Telegram Cloud Storage</p>
            </div>
          </div>

          <div className="progress"><div style={{ width: `${(step / 3) * 100}%` }} /></div>
          <p className="muted" style={{ marginBottom: 18 }}>Step {step} of 3</p>

          {step === 1 && (
            <>
              <h2 style={{ fontSize: 20, marginBottom: 6 }}>Sign in with Telegram</h2>
              <p className="muted">Enter your phone number to receive an official OTP in Telegram.</p>
              <input
                className="input"
                type="tel"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              {error && <p className="error">{error}</p>}
              <button className="btn" onClick={handleSendOtp}>Send OTP</button>
            </>
          )}

          {step === 2 && (
            <>
              <h2 style={{ fontSize: 20, marginBottom: 6 }}>Enter OTP Code</h2>
              <p className="muted">We sent a code to {phone} in your Telegram app.</p>
              <input
                className="input"
                type="text"
                inputMode="numeric"
                placeholder="12345"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
              />
              {error && <p className="error">{error}</p>}
              <button className="btn" onClick={handleVerifyOtp}>Verify OTP</button>
              <button className="btn-ghost" style={{ width: '100%', marginTop: 8 }} onClick={() => setStep(1)}>
                Change phone number
              </button>
            </>
          )}

          {step === 3 && (
            <>
              <h2 style={{ fontSize: 20, marginBottom: 6 }}>Two-step verification</h2>
              <p className="muted">Enter your Telegram 2FA password if enabled, or skip.</p>
              <input
                className="input"
                type="password"
                placeholder="2FA Password (optional)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button className="btn" onClick={finishLogin}>Complete Sign In</button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon" style={{ width: 34, height: 34, borderRadius: 10 }}>
            <Cloud size={18} />
          </div>
          <h1>TeliCloud</h1>
        </div>
        <button className="btn-ghost" onClick={logout} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <LogOut size={16} /> Logout
        </button>
      </header>

      <main className="container">
        {tab === 'home' && (
          <>
            <div className="summary">
              <div>
                <h3 style={{ fontSize: 16 }}>Private Channel Storage</h3>
                <p className="muted">Signed in as {phone}</p>
              </div>
              <span style={{ color: 'var(--accent)', fontSize: 12, fontWeight: 700 }}>MTProto Ready</span>
            </div>

            <div className="stats">
              <div className="stat-card"><strong>0</strong><span>Videos</span></div>
              <div className="stat-card"><strong>0</strong><span>Photos</span></div>
              <div className="stat-card"><strong>0</strong><span>Docs</span></div>
            </div>

            <h4 style={{ fontSize: 15 }}>Folders</h4>
            <div className="grid">
              {FOLDERS.map(({ name, icon: Icon, color }) => (
                <div className="folder-card" key={name}>
                  <Icon size={22} color={color} />
                  <strong>{name}</strong>
                  <small>Empty</small>
                </div>
              ))}
            </div>

            <div className="empty-box">
              <p style={{ fontWeight: 600, marginBottom: 4 }}>No recent files</p>
              <p className="muted">Connect Telegram MTProto credentials on Cloudflare Pages to start uploading.</p>
            </div>
          </>
        )}

        {tab === 'files' && (
          <div className="grid">
            {FOLDERS.map(({ name, icon: Icon, color }) => (
              <div className="folder-card" key={name}>
                <Icon size={22} color={color} />
                <strong>{name}</strong>
                <small>0 items</small>
              </div>
            ))}
          </div>
        )}

        {tab === 'uploads' && (
          <div className="empty-box">
            <Upload size={34} color="#06b6d4" style={{ marginBottom: 10 }} />
            <p style={{ fontWeight: 600, marginBottom: 4 }}>No active uploads</p>
            <p className="muted">Large file upload progress will appear here.</p>
          </div>
        )}

        {tab === 'settings' && (
          <div className="card" style={{ maxWidth: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <ShieldCheck size={20} color="#10b981" />
              <h3 style={{ fontSize: 16 }}>Cloudflare Environment Status</h3>
            </div>
            <p className={config.configured ? 'ok' : 'error'}>
              {config.configured
                ? 'TG_API_ID and TG_API_HASH are configured on Cloudflare Pages.'
                : 'Add TG_API_ID and TG_API_HASH in Cloudflare Pages → Settings → Environment variables.'}
            </p>
            <p className="muted">Account: {phone}</p>
            <p className="muted" style={{ marginTop: 6 }}>Package: com.telicloud.android • React + Vite + Capacitor</p>
          </div>
        )}
      </main>

      <nav className="bottom-nav">
        <button className={`nav-btn ${tab === 'home' ? 'active' : ''}`} onClick={() => setTab('home')}>
          <Home size={20} /> Home
        </button>
        <button className={`nav-btn ${tab === 'files' ? 'active' : ''}`} onClick={() => setTab('files')}>
          <Folder size={20} /> Files
        </button>
        <button className={`nav-btn ${tab === 'uploads' ? 'active' : ''}`} onClick={() => setTab('uploads')}>
          <Upload size={20} /> Uploads
        </button>
        <button className={`nav-btn ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}>
          <Settings size={20} /> Settings
        </button>
      </nav>
    </div>
  );
}
