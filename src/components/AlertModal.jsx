import React from 'react';
import { AlertCircle, Info, CheckCircle } from 'lucide-react';

const variants = {
  info: { icon: Info, color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200' },
  error: { icon: AlertCircle, color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-200' },
  success: { icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50', border: 'border-green-200' },
};

export default function AlertModal({ isOpen, title = 'Notice', message, onClose, variant = 'info', closeText = 'OK' }) {
  if (!isOpen) return null;
  const v = variants[variant] || variants.info;
  const Icon = v.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl">
        <div className={`flex items-center gap-3 p-4 border-b ${v.border}`}>
          <div className={`${v.bg} ${v.color} p-2 rounded-full`}>
            <Icon size={20} />
          </div>
          <h3 className="text-lg font-semibold text-[#2c3e50]">{title}</h3>
        </div>
        <div className="p-4">
          <p className="text-sm text-[#2c3e50]">{message}</p>
        </div>
        <div className="flex justify-end gap-2 p-4 pt-0">
          <button onClick={onClose} className="px-4 py-2 rounded-lg bg-[#34B768] text-white hover:bg-[#2DA75F] transition">
            {closeText}
          </button>
        </div>
      </div>
    </div>
  );
}
