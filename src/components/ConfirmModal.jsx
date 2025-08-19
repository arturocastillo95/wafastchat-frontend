import React from 'react';
import { AlertTriangle } from 'lucide-react';

export default function ConfirmModal({ isOpen, title = 'Confirm', message, confirmText = 'Confirm', cancelText = 'Cancel', onConfirm, onCancel }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl">
        <div className="flex items-center gap-3 p-4 border-b border-amber-200">
          <div className="bg-amber-50 text-amber-700 p-2 rounded-full">
            <AlertTriangle size={20} />
          </div>
          <h3 className="text-lg font-semibold text-[#2c3e50]">{title}</h3>
        </div>
        <div className="p-4">
          <p className="text-sm text-[#2c3e50]">{message}</p>
        </div>
        <div className="flex justify-end gap-2 p-4 pt-0">
          <button onClick={onCancel} className="px-4 py-2 rounded-lg bg-gray-100 text-[#2c3e50] hover:bg-gray-200 transition">
            {cancelText}
          </button>
          <button onClick={onConfirm} className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 transition">
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
