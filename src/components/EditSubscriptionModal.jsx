import React from 'react';
import { User, Phone } from 'lucide-react';
import InputField from './InputField';
import { formatPhoneForDisplay } from '../utils/phone';

export default function EditSubscriptionModal({ subscription, editForm, setEditForm, editError, isLoading, onSave, onCancel }) {
  const hasNumber = subscription.number && subscription.number.trim() !== '';

  const handleInputChange = (field, value) => {
    setEditForm((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
        <div className="text-center mb-6">
          <h2 className="text-2xl font-bold text-[#2c3e50]">Edit Subscription</h2>
          <p className="text-[#5a6b7d] mt-2">Update your subscription name and WhatsApp number</p>
        </div>

        <div className="space-y-6">
          <div className="bg-[#f8f9fa] p-4 rounded-lg space-y-2">
            <h3 className="text-sm font-medium text-[#2c3e50] mb-3">Current Settings:</h3>
            <div>
              <p className="text-xs font-medium text-[#5a6b7d]">Name:</p>
              <p className="text-sm text-[#2c3e50]">{subscription.name}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#5a6b7d]">WhatsApp Number:</p>
              <p className="text-sm text-[#2c3e50]">
                {hasNumber ? formatPhoneForDisplay(subscription.number) : 'No number configured'}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#2c3e50] mb-2">Subscription Name:</label>
              <InputField
                icon={<User size={20} className="text-[#5a6b7d]" />}
                type="text"
                placeholder="Enter subscription name"
                value={editForm.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                hasError={!!editError && editError.includes('name')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#2c3e50] mb-2">WhatsApp Number:</label>
              <InputField
                icon={<Phone size={20} className="text-[#5a6b7d]" />}
                type="tel"
                placeholder="Enter WhatsApp number with country code"
                value={editForm.number}
                onChange={(e) => handleInputChange('number', e.target.value)}
                hasError={!!editError && editError.includes('phone')}
              />
              <p className="text-xs text-[#5a6b7d] mt-1">
                Include country code (e.g., 54911XXXXXXX for Argentina, 521XXXXXXXXXX for Mexico). Leave empty to keep current number.
              </p>
            </div>
          </div>

          {editError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-red-600 text-sm">{editError}</p>
            </div>
          )}
        </div>

        <div className="flex space-x-3 mt-6">
          <button
            onClick={onCancel}
            disabled={isLoading}
            className="flex-1 bg-gray-100 text-[#2c3e50] font-medium py-3 px-4 rounded-lg hover:bg-gray-200 transition duration-300 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={isLoading || !editForm.name.trim()}
            className="flex-1 bg-[#34B768] hover:bg-[#2DA75F] text-white font-bold py-3 px-4 rounded-lg transition duration-300 disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            {isLoading ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
