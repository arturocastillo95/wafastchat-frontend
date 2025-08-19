import React from 'react';

export default function InputField({ icon, hasError, hasSuccess, ...props }) {
  let borderColor = 'border-[#e5e7eb] focus:ring-[#34B768] focus:border-transparent';
  
  if (hasError) {
    borderColor = 'border-red-300 focus:ring-red-500 focus:border-red-500';
  } else if (hasSuccess) {
    borderColor = 'border-green-300 focus:ring-green-500 focus:border-green-500';
  }
  
  return (
    <div className="relative">
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
        {icon}
      </div>
      <input
        {...props}
        className={`w-full pl-10 pr-3 py-3 bg-[#f8f9fa] border rounded-lg focus:ring-2 outline-none transition placeholder-gray-500 ${borderColor}`}
        style={{
          WebkitTextFillColor: 'inherit',
          WebkitOpacity: 1,
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale'
        }}
      />
    </div>
  );
}
