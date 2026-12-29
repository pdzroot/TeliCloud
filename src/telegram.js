let activeClient = null;
let pendingPhoneCodeHash = null;
let pendingPhone = null;
let pendingCreds = null;
let gramJSCache = null;
let sessionRevokedHandler = null;

export function setSessionRevokedHandler(fn) {
  sessionRevokedHandler = fn;
}

const REVOKED_ERRORS = [
  'AUTH_KEY_UNREGISTERED',
  'SESSION_REVOKED',
  'AUTH_KEY_INVALID',
  'USER_DEACTIVATED',
  'USER_DEACTIVATED_BAN',
  'SESSION_EXPIRED',
];

function checkRevoked(err) {
  const code = String(err?.errorMessage || err?.message || '');
  if (REVOKED_ERRORS.some((key) => code.includes(key))) {
    if (sessionRevokedHandler) sessionRevokedHandler();
    return true;
  }
  return false;
}

async function loadGramJS() {
  if (gramJSCache) return gramJSCache;
  const [{ Buffer }, { Api, TelegramClient }, { StringSession }, { CustomFile }] = await Promise.all([
    import('buffer'),
    import('telegram'),
    import('telegram/sessions'),
    import('telegram/client/uploads'),
  ]);
  if (typeof window !== 'undefined') {
    window.Buffer = window.Buffer || Buffer;
    window.global = window.global || window;
    window.process = window.process || { env: {} };
  }
  gramJSCache = { Buffer, Api, TelegramClient, StringSession, CustomFile };
  return gramJSCache;
}

async function resolveConfig(customApiId, customApiHash) {
  const idStr = String(customApiId || '').trim();
  const hashStr = String(customApiHash || '').trim();
  if (idStr || hashStr) {
    if (!idStr || !hashStr) {
      throw new Error('Please enter both Custom API ID and API Hash.');
    }
    const parsedId = Number(idStr);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      throw new Error('Custom API ID must be a valid positive number.');
    }
    if (hashStr.length < 16) {
      throw new Error('Custom API Hash looks invalid. Copy it directly from my.telegram.org.');
    }
    return { apiId: parsedId, apiHash: hashStr };
  }
  const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.protocol === 'capacitor:');
  const url = isLocal ? 'https://telicloud.pages.dev/api/config' : '/api/config';
  const res = await fetch(url);
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !contentType.includes('application/json')) {
    throw new Error('Unable to load server config. Please enter your API ID & API Hash under Custom API Credentials.');
  }
  const data = await res.json();
  if (!data.apiId || !data.apiHash) {
    throw new Error('Please enter your API ID & API Hash under Custom API Credentials.');
  }
  return { apiId: Number(data.apiId), apiHash: String(data.apiHash).trim() };
}

async function getClient() {
  if (activeClient && activeClient.connected) return activeClient;
  const savedSession = localStorage.getItem('telicloud_session') || '';
  if (!savedSession) throw new Error('Please sign in again.');
  const savedApiId = localStorage.getItem('telicloud_api_id');
  const savedApiHash = localStorage.getItem('telicloud_api_hash');
  const { apiId, apiHash } = await resolveConfig(savedApiId, savedApiHash);
  const { TelegramClient, StringSession } = await loadGramJS();
  const client = new TelegramClient(new StringSession(savedSession), apiId, apiHash, {
    connectionRetries: 3,
    useWSS: true,
    deviceModel: 'TeliCloud',
    systemVersion: 'Android',
    appVersion: '',
  });
  await client.connect();
  activeClient = client;
  return client;
}

async function fetchProfileWithPhoto(client, phone) {
  const { Buffer } = await loadGramJS();
  const me = await client.getMe();
  let photoUrl = '';
  try {
    const photoBuf = await client.downloadProfilePhoto(me, { isBig: false });
    if (photoBuf && photoBuf.length > 0) {
      photoUrl = `data:image/jpeg;base64,${Buffer.from(photoBuf).toString('base64')}`;
    }
  } catch (_) {
    // No profile photo set on Telegram
  }
  return {
    id: me.id?.toString() || '',
    name: [me.firstName, me.lastName].filter(Boolean).join(' ') || me.username || 'User',
    username: me.username || '',
    phone: phone || me.phone || '',
    photoUrl,
  };
}

export async function sendTelegramCode(phone, customApiId, customApiHash) {
  const creds = await resolveConfig(customApiId, customApiHash);
  const { TelegramClient, StringSession } = await loadGramJS();
  if (activeClient) {
    try { await activeClient.disconnect(); } catch (_) {}
    activeClient = null;
  }
  const client = new TelegramClient(new StringSession(''), creds.apiId, creds.apiHash, {
    connectionRetries: 3,
    useWSS: true,
    deviceModel: 'TeliCloud',
    systemVersion: 'Android',
    appVersion: '',
  });
  await client.connect();
  const result = await client.sendCode(creds, phone);
  activeClient = client;
  pendingPhoneCodeHash = result.phoneCodeHash;
  pendingPhone = phone;
  pendingCreds = creds;
  if (customApiId && customApiHash) {
    localStorage.setItem('telicloud_api_id', String(creds.apiId));
    localStorage.setItem('telicloud_api_hash', creds.apiHash);
  }
  return true;
}

export async function verifyTelegramCode(code) {
  if (!activeClient || !pendingPhoneCodeHash || !pendingPhone) {
    throw new Error('Session expired. Please request a new code.');
  }
  if (!activeClient.connected) {
    await activeClient.connect();
  }
  const { Api } = await loadGramJS();
  try {
    await activeClient.invoke(
      new Api.auth.SignIn({
        phoneNumber: pendingPhone,
        phoneCodeHash: pendingPhoneCodeHash,
        phoneCode: code,
      })
    );
    const me = await activeClient.getMe();
    const session = activeClient.session.save();
    return {
      needsPassword: false,
      session,
      profile: {
        id: me.id?.toString() || '',
        name: [me.firstName, me.lastName].filter(Boolean).join(' ') || me.username || 'User',
        username: me.username || '',
        phone: pendingPhone || me.phone || '',
        photoUrl: '',
      },
    };
  } catch (err) {
    const codeMsg = String(err?.errorMessage || '');
    if (codeMsg === 'SESSION_PASSWORD_NEEDED') {
      return { needsPassword: true };
    }
    if (codeMsg === 'PHONE_CODE_INVALID') {
      throw new Error('Incorrect OTP code. Please check the code in your Telegram app and try again.');
    }
    if (codeMsg === 'PHONE_CODE_EXPIRED') {
      throw new Error('This OTP code has expired. Tap "Resend Code" to get a new one.');
    }
    if (codeMsg.includes('FLOOD_WAIT')) {
      throw new Error('Too many attempts. Please wait a few moments and try again.');
    }
    throw new Error('Incorrect OTP code. Please check your Telegram app and try again.');
  }
}

export async function verifyTelegram2FA(password) {
  if (!activeClient) throw new Error('Session expired. Please start again.');
  if (!activeClient.connected) {
    await activeClient.connect();
  }
  const creds = pendingCreds || (await resolveConfig(
    localStorage.getItem('telicloud_api_id'),
    localStorage.getItem('telicloud_api_hash')
  ));
  await activeClient.signInWithPassword(creds, {
    password: async () => password,
    onError: (e) => { throw e; },
  });
  const me = await activeClient.getMe();
  const session = activeClient.session.save();
  return {
    session,
    profile: {
      id: me.id?.toString() || '',
      name: [me.firstName, me.lastName].filter(Boolean).join(' ') || me.username || 'User',
      username: me.username || '',
      phone: pendingPhone || me.phone || '',
      photoUrl: '',
    },
  };
}

export async function uploadToSavedMessages(file, onProgress) {
  const client = await getClient();
  const { Buffer, CustomFile } = await loadGramJS();
  const arrayBuffer = await file.arrayBuffer();
  const customFile = new CustomFile(
    file.name,
    file.size,
    '',
    Buffer.from(arrayBuffer)
  );
  const result = await client.sendFile('me', {
    file: customFile,
    caption: file.name,
    forceDocument: !file.type.startsWith('image/') && !file.type.startsWith('video/'),
    progressCallback: (progress) => {
      if (onProgress) onProgress(Math.min(100, Math.round(progress * 100)));
    },
  });
  return {
    id: result.id,
    name: file.name,
    size: file.size,
    type: file.type || 'application/octet-stream',
    date: new Date().toLocaleDateString(),
  };
}

const thumbCache = new Map();

export async function downloadThumbnail(msgId) {
  if (thumbCache.has(msgId)) return thumbCache.get(msgId);
  const client = await getClient();
  const messages = await client.getMessages('me', { ids: [msgId] });
  const msg = messages?.[0];
  if (!msg || !msg.media) return '';
  try {
    // Pick a crisp medium thumbnail instead of index 0 (stripped tiny blur)
    const sizes = msg.photo?.sizes || msg.media?.photo?.sizes || msg.document?.thumbs || msg.media?.document?.thumbs || [];
    let chosenThumb = 1;
    for (let i = sizes.length - 1; i >= 0; i -= 1) {
      const s = sizes[i];
      if (s?.type === 'm' || s?.type === 'x' || s?.type === 'y' || (s?.w && s.w >= 200)) {
        chosenThumb = s;
        break;
      }
    }
    const data = await client.downloadMedia(msg, { thumb: chosenThumb });
    if (!data || data.length === 0) return '';
    const blob = new Blob([data], { type: 'image/jpeg' });
    const url = URL.createObjectURL(blob);
    thumbCache.set(msgId, url);
    return url;
  } catch (_) {
    try {
      const data = await client.downloadMedia(msg, { thumb: 1 });
      if (!data) return '';
      const blob = new Blob([data], { type: 'image/jpeg' });
      const url = URL.createObjectURL(blob);
      thumbCache.set(msgId, url);
      return url;
    } catch (__) {
      return '';
    }
  }
}

const previewCache = new Map();

function guessMimeType(fileName = '', mimeType = '') {
  if (mimeType && mimeType !== 'application/octet-stream') return mimeType;
  const lower = String(fileName).toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.mp4') || lower.endsWith('.m4v')) return 'video/mp4';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.mkv')) return 'video/x-matroska';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.apk')) return 'application/vnd.android.package-archive';
  return mimeType || 'application/octet-stream';
}

export async function downloadSavedMessage(msgId, mimeType = 'application/octet-stream', onProgress, fileName = '') {
  const cached = previewCache.get(msgId);
  if (cached) {
    if (onProgress) onProgress(100);
    return cached;
  }
  const client = await getClient();
  const messages = await client.getMessages('me', { ids: [msgId] });
  const msg = messages?.[0];
  if (!msg || !msg.media) throw new Error('File not found in Saved Messages.');
  const totalSize = Number(msg.document?.size || msg.media?.document?.size || 0);
  const data = await client.downloadMedia(msg, {
    fileSize: totalSize > 0 ? totalSize : undefined,
    progressCallback: (received, total) => {
      const denom = Number(total || totalSize || 0);
      if (onProgress && denom > 0) {
        const pct = Math.min(100, Math.round((Number(received) / denom) * 100));
        onProgress(pct);
      }
    },
  });
  if (!data || data.length === 0) throw new Error('Could not load this file. Please try again.');
  const resolvedMime = guessMimeType(fileName, mimeType || msg.document?.mimeType || msg.media?.document?.mimeType || '');
  const blob = new Blob([data], { type: resolvedMime });
  const url = URL.createObjectURL(blob);
  previewCache.set(msgId, url);
  return url;
}

export async function listSavedMessages(limit = 25) {
  try {
    const client = await getClient();
    const messages = await client.getMessages('me', { limit });
    const files = [];
    for (const m of messages) {
      if (!m.media) continue;
      const doc = m.document || m.media?.document;
      const photo = m.photo || m.media?.photo;
      if (doc) {
        const nameAttr = doc.attributes?.find((a) => a.fileName);
        files.push({
          id: m.id,
          name: nameAttr?.fileName || m.message || `file_${m.id}`,
          size: Number(doc.size || 0),
          type: doc.mimeType || 'application/octet-stream',
          date: m.date ? new Date(m.date * 1000).toLocaleDateString() : '',
        });
      } else if (photo) {
        files.push({
          id: m.id,
          name: m.message || `PHOTO_${m.id}.jpg`,
          size: 0,
          type: 'image/jpeg',
          date: m.date ? new Date(m.date * 1000).toLocaleDateString() : '',
        });
      }
    }
    return files;
  } catch (err) {
    checkRevoked(err);
    throw err;
  }
}

export async function refreshProfile() {
  try {
    const client = await getClient();
    return await fetchProfileWithPhoto(client, localStorage.getItem('telicloud_phone') || '');
  } catch (err) {
    checkRevoked(err);
    throw err;
  }
}

export async function exportQrLoginToken(customApiId, customApiHash) {
  const creds = await resolveConfig(customApiId, customApiHash);
  const { Api, TelegramClient, StringSession, Buffer } = await loadGramJS();
  if (activeClient) {
    try { await activeClient.disconnect(); } catch (_) {}
    activeClient = null;
  }
  const client = new TelegramClient(new StringSession(''), creds.apiId, creds.apiHash, {
    connectionRetries: 3,
    useWSS: true,
    deviceModel: 'TeliCloud',
    systemVersion: 'Android',
    appVersion: '',
  });
  await client.connect();
  const res = await client.invoke(
    new Api.auth.ExportLoginToken({
      apiId: creds.apiId,
      apiHash: creds.apiHash,
      exceptIds: [],
    })
  );
  activeClient = client;
  pendingCreds = creds;
  if (res.token) {
    const b64 = Buffer.from(res.token).toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    return {
      loginUrl: `tg://login?token=${b64}`,
      expires: res.expires || 0,
    };
  }
  throw new Error('Could not generate QR login token.');
}

export async function acceptQrLoginToken(raw) {
  const match = String(raw || '').match(/token=([A-Za-z0-9_-]+)/);
  if (!match) {
    throw new Error('Invalid QR code. Scan the TeliCloud Web login QR.');
  }
  const base64 = match[1].replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const { Api, Buffer } = await loadGramJS();
  const client = await getClient();
  const tokenBytes = Buffer.from(padded, 'base64');
  await client.invoke(new Api.auth.AcceptLoginToken({ token: tokenBytes }));
  return true;
}

export async function logoutTelegram() {
  if (activeClient) {
    try { await activeClient.disconnect(); } catch (_) {}
  }
  activeClient = null;
  pendingPhoneCodeHash = null;
  pendingPhone = null;
  pendingCreds = null;
}
