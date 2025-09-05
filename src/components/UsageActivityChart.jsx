import React, { useState, useEffect, useCallback, useRef } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { BarChart2 } from 'lucide-react';
import { getAccessToken } from '../utils/auth';
import { getCachedUsageData, cacheUsageData, getTodayDateUTC } from '../utils/usageCache';
import DashboardCard from './DashboardCard';

export default function UsageActivityChart({ subscriptions }) {
  const [usageData, setUsageData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const loadUsageStats = useCallback(async (todayOnly = false) => {
    try {
      if (!isMounted.current) return;
      setIsLoading(!todayOnly);
      
      const accessToken = getAccessToken();
      if (!accessToken) {
        console.warn('No access token found for usage stats');
        return;
      }

      const cachedData = getCachedUsageData();
      
      if (cachedData && !todayOnly) {
        
        if (!cachedData.needsTodayRefresh) {
          // Cache is fresh, use it
          if (isMounted.current) {
            setUsageData(cachedData.data);
            setIsLoading(false);
          }
          return;
        } else {
          // Cache needs today's data refresh - show cached data and continue with today-only refresh
          if (isMounted.current) {
            setUsageData(cachedData.data);
            setIsLoading(false);
          }
          
          // Schedule today-only refresh in background
          setTimeout(() => {
            if (isMounted.current) {
              loadUsageStats(true);
            }
          }, 100);
          return;
        }
      }

      const activeWhatsappNumbers = subscriptions?.filter(sub => 
        sub.status === 'active' && 
        sub.whatsappNumberId &&
        sub.number
      ) || [];

      if (activeWhatsappNumbers.length === 0) {
        if (isMounted.current) {
          setUsageData([]);
          setIsLoading(false);
        }
        return;
      }

      const statsPromises = activeWhatsappNumbers.map(async (sub) => {
        try {
          const days = todayOnly ? 1 : 7;
          const url = `${import.meta.env.VITE_API_BASE_URL}/api/v1/whatsapp/${sub.whatsappNumberId}/stats/detailed?days=${days}`;
          
          const response = await fetch(url, {
            headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
            credentials: 'include',
          });

          if (!response.ok) {
            console.warn(`Failed to fetch stats for WhatsApp ${sub.whatsappNumberId}:`, response.status);
            return null;
          }
          return await response.json();
        } catch (error) {
          console.warn(`Error fetching stats for WhatsApp ${sub.whatsappNumberId}:`, error);
          return null;
        }
      });

      const allStats = await Promise.all(statsPromises);
      const validStats = allStats.filter(stat => stat !== null);
      
      if (validStats.length === 0) {
        console.warn('No valid usage stats received');
        if (!todayOnly && isMounted.current) setUsageData([]);
        if (isMounted.current) setIsLoading(false);
        return;
      }

      const aggregatedStats = {};
      
      if (todayOnly) {
        const todayStr = getTodayDateUTC();
        const todayDate = new Date(todayStr + 'T00:00:00.000Z');
        const dayName = todayDate.toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' });
        aggregatedStats[todayStr] = { name: dayName, messages: 0, date: todayStr };
      } else {
        const today = new Date();
        const todayUTC = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
        for (let i = 6; i >= 0; i--) {
          const date = new Date(todayUTC);
          date.setUTCDate(todayUTC.getUTCDate() - i);
          const dateStr = date.toISOString().split('T')[0];
          const dayName = date.toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' });
          aggregatedStats[dateStr] = { name: dayName, messages: 0, date: dateStr };
        }
      }
      
      validStats.forEach((stat) => {
        stat.daily_stats?.forEach(dailyStat => {
          if (aggregatedStats[dailyStat.date]) {
            aggregatedStats[dailyStat.date].messages += dailyStat.count;
          }
        });
      });

      const chartData = Object.values(aggregatedStats)
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .map(({ name, messages, date }) => ({ name, messages, date }));

      if (!isMounted.current) return; // Final check before setting state

      if (todayOnly) {
        setUsageData(prevData => {
            const todayStr = getTodayDateUTC();
            const todayUpdate = chartData.find(d => d.date === todayStr);
            if (!todayUpdate) return prevData;

            const dayExists = prevData.some(day => day.date === todayStr);

            if (dayExists) {
                return prevData.map(day => day.date === todayStr ? todayUpdate : day);
            } else {
                return [...prevData, todayUpdate].sort((a, b) => new Date(a.date) - new Date(b.date));
            }
        });
        cacheUsageData(chartData, true);
      } else {
        setUsageData(chartData);
        cacheUsageData(chartData, false);
      }

    } catch (error) {
      console.error('Error loading usage stats:', error);
    } finally {
      if (isMounted.current) {
        setIsLoading(false);
      }
    }
  }, [subscriptions]);

  // Check for stale cache on mount and clear if needed
  useEffect(() => {
    const checkAndClearStaleCache = () => {
      try {
        const cachedDataRaw = localStorage.getItem('usage_activity_cache');
        if (cachedDataRaw) {
          const cachedData = JSON.parse(cachedDataRaw);
          const todayStr = getTodayDateUTC();
          
          // If cache is from a different day, clear it immediately
          if (cachedData.cacheDate && cachedData.cacheDate !== todayStr) {
            localStorage.removeItem('usage_activity_cache');
            return;
          }
          
          // Check if cache data doesn't include today's date
          if (cachedData.data && Array.isArray(cachedData.data)) {
            const hasTodaysDate = cachedData.data.some(day => day.date === todayStr);
            if (!hasTodaysDate) {
              localStorage.removeItem('usage_activity_cache');
              return;
            }
            
            // CRITICAL FIX: Check if cache has incomplete data (should be 7 days)
            if (cachedData.data.length < 7) {
              localStorage.removeItem('usage_activity_cache');
              return;
            }
            
            // Validate that cache contains the correct 7-day window ending with today
            const today = new Date();
            const todayUTC = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
            const expectedDates = [];
            
            for (let i = 6; i >= 0; i--) {
              const date = new Date(todayUTC);
              date.setUTCDate(todayUTC.getUTCDate() - i);
              expectedDates.push(date.toISOString().split('T')[0]);
            }
            
            const cachedDates = cachedData.data.map(d => d.date).sort();
            const expectedDatesSorted = expectedDates.sort();
            
            const datesMatch = JSON.stringify(cachedDates) === JSON.stringify(expectedDatesSorted);
            if (!datesMatch) {
              localStorage.removeItem('usage_activity_cache');
              return;
            }
          }
        }
      } catch (error) {
        console.warn('Error checking stale cache:', error);
        localStorage.removeItem('usage_activity_cache');
      }
    };
    
    checkAndClearStaleCache();
  }, []); // Run once on mount

  useEffect(() => {
    if (subscriptions && subscriptions.length > 0) {
      loadUsageStats();
    } else {
      setUsageData([]);
    }
  }, [subscriptions, loadUsageStats]);

  useEffect(() => {
    if (!subscriptions || subscriptions.length === 0) return;

    const interval = setInterval(() => {
      loadUsageStats(true); // Only refresh today
    }, 3 * 60 * 1000); // 3 minutes

    return () => clearInterval(interval);
  }, [subscriptions, loadUsageStats]);

  return (
    <DashboardCard
      title="Usage Activity"
      subtitle="Messages sent in the last 7 days from active licensed WhatsApp numbers"
      icon={<BarChart2 />}
      isLoading={isLoading}
    >
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={usageData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
            <XAxis 
              dataKey="name" 
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12, fill: '#6B7280' }}
            />
            <YAxis 
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12, fill: '#6B7280' }}
            />
            <Tooltip 
              contentStyle={{ 
                backgroundColor: '#1F2937',
                border: 'none',
                borderRadius: '8px',
                color: '#F9FAFB'
              }}
            />
            <Bar 
              dataKey="messages" 
              fill="#10B981"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </DashboardCard>
  );
}