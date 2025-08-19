import React, { useState } from 'react';
import InputField from './components/InputField'
import DashboardCard from './components/DashboardCard'
import { PORTAL_CACHE_KEY, getCachedPortalUrls, cachePortalUrls, mergeCachedPortalUrls } from './utils/portalCache'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { User, Mail, Lock, Phone, ArrowRight, BarChart2, CreditCard, Settings, LogOut, CheckCircle } from 'lucide-react';
import { validateMobile } from './utils/phone';
import SubscriptionItem from './components/SubscriptionItem';
import EditSubscriptionModal from './components/EditSubscriptionModal';
import { getAccessToken, setAccessToken, clearAccessToken } from './utils/auth';

// Phone helpers moved to ./utils/phone

// --- Portal URL Caching Functions are now imported from ./utils/portalCache ---

// --- Mock Data ---
const initialUsageData = [
  { name: 'Mon', messages: 65 },
  { name: 'Tue', messages: 59 },
  { name: 'Wed', messages: 80 },
  { name: 'Thu', messages: 81 },
  { name: 'Fri', messages: 56 },
  { name: 'Sat', messages: 55 },
  { name: 'Sun', messages: 40 },
];

// Function to transform API license data to subscription format
const transformLicenseToSubscription = (license) => {
  const hasWhatsAppNumbers = license.whatsapp_numbers && license.whatsapp_numbers.length > 0;
  
  if (hasWhatsAppNumbers && license.whatsapp_numbers.length === 1) {
    // Single WhatsApp number - create one subscription
    const whatsappNumber = license.whatsapp_numbers[0];
    return [{
      id: `${license.id}-${whatsappNumber.id}`,
      licenseId: license.id,
      name: whatsappNumber.display_name || `${license.product_type} License`,
      number: whatsappNumber.phone_number,
      status: license.status,
      expires: license.current_period_end ? new Date(license.current_period_end).toLocaleDateString() : 'N/A',
      billingPortalUrl: license.customer_portal_url,
      productType: license.product_type,
      subscriptionType: license.subscription_type,
      isActive: whatsappNumber.is_active,
      whatsappNumberId: whatsappNumber.id,
      lastUsedAt: whatsappNumber.last_used_at,
      maxWhatsappNumbers: license.max_whatsapp_numbers,
      usedWhatsappNumbers: license.used_whatsapp_numbers
    }];
  } else if (hasWhatsAppNumbers && license.whatsapp_numbers.length > 1) {
    // Multiple WhatsApp numbers - create one subscription per number
    return license.whatsapp_numbers.map(whatsappNumber => ({
      id: `${license.id}-${whatsappNumber.id}`,
      licenseId: license.id,
      name: whatsappNumber.display_name || `${license.product_type} - ${whatsappNumber.phone_number}`,
      number: whatsappNumber.phone_number,
      status: license.status,
      expires: license.current_period_end ? new Date(license.current_period_end).toLocaleDateString() : 'N/A',
      billingPortalUrl: license.customer_portal_url,
      productType: license.product_type,
      subscriptionType: license.subscription_type,
      isActive: whatsappNumber.is_active,
      whatsappNumberId: whatsappNumber.id,
      lastUsedAt: whatsappNumber.last_used_at,
      maxWhatsappNumbers: license.max_whatsapp_numbers,
      usedWhatsappNumbers: license.used_whatsapp_numbers
    }));
  } else {
    // No WhatsApp numbers - create one subscription for the license
    return [{
      id: license.id,
      name: `${license.product_type} License`,
      number: null,
      status: license.status,
      expires: license.current_period_end ? new Date(license.current_period_end).toLocaleDateString() : 'N/A',
      billingPortalUrl: license.customer_portal_url,
      productType: license.product_type,
      subscriptionType: license.subscription_type,
      isVerified: false,
      isActive: false,
      whatsappNumberId: null,
      lastUsedAt: null,
      maxWhatsappNumbers: license.max_whatsapp_numbers,
      usedWhatsappNumbers: license.used_whatsapp_numbers
    }];
  }
};

// --- Main App Component ---
export default function App() {
  const [currentPage, setCurrentPage] = useState('login'); // 'register', 'login', 'dashboard', 'forgotPassword', 'silent-refresh'
  const [user, setUser] = useState(null);

  // API Configuration
  const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

  // Fetch user profile data
  const fetchUserProfile = React.useCallback(async (accessToken) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/users/me`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || errorData.message || `Failed to fetch user profile: ${response.status}`);
      }

      const userData = await response.json();
      return userData;
    } catch (error) {
      console.error('Error fetching user profile:', error);
      throw error;
    }
  }, [API_BASE_URL]);

  // Stable ref for API_BASE_URL for effects without re-subscribing listeners
  const apiBaseUrlRef = React.useRef(API_BASE_URL);
  React.useEffect(() => { apiBaseUrlRef.current = API_BASE_URL; }, [API_BASE_URL]);

  // Keep a stable ref to fetchUserProfile to use inside storage listener without adding as dependency
  const fetchUserProfileRef = React.useRef(fetchUserProfile);
  React.useEffect(() => { fetchUserProfileRef.current = fetchUserProfile; }, [fetchUserProfile]);

  // --- Multi-tab token synchronization (clean minimal version) ---
  // Strategy:
  //  * If access token removed elsewhere -> logout locally.
  //  * If access token changed -> update stored token & user.accessToken only (lazy validation on next API call).
  //  * No immediate profile fetch / retries to avoid cascaded logouts during refresh races.
  const tokenSyncStateRef = React.useRef({ lastToken: getAccessToken() });
  // Refs to avoid unnecessary re-renders & satisfy lint without expanding deps
  const currentPageRef = React.useRef(currentPage);
  const userRef = React.useRef(user);
  React.useEffect(() => { currentPageRef.current = currentPage; }, [currentPage]);
  React.useEffect(() => { userRef.current = user; }, [user]);

  React.useEffect(() => {
    const handleStorage = (e) => {
      if (e.key !== 'accessToken') return;
      const newToken = e.newValue; // string or null
      const prevToken = tokenSyncStateRef.current.lastToken;
      if (newToken === prevToken) return; // no change
      tokenSyncStateRef.current.lastToken = newToken;
      // Token removed elsewhere
      if (!newToken) {
        clearAccessToken();
        setUser(null);
        if (currentPageRef.current !== 'login') setCurrentPage('login');
        return;
      }
      // Token changed: update local storage mirror & in-memory user token only.
      setAccessToken(newToken);
      if (userRef.current) {
        setUser({ ...userRef.current, accessToken: newToken });
        console.log('🔄 Token updated from another tab (lazy validation)');
      } else {
        // Stay on login; next real action will validate.
        console.log('🔄 Token received while logged out (will validate on next action)');
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []); // stable listener

  // Check URL parameters on mount to handle Chrome extension silent refresh
  React.useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const isSilentRefresh = urlParams.get('silent_refresh') === 'true';
    
    if (isSilentRefresh) {
      setCurrentPage('silent-refresh');
      return;
    }

    checkExistingTokens();
  }, [API_BASE_URL]); // eslint-disable-line react-hooks/exhaustive-deps

  // Check for existing tokens on app load
  const checkExistingTokens = async () => {
    const accessToken = getAccessToken();
      
      if (accessToken) {
        try {
          // Fetch real user data from API
      const userData = await fetchUserProfile(accessToken);
          
          const userInfo = {
            id: userData.id,
            username: userData.username,
            name: userData.full_name || userData.username, // Use full_name if available, fallback to username
            email: userData.email,
            disabled: userData.disabled,
            isActive: userData.is_active,
            isSuperuser: userData.is_superuser,
            accessToken
          };
          
          setUser(userInfo);
          setCurrentPage('dashboard');
          
          // Re-send token to extension in case it was reloaded
          if (typeof window !== 'undefined' && window.chrome && window.chrome.runtime && window.chrome.runtime.sendMessage) {
            const EXTENSION_ID = import.meta.env?.VITE_EXTENSION_ID || 'your-extension-id-here';
            
            if (EXTENSION_ID !== 'your-extension-id-here') {
              window.chrome.runtime.sendMessage(
                EXTENSION_ID,
                {
                  type: 'SET_TOKENS',
                  accessToken,
                },
                () => {
                  if (window.chrome.runtime.lastError) {
                    console.log('Extension not found during auto-login');
                  }
                }
              );
            }
          }
        } catch (error) {
          console.error('Error fetching user profile:', error);
          // If profile fetch fails, clear the token and redirect to login
          clearAccessToken();
          setUser(null);
          setCurrentPage('login');
        }
      } else {
        // No token: attempt silent refresh via httpOnly cookie
        try {
          const refreshResp = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
          });

          if (refreshResp.ok) {
            const data = await refreshResp.json().catch(() => ({}));
            const newAccessToken = data.access_token || data.accessToken;
            const tokenType = data.token_type || 'bearer';
            const expiresIn = data.expires_in;
            
            if (newAccessToken) {
              setAccessToken(newAccessToken);
              
              // Log token metadata for monitoring
              console.log(`🔄 Token refreshed on app load: ${tokenType}, expires in ${expiresIn}s`);
              
              // Optional: Set a client-side expiry reminder
              if (expiresIn && expiresIn > 60) {
                setTimeout(() => {
                  console.log('⏰ Access token should be refreshed soon');
                }, (expiresIn - 60) * 1000); // Remind 1 minute before expiry
              }
              
              const userData = await fetchUserProfile(newAccessToken);
              setUser({
                id: userData.id,
                username: userData.username,
                name: userData.full_name || userData.username,
                email: userData.email,
                disabled: userData.disabled,
                isActive: userData.is_active,
                isSuperuser: userData.is_superuser,
                accessToken: newAccessToken,
              });
              setCurrentPage('dashboard');
              return;
            }
          }
        } catch {
          // ignore and proceed to login
        }
        setCurrentPage('login');
      }
    };

  const handleLoginSuccess = async (loginData) => {
    try {
      // Fetch complete user profile data
      const userData = await fetchUserProfile(loginData.accessToken);
      
      const userInfo = {
        id: userData.id,
        username: userData.username,
        name: userData.full_name || userData.username, // Use full_name if available, fallback to username
        email: userData.email,
        disabled: userData.disabled,
        isActive: userData.is_active,
        isSuperuser: userData.is_superuser,
        accessToken: loginData.accessToken,
        tokenType: loginData.tokenType,
        expiresIn: loginData.expiresIn
      };
      
      setUser(userInfo);
      setCurrentPage('dashboard');
    } catch (error) {
      console.error('Error fetching user profile after login:', error);
      // Fallback to basic login data if profile fetch fails
      setUser(loginData);
      setCurrentPage('dashboard');
    }
  };

  const handleRegisterSuccess = () => {
    setCurrentPage('login');
  };
  
  const handleLogout = async () => {
    // API Configuration
    const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000';
    
    try {
      // Call logout API to clear httpOnly refresh token
      await fetch(`${API_BASE_URL}/api/v1/auth/logout`, {
        method: 'POST',
        credentials: 'include', // Important: This sends the httpOnly refresh token cookie
        headers: {
          'Content-Type': 'application/json',
        },
      });
      
      console.log('Successfully logged out from server');
    } catch (error) {
      console.error('Error during server logout:', error);
      // Continue with client-side cleanup even if server logout fails
    }
    
    // Clear access token from sessionStorage
    sessionStorage.removeItem('accessToken');
    
    // Notify Chrome extension to clear tokens
    try {
      if (typeof window !== 'undefined' && window.chrome && window.chrome.runtime && window.chrome.runtime.sendMessage) {
        const EXTENSION_ID = import.meta.env?.VITE_EXTENSION_ID || 'your-extension-id-here';
        
        if (EXTENSION_ID === 'your-extension-id-here') {
          console.log('Extension ID not configured');
        } else {
          window.chrome.runtime.sendMessage(
            EXTENSION_ID,
            { type: 'CLEAR_TOKENS' },
            () => {
              if (window.chrome.runtime.lastError) {
                console.log('Extension not found during logout');
              } else {
                console.log('Extension tokens cleared successfully');
              }
            }
          );
        }
      } else {
        console.log('Chrome extension not available');
      }
    } catch (error) {
      console.error('Error notifying Chrome extension of logout:', error);
    }
    
    // Clear user state and redirect to login
    setUser(null);
    setCurrentPage('login');
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'login':
        return <LoginPage onLoginSuccess={handleLoginSuccess} goToRegister={() => setCurrentPage('register')} goToForgotPassword={() => setCurrentPage('forgotPassword')} />;
      case 'dashboard':
        return <DashboardPage user={user} onLogout={handleLogout} />;
      case 'forgotPassword':
        return <ForgotPasswordPage goToLogin={() => setCurrentPage('login')} />;
      case 'silent-refresh':
        return <SilentRefreshPage />;
      case 'register':
      default:
        return <RegisterPage onRegisterSuccess={handleRegisterSuccess} goToLogin={() => setCurrentPage('login')} />;
    }
  };

  return (
    <div className="bg-[#f8f9fa] min-h-screen font-sans text-[#2c3e50]" style={{
      WebkitFontSmoothing: 'antialiased',
      MozOsxFontSmoothing: 'grayscale',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segone UI", Roboto, "Helvetica Neue", Arial, sans-serif'
    }}>
      {renderPage()}
      
      {/* Development Test Button - Remove in production */}
      {import.meta.env.DEV && (
        <TestExtensionButton />
      )}
    </div>
  );
}

// --- Registration Screen ---
function RegisterPage({ onRegisterSuccess, goToLogin }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [error, setError] = useState('');
  const [passwordMatchError, setPasswordMatchError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Password validation function
  const validatePassword = (password) => {
    const minLength = 8;
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumbers = /\d/.test(password);
    const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);

    if (password.length < minLength) {
      return 'Password must be at least 8 characters long.';
    }
    if (!hasUpperCase) {
      return 'Password must contain at least one uppercase letter.';
    }
    if (!hasLowerCase) {
      return 'Password must contain at least one lowercase letter.';
    }
    if (!hasNumbers) {
      return 'Password must contain at least one number.';
    }
    if (!hasSpecialChar) {
      return 'Password must contain at least one special character (!@#$%^&*).';
    }
    return null;
  };

  // Real-time password match validation
  const checkPasswordMatch = (newPassword, newConfirmPassword) => {
    if (newConfirmPassword && newPassword !== newConfirmPassword) {
      setPasswordMatchError('Passwords do not match.');
    } else if (newConfirmPassword && newPassword === newConfirmPassword) {
      setPasswordMatchError('✓ Passwords match');
    } else {
      setPasswordMatchError('');
    }
  };

  // Handle password change
  const handlePasswordChange = (e) => {
    const newPassword = e.target.value;
    setPassword(newPassword);
    checkPasswordMatch(newPassword, confirmPassword);
  };

  // Handle confirm password change
  const handleConfirmPasswordChange = (e) => {
    const newConfirmPassword = e.target.value;
    setConfirmPassword(newConfirmPassword);
    checkPasswordMatch(password, newConfirmPassword);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    
    // Check for required fields
    if (!email || !password || !whatsappNumber) {
      setError('Email, Password, and WhatsApp Number are required.');
      return;
    }
    
    // Validate email format
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    
    // Validate password strength
    const passwordError = validatePassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    
    // Check password confirmation
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    
    // Validate WhatsApp number
    const validatedNumber = validateMobile(whatsappNumber);
    if (!validatedNumber) {
        setError('Please enter a valid WhatsApp number with country code (e.g., +54911XXXXXXX for Argentina, +521XXXXXXXXXX for Mexico).');
        return;
    }

    setIsLoading(true);
    // Simulate API call with fake user creation
    setTimeout(() => {
      setIsLoading(false);
      onRegisterSuccess();
    }, 1500);
  };

  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <div className="w-full max-w-md mx-auto bg-white rounded-2xl shadow-md p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-[#2c3e50]">Create Account</h1>
          <p className="text-[#5a6b7d] mt-2">Start automating your WhatsApp communication.</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-6">
          <InputField icon={<User size={20} className="text-[#5a6b7d]" />} type="text" placeholder="Full Name (Optional)" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          <InputField icon={<Mail size={20} className="text-[#5a6b7d]" />} type="email" placeholder="Email Address" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <InputField icon={<Lock size={20} className="text-[#5a6b7d]" />} type="password" placeholder="Password" value={password} onChange={handlePasswordChange} required />
          <div>
            <InputField 
              icon={<Lock size={20} className="text-[#5a6b7d]" />} 
              type="password" 
              placeholder="Confirm Password" 
              value={confirmPassword} 
              onChange={handleConfirmPasswordChange} 
              hasError={passwordMatchError && !passwordMatchError.includes('✓')} 
              hasSuccess={passwordMatchError && passwordMatchError.includes('✓')}
              required 
            />
            {passwordMatchError && (
              <p className={`text-xs mt-1 ml-1 ${passwordMatchError.includes('✓') ? 'text-green-600' : 'text-red-500'}`}>
                {passwordMatchError}
              </p>
            )}
          </div>
          <div>
            <InputField icon={<Phone size={20} className="text-[#5a6b7d]" />} type="tel" placeholder="WhatsApp Number with Country Code" value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} required />
            <p className="text-xs text-[#5a6b7d] mt-1 ml-1">Include country code (e.g., +54911XXXXXXX for Argentina, +521XXXXXXXXXX for Mexico)</p>
          </div>
          
          {/* Password requirements hint */}
          <div className="text-xs text-[#5a6b7d] bg-[#f8f9fa] p-3 rounded-lg">
            <p className="font-semibold mb-1">Password requirements:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>At least 8 characters long</li>
              <li>Contains uppercase and lowercase letters</li>
              <li>Contains at least one number</li>
              <li>Contains at least one special character (!@#$%^&*)</li>
            </ul>
          </div>
          
          {error && <p className="text-red-500 text-sm text-center">{error}</p>}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-[#34B768] hover:bg-[#2DA75F] text-white font-bold py-3 px-4 rounded-lg transition duration-300 ease-in-out flex items-center justify-center disabled:bg-gray-400"
          >
            {isLoading ? 'Registering...' : 'Register'}
            {!isLoading && <ArrowRight size={20} className="ml-2" />}
          </button>
        </form>
        <p className="text-center text-sm text-[#5a6b7d] mt-6">
          Already have an account?{' '}
          <button onClick={goToLogin} className="font-semibold text-[#34B768] hover:underline">
            Log In
          </button>
        </p>
      </div>
    </div>
  );
}


// --- Login Screen ---
function LoginPage({ onLoginSuccess, goToRegister, goToForgotPassword }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // API Configuration
  const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

  // Login API call
  const loginUser = async (email, password) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
  credentials: 'include', // Important: Allows server to set httpOnly refresh token cookie
        body: JSON.stringify({
          email,
          password,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || errorData.message || `Login failed with status ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Login API error:', error);
      throw error;
    }
  };

  // Send tokens to Chrome Extension
  const sendTokensToExtension = (accessToken) => {
    try {
      // Check if Chrome extension API is available
      if (typeof window !== 'undefined' && window.chrome && window.chrome.runtime && window.chrome.runtime.sendMessage) {
        const EXTENSION_ID = import.meta.env?.VITE_EXTENSION_ID || 'your-extension-id-here';
        
        if (EXTENSION_ID === 'your-extension-id-here') {
          console.log('⚠️ Extension ID not configured. Set VITE_EXTENSION_ID environment variable.');
          return;
        }

        window.chrome.runtime.sendMessage(
          EXTENSION_ID,
          {
            type: 'SET_TOKENS',
            accessToken,
            // Note: No refresh token sent to extension for security
          },
          () => {
            if (window.chrome.runtime.lastError) {
              console.error('Extension communication error:', window.chrome.runtime.lastError.message);
            } else {
              console.log('Access token sent to Chrome extension successfully');
            }
          }
        );
      } else {
        console.log('Chrome extension API not available');
      }
    } catch (error) {
      console.error('Error sending tokens to Chrome extension:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }
    
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    
    try {
      // Call real API
      const response = await loginUser(email, password);
      
      if (response.access_token) {
        // Send access token to Chrome extension
        sendTokensToExtension(response.access_token);
        
  // Store access token (localStorage + sessionStorage). Refresh cookie is httpOnly.
  setAccessToken(response.access_token);
        
        // Extract user info from the email (since API doesn't return user details yet)
        const userInfo = {
          name: email.split('@')[0], // Use email prefix as name for now
          email: email,
          accessToken: response.access_token,
          tokenType: response.token_type,
          expiresIn: response.expires_in
        };
        
        setIsLoading(false);
        onLoginSuccess(userInfo);
      } else {
        setIsLoading(false);
        setError('Invalid response from server. Please try again.');
      }
    } catch (error) {
      setIsLoading(false);
      setError(error.message || 'Login failed. Please check your credentials and try again.');
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <div className="w-full max-w-md mx-auto bg-white rounded-2xl shadow-md p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-[#2c3e50]">Welcome Back!</h1>
          <p className="text-[#5a6b7d] mt-2">Log in to access your dashboard.</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-6">
          <InputField icon={<Mail size={20} className="text-[#5a6b7d]" />} type="email" placeholder="Email Address" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <InputField icon={<Lock size={20} className="text-[#5a6b7d]" />} type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          
          {/* API Integration Info */}
          <div className="text-xs text-blue-600 bg-blue-50 p-3 rounded-lg border border-blue-200">
            <p className="font-semibold mb-1">� API Integration:</p>
            <p>• Connected to backend server</p>
            <p>• Secure httpOnly refresh tokens</p>
            <p>• Access tokens sent to Chrome extension</p>
          </div>
          
          {error && <p className="text-red-500 text-sm text-center">{error}</p>}
          
          <div className="flex items-center justify-end text-sm">
            <button type="button" onClick={goToForgotPassword} className="font-semibold text-[#34B768] hover:underline">
              Forgot Password?
            </button>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-[#34B768] hover:bg-[#2DA75F] text-white font-bold py-3 px-4 rounded-lg transition duration-300 ease-in-out flex items-center justify-center disabled:bg-gray-400"
          >
            {isLoading ? 'Logging In...' : 'Log In'}
            {!isLoading && <ArrowRight size={20} className="ml-2" />}
          </button>
        </form>
        <p className="text-center text-sm text-[#5a6b7d] mt-6">
          Don't have an account?{' '}
          <button onClick={goToRegister} className="font-semibold text-[#34B768] hover:underline">
            Register
          </button>
        </p>
      </div>
    </div>
  );
}

// --- Forgot Password Screen ---
function ForgotPasswordPage({ goToLogin }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!email) {
      setError('Please enter your email address.');
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    // Simulate API call
    setTimeout(() => {
      setIsLoading(false);
      // Always show the same message for security (don't reveal if email exists)
      setSuccessMessage('If an account with that email exists, a password reset link has been sent.');
      setEmail('');
    }, 1500);
  };

  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <div className="w-full max-w-md mx-auto bg-white rounded-2xl shadow-md p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-[#2c3e50]">Forgot Password</h1>
          <p className="text-[#5a6b7d] mt-2">Enter your email to receive a reset link.</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-6">
          <InputField icon={<Mail size={20} className="text-[#5a6b7d]" />} type="email" placeholder="Email Address" value={email} onChange={(e) => setEmail(e.target.value)} required />

          {error && <p className="text-red-500 text-sm text-center">{error}</p>}
          {successMessage && 
            <div className="flex items-center justify-center text-sm text-green-700 bg-green-100 p-3 rounded-lg">
                <CheckCircle size={20} className="mr-2" />
                <span>{successMessage}</span>
            </div>
          }

          <button
            type="submit"
            disabled={isLoading || successMessage}
            className="w-full bg-[#34B768] hover:bg-[#2DA75F] text-white font-bold py-3 px-4 rounded-lg transition duration-300 ease-in-out flex items-center justify-center disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            {isLoading ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>
        <p className="text-center text-sm text-[#5a6b7d] mt-6">
          Remembered your password?{' '}
          <button onClick={goToLogin} className="font-semibold text-[#34B768] hover:underline">
            Back to Log In
          </button>
        </p>
      </div>
    </div>
  );
}

// --- Silent Refresh Page for Chrome Extension ---
function SilentRefreshPage() {
  const [status, setStatus] = React.useState('refreshing');
  const [accessToken, setAccessTokenState] = React.useState(null);
  
  // API Configuration
  const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000';
  // Guard to prevent duplicate refresh attempts (e.g., React 18 StrictMode double-invoke in dev)
  const hasAttemptedRef = React.useRef(false);

  React.useEffect(() => {
    if (hasAttemptedRef.current) {
      // Prevent a second call (commonly caused by StrictMode dev double-mount)
      console.log('⚠️ Silent refresh already attempted (dev guard)');
      return;
    }
    hasAttemptedRef.current = true;

    const performSilentRefresh = async () => {
      try {
        console.log('🔄 Chrome extension silent refresh initiated');
        
        // Attempt to refresh the token using httpOnly cookie
        const refreshResp = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
          method: 'POST',
          credentials: 'include', // Sends httpOnly refresh cookie
          headers: { 'Content-Type': 'application/json' },
        });

        if (refreshResp.ok) {
          const data = await refreshResp.json().catch(() => ({}));
          const newAccessToken = data.access_token || data.accessToken;
          const tokenType = data.token_type || 'bearer';
          const expiresIn = data.expires_in;
          
          if (newAccessToken) {
            // Store the new token
            setAccessToken(newAccessToken);
            setAccessTokenState(newAccessToken);
            setStatus('success');
            
            // Log token metadata for monitoring
            console.log(`🔄 Silent refresh successful: ${tokenType}, expires in ${expiresIn}s`);
            
            // Optional: Set a client-side expiry reminder
            if (expiresIn && expiresIn > 60) {
              setTimeout(() => {
                console.log('⏰ Access token should be refreshed soon (from silent refresh)');
              }, (expiresIn - 60) * 1000); // Remind 1 minute before expiry
            }
            
            // Send the new token to Chrome extension
            try {
              const successMessage = {
                type: 'SILENT_REFRESH_SUCCESS',
                accessToken: newAccessToken
              };
              
              console.log('✅ Token refreshed, sending to extension');
              
              // Use chrome.runtime.sendMessage instead of postMessage
              if (typeof window !== 'undefined' && window.chrome && window.chrome.runtime && window.chrome.runtime.sendMessage) {
                const EXTENSION_ID = import.meta.env?.VITE_EXTENSION_ID || 'your-extension-id-here';
                
                if (EXTENSION_ID !== 'your-extension-id-here') {
                  // Send success message
                  window.chrome.runtime.sendMessage(EXTENSION_ID, successMessage, () => {
                    if (window.chrome.runtime.lastError) {
                      console.error('❌ Error sending to extension:', window.chrome.runtime.lastError.message);
                    } else {
                      console.log('✅ Token sent to extension');
                    }
                  });
                } else {
                  console.error('⚠️ Extension ID not configured');
                }
              } else {
                console.error('⚠️ Chrome extension API not available');
              }
            } catch (error) {
              console.error('Error sending token to extension:', error);
            }
            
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
          // Log error and try fallback
          console.error('❌ Refresh failed with status:', refreshResp.status);
          
          if (refreshResp.status === 401) {
            // Try fallback: use existing access token if available
            const storedToken = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
            if (storedToken) {
              console.log('🔄 Trying fallback with existing token');
              
              // Verify the stored token still works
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
                  console.log('✅ Existing token valid, using it');
                  // Store the token (refresh localStorage)
                  setAccessToken(storedToken);
                  setAccessTokenState(storedToken);
                  setStatus('success');
                  
                  // Send the existing token to Chrome extension
                  const successMessage = {
                    type: 'SILENT_REFRESH_SUCCESS',
                    accessToken: storedToken
                  };
                  
                  console.log('✅ Sending existing token to extension');
                  
                  // Use chrome.runtime.sendMessage instead of postMessage
                  if (typeof window !== 'undefined' && window.chrome && window.chrome.runtime && window.chrome.runtime.sendMessage) {
                    const EXTENSION_ID = import.meta.env?.VITE_EXTENSION_ID || 'your-extension-id-here';
                    
                    if (EXTENSION_ID !== 'your-extension-id-here') {
                      // Send success message
                      window.chrome.runtime.sendMessage(EXTENSION_ID, successMessage, () => {
                        if (window.chrome.runtime.lastError) {
                          console.error('❌ Error sending fallback message:', window.chrome.runtime.lastError.message);
                        } else {
                          console.log('✅ Fallback token sent to extension');
                        }
                      });
                    }
                  }
                  
                  // Auto-close after 2 seconds
                  setTimeout(() => {
                    if (window.close) {
                      window.close();
                    }
                  }, 2000);
                  
                  return; // Exit successfully
                }
              } catch {
                console.error('❌ Existing token also invalid');
              }
            }
            
            throw new Error('Refresh token expired - user needs to log in again');
          } else {
            throw new Error(`Refresh failed with status ${refreshResp.status}`);
          }
        }
      } catch (error) {
        console.error('Silent refresh failed:', error);
        setStatus('failed');
        
        // Notify extension of failure
        try {
          const failureMessage = {
            type: 'SILENT_REFRESH_FAILED',
            error: error.message
          };
          
          console.log('❌ Sending failure message to extension');
          
          // Use chrome.runtime.sendMessage instead of postMessage
          if (typeof window !== 'undefined' && window.chrome && window.chrome.runtime && window.chrome.runtime.sendMessage) {
            const EXTENSION_ID = import.meta.env?.VITE_EXTENSION_ID || 'your-extension-id-here';
            
            if (EXTENSION_ID !== 'your-extension-id-here') {
              window.chrome.runtime.sendMessage(EXTENSION_ID, failureMessage, () => {
                if (window.chrome.runtime.lastError) {
                  console.error('❌ Error sending failure message:', window.chrome.runtime.lastError.message);
                }
              });
            }
          }
        } catch (postError) {
          console.error('Error notifying extension of failure:', postError);
        }
        
        // Auto-close after 3 seconds
        setTimeout(() => {
          if (window.close) {
            window.close();
          }
        }, 3000);
      }
    };

    performSilentRefresh();
  }, [API_BASE_URL]);

  // Render minimal UI
  return (
    <div className="flex items-center justify-center min-h-screen bg-[#f8f9fa]">
      <div className="text-center p-8 bg-white rounded-2xl shadow-md max-w-md">
        {status === 'refreshing' && (
          <>
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#34B768] mx-auto mb-4"></div>
            <h2 className="text-lg font-semibold text-[#2c3e50] mb-2">Refreshing Token...</h2>
            <p className="text-[#5a6b7d] text-sm">Please wait while we refresh your authentication.</p>
          </>
        )}
        
        {status === 'success' && (
          <>
            <div className="text-green-600 mb-4">
              <CheckCircle size={48} className="mx-auto" />
            </div>
            <h2 className="text-lg font-semibold text-[#2c3e50] mb-2">Token Refreshed!</h2>
            <p className="text-[#5a6b7d] text-sm mb-4">Authentication updated successfully.</p>
            {accessToken && (
              <p className="text-xs text-[#5a6b7d] font-mono bg-[#f8f9fa] p-2 rounded truncate">
                {accessToken.substring(0, 20)}...
              </p>
            )}
            <p className="text-xs text-[#5a6b7d] mt-2">This window will close automatically.</p>
          </>
        )}
        
        {status === 'failed' && (
          <>
            <div className="text-red-600 mb-4">
              <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h2 className="text-lg font-semibold text-[#2c3e50] mb-2">Refresh Failed</h2>
            <p className="text-[#5a6b7d] text-sm mb-4">Unable to refresh authentication. Please log in again.</p>
            <p className="text-xs text-[#5a6b7d]">This window will close automatically.</p>
          </>
        )}
      </div>
    </div>
  );
}


// --- Main Dashboard Screen ---
function DashboardPage({ user, onLogout }) {
  const [subscriptions, setSubscriptions] = useState([]);
  const [usageData, setUsageData] = useState(initialUsageData);
  const [isLoadingUsage, setIsLoadingUsage] = useState(false);
  const [editingSubscription, setEditingSubscription] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', number: '' }); // Form state for unified modal
  const [editError, setEditError] = useState('');
  const [isEditLoading, setIsEditLoading] = useState(false);
  const [isLoadingSubscriptions, setIsLoadingSubscriptions] = useState(true);
  const [subscriptionError, setSubscriptionError] = useState('');

  // API Configuration
  const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

  // Load usage stats from API for active premium WhatsApp numbers
  const loadUsageStats = async () => {
    try {
      setIsLoadingUsage(true);
      
      const accessToken = getAccessToken();
      if (!accessToken) {
        console.warn('No access token found for usage stats');
        return;
      }

      // Get active premium WhatsApp numbers from subscriptions
      // Premium = belongs to active license AND has phone number associated
      const activeWhatsappNumbers = subscriptions.filter(sub => 
        sub.status === 'active' && 
        sub.whatsappNumberId &&
        sub.number // has phone number associated
      );

      if (activeWhatsappNumbers.length === 0) {
        console.log('No active WhatsApp numbers with phone numbers found');
        setUsageData([]);
        return;
      }

      console.log(`Loading usage stats for ${activeWhatsappNumbers.length} WhatsApp numbers`);

      // Fetch stats for all active WhatsApp numbers
      const statsPromises = activeWhatsappNumbers.map(async (sub) => {
        try {
          const response = await fetch(`${API_BASE_URL}/api/v1/whatsapp/${sub.whatsappNumberId}/stats/detailed?days=7`, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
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
        setUsageData([]);
        return;
      }

      // Aggregate daily stats across all WhatsApp numbers
      const aggregatedStats = {};
      
      // Initialize the last 7 days with 0 messages to ensure all days appear
      // Use UTC to match server timezone
      const today = new Date();
      const todayUTC = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
      
      for (let i = 6; i >= 0; i--) {
        const date = new Date(todayUTC);
        date.setUTCDate(todayUTC.getUTCDate() - i);
        const dateStr = date.toISOString().split('T')[0]; // YYYY-MM-DD format in UTC
        const dayName = date.toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' });
        
        aggregatedStats[dateStr] = {
          name: dayName,
          messages: 0,
          date: dateStr
        };
      }
      
      console.log('Initialized date range (UTC):', Object.keys(aggregatedStats).sort());
      
      // Now add actual message counts from API data
      validStats.forEach(stat => {
        if (stat.daily_stats) {
          stat.daily_stats.forEach(dailyStat => {
            if (aggregatedStats[dailyStat.date]) {
              aggregatedStats[dailyStat.date].messages += dailyStat.count;
            } else {
              // Log if we receive dates outside our expected range
              console.warn('Received stats for date outside 7-day range:', dailyStat.date);
            }
          });
        }
      });

      // Convert to array and sort by date (already in correct order due to initialization)
      const chartData = Object.values(aggregatedStats)
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .map(({ name, messages }) => ({ name, messages }));

      setUsageData(chartData);
      console.log(`Loaded usage stats: ${chartData.reduce((sum, day) => sum + day.messages, 0)} total messages`);

    } catch (error) {
      console.error('Error loading usage stats:', error);
    } finally {
      setIsLoadingUsage(false);
    }
  };

  // Load subscriptions from API
  const loadSubscriptions = async () => {
    try {
      setIsLoadingSubscriptions(true);
      setSubscriptionError('');
      
  const accessToken = getAccessToken();
      if (!accessToken) {
        throw new Error('No access token found');
      }

      // Check for cached portal URLs
      const cachedPortalUrls = getCachedPortalUrls();
      const shouldIncludePortalUrls = !cachedPortalUrls;
      
      // Build API URL based on cache status
      const apiUrl = `${API_BASE_URL}/api/v1/licenses/?active_only=false&include_whatsapp=true&include_portal_urls=${shouldIncludePortalUrls}`;
      
      console.log(`🔄 Loading subscriptions ${shouldIncludePortalUrls ? 'WITH' : 'WITHOUT'} portal URLs`);

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || errorData.message || `Failed to load subscriptions: ${response.status}`);
      }

      let licenses = await response.json();
      
      // Handle caching logic
      if (shouldIncludePortalUrls) {
        // Fresh data with portal URLs - cache them
        cachePortalUrls(licenses);
        console.log('✅ Fresh portal URLs fetched and cached');
      } else {
        // Use cached portal URLs
        licenses = mergeCachedPortalUrls(licenses, cachedPortalUrls);
        console.log('✅ Used cached portal URLs');
      }
      
      // Transform licenses to subscriptions format
      const transformedSubscriptions = licenses.flatMap(license => 
        transformLicenseToSubscription(license)
      );
      
      // Sort subscriptions: active/expired first, then canceled at the end
      const sortedSubscriptions = transformedSubscriptions.sort((a, b) => {
        // Canceled subscriptions go to the end
        if (a.status === 'canceled' && b.status !== 'canceled') return 1;
        if (b.status === 'canceled' && a.status !== 'canceled') return -1;
        
        // Among non-canceled, sort by status priority: active > expired
        if (a.status === 'active' && b.status === 'expired') return -1;
        if (b.status === 'active' && a.status === 'expired') return 1;
        
        // If same status, sort by name
        return a.name.localeCompare(b.name);
      });
      
      setSubscriptions(sortedSubscriptions);
    } catch (error) {
      console.error('Error loading subscriptions:', error);
      setSubscriptionError(error.message || 'Failed to load subscriptions');
    } finally {
      setIsLoadingSubscriptions(false);
    }
  };

  // Force refresh with fresh portal URLs
  const forceRefreshSubscriptions = async () => {
    try {
      console.log('🔄 Force refreshing subscriptions with fresh portal URLs...');
      
      // Clear the portal URL cache to force fresh fetch
      localStorage.removeItem(PORTAL_CACHE_KEY);
      
      // Reload subscriptions
      await loadSubscriptions();
    } catch (error) {
      console.error('Error during force refresh:', error);
      setSubscriptionError(error.message || 'Failed to refresh subscriptions');
    }
  };

  // Load subscriptions on component mount
  React.useEffect(() => {
    loadSubscriptions();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Load usage stats when subscriptions change
  React.useEffect(() => {
    if (subscriptions.length > 0) {
      loadUsageStats();
    }
  }, [subscriptions]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleExternalLink = (url) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Handle edit subscription - now opens a single modal for both name and number
  const handleEditSubscription = (subscription) => {
    setEditingSubscription(subscription);
    setEditForm({
      name: subscription.name || '',
      number: subscription.number ? subscription.number.replace(/^\+/, '') : '' // Remove + prefix for editing
    });
    setEditError('');
  };

  // Handle save edit - now handles both name and number with real API calls
  const handleSaveEdit = async () => {
    setEditError('');
    
    // Validate name
    if (!editForm.name.trim()) {
      setEditError('Subscription name cannot be empty.');
      return;
    }
    
    if (editForm.name.trim().length < 2) {
      setEditError('Name must be at least 2 characters long.');
      return;
    }

    // Validate WhatsApp number if provided
    let validatedNumber = null;
    if (editForm.number.trim()) {
      validatedNumber = validateMobile(editForm.number);
      if (!validatedNumber) {
        setEditError('Please enter a valid phone number with country code (e.g., +54911XXXXXXX for Argentina, +521XXXXXXXXXX for Mexico).');
        return;
      }
    }

    setIsEditLoading(true);
    
    try {
  const accessToken = getAccessToken();
      if (!accessToken) {
        throw new Error('No access token found');
      }

      const currentNumber = editingSubscription.number ? editingSubscription.number.replace(/^\+/, '') : '';
      const newNumber = editForm.number.trim();
      const newName = editForm.name.trim();
      
      // Check if WhatsApp number is being changed
      const isNumberChanging = newNumber && newNumber !== currentNumber;
      const isNameChanging = newName !== editingSubscription.name;

      if (isNumberChanging) {
        // Scenario 1: WhatsApp number is changing
        
        // Step 1: If there was a previous number, unlink it FIRST to free up license capacity
        if (editingSubscription.whatsappNumberId) {
          console.log('Unlinking previous WhatsApp number...');
          
          const unlinkResponse = await fetch(`${API_BASE_URL}/api/v1/whatsapp/${editingSubscription.whatsappNumberId}/unlink-license`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            credentials: 'include',
          });

          if (!unlinkResponse.ok) {
            const errorData = await unlinkResponse.json().catch(() => ({}));
            throw new Error(errorData.detail || errorData.message || 'Failed to unlink previous WhatsApp number');
          }
          
          console.log('Previous WhatsApp number unlinked successfully');
        } else {
          console.log('No previous WhatsApp number to unlink');
        }

        // Step 2: Now create new WhatsApp number with license assignment
        console.log('Creating new WhatsApp number...');
        
        // Ensure we have a valid license ID
        const licenseId = editingSubscription.licenseId || editingSubscription.id;
        
        if (!licenseId) {
          throw new Error('No license ID found in subscription data');
        }
        
        const requestBody = {
          phone_number: validatedNumber,
          display_name: newName,
          license_id: licenseId
        };
        
        const createResponse = await fetch(`${API_BASE_URL}/api/v1/whatsapp/`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify(requestBody),
        });

        if (!createResponse.ok) {
          const errorData = await createResponse.json().catch(() => ({}));
          throw new Error(errorData.detail || errorData.message || 'Failed to create new WhatsApp number');
        }

        console.log('WhatsApp number change completed successfully');

      } else if (isNameChanging && editingSubscription.whatsappNumberId) {
        // Scenario 2: Only name is changing and we have a WhatsApp number ID
        console.log('Updating display name...');
        
        // Ensure we have a valid license ID
        const licenseId = editingSubscription.licenseId || editingSubscription.id;
        
        const requestBody = {
          display_name: newName,
          is_active: editingSubscription.isActive,
          license_id: licenseId,
          last_used_at: editingSubscription.lastUsedAt
        };
        
        const updateResponse = await fetch(`${API_BASE_URL}/api/v1/whatsapp/${editingSubscription.whatsappNumberId}`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify(requestBody),
        });

        if (!updateResponse.ok) {
          const errorData = await updateResponse.json().catch(() => ({}));
          throw new Error(errorData.detail || errorData.message || 'Failed to update display name');
        }

        console.log('Display name updated successfully');
      }

      // Refresh subscriptions to get updated data from server
      await loadSubscriptions();
      
      setIsEditLoading(false);
      setEditingSubscription(null);
      setEditForm({ name: '', number: '' });

    } catch (error) {
      console.error('Error updating subscription:', error);
      setEditError(error.message || 'Failed to update subscription. Please try again.');
      setIsEditLoading(false);
    }
  };

  // Handle cancel edit
  const handleCancelEdit = () => {
    setEditingSubscription(null);
    setEditForm({ name: '', number: '' });
    setEditError('');
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
      <header className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-[#2c3e50]">Dashboard</h1>
          <p className="text-[#5a6b7d] mt-1">Welcome back, {user?.name || user?.email}!</p>
        </div>
        <button 
          onClick={onLogout} 
          className="flex items-center space-x-2 text-[#5a6b7d] hover:text-[#34B768] transition-all duration-200 bg-white hover:bg-[#f8f9fa] px-4 py-2 rounded-lg shadow-sm border border-[#e5e7eb] hover:border-[#34B768] hover:shadow-md transform hover:-translate-y-0.5"
          title="Sign out of your account"
        >
          <LogOut size={18} />
          <span>Logout</span>
        </button>
      </header>
      
      <main className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <DashboardCard
            icon={<BarChart2 className="text-[#34B768]" />}
            title="Usage Activity"
            subtitle="Messages sent in the last 7 days from active licensed WhatsApp numbers"
          >
            <div className="h-80 -ml-4">
              {isLoadingUsage ? (
                <div className="flex items-center justify-center h-full">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#34B768]"></div>
                  <span className="ml-3 text-[#5a6b7d]">Loading usage stats...</span>
                </div>
              ) : usageData.length === 0 ? (
                <div className="flex items-center justify-center h-full">
                  <p className="text-[#5a6b7d] text-sm">No usage data available for active licensed WhatsApp numbers</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={usageData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                    <XAxis dataKey="name" tick={{ fill: '#5a6b7d' }} stroke="#e5e7eb" />
                    <YAxis tick={{ fill: '#5a6b7d' }} stroke="#e5e7eb" />
                    <Tooltip
                      cursor={{ fill: 'rgba(52, 183, 104, 0.1)' }}
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderRadius: '0.5rem',
                        borderColor: '#e5e7eb',
                      }}
                    />
                    <Bar dataKey="messages" fill="#34B768" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </DashboardCard>
        </div>
        
        <div className="space-y-8">
          <DashboardCard
            icon={<CreditCard className="text-[#34B768]" />}
            title="Subscriptions"
            subtitle="Manage your active licenses and WhatsApp numbers"
          >
            {isLoadingSubscriptions ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#34B768]"></div>
                <span className="ml-3 text-[#5a6b7d]">Loading subscriptions...</span>
              </div>
            ) : subscriptionError ? (
              <div className="text-center py-8">
                <p className="text-red-500 text-sm mb-4">{subscriptionError}</p>
                <div className="flex gap-2 justify-center">
                  <button 
                    onClick={loadSubscriptions}
                    className="bg-[#34B768] hover:bg-[#2DA75F] text-white text-sm px-4 py-2 rounded-lg transition-all duration-200 hover:shadow-md transform hover:-translate-y-0.5"
                    title="Retry loading subscriptions from server"
                  >
                    Retry
                  </button>
                  <button 
                    onClick={forceRefreshSubscriptions}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-lg transition-all duration-200 hover:shadow-md transform hover:-translate-y-0.5"
                    title="Force refresh with fresh billing portal URLs"
                  >
                    Force Refresh
                  </button>
                </div>
              </div>
            ) : subscriptions.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-[#5a6b7d] text-sm mb-4">No active subscriptions found.</p>
                <button 
                  onClick={() => handleExternalLink('https://stripe.com/')}
                  className="bg-[#34B768] hover:bg-[#2DA75F] text-white text-sm px-4 py-2 rounded-lg transition-all duration-200 hover:shadow-md transform hover:-translate-y-0.5"
                  title="Purchase your first subscription to get started"
                >
                  Get Your First Subscription
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {subscriptions.map((sub) => (
                  <SubscriptionItem
                    key={sub.id}
                    subscription={sub}
                    onEdit={handleEditSubscription}
                    onDeleted={async () => {
                      // After deletion, reload the list
                      await loadSubscriptions();
                    }}
                  />
                ))}
              </div>
            )}
            <button 
              onClick={() => handleExternalLink('https://stripe.com/')}
              className="w-full mt-6 bg-[#eaf7ef] hover:bg-[#d4f5dd] text-[#34B768] font-bold py-3 px-4 rounded-lg hover:bg-opacity-80 transition-all duration-200 hover:shadow-md transform hover:-translate-y-0.5"
              title="Purchase additional subscriptions to expand your WhatsApp automation"
            >
              Buy New Subscription
            </button>
          </DashboardCard>
          
          <DashboardCard
            icon={<Settings className="text-[#34B768]" />}
            title="Account Settings"
            subtitle="Manage your account preferences"
          >
            <p className="text-[#5a6b7d] text-sm mb-4">Each subscription has its own billing portal for managing payment methods and viewing invoices.</p>
            <div className="space-y-3">
              <div className="bg-[#f8f9fa] p-3 rounded-lg">
                <p className="text-sm text-[#2c3e50] font-medium">Profile Settings</p>
                <p className="text-xs text-[#5a6b7d] mt-1">Update your profile information and preferences</p>
              </div>
              <div className="bg-[#f8f9fa] p-3 rounded-lg">
                <p className="text-sm text-[#2c3e50] font-medium">Security</p>
                <p className="text-xs text-[#5a6b7d] mt-1">Manage your password and two-factor authentication</p>
              </div>
              <div className="bg-[#f8f9fa] p-3 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-[#2c3e50] font-medium">Portal URL Cache</p>
                    <p className="text-xs text-[#5a6b7d] mt-1">Billing URLs cached for 5 minutes for faster loading</p>
                  </div>
                  <button 
                    onClick={forceRefreshSubscriptions}
                    disabled={isLoadingSubscriptions}
                    className="text-xs text-blue-600 hover:text-blue-700 font-medium hover:bg-blue-50 px-2 py-1 rounded transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Force refresh all billing portal URLs from Stripe/PayPal"
                  >
                    Clear Cache
                  </button>
                </div>
              </div>
            </div>
          </DashboardCard>
        </div>
      </main>

      {/* Edit Modal */}
      {editingSubscription && (
        <EditSubscriptionModal
          subscription={editingSubscription}
          editForm={editForm}
          setEditForm={setEditForm}
          editError={editError}
          isLoading={isEditLoading}
          onSave={handleSaveEdit}
          onCancel={handleCancelEdit}
        />
      )}
    </div>
  );
}

// --- Reusable Components are imported from ./components ---

// SubscriptionItem moved to ./components/SubscriptionItem

// --- Edit Subscription Modal ---
// EditSubscriptionModal moved to ./components/EditSubscriptionModal

// --- Test Extension Button (Development Only) ---
function TestExtensionButton() {
  const [isTestingRefresh, setIsTestingRefresh] = React.useState(false);
  const [testResult, setTestResult] = React.useState('');

  const handleTestTokenRefresh = async () => {
    setIsTestingRefresh(true);
    setTestResult('');
    
    try {
      console.log('🧪 Testing Chrome extension token refresh trigger...');
      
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
                console.log('⚠️ Extension not found');
                setTestResult('⚠️ Extension not found - install your extension and try again');
                setIsTestingRefresh(false);
              } else {
                console.log('✅ Extension received message');
                setTestResult('✅ Message sent to extension successfully');
                setIsTestingRefresh(false);
              }
            }
          );
        } else {
          console.log('⚠️ Extension ID not configured');
          setTestResult('⚠️ Extension ID not configured');
          setIsTestingRefresh(false);
        }
      } else {
        console.log('⚠️ Chrome extension API not available');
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
