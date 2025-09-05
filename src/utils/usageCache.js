// Smart caching for usage activity data
// Caches historical data for 24 hours, refreshes today's data every 3 minutes

const USAGE_CACHE_KEY = 'usage_activity_cache';
const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours for historical data
const TODAY_REFRESH_INTERVAL = 3 * 60 * 1000; // 3 minutes for today's data

export function getCachedUsageData() {
  try {
    const cachedData = localStorage.getItem(USAGE_CACHE_KEY);
    if (!cachedData) return null;
    
    const { timestamp, data, lastTodayRefresh, cacheDate } = JSON.parse(cachedData);
    const now = Date.now();
    const todayStr = getTodayDateUTC();
    
    // Check if cache is completely expired
    if (now - timestamp > CACHE_DURATION) {
      localStorage.removeItem(USAGE_CACHE_KEY);
      return null;
    }
    
    // Check if we've crossed into a new UTC day - if so, invalidate cache
    if (cacheDate && cacheDate !== todayStr) {
      localStorage.removeItem(USAGE_CACHE_KEY);
      return null;
    }
    
    // CRITICAL FIX: Validate cache data integrity
    if (!data || !Array.isArray(data)) {
      localStorage.removeItem(USAGE_CACHE_KEY);
      return null;
    }
    
    // Check if cache has the correct number of days (should be 7 for full cache)
    if (data.length < 7) {
      localStorage.removeItem(USAGE_CACHE_KEY);
      return null;
    }
    
    // Validate that cache includes today's date
    const hasTodaysDate = data.some(day => day.date === todayStr);
    if (!hasTodaysDate) {
      localStorage.removeItem(USAGE_CACHE_KEY);
      return null;
    }
    
    // Check if today's data needs refresh
    const needsTodayRefresh = !lastTodayRefresh || (now - lastTodayRefresh > TODAY_REFRESH_INTERVAL);
    
    return {
      data,
      needsTodayRefresh,
      cacheAge: now - timestamp
    };
  } catch (error) {
    console.warn('Failed to read usage cache:', error);
    localStorage.removeItem(USAGE_CACHE_KEY);
    return null;
  }
}

export function cacheUsageData(usageData, todayOnly = false) {
  try {
    const now = Date.now();
    const todayStr = getTodayDateUTC();
    
    if (todayOnly) {
      // For today-only updates, get existing cache WITHOUT calling getCachedUsageData()
      // to avoid recursion and ensure we only update today's data
      const cachedDataRaw = localStorage.getItem(USAGE_CACHE_KEY);
      if (cachedDataRaw) {
        try {
          const existingCache = JSON.parse(cachedDataRaw);
          
          // Verify the existing cache is still valid for today
          if (existingCache.cacheDate === todayStr && existingCache.data) {
            // Update only today's entry in the existing data
            const updatedData = existingCache.data.map(day => {
              if (day.date === todayStr) {
                // Find today's data from the new fetch
                const todayData = usageData.find(d => d.date === todayStr);
                return todayData || day;
              }
              return day;
            });
            
            const cacheEntry = {
              timestamp: existingCache.timestamp, // Keep original cache timestamp
              data: updatedData,
              lastTodayRefresh: now, // Update only the today refresh timestamp
              cacheDate: todayStr
            };
            
            localStorage.setItem(USAGE_CACHE_KEY, JSON.stringify(cacheEntry));
            return;
          }
        } catch (error) {
          console.warn('Error parsing existing cache for today-only update:', error);
        }
      }
      
      // If no valid existing cache, fall through to full cache
    }
    
    // Full cache update (new data or fallback from todayOnly)
    const cacheEntry = { 
      timestamp: now, 
      data: usageData, 
      lastTodayRefresh: now,
      cacheDate: todayStr
    };
    
    localStorage.setItem(USAGE_CACHE_KEY, JSON.stringify(cacheEntry));
  } catch (error) {
    console.warn('Failed to cache usage data:', error);
  }
}

export function clearUsageCache() {
  try {
    localStorage.removeItem(USAGE_CACHE_KEY);
  } catch (error) {
    console.warn('Failed to clear usage cache:', error);
  }
}

export function debugCacheState() {
  try {
    const cachedData = localStorage.getItem(USAGE_CACHE_KEY);
    if (!cachedData) {
      console.log('🔍 DEBUG: No cache found');
      return null;
    }
    
    const parsed = JSON.parse(cachedData);
    const todayStr = getTodayDateUTC();
    const now = Date.now();
    
    // Generate expected 7-day window for comparison
    const today = new Date();
    const todayUTC = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    const expectedDates = [];
    
    for (let i = 6; i >= 0; i--) {
      const date = new Date(todayUTC);
      date.setUTCDate(todayUTC.getUTCDate() - i);
      expectedDates.push(date.toISOString().split('T')[0]);
    }
    
    console.log('🔍 DEBUG Cache State:', {
      cacheDate: parsed.cacheDate,
      todayStr,
      dayMatch: parsed.cacheDate === todayStr,
      dataLength: parsed.data?.length || 0,
      expectedLength: 7,
      lengthCorrect: (parsed.data?.length || 0) === 7,
      cacheAge: Math.round((now - parsed.timestamp) / 1000 / 60) + ' minutes',
      lastTodayRefresh: parsed.lastTodayRefresh ? 
        Math.round((now - parsed.lastTodayRefresh) / 1000 / 60) + ' minutes ago' : 'never',
      cachedDates: parsed.data?.map(d => d.date) || [],
      expectedDates,
      dateRangeCorrect: JSON.stringify((parsed.data?.map(d => d.date) || []).sort()) === JSON.stringify(expectedDates.sort())
    });
    
    return parsed;
  } catch (error) {
    console.error('🔍 DEBUG: Error reading cache:', error);
    return null;
  }
}

// Expose debug function globally for manual testing
if (typeof window !== 'undefined') {
  window.debugUsageCache = debugCacheState;
  window.clearUsageCache = clearUsageCache;
}

export function getTodayDateUTC() {
  const today = new Date();
  return new Date(Date.UTC(
    today.getUTCFullYear(), 
    today.getUTCMonth(), 
    today.getUTCDate()
  )).toISOString().split('T')[0];
}
