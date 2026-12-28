import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  HelpCircle,
  Smartphone,
  ShieldCheck,
  KeyRound,
  Upload,
  Image as ImageIcon,
  Video,
  FileText,
  Package,
  HardDrive,
  Lock,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';

export default function HelpPage({ mode = 'setup', onBack, onSwitch }) {
  const isSetup = mode === 'setup';

  return (
    <div className="help-page-shell">
      <header className="help-page-header">
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          <ArrowLeft size={19} />
        </button>
        <div className="help-page-title">
          <strong>{isSetup ? 'How to Setup' : 'Documentation'}</strong>
          <span>TeliCloud Complete Guide</span>
        </div>
        <div style={{ width: 38 }} />
      </header>

      <div className="help-page-tabs">
        <button
          type="button"
          className={`help-tab-btn ${isSetup ? 'active' : ''}`}
          onClick={() => onSwitch('setup')}
        >
          <HelpCircle size={15} /> How to Setup
        </button>
        <button
          type="button"
          className={`help-tab-btn ${!isSetup ? 'active' : ''}`}
          onClick={() => onSwitch('docs')}
        >
          <BookOpen size={15} /> Documentation
        </button>
      </div>

      <main className="help-page-body">
        {isSetup ? (
          <>
            <section className="help-hero-card">
              <div className="help-hero-badge">QUICK START GUIDE</div>
              <h2>Setup TeliCloud in 2 Minutes</h2>
              <p>
                TeliCloud connects directly to your own Telegram <strong>Saved Messages</strong> so
                you get unlimited, private cloud storage with built-in viewers for photos, videos,
                and PDFs.
              </p>
            </section>

            <section className="help-section">
              <div className="help-step-card">
                <div className="help-step-num">1</div>
                <div className="help-step-content">
                  <h3>
                    <Smartphone size={16} color="#1a82f7" /> Enter Your Telegram Number
                  </h3>
                  <p>
                    On the login screen, choose your country code (for example <strong>+91</strong>)
                    and enter the mobile number linked to your Telegram account.
                  </p>
                  <ul>
                    <li>Make sure Telegram is active on your phone or desktop.</li>
                    <li>Do not add spaces or extra leading zeros in the number.</li>
                  </ul>
                </div>
              </div>

              <div className="help-step-card">
                <div className="help-step-num">2</div>
                <div className="help-step-content">
                  <h3>
                    <CheckCircle2 size={16} color="#059669" /> Verify the 5-Digit OTP
                  </h3>
                  <p>
                    Tap <strong>Continue</strong>. Telegram will send a 5-digit verification code
                    inside your official Telegram app chat (not usually by SMS).
                  </p>
                  <ul>
                    <li>Enter the 5-digit OTP and tap <strong>Verify Code</strong> (or press Enter).</li>
                    <li>If the code did not arrive, wait a few seconds and tap <strong>Resend Code</strong>.</li>
                    <li>Use the top-left Back arrow anytime to change your phone number.</li>
                  </ul>
                </div>
              </div>

              <div className="help-step-card">
                <div className="help-step-num">3</div>
                <div className="help-step-content">
                  <h3>
                    <ShieldCheck size={16} color="#7c3aed" /> Two-Step Verification (If Enabled)
                  </h3>
                  <p>
                    If your Telegram account has a cloud password (2FA) turned on, TeliCloud will
                    ask for that password right after OTP verification.
                  </p>
                  <ul>
                    <li>This password is sent directly to Telegram MTProto servers to unlock your session.</li>
                    <li>TeliCloud never stores your password anywhere.</li>
                  </ul>
                </div>
              </div>

              <div className="help-step-card">
                <div className="help-step-num">4</div>
                <div className="help-step-content">
                  <h3>
                    <KeyRound size={16} color="#0891b2" /> Custom API Credentials (Optional)
                  </h3>
                  <p>
                    By default TeliCloud loads server config automatically. If you want to use your
                    own Telegram API credentials:
                  </p>
                  <ol>
                    <li>
                      Open{' '}
                      <a
                        href="https://my.telegram.org"
                        target="_blank"
                        rel="noreferrer"
                        className="help-inline-link"
                      >
                        my.telegram.org <ExternalLink size={12} />
                      </a>{' '}
                      and sign in with your Telegram number.
                    </li>
                    <li>Go to <strong>API development tools</strong> and create a new app.</li>
                    <li>Copy the <strong>API ID</strong> and <strong>API Hash</strong>.</li>
                    <li>
                      Expand <strong>Custom API Credentials (Optional)</strong> on the login screen
                      and paste both values before tapping Continue.
                    </li>
                  </ol>
                </div>
              </div>

              <div className="help-step-card">
                <div className="help-step-num">5</div>
                <div className="help-step-content">
                  <h3>
                    <Upload size={16} color="#1a82f7" /> Start Uploading & Viewing
                  </h3>
                  <p>
                    Once signed in, tap the blue <strong>+</strong> button or open the <strong>Upload</strong>{' '}
                    tab to pick any photo, video, PDF, APK, or ZIP file.
                  </p>
                  <ul>
                    <li>Everything is stored in your Telegram <strong>Saved Messages</strong>.</li>
                    <li>Open photos, stream videos, and read PDFs directly inside TeliCloud.</li>
                  </ul>
                </div>
              </div>

              <div className="help-step-card">
                <div className="help-step-num">6</div>
                <div className="help-step-content">
                  <h3>
                    <Lock size={16} color="#dc2626" /> Secure With Master PIN
                  </h3>
                  <p>
                    Go to <strong>Settings → Set 6-Digit Master PIN</strong> to lock access to your
                    vault on this device.
                  </p>
                </div>
              </div>
            </section>

            <section className="help-info-card warn">
              <AlertTriangle size={18} />
              <div>
                <strong>Troubleshooting Tip</strong>
                <p>
                  If you see a config error or OTP fails, check your internet connection, verify
                  your phone number with country code, or enter your own API ID &amp; API Hash
                  under Custom API Credentials.
                </p>
              </div>
            </section>
          </>
        ) : (
          <>
            <section className="help-hero-card docs">
              <div className="help-hero-badge">REFERENCE MANUAL</div>
              <h2>TeliCloud Documentation</h2>
              <p>
                Everything you need to know about privacy, storage limits, built-in viewers,
                navigation, and device security in TeliCloud.
              </p>
            </section>

            <section className="help-docs-card">
              <h3>
                <ShieldCheck size={17} color="#059669" /> Privacy & Architecture
              </h3>
              <p>
                TeliCloud is a client-side web and Android app that talks directly to Telegram via
                MTProto (WebSockets). There is no third-party file database storing your uploads.
              </p>
              <ul>
                <li><strong>Your session stays local:</strong> Saved in this device&apos;s local storage only.</li>
                <li><strong>Direct Telegram storage:</strong> Files live inside your own <em>Saved Messages</em>.</li>
                <li><strong>Zero file loss on logout:</strong> Signing out clears only local cache/session keys on this device.</li>
              </ul>
            </section>

            <section className="help-docs-card">
              <h3>
                <HardDrive size={17} color="#1a82f7" /> Storage Limits
              </h3>
              <div className="help-spec-grid">
                <div className="help-spec-item">
                  <span>Standard Account</span>
                  <strong>Up to 2 GB / file</strong>
                </div>
                <div className="help-spec-item">
                  <span>Telegram Premium</span>
                  <strong>Up to 4 GB / file</strong>
                </div>
                <div className="help-spec-item">
                  <span>Total Cloud Space</span>
                  <strong>Unlimited</strong>
                </div>
                <div className="help-spec-item">
                  <span>Auto Folders</span>
                  <strong>4 Smart Categories</strong>
                </div>
              </div>
            </section>

            <section className="help-docs-card">
              <h3>
                <RefreshCw size={17} color="#7c3aed" /> Built-in File Viewers & Smart Caching
              </h3>
              <p>
                TeliCloud caches opened previews in memory during your session so reopening files is
                instant without downloading them again.
              </p>
              <div className="help-feature-list">
                <div className="help-feature-row">
                  <div className="help-feature-icon" style={{ color: '#1a82f7' }}><ImageIcon size={18} /></div>
                  <div>
                    <strong>Photos Viewer</strong>
                    <p>Full-screen image viewer with instant thumbnail preview and Previous / Next arrows.</p>
                  </div>
                </div>
                <div className="help-feature-row">
                  <div className="help-feature-icon" style={{ color: '#7c3aed' }}><Video size={18} /></div>
                  <div>
                    <strong>Video Player</strong>
                    <p>Built-in HTML5 player with thumbnail poster, controls, and inline playback.</p>
                  </div>
                </div>
                <div className="help-feature-row">
                  <div className="help-feature-icon" style={{ color: '#0891b2' }}><FileText size={18} /></div>
                  <div>
                    <strong>Built-in PDF Reader</strong>
                    <p>Canvas-powered PDF.js renderer that displays every page clearly on Android and desktop with Zoom In / Zoom Out controls.</p>
                  </div>
                </div>
                <div className="help-feature-row">
                  <div className="help-feature-icon" style={{ color: '#059669' }}><Package size={18} /></div>
                  <div>
                    <strong>APK & Archive Files</strong>
                    <p>Dedicated package preview card with one-tap download for `.apk`, `.zip`, `.rar`, `.7z`, and backup files.</p>
                  </div>
                </div>
              </div>
            </section>

            <section className="help-docs-card">
              <h3>
                <ArrowLeft size={17} color="#0891b2" /> Back Button Navigation
              </h3>
              <p>TeliCloud handles the Android/browser Back button like a native app:</p>
              <ol className="help-ordered-list">
                <li>If a <strong>preview, drawer, or modal</strong> is open, Back closes it first.</li>
                <li>If you are inside a folder (<em>Photos, Videos, Documents, Backups</em>), Back returns to <strong>Files</strong>.</li>
                <li>If you are on another tab (<em>Gallery, Upload, Files, Settings</em>), Back returns to <strong>Home</strong>.</li>
                <li>On <strong>Home</strong>, pressing Back keeps you safely inside the app instead of exiting accidentally.</li>
              </ol>
            </section>

            <section className="help-docs-card">
              <h3>
                <Lock size={17} color="#dc2626" /> Frequently Asked Questions
              </h3>
              <div className="help-faq-item">
                <strong>Where are my uploaded files saved?</strong>
                <p>Every file is uploaded directly to your own Telegram account&apos;s Saved Messages chat.</p>
              </div>
              <div className="help-faq-item">
                <strong>Will logging out delete my files?</strong>
                <p>No. Logging out only removes the local session and PIN from this device. Your files remain safe on Telegram.</p>
              </div>
              <div className="help-faq-item">
                <strong>Why does PDF open directly instead of blank white screen?</strong>
                <p>TeliCloud uses an embedded PDF.js canvas engine instead of browser iframes, ensuring PDFs render cleanly on mobile WebViews.</p>
              </div>
            </section>
          </>
        )}

        <div className="help-page-footer">
          <button className="btn-primary" style={{ marginTop: 0 }} onClick={onBack}>
            Back to {isSetup ? 'Login' : 'App'}
          </button>
        </div>
      </main>
    </div>
  );
}
