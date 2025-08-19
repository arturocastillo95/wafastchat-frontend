import React from 'react';

export default function DashboardCard({ icon, title, subtitle, children }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm p-6">
      <div className="flex items-start space-x-4 mb-4">
        <div className="bg-[#eaf7ef] p-3 rounded-full">
          {icon}
        </div>
        <div>
          <h3 className="text-xl font-bold text-[#2c3e50]">{title}</h3>
          <p className="text-sm text-[#5a6b7d]">{subtitle}</p>
        </div>
      </div>
      <div>{children}</div>
    </div>
  );
}
