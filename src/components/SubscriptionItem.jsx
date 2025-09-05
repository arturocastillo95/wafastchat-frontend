import React, { useState } from 'react';
import { CreditCard } from 'lucide-react';
import { getCachedPortalUrls, refreshPortalUrl } from '../utils/portalCache';
import { formatPhoneForDisplay } from '../utils/phone';
import { getAccessToken } from '../utils/auth';
import AlertModal from './AlertModal';
import ConfirmModal from './ConfirmModal';

export default function SubscriptionItem({ subscription, onEdit, onDeleted }) {
  const [isRefreshingPortal, setIsRefreshingPortal] = useState(false);
  const [alert, setAlert] = useState({ open: false, title: 'Notice', message: '', variant: 'info' });
  const [confirmState, setConfirmState] = useState({ open: false, title: '', message: '', onConfirm: null });
  const isExpired = subscription.status === 'expired';
  const isCanceled = subscription.status === 'canceled';
  const hasNumber = subscription.number && subscription.number.trim() !== '';

  const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

  const handleAction = async (action) => {
    if (action === 'Edit Subscription') {
      onEdit(subscription);
    } else if (action === 'Manage Billing') {
      await handleManageBilling();
    } else {
      setAlert({ open: true, title: 'Not Implemented', message: `This would ${action.toLowerCase()} the subscription "${subscription.name}".`, variant: 'info' });
    }
  };

  const handleManageBilling = async () => {
    if (!subscription.billingPortalUrl) {
      setAlert({ open: true, title: 'Billing Portal', message: 'Billing portal not available for this subscription. Please contact support.', variant: 'error' });
      return;
    }

    const cachedUrls = getCachedPortalUrls();
    const shouldRefresh = !cachedUrls || !cachedUrls[subscription.licenseId];

    if (shouldRefresh && subscription.licenseId) {
      setIsRefreshingPortal(true);
      try {
  const accessToken = getAccessToken();
        if (!accessToken) throw new Error('No access token found');
        const newPortalUrl = await refreshPortalUrl(
          subscription.licenseId,
          accessToken,
          API_BASE_URL
        );
        window.open(newPortalUrl, '_blank', 'noopener,noreferrer');
      } catch (error) {
        console.error('Error refreshing portal URL:', error);
        window.open(subscription.billingPortalUrl, '_blank', 'noopener,noreferrer');
      } finally {
        setIsRefreshingPortal(false);
      }
    } else {
      window.open(subscription.billingPortalUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleDelete = async () => {
    // Derive license ID robustly: prefer licenseId; if item represents a license (no whatsappNumberId), fall back to id
    const effectiveLicenseId =
      subscription.licenseId || (!subscription.whatsappNumberId && subscription.id) || null;
    if (!effectiveLicenseId) {
      setAlert({ open: true, title: 'Missing License', message: 'License ID not found for this subscription.', variant: 'error' });
      return;
    }

    setConfirmState({
      open: true,
      title: 'Delete Subscription',
      message: 'Delete this canceled subscription permanently? This action cannot be undone.',
      onConfirm: async () => {
        setConfirmState({ open: false });
        try {
          const accessToken = getAccessToken();
          if (!accessToken) throw new Error('No access token found');
          const resp = await fetch(`${API_BASE_URL}/api/v1/licenses/${effectiveLicenseId}`, {
            method: 'DELETE',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            credentials: 'include',
          });
          if (!resp.ok) {
            const data = await resp.json().catch(() => ({}));
            throw new Error(data.detail || data.message || `Failed to delete license: ${resp.status}`);
          }
          if (typeof onDeleted === 'function') onDeleted(subscription);
          setAlert({ open: true, title: 'Deleted', message: 'Subscription deleted successfully.', variant: 'success' });
        } catch (err) {
          console.error('Delete failed:', err);
          setAlert({ open: true, title: 'Error', message: err.message || 'Failed to delete subscription', variant: 'error' });
        }
      },
    });
  };

  if (isCanceled) {
    return (
      <div className="relative border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg p-3 transition-all duration-300 hover:shadow-md hover:-translate-y-0.5">
        <AlertModal
          isOpen={alert.open}
          title={alert.title}
          message={alert.message}
          variant={alert.variant}
          onClose={() => setAlert({ open: false, title: 'Notice', message: '', variant: 'info' })}
        />
        <ConfirmModal
          isOpen={confirmState.open}
          title={confirmState.title}
          message={confirmState.message}
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState({ open: false })}
          confirmText="Delete"
          cancelText="Cancel"
        />
        <div className="flex justify-between items-start">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <p className="font-medium text-[#2c3e50] text-sm">{subscription.name}</p>
              <span className="px-2 py-1 text-xs font-semibold bg-red-100 text-red-800 rounded-full">
                Canceled
              </span>
            </div>
            {hasNumber && (
              <p className="text-xs text-[#5a6b7d]">{formatPhoneForDisplay(subscription.number)}</p>
            )}
            <p className="text-xs text-[#5a6b7d] capitalize">
              {subscription.productType?.replace('_', ' ')} • {subscription.subscriptionType}
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between mt-3 pt-2 border-t border-red-200">
          <p className="text-xs text-[#5a6b7d]">Ended: {subscription.expires}</p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleAction('Manage Billing')}
              disabled={isRefreshingPortal}
              className="text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1 bg-white hover:bg-blue-50 px-2 py-1 rounded border border-blue-200 hover:border-blue-300 transition-all duration-200 hover:shadow-sm transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
              title="View past invoices and billing history (auto-refreshes if needed)"
            >
              <CreditCard size={10} />
              {isRefreshingPortal ? 'Loading...' : 'Billing'}
            </button>
            <button
              onClick={handleDelete}
              className="text-xs text-red-700 hover:text-white bg-red-100 hover:bg-red-600 px-2 py-1 rounded border border-red-200 hover:border-red-600 font-medium transition-all duration-200 hover:shadow-sm transform hover:-translate-y-0.5"
              title="Permanently delete this canceled subscription"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative border border-[#e5e7eb] rounded-lg p-4 transition-all duration-300 hover:shadow-lg hover:border-[#34B768] hover:-translate-y-1 cursor-pointer">
      <AlertModal
        isOpen={alert.open}
        title={alert.title}
        message={alert.message}
        variant={alert.variant}
        onClose={() => setAlert({ open: false, title: 'Notice', message: '', variant: 'info' })}
      />
      <ConfirmModal
        isOpen={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState({ open: false })}
        confirmText="Delete"
        cancelText="Cancel"
      />
      <div className="flex justify-between items-start">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <p className="font-bold text-[#2c3e50]">{subscription.name}</p>
            {!subscription.isActive && hasNumber && (
              <span className="px-2 py-1 text-xs font-medium bg-amber-100 text-amber-800 rounded">
                Inactive
              </span>
            )}
          </div>
          {hasNumber ? (
            <p className="text-sm text-[#5a6b7d]">{formatPhoneForDisplay(subscription.number)}</p>
          ) : (
            <p className="text-sm text-amber-600 italic">No WhatsApp number configured</p>
          )}
          <p className="text-xs text-[#5a6b7d] mt-1 capitalize">
            {subscription.productType?.replace('_', ' ')} • {subscription.subscriptionType}
          </p>
        </div>
        <span
          className={`px-3 py-1 text-xs font-semibold rounded-full ${
            isExpired ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
          }`}
        >
          {subscription.status}
        </span>
      </div>
      <div className="text-sm text-[#5a6b7d] mt-3 pt-3 border-t border-[#e5e7eb]">
        <div className="flex justify-between items-center">
          <p>Renews: {subscription.expires}</p>
          <p className="text-xs">
            {subscription.usedWhatsappNumbers}/{subscription.maxWhatsappNumbers} numbers used
          </p>
        </div>
        {!hasNumber && (
          <p className="text-amber-600 text-xs mt-2">Configure a WhatsApp number to start using this license</p>
        )}
        {/* {subscription.lastUsedAt && (
          <p className="text-xs mt-1">Last used: {new Date(subscription.lastUsedAt).toLocaleDateString()}</p>
        )} */}
      </div>
      <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#e5e7eb]">
        <button
          onClick={() => handleAction('Edit Subscription')}
          className="text-xs text-[#34B768] hover:text-[#2DA75F] bg-[#eaf7ef] hover:bg-[#d4f5dd] px-3 py-1.5 rounded font-medium transition-all duration-200 hover:shadow-sm transform hover:-translate-y-0.5 flex-shrink-0"
          title="Edit subscription name and WhatsApp number"
        >
          Edit Subscription
        </button>
        <button
          onClick={() => handleAction('Manage Billing')}
          disabled={isRefreshingPortal}
          className="text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1 hover:bg-blue-50 px-2 py-1 rounded transition-all duration-200 hover:shadow-sm transform hover:-translate-y-0.5 flex-shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
          title="Open Stripe billing portal (auto-refreshes if needed)"
        >
          <CreditCard size={12} />
          {isRefreshingPortal ? 'Loading...' : 'Manage Billing'}
        </button>
      </div>
    </div>
  );
}
