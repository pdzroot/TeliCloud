import React, { useEffect, useRef, useState } from 'react';
import {
  Cloud, Menu, Home, Folder, Image as ImageIcon,
  ArrowUpRight, Settings, Plus, Video, FileText, HardDrive,
  LogOut, ShieldCheck, KeyRound, ChevronDown, ChevronUp,
  RefreshCw, File, X, Download, Package,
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
  const [files, setFiles] = useState([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [uploadState, setUploadState] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const [thumbs, setThumbs] = useState({});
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

  const loadFilesAndProfile = async () => {
    setLoadingFiles(true);
    try {
      const list = await listSavedMessages(30);
      setFiles(list);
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
    if (profile) loadFilesAndProfile();
  }, []);

  useEffect(() => {
    if (tab !== 'gallery' || files.length === 0) return;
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
        localStorage.setItem('telicloud_phone', fullPhone);
        localStorage.setItem('telicloud_profile', JSON.stringify(res.profile));
        setProfile(res.profile);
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

  const handleFilePicked = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setTab('transfers');
    setUploadState({ name: file.name, pct: 0, error: '' });
    try {
      const uploaded = await uploadToSavedMessages(file, (pct) => {
        setUploadState({ name: file.name, pct, error: '' });
      });
      setFiles((prev) => [uploaded, ...prev]);
      setUploadState({ name: file.name, pct: 100, done: true, error: '' });
    } catch (err) {
      setUploadState({
        name: file.name,
        pct: 0,
        error: err?.message || 'Upload failed. Please try again.',
      });
    }
  };

  const openFilePreview = async (file) => {
    setPreview({ file, url: '', loading: true, error: '' });
    try {
      const url = await downloadSavedMessage(file.id, file.type);
      setPreview({ file, url, loading: false, error: '' });
    } catch (err) {
      setPreview({
        file,
        url: '',
        loading: false,
        error: err?.message || 'Unable to open file preview.',
      });
    }
  };

  const closePreview = () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
    setPreview(null);
  };

  const handleLogout = async () => {
    await logoutTelegram();
    localStorage.removeItem('telicloud_session');
    localStorage.removeItem('telicloud_profile');
    localStorage.removeItem('telicloud_phone');
    setProfile(null);
    setFiles([]);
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
  const totalBytes = files.reduce((acc, f) => acc + (f.size || 0), 0);

  return (
    <div className="app-shell">
      <input
        ref={fileInputRef}
        type="file"
        style={{ display: 'none' }}
        onChange={handleFilePicked}
      />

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

        {tab === 'files' && (
          <>
            <div className="section-head" style={{ marginTop: 6 }}><h3>FOLDERS</h3></div>
            <div className="grid-2" style={{ marginBottom: 18 }}>
              {FOLDERS.map(({ name, icon: Icon, color }) => (
                <div className="folder-tile" key={name}>
                  <Icon size={22} color={color} />
                  <strong>{name}</strong>
                  <small>Saved Messages</small>
                </div>
              ))}
            </div>
            {files.map((f) => (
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
            ))}
          </>
        )}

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
              <div className="section-head" style={{ marginTop: 6 }}>
                <h3>VIDEOS ({videoFiles.length})</h3>
              </div>
              {videoFiles.map((f) => (
                <div className="file-row" key={f.id} style={{ cursor: 'pointer' }} onClick={() => openFilePreview(f)}>
                  <div className="file-icon" style={{ color: '#7c3aed' }}><Video size={19} /></div>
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
              <div className="section-head" style={{ marginTop: 6 }}>
                <h3>DOCUMENTS ({docFiles.length})</h3>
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
              <ArrowUpRight size={34} color="#1a82f7" style={{ marginBottom: 8 }} />
              <p>Upload to Saved Messages</p>
              <p className="helper">Pick any photo, video, APK, PDF, or ZIP from your device.</p>
              <button className="btn-primary" onClick={() => fileInputRef.current?.click()}>
                + Choose File to Upload
              </button>
            </div>
          </div>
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
            <button className="btn-primary" style={{ marginTop: 6 }} onClick={handleLogout}>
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
          <ArrowUpRight size={19} /> UPLOAD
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
              <ArrowUpRight size={18} /> Upload
            </button>
            <button className={`drawer-item ${tab === 'settings' ? 'active' : ''}`} onClick={() => { setTab('settings'); setDrawerOpen(false); }}>
              <Settings size={18} /> Settings
            </button>
            <button className="drawer-item" onClick={() => { loadFilesAndProfile(); setDrawerOpen(false); }}>
              <RefreshCw size={18} /> Refresh Saved Messages
            </button>
            <div style={{ marginTop: 'auto' }}>
              <button className="drawer-item" style={{ color: '#dc2626' }} onClick={() => { setDrawerOpen(false); handleLogout(); }}>
                <LogOut size={18} /> Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {preview && (
        <div className="modal-backdrop" onClick={closePreview}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <strong>{preview.file.name}</strong>
              <button className="icon-btn" onClick={closePreview} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              {preview.loading ? (
                <div style={{ textAlign: 'center', color: '#cbd5e1' }}>
                  <div className="viewer-spinner" />
                  <p style={{ fontSize: 14, fontWeight: 600 }}>Loading from Saved Messages...</p>
                  <p style={{ fontSize: 12, opacity: 0.7, marginTop: 4 }}>
                    {formatBytes(preview.file.size)}
                  </p>
                </div>
              ) : preview.error ? (
                <p style={{ color: '#fca5a5', fontSize: 14 }}>{preview.error}</p>
              ) : preview.file.type?.startsWith('image/') ? (
                <img src={preview.url} alt={preview.file.name} />
              ) : preview.file.type?.startsWith('video/') ? (
                <video src={preview.url} controls playsInline autoPlay />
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
                <iframe src={preview.url} title={preview.file.name} />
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
            <div className="modal-foot">
              {preview.url && (
                <a
                  href={preview.url}
                  download={preview.file.name}
                  className="btn-primary"
                  style={{ width: 'auto', margin: 0, padding: '10px 18px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}
                >
                  <Download size={16} /> Download
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
