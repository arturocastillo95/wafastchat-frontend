import React, { useState, useEffect } from 'react';
import InputField from '../components/InputField';
import { User, Mail, Lock, Phone, ArrowRight, AlertCircle, CheckCircle } from 'lucide-react';
import { validateMobile } from '../utils/phone';

// --- Token-Based Registration Screen ---
export default function RegisterPage({ onRegisterSuccess, goToLogin }) {
  // Form states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Token validation states
  const [tokenValidating, setTokenValidating] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [tokenData, setTokenData] = useState(null);

  // API Configuration
  const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

  // Validate registration token on component mount
  useEffect(() => {
    const validateToken = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const token = urlParams.get('token');
      
      if (!token) {
        setTokenError('No registration token found in URL');
        setTokenValidating(false);
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/auth/validate-registration-token`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ token })
        });

        if (response.ok) {
          const data = await response.json();
          setTokenValid(true);
          setTokenData(data);
          
          // Pre-fill form with token data
          setEmail(data.email);
          setFullName(data.full_name || '');
        } else {
          const errorData = await response.json();
          if (errorData.detail?.error === 'registration_already_complete') {
            setTokenError('This registration has already been completed. You can log in normally.');
          } else if (errorData.detail?.error === 'invalid_token') {
            setTokenError('Invalid registration token. Please check your email for the correct link.');
          } else {
            setTokenError('Token validation failed. Please try again.');
          }
        }
      } catch (error) {
        console.error('Token validation error:', error);
        setTokenError('Unable to validate registration token. Please check your connection.');
      } finally {
        setTokenValidating(false);
      }
    };

    validateToken();
  }, [API_BASE_URL]);

  // Password validation function
  const validatePassword = (password) => {
    if (password.length < 8) {
      return 'Password must be at least 8 characters long.';
    }
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
      return 'Password must contain at least one uppercase letter, one lowercase letter, and one number.';
    }
    return null;
  };

  // Handle registration form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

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
    
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const token = urlParams.get('token');
      
      // Debug: Log the payload being sent
      const payload = {
        token,
        full_name: fullName,
        password,
        whatsapp_number: validatedNumber
      };
      
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/complete-registration`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        await response.json();
        onRegisterSuccess();
      } else {
        const errorData = await response.json();
        console.error('Registration failed with status:', response.status);
        console.error('Error response:', errorData);
        
        // Show detailed error message
        let errorMessage = 'Registration failed. Please try again.';
        if (errorData.detail) {
          if (typeof errorData.detail === 'string') {
            errorMessage = errorData.detail;
          } else if (errorData.detail.message) {
            errorMessage = errorData.detail.message;
          } else if (Array.isArray(errorData.detail)) {
            // Handle validation errors array
            errorMessage = errorData.detail.map(err => err.msg || err.message).join(', ');
          }
        }
        setError(errorMessage);
      }
    } catch (error) {
      console.error('Registration error:', error);
      setError('Registration failed. Please check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Show loading state during token validation
  if (tokenValidating) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="w-full max-w-md mx-auto bg-white rounded-2xl shadow-md p-8">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <h2 className="text-xl font-semibold text-gray-800">Validating Registration Link...</h2>
            <p className="text-gray-600 mt-2">Please wait while we verify your registration token.</p>
          </div>
        </div>
      </div>
    );
  }

  // Show error state if token is invalid
  if (!tokenValid) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="w-full max-w-md mx-auto bg-white rounded-2xl shadow-md p-8">
          <div className="text-center">
            <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Registration Link Invalid</h2>
            <p className="text-gray-600 mb-6">{tokenError}</p>
            <button
              onClick={goToLogin}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-lg transition duration-300"
            >
              Go to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Show registration form when token is valid
  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <div className="w-full max-w-md mx-auto bg-white rounded-2xl shadow-md p-8">
        <div className="text-center mb-8">
          <CheckCircle className="h-8 w-8 text-green-500 mx-auto mb-2" />
          <h1 className="text-3xl font-bold text-[#2c3e50]">Complete Registration</h1>
          <p className="text-[#5a6b7d] mt-2">Welcome {tokenData?.full_name || 'User'}! Complete your account setup.</p>
          {tokenData?.expires_in_days && (
            <p className="text-sm text-amber-600 mt-1">
              This link expires in {tokenData.expires_in_days} day{tokenData.expires_in_days !== 1 ? 's' : ''}
            </p>
          )}
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <div className="flex">
              <AlertCircle className="h-5 w-5 text-red-400 mt-0.5 mr-3" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <InputField
            icon={<User size={20} className="text-[#5a6b7d]" />}
            type="text"
            placeholder="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          
          <InputField
            icon={<Mail size={20} className="text-[#5a6b7d]" />}
            type="email"
            placeholder="Email Address"
            value={email}
            onChange={() => {}} // Email is not editable
            disabled={true}
            className="bg-gray-50 cursor-not-allowed"
          />
          
          <InputField
            icon={<Phone size={20} className="text-[#5a6b7d]" />}
            type="tel"
            placeholder="WhatsApp Number (e.g., +1234567890)"
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            required
          />
          
          <InputField
            icon={<Lock size={20} className="text-[#5a6b7d]" />}
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          
          <InputField
            icon={<Lock size={20} className="text-[#5a6b7d]" />}
            type="password"
            placeholder="Confirm Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
          
          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-[#34B768] hover:bg-[#2DA75F] text-white font-bold py-3 px-4 rounded-lg transition duration-300 ease-in-out flex items-center justify-center disabled:bg-gray-400"
          >
            {isLoading ? 'Completing Registration...' : 'Complete Registration'}
            {!isLoading && <ArrowRight size={20} className="ml-2" />}
          </button>
        </form>

        <p className="text-center text-sm text-[#5a6b7d] mt-6">
          Already have an account?{' '}
          <button onClick={goToLogin} className="font-semibold text-[#34B768] hover:underline">
            Login
          </button>
        </p>
      </div>
    </div>
  );
}
