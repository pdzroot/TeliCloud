import React, { useState } from 'react';
import {
  Cloud, Menu, Search, Home, Folder, Image as ImageIcon,
  ArrowUpRight, Settings, Plus, Video, FileText, HardDrive,
  LogOut, ShieldCheck,
} from 'lucide-react';
import {
  sendTelegramCode,
  verifyTelegramCode,
  verifyTelegram2FA,
  logoutTelegram,
} from './telegram';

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

export default function App() {
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [step, setStep] = useState(1);
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('home');
  const [profile, setProfile] = useState(() => {
    try {
      const saved = localStorage.getItem('telicloud_profile');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const fullPhone = `${countryCode}${phoneNumber.replace(/\D/g, '')}`;
  const maskedPhone = fullPhone.length > 6
    ? `${fullPhone.slice(0, 3)}••••••${fullPhone.slice(-4)}`
    : fullPhone;

  const handleSendOtp = async () => {
    setError('');
    const digits = phoneNumber.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 12) {
      setError('Please enter a valid mobile number.');
      return;
    }
    setBusy(true);
    try {
      await sendTelegramCode(fullPhone);
      setStep(2);
    } catch (e) {
      setError(e?.message || 'Could not send verification code. Please check your number.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    const code = otp.replace(/\D/g, '');
    if (code.length < 5) {
      setError('Please enter the 5-digit verification code sent by Telegram.');
      return;
    }
    setBusy(true);
    try {
      const res = await verifyTelegramCode(code);
      if (res.needsPassword) {
        setStep(3);
      } else {
        localStorage.setItem('telicloud_session', res.session);
        localStorage.setItem('telicloud_profile', JSON.stringify(res.profile));
        setProfile(res.profile);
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
      localStorage.setItem('telicloud_profile', JSON.stringify(res.profile));
      setProfile(res.profile);
    } catch (e) {
      setError(e?.message || 'Incorrect password.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await logoutTelegram();
    localStorage.removeItem('telicloud_session');
    localStorage.removeItem('telicloud_profile');
    setProfile(null);
    setStep(1);
    setOtp('');
    setPassword('');
    setError('');
  };

  if (!profile) {
    return (
      <div className="login-shell">
        <div className="brand-hero">
          <div className="brand-logo"><Cloud size={32} /></div>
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

              {error && <div className="alert-error">{error}</div>}
              <button className="btn-primary" disabled={busy} onClick={handleSendOtp}>
                {busy ? 'Sending Code...' : 'Continue'}
              </button>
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
                maxLength={6}
                placeholder="Enter 5-digit code"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              />
              {error && <div className="alert-error">{error}</div>}
              <button className="btn-primary" disabled={busy} onClick={handleVerifyOtp}>
                {busy ? 'Verifying...' : 'Verify Code'}
              </button>
              <div className="link-row">
                <button className="link-btn muted" onClick={() => { setStep(1); setError(''); }}>
                  ← Change Number
                </button>
                <button className="link-btn" disabled={busy} onClick={handleSendOtp}>Resend Code</button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="phone-pill">Two-step verification • {maskedPhone}</div>
              <label className="field-label">Password</label>
              <input
                className="input"
                type="password"
                placeholder="Enter your 2FA password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {error && <div className="alert-error">{error}</div>}
              <button className="btn-primary" disabled={busy} onClick={handleVerify2FA}>
                {busy ? 'Signing In...' : 'Sign In'}
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  const initials = (profile.name || 'U').slice(0, 2).toUpperCase();

  return (
    <div className="app-shell">
      <header className="topbar-pill">
        <button className="icon-btn" onClick={() => setTab('settings')} aria-label="Menu">
          <Menu size={19} />
        </button>
        <div className="topbar-title">TELI<span>CLOUD</span></div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button className="icon-btn" onClick={() => setTab('files')} aria-label="Search">
            <Search size={18} />
          </button>
          <button
            className="avatar-btn"
            onClick={() => setTab('settings')}
            title={profile.name}
            aria-label="Profile"
          >
            {initials}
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
                Private cloud storage synced with your account.
              </p>

              <div className="ring-wrap">
                <svg width="148" height="148" viewBox="0 0 148 148">
                  <circle cx="74" cy="74" r="60" fill="none" stroke="rgba(15,23,42,0.08)" strokeWidth="12" />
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
              <p className="helper">Tap the + button to upload photos, videos, or documents.</p>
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
            <p className="helper">Uploaded photos and videos will appear here.</p>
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
            <div className="profile-card">
              <div className="profile-avatar-lg">{initials}</div>
              <div>
                <h3 style={{ fontSize: 17 }}>{profile.name}</h3>
                <p className="helper" style={{ marginTop: 2 }}>ID: {profile.id}</p>
                <p className="helper" style={{ marginTop: 1 }}>{profile.phone}</p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <ShieldCheck size={18} color="#059669" />
              <span className="helper" style={{ margin: 0 }}>Your session stays privately on this device.</span>
            </div>
            <button className="btn-primary" style={{ marginTop: 6 }} onClick={handleLogout}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <LogOut size={16} /> Sign Out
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
