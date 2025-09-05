import React, { useState, useEffect, useCallback } from 'react';
import DashboardCard from '../components/DashboardCard';
import SubscriptionItem from '../components/SubscriptionItem';
import EditSubscriptionModal from '../components/EditSubscriptionModal';
import UsageActivityChart from '../components/UsageActivityChart';
import { CreditCard, Settings, LogOut } from 'lucide-react';
import { validateMobile } from '../utils/phone';
import { getAccessToken } from '../utils/auth';
import { PORTAL_CACHE_KEY, getCachedPortalUrls, cachePortalUrls, mergeCachedPortalUrls } from '../utils/portalCache';
import { transformLicenseToSubscription } from '../utils/subscriptionHelpers';

// --- Main Dashboard Screen ---
export default function DashboardPage({ user, onLogout }) {
  const [subscriptions, setSubscriptions] = useState([]);
  const [editingSubscription, setEditingSubscription] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', number: '' });
  const [editError, setEditError] = useState('');
  const [isEditLoading, setIsEditLoading] = useState(false);
  const [isLoadingSubscriptions, setIsLoadingSubscriptions] = useState(true);
  const [subscriptionError, setSubscriptionError] = useState('');

  // API Configuration
  const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

  // Load subscriptions from API
  const loadSubscriptions = useCallback(async () => {
    try {
      setIsLoadingSubscriptions(true);
      setSubscriptionError('');
      
      const accessToken = getAccessToken();
      if (!accessToken) {
        throw new Error('No access token found');
      }

      const cachedPortalUrls = getCachedPortalUrls();
      const shouldIncludePortalUrls = !cachedPortalUrls;
      
      const apiUrl = `${API_BASE_URL}/api/v1/licenses/?active_only=false&include_whatsapp=true&include_portal_urls=${shouldIncludePortalUrls}`;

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
      
      if (shouldIncludePortalUrls) {
        cachePortalUrls(licenses);
      } else {
        licenses = mergeCachedPortalUrls(licenses, cachedPortalUrls);
      }
      
      const transformedSubscriptions = licenses.flatMap(license => 
        transformLicenseToSubscription(license)
      );
      
      const sortedSubscriptions = transformedSubscriptions.sort((a, b) => {
        if (a.status === 'canceled' && b.status !== 'canceled') return 1;
        if (b.status === 'canceled' && a.status !== 'canceled') return -1;
        if (a.status === 'active' && b.status === 'expired') return -1;
        if (b.status === 'active' && a.status === 'expired') return 1;
        return a.name.localeCompare(b.name);
      });
      
      setSubscriptions(sortedSubscriptions);
    } catch (error) {
      console.error('Error loading subscriptions:', error);
      setSubscriptionError(error.message || 'Failed to load subscriptions');
    } finally {
      setIsLoadingSubscriptions(false);
    }
  }, [API_BASE_URL]);

  // --- FIX: The large, duplicated block of usage stats logic has been removed from here. ---
  // --- This component's only job is to load subscriptions and pass them down. ---

  const forceRefreshSubscriptions = useCallback(async () => {
    try {
      localStorage.removeItem(PORTAL_CACHE_KEY);
      await loadSubscriptions();
    } catch (error) {
      console.error('Error during force refresh:', error);
      setSubscriptionError(error.message || 'Failed to refresh subscriptions');
    }
  }, [loadSubscriptions]);

  // --- Effects ---

  // Load subscriptions on component mount
  useEffect(() => {
    loadSubscriptions();
  }, [loadSubscriptions]);

  // --- Event Handlers ---

  const handleExternalLink = (url) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleEditSubscription = useCallback((subscription) => {
    setEditingSubscription(subscription);
    setEditForm({
      name: subscription.name || '',
      number: subscription.number ? subscription.number.replace(/^\+/, '') : ''
    });
    setEditError('');
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditingSubscription(null);
    setEditForm({ name: '', number: '' });
    setEditError('');
  }, []);

  const handleSaveEdit = useCallback(async () => {
    setEditError('');
    
    if (!editForm.name.trim() || editForm.name.trim().length < 2) {
      setEditError('Name must be at least 2 characters long.');
      return;
    }

    let validatedNumber = null;
    if (editForm.number.trim()) {
      validatedNumber = validateMobile(editForm.number);
      if (!validatedNumber) {
        setEditError('Please enter a valid phone number with country code.');
        return;
      }
    }

    setIsEditLoading(true);
    
    try {
      const accessToken = getAccessToken();
      if (!accessToken) throw new Error('No access token found');

      const currentNumber = editingSubscription.number ? editingSubscription.number.replace(/^\+/, '') : '';
      const newNumber = editForm.number.trim();
      const newName = editForm.name.trim();
      
      const isNumberChanging = newNumber && newNumber !== currentNumber;
      const isNameChanging = newName !== editingSubscription.name;
      const licenseId = editingSubscription.licenseId || editingSubscription.id;

      if (!licenseId) throw new Error('No license ID found in subscription data');

      if (isNumberChanging) {
        if (editingSubscription.whatsappNumberId) {
          const unlinkResponse = await fetch(`${API_BASE_URL}/api/v1/whatsapp/${editingSubscription.whatsappNumberId}/unlink-license`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
            credentials: 'include',
          });
          if (!unlinkResponse.ok) {
              const errorData = await unlinkResponse.json().catch(() => ({}));
              throw new Error(errorData.detail || 'Failed to unlink previous WhatsApp number');
          }
        }
        const createResponse = await fetch(`${API_BASE_URL}/api/v1/whatsapp/`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ phone_number: validatedNumber, display_name: newName, license_id: licenseId }),
        });
        if (!createResponse.ok) {
            const errorData = await createResponse.json().catch(() => ({}));
            throw new Error(errorData.detail || 'Failed to create new WhatsApp number');
        }
      } else if (isNameChanging && editingSubscription.whatsappNumberId) {
        const updateResponse = await fetch(`${API_BASE_URL}/api/v1/whatsapp/${editingSubscription.whatsappNumberId}`, {
          method: 'PUT',
          headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ display_name: newName }),
        });
        if (!updateResponse.ok) {
            const errorData = await updateResponse.json().catch(() => ({}));
            throw new Error(errorData.detail || 'Failed to update display name');
        }
      }

      await loadSubscriptions();
      handleCancelEdit();

    } catch (error) {
      console.error('Error updating subscription:', error);
      setEditError(error.message || 'Failed to update subscription. Please try again.');
    } finally {
      setIsEditLoading(false);
    }
  }, [editForm, editingSubscription, API_BASE_URL, loadSubscriptions, handleCancelEdit]);


  // --- Render ---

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
          <UsageActivityChart subscriptions={subscriptions} />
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
                    className="bg-[#34B768] hover:bg-[#2DA75F] text-white text-sm px-4 py-2 rounded-lg transition-all duration-200"
                  >
                    Retry
                  </button>
                  <button 
                    onClick={forceRefreshSubscriptions}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-lg transition-all duration-200"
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
                  className="bg-[#34B768] hover:bg-[#2DA75F] text-white text-sm px-4 py-2 rounded-lg transition-all duration-200"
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
                    onDeleted={loadSubscriptions}
                  />
                ))}
              </div>
            )}
            <button 
              onClick={() => handleExternalLink('https://stripe.com/')}
              className="w-full mt-6 bg-[#eaf7ef] hover:bg-[#d4f5dd] text-[#34B768] font-bold py-3 px-4 rounded-lg transition-all"
            >
              Buy New Subscription
            </button>
          </DashboardCard>
          
          <DashboardCard
            icon={<Settings className="text-[#34B768]" />}
            title="Account Settings"
            subtitle="Manage your account preferences"
          >
            <p className="text-[#5a6b7d] text-sm mb-4">Each subscription has its own billing portal for managing payment methods and invoices.</p>
            <div className="bg-[#f8f9fa] p-3 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-[#2c3e50] font-medium">Portal URL Cache</p>
                    <p className="text-xs text-[#5a6b7d] mt-1">Billing URLs cached for 5 minutes.</p>
                  </div>
                  <button 
                    onClick={forceRefreshSubscriptions}
                    disabled={isLoadingSubscriptions}
                    className="text-xs text-blue-600 hover:text-blue-700 font-medium hover:bg-blue-50 px-2 py-1 rounded transition-all disabled:opacity-50"
                    title="Force refresh all billing portal URLs from Stripe/PayPal"
                  >
                    Clear Cache
                  </button>
                </div>
              </div>
          </DashboardCard>
        </div>
      </main>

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