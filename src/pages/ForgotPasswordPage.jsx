import React, { useState } from 'react';
import InputField from '../components/InputField';
import { Mail, CheckCircle } from 'lucide-react';

// --- Forgot Password Screen ---
export default function ForgotPasswordPage({ goToLogin }) {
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
