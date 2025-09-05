import React, { useState } from 'react';
import InputField from '../components/InputField';
import { Mail, Lock, ArrowRight } from 'lucide-react';
import { setAccessToken } from '../utils/auth';

// --- Login Screen ---
export default function LoginPage({ onLoginSuccess, goToForgotPassword }) {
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
            }
          }
        );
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
            <p className="font-semibold mb-1">🔌 API Integration:</p>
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
          Need help accessing your account?{' '}
          <button onClick={goToForgotPassword} className="font-semibold text-[#34B768] hover:underline">
            Reset Password
          </button>
        </p>
      </div>
    </div>
  );
}
