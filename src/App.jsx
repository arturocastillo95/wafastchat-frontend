import React, { useState, useEffect, useRef } from 'react';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import SilentRefreshPage from './pages/SilentRefreshPage';
import DashboardPage from './pages/DashboardPage';

// --- Test Extension Button (Development Only) ---
function TestExtensionButton() {
  const [isTestingRefresh, setIsTestingRefresh] = React.useState(false);
  const [testResult, setTestResult] = React.useState('');

  const handleTestTokenRefresh = async () => {
    setIsTestingRefresh(true);
    setTestResult('');
    
    try {
      // Send message to extension
      if (typeof window !== 'undefined' && window.chrome && window.chrome.runtime && window.chrome.runtime.sendMessage) {
        const EXTENSION_ID = import.meta.env?.VITE_EXTENSION_ID || 'your-extension-id-here';
        
        if (EXTENSION_ID !== 'your-extension-id-here') {
          const messageToSend = { type: 'TRIGGER_TOKEN_REFRESH_TEST' };
          
          window.chrome.runtime.sendMessage(
            EXTENSION_ID,
            messageToSend,
            () => {
              if (window.chrome.runtime.lastError) {
                setTestResult('⚠️ Extension not found - install your extension and try again');
                setIsTestingRefresh(false);
              } else {
                setTestResult('✅ Message sent to extension successfully');
                setIsTestingRefresh(false);
              }
            }
          );
        } else {
          setTestResult('⚠️ Extension ID not configured');
          setIsTestingRefresh(false);
        }
      } else {
        setTestResult('⚠️ Chrome extension API not available');
        setIsTestingRefresh(false);
      }
    } catch (error) {
      console.error('Error testing token refresh:', error);
      setTestResult('❌ Error: ' + error.message);
      setIsTestingRefresh(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-4 max-w-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-800">Extension Test</h3>
          <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">DEV</span>
        </div>
        
        <button
          onClick={handleTestTokenRefresh}
          disabled={isTestingRefresh}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white text-sm font-medium py-2 px-3 rounded transition-all duration-200 mb-2"
        >
          {isTestingRefresh ? (
            <div className="flex items-center justify-center">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
              Testing...
            </div>
          ) : (
            'Test Token Refresh'
          )}
        </button>
        
        {testResult && (
          <div className="text-xs p-2 bg-gray-50 rounded border">
            <div className="font-mono break-all">{testResult}</div>
          </div>
        )}
        
        <div className="text-xs text-gray-500 mt-2">
          <div>• Sends <code className="bg-gray-100 px-1 rounded">TRIGGER_TOKEN_REFRESH_TEST</code></div>
          <div>• Simulates extension behavior if no extension found</div>
          <div>• <strong>Check browser console for detailed logs</strong></div>
        </div>
      </div>
    </div>
  );
}

// Main App component
function App() {
  const [currentView, setCurrentView] = useState('login');
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error] = useState(null);
  const tokenSyncRef = useRef(null);

  // Enhanced tab synchronization
  useEffect(() => {
    const syncTokensAcrossTabs = () => {
      const currentToken = localStorage.getItem('accessToken');
      const currentUserId = localStorage.getItem('userId');
      const currentUserData = localStorage.getItem('userData');

      // Broadcast to all tabs
      const channel = new BroadcastChannel('auth-sync');
      channel.postMessage({
        type: 'AUTH_UPDATE',
        token: currentToken,
        userId: currentUserId,
        userData: currentUserData
      });
    };

    const handleStorageChange = (e) => {
      if (e.key === 'accessToken' || e.key === 'userId' || e.key === 'userData') {
        syncTokensAcrossTabs();
        
        // Re-evaluate user state
        setTimeout(() => {
          const token = localStorage.getItem('accessToken');
          if (token && !user) {
            const userData = localStorage.getItem('userData');
            if (userData) {
              try {
                setUser(JSON.parse(userData));
                setCurrentView('dashboard');
              } catch (error) {
                console.error('Error parsing user data:', error);
              }
            }
          } else if (!token && user) {
            setUser(null);
            setCurrentView('login');
          }
        }, 100);
      }
    };

    const handleBroadcastMessage = (event) => {
      const { type, token, userId, userData } = event.data;
      
      if (type === 'AUTH_UPDATE') {
        // Update current tab with new data
        if (token && userId && userData) {
          if (localStorage.getItem('accessToken') !== token) {
            localStorage.setItem('accessToken', token);
            localStorage.setItem('userId', userId);
            localStorage.setItem('userData', userData);
            
            try {
              const parsedUserData = JSON.parse(userData);
              setUser(parsedUserData);
              setCurrentView('dashboard');
            } catch (error) {
              console.error('Error parsing synced user data:', error);
            }
          }
        } else if (!token) {
          // Handle logout
          localStorage.removeItem('accessToken');
          localStorage.removeItem('userId');
          localStorage.removeItem('userData');
          setUser(null);
          setCurrentView('login');
        }
      }
    };

    // Set up listeners
    window.addEventListener('storage', handleStorageChange);
    const channel = new BroadcastChannel('auth-sync');
    channel.addEventListener('message', handleBroadcastMessage);

    // Store references for cleanup
    tokenSyncRef.current = { handleStorageChange, channel };

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      channel.removeEventListener('message', handleBroadcastMessage);
      channel.close();
    };
  }, [user]);

  // Chrome extension message listener
  useEffect(() => {
    const handleChromeMessage = (event) => {
      if (event.source !== window) return;
      
      const { type, data } = event.data;
      
      if (type === 'EXTENSION_TOKEN_UPDATE') {
        const { token, userId, userData } = data;
        
        if (token && userId && userData) {
          localStorage.setItem('accessToken', token);
          localStorage.setItem('userId', userId);
          localStorage.setItem('userData', JSON.stringify(userData));
          
          setUser(userData);
          setCurrentView('dashboard');
          
          // Sync to other tabs
          const channel = new BroadcastChannel('auth-sync');
          channel.postMessage({
            type: 'AUTH_UPDATE',
            token,
            userId: userId.toString(),
            userData: JSON.stringify(userData)
          });
          channel.close();
        }
      }
    };

    window.addEventListener('message', handleChromeMessage);
    
    return () => {
      window.removeEventListener('message', handleChromeMessage);
    };
  }, []);

    // Initial authentication check and URL parameter handling
  useEffect(() => {
    const checkAuth = async () => {
      try {
        // Check for registration token in URL
        const urlParams = new URLSearchParams(window.location.search);
        const registrationToken = urlParams.get('token');
        const silentRefresh = urlParams.get('silent_refresh');
        
        if (silentRefresh === 'true') {
          // Extension triggered silent refresh
          setCurrentView('silent-refresh');
          setIsLoading(false);
          return;
        }
        
        if (registrationToken && window.location.pathname === '/complete-registration') {
          // User has a registration token, go to registration
          setCurrentView('register');
          setIsLoading(false);
          return;
        }
        
        const token = localStorage.getItem('accessToken');
        const userData = localStorage.getItem('userData');
        
        if (token && userData) {
          const parsedUserData = JSON.parse(userData);
          setUser(parsedUserData);
          setCurrentView('dashboard');
        }
      } catch (error) {
        console.error('Auth check error:', error);
        localStorage.removeItem('accessToken');
        localStorage.removeItem('userId');
        localStorage.removeItem('userData');
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, []);

  const handleLogin = (userData) => {
    // Store user data in localStorage for persistence across page refreshes
    localStorage.setItem('userData', JSON.stringify(userData));
    if (userData.accessToken) {
      localStorage.setItem('accessToken', userData.accessToken);
    }
    
    setUser(userData);
    setCurrentView('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('userId');
    localStorage.removeItem('userData');
    
    // Clear tokens in Chrome extension
    try {
      if (typeof window !== 'undefined' && window.chrome && window.chrome.runtime && window.chrome.runtime.sendMessage) {
        const EXTENSION_ID = import.meta.env?.VITE_EXTENSION_ID || 'your-extension-id-here';
        
        if (EXTENSION_ID !== 'your-extension-id-here') {
          window.chrome.runtime.sendMessage(
            EXTENSION_ID,
            {
              type: 'CLEAR_TOKENS'
            },
            () => {
              if (window.chrome.runtime.lastError) {
                // Extension not available
              }
            }
          );
        }
      }
    } catch (error) {
      console.error('Error clearing tokens in Chrome extension:', error);
    }
    
    setUser(null);
    setCurrentView('login');
    
    // Sync logout across tabs
    const channel = new BroadcastChannel('auth-sync');
    channel.postMessage({
      type: 'AUTH_UPDATE',
      token: null,
      userId: null,
      userData: null
    });
    channel.close();
  };

  const handleRegister = () => {
    setCurrentView('login');
  };

  const handleForgotPassword = () => {
    setCurrentView('login');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-red-600 text-center">
          <p>An error occurred: {error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {currentView === 'register' && (
        <RegisterPage 
          onRegisterSuccess={handleRegister}
          goToLogin={() => setCurrentView('login')}
        />
      )}
      
      {currentView === 'login' && (
        <LoginPage 
          onLoginSuccess={handleLogin}
          goToForgotPassword={() => setCurrentView('forgot-password')}
        />
      )}
      
      {currentView === 'forgot-password' && (
        <ForgotPasswordPage 
          onResetSuccess={handleForgotPassword}
          onSwitchToLogin={() => setCurrentView('login')}
        />
      )}
      
      {currentView === 'silent-refresh' && (
        <SilentRefreshPage />
      )}
      
      {currentView === 'dashboard' && user && (
        <DashboardPage 
          user={user}
          onLogout={handleLogout}
        />
      )}
      
      {import.meta.env.DEV && <TestExtensionButton />}
    </div>
  );
}

export default App;
