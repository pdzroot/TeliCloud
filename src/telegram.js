let activeClient = null;
let pendingPhoneCodeHash = null;
let pendingPhone = null;

async function loadGramJS() {
  const [{ Buffer }, { Api, TelegramClient }, { StringSession }] = await Promise.all([
    import('buffer'),
    import('telegram'),
    import('telegram/sessions'),
  ]);
  if (typeof window !== 'undefined') {
    window.Buffer = window.Buffer || Buffer;
    window.global = window.global || window;
    window.process = window.process || { env: {} };
  }
  return { Api, TelegramClient, StringSession };
}

async function getConfig() {
  const res = await fetch('/api/config');
  if (!res.ok) throw new Error('Unable to reach server config.');
  const data = await res.json();
  if (!data.apiId || !data.apiHash) {
    throw new Error('Server credentials are not configured yet.');
  }
  return { apiId: Number(data.apiId), apiHash: String(data.apiHash) };
}

export async function sendTelegramCode(phone) {
  const { apiId, apiHash } = await getConfig();
  const { TelegramClient, StringSession } = await loadGramJS();
  const session = new StringSession('');
  const client = new TelegramClient(session, apiId, apiHash, {
    connectionRetries: 3,
    useWSS: true,
  });
  await client.connect();
  const result = await client.sendCode({ apiId, apiHash }, phone);
  activeClient = client;
  pendingPhoneCodeHash = result.phoneCodeHash;
  pendingPhone = phone;
  return true;
}

export async function verifyTelegramCode(code) {
  if (!activeClient || !pendingPhoneCodeHash || !pendingPhone) {
    throw new Error('Session expired. Please request a new code.');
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
    const sessionString = activeClient.session.save();
    return {
      needsPassword: false,
      session: sessionString,
      profile: {
        id: me.id?.toString() || '',
        name: [me.firstName, me.lastName].filter(Boolean).join(' ') || me.username || 'User',
        username: me.username || '',
        phone: pendingPhone,
      },
    };
  } catch (err) {
    if (err?.errorMessage === 'SESSION_PASSWORD_NEEDED') {
      return { needsPassword: true };
    }
    throw new Error(err?.errorMessage || 'Invalid verification code.');
  }
}

export async function verifyTelegram2FA(password) {
  if (!activeClient) throw new Error('Session expired. Please start again.');
  const { apiId, apiHash } = await getConfig();
  await activeClient.signInWithPassword(
    { apiId, apiHash },
    {
      password: async () => password,
      onError: (e) => { throw e; },
    }
  );
  const me = await activeClient.getMe();
  const sessionString = activeClient.session.save();
  return {
    session: sessionString,
    profile: {
      id: me.id?.toString() || '',
      name: [me.firstName, me.lastName].filter(Boolean).join(' ') || me.username || 'User',
      username: me.username || '',
      phone: pendingPhone || '',
    },
  };
}

export async function logoutTelegram() {
  if (activeClient) {
    try { await activeClient.disconnect(); } catch (_) {}
  }
  activeClient = null;
  pendingPhoneCodeHash = null;
  pendingPhone = null;
}
