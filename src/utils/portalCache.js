export const PORTAL_CACHE_KEY = 'subscription_portal_urls';
export const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes in ms

export function getCachedPortalUrls() {
  try {
    const cachedData = localStorage.getItem(PORTAL_CACHE_KEY);
    if (!cachedData) return null;

    const { timestamp, urls } = JSON.parse(cachedData);
    const now = Date.now();

    if (now - timestamp < CACHE_DURATION) {
      return urls;
    }
    return null;
  } catch {
    localStorage.removeItem(PORTAL_CACHE_KEY);
    return null;
  }
}

export function cachePortalUrls(licenses) {
  try {
    const urls = {};

    licenses.forEach((license) => {
      if (license.customer_portal_url && license.id) {
        urls[license.id] = license.customer_portal_url;
      }
    });

    const cacheData = { timestamp: Date.now(), urls };
    localStorage.setItem(PORTAL_CACHE_KEY, JSON.stringify(cacheData));
    return urls;
  } catch {
    return {};
  }
}

export function mergeCachedPortalUrls(licenses, cachedUrls) {
  if (!cachedUrls || Object.keys(cachedUrls).length === 0) {
    return licenses;
  }

  return licenses.map((license) => ({
    ...license,
    customer_portal_url: cachedUrls[license.id] || license.customer_portal_url,
  }));
}

export async function refreshPortalUrl(licenseId, accessToken, apiBaseUrl) {
  const response = await fetch(`${apiBaseUrl}/api/v1/licenses/${licenseId}/customer-portal`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(
      errorData.detail || errorData.message || `Failed to refresh portal URL: ${response.status}`
    );
  }

  const data = await response.json();

  // Update cache
  const cachedData = localStorage.getItem(PORTAL_CACHE_KEY);
  let cacheObj = { timestamp: Date.now(), urls: {} };

  if (cachedData) {
    try {
      cacheObj = JSON.parse(cachedData);
    } catch {
      // ignore parse errors; start fresh
    }
  }

  cacheObj.urls[licenseId] = data.customer_portal_url;
  cacheObj.timestamp = Date.now();
  localStorage.setItem(PORTAL_CACHE_KEY, JSON.stringify(cacheObj));

  return data.customer_portal_url;
}
