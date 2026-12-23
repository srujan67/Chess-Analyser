const API_URL = '/api/auth';

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials: 'same-origin',
    });
  } catch {
    throw new Error('Could not connect to the authentication service.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new Error(
      typeof payload?.message === 'string'
        ? payload.message
        : 'The authentication request could not be completed.',
    );
  }

  if (payload?.status !== 'ok') {
    throw new Error('The authentication service returned an unexpected response.');
  }
  return payload;
}

function postJson(path, body) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function getSession() {
  const payload = await request('/session');
  if (payload.user !== null && (!payload.user || typeof payload.user.id !== 'string')) {
    throw new Error('The authentication service returned an unexpected session.');
  }
  return payload.user;
}

export async function registerAccount({ username, email, password }) {
  const payload = await postJson('/register', { username, email, password });
  if (!payload.user || typeof payload.user.id !== 'string') {
    throw new Error('The authentication service returned an unexpected user.');
  }
  return payload.user;
}

export async function loginAccount({ identifier, password }) {
  const payload = await postJson('/login', { identifier, password });
  if (!payload.user || typeof payload.user.id !== 'string') {
    throw new Error('The authentication service returned an unexpected user.');
  }
  return payload.user;
}

export async function logoutAccount() {
  await postJson('/logout', {});
}
