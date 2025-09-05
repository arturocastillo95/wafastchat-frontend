import React from 'react';
import { CheckCircle, XCircle } from 'lucide-react';
import { setAccessToken } from '../utils/auth';

// --- Silent Refresh Page for Chrome Extension ---
export default function SilentRefreshPage() {
  const [status, setStatus] = React.useState('refreshing');
  const [accessToken, setAccessTokenState] = React.useState(null);
  const [error, setError] = React.useState(null);
  
  // API Configuration
  const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000';
  // Guard to prevent duplicate refresh attempts
  const hasAttemptedRef = React.useRef(false);

  React.useEffect(() => {
    if (hasAttemptedRef.current) {
      return;
    }
    hasAttemptedRef.current = true;

    const performSilentRefresh = async () => {
      try {
        // Create AbortController for request timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => {
          controller.abort();
        }, 10000); // 10 second timeout
        
        let refreshResp;
        try {
          // Attempt to refresh the token using httpOnly cookie
          refreshResp = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
            method: 'POST',
            credentials: 'include', // Sends httpOnly refresh cookie
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal
          });
          
          clearTimeout(timeoutId); // Clear timeout on response
          
        } catch (fetchError) {
          clearTimeout(timeoutId);
          
          if (fetchError.name === 'AbortError') {
            console.error('Silent refresh timed out after 10 seconds');
            setError('Request timed out after 10 seconds');
            setStatus('failed');
            
            // Notify extension of timeout
            notifyExtension({
              type: 'SILENT_REFRESH_FAILED',
              error: 'Request timed out after 10 seconds'
            });
            
            return;
          }
          
          throw fetchError; // Re-throw other fetch errors
        }

        if (refreshResp.ok) {
          const data = await refreshResp.json().catch(() => ({}));
          const newAccessToken = data.access_token || data.accessToken;
          
          if (newAccessToken) {
            // Store the new token
            setAccessToken(newAccessToken);
            setAccessTokenState(newAccessToken);
            setStatus('success');
            
            // Send the new token to Chrome extension
            notifyExtension({
              type: 'SILENT_REFRESH_SUCCESS',
              accessToken: newAccessToken
            });
            
            // Auto-close after 2 seconds
            setTimeout(() => {
              if (window.close) {
                window.close();
              }
            }, 2000);
            
          } else {
            throw new Error('No access token received from refresh response');
          }
        } else {
          console.error('❌ Refresh failed with status:', refreshResp.status);
          
          if (refreshResp.status === 401) {
            // Try fallback with existing token
            await tryFallbackToken();
          } else {
            throw new Error(`Refresh failed with status ${refreshResp.status}`);
          }
        }
      } catch (error) {
        console.error('❌ Silent refresh failed:', error);
        setError(error.message);
        setStatus('failed');
        
        // Notify extension of failure
        notifyExtension({
          type: 'SILENT_REFRESH_FAILED',
          error: error.message
        });
        
        // Auto-close after 3 seconds
        setTimeout(() => {
          if (window.close) {
            window.close();
          }
        }, 3000);
      }
    };

    // Helper function to try fallback with existing token
    const tryFallbackToken = async () => {
      const storedToken = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
      if (storedToken) {
        try {
          const testResp = await fetch(`${API_BASE_URL}/api/v1/users/me`, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${storedToken}`,
              'Content-Type': 'application/json',
            },
            credentials: 'include',
          });
          
          if (testResp.ok) {
            setAccessToken(storedToken);
            setAccessTokenState(storedToken);
            setStatus('success');
            
            // Send existing token to extension
            notifyExtension({
              type: 'SILENT_REFRESH_SUCCESS',
              accessToken: storedToken
            });
            
            // Auto-close after 2 seconds
            setTimeout(() => {
              if (window.close) {
                window.close();
              }
            }, 2000);
            
            return;
          }
        } catch (error) {
          console.error('Existing token also invalid:', error);
        }
      }
      
      throw new Error('Refresh token expired - user needs to log in again');
    };

    // Helper function to notify Chrome extension
    const notifyExtension = (message) => {
      try {
        if (typeof window !== 'undefined' && window.chrome && window.chrome.runtime && window.chrome.runtime.sendMessage) {
          const EXTENSION_ID = import.meta.env?.VITE_EXTENSION_ID || 'your-extension-id-here';
          
          if (EXTENSION_ID !== 'your-extension-id-here') {
            window.chrome.runtime.sendMessage(EXTENSION_ID, message, () => {
              if (window.chrome.runtime.lastError) {
                console.error('Error sending to extension:', window.chrome.runtime.lastError.message);
              }
            });
          } else {
            console.error('Extension ID not configured');
          }
        } else {
          console.error('Chrome extension API not available');
        }
      } catch (error) {
        console.error('Error notifying extension:', error);
      }
    };

    performSilentRefresh();
  }, [API_BASE_URL]);

  // Render appropriate status
  if (status === 'refreshing') {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <h2 className="text-lg font-semibold text-gray-800">Refreshing Token...</h2>
          <p className="text-sm text-gray-600">Please wait while we refresh your session</p>
        </div>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="flex items-center justify-center min-h-screen bg-green-50">
        <div className="text-center">
          <CheckCircle className="h-12 w-12 text-green-600 mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-gray-800">Token Refreshed Successfully</h2>
          <p className="text-sm text-gray-600">You can close this window</p>
          {accessToken && (
            <p className="text-xs text-gray-500 mt-2 font-mono">
              Token: {accessToken.substring(0, 20)}...
            </p>
          )}
        </div>
      </div>
    );
  }

  if (status === 'failed') {
    return (
      <div className="flex items-center justify-center min-h-screen bg-red-50">
        <div className="text-center">
          <XCircle className="h-12 w-12 text-red-600 mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-gray-800">Token Refresh Failed</h2>
          <p className="text-sm text-gray-600">Please log in again</p>
          {error && (
            <p className="text-xs text-red-600 mt-2 bg-red-100 p-2 rounded">
              Error: {error}
            </p>
          )}
        </div>
      </div>
    );
  }

  return null;
}
