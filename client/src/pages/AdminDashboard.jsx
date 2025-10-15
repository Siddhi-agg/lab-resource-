import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ResourcesTab from '../components/admin/ResourcesTab';
import BookingsTab from '../components/admin/BookingsTab';
import UsersTab from '../components/admin/UsersTab';
import AnalyticsTab from '../components/admin/AnalyticsTab';

const tabs = [
  { id: 'resources', name: 'Resources & Rules', icon: '🔬' },
  { id: 'bookings', name: 'Bookings', icon: '📅' },
  { id: 'users', name: 'Users', icon: '👥' },
  { id: 'analytics', name: 'Analytics', icon: '📊' },
];

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('resources');
  const navigate = useNavigate();

  const renderTabContent = () => {
    switch (activeTab) {
      case 'resources':
        return <ResourcesTab />;
      case 'bookings':
        return <BookingsTab />;
      case 'users':
        return <UsersTab />;
      case 'analytics':
        return <AnalyticsTab />;
      default:
        return <ResourcesTab />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
            </div>
            <button
              onClick={() => navigate('/dashboard')}
              className="btn btn-secondary"
            >
              ← Back to Booking
            </button>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex space-x-8" aria-label="Tabs">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`
                  py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap
                  ${
                    activeTab === tab.id
                      ? 'border-primary-500 text-primary-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }
                `}
              >
                <span className="mr-2">{tab.icon}</span>
                {tab.name}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Tab Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {renderTabContent()}
      </div>
    </div>
  );
}