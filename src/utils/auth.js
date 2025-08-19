// Simple auth token helpers with cross-tab persistence
export function getAccessToken() {
  return localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
}

export function setAccessToken(token) {
  try {
    localStorage.setItem('accessToken', token);
  } catch {
    // Fallback if localStorage unavailable
  }
  try {
    // Also mirror in sessionStorage for existing code paths
    sessionStorage.setItem('accessToken', token);
  } catch {
    // ignore
  }
}

export function clearAccessToken() {
  try {
    localStorage.removeItem('accessToken');
  } catch {
    // ignore
  }
  try {
    sessionStorage.removeItem('accessToken');
  } catch {
    // ignore
  }
}
