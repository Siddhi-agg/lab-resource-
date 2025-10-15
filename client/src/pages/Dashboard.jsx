import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ResourceList from '../components/ResourceList';
import SlotGrid from '../components/SlotGrid';
import BookingPanel from '../components/BookingPanel';
import NotificationBell from '../components/NotificationBell';
import { useSocket } from '../context/SocketContext';

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { isConnected } = useSocket();
  const [selectedResource, setSelectedResource] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleResourceSelect = (resource) => {
    setSelectedResource(resource);
    setSelectedSlot(null);
  };

  const handleSlotSelect = (slot) => {
    setSelectedSlot(slot);
  };

  const handleBookingComplete = () => {
    setSelectedSlot(null);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="flex items-center">
                  <svg
                    className="w-8 h-8 text-primary-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                    />
                  </svg>
                  <span className="ml-2 text-xl font-bold text-gray-900">
                    Lab Scheduler
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              {/* WebSocket Status */}
              <div className="flex items-center">
                <div
                  className={`w-2 h-2 rounded-full mr-2 ${
                    isConnected ? 'bg-green-500' : 'bg-red-500'
                  }`}
                ></div>
                <span className="text-sm text-gray-600">
                  {isConnected ? 'Connected' : 'Disconnected'}
                </span>
              </div>

              {/* Notifications */}
              <NotificationBell />

              {/* User Menu */}
              <div className="flex items-center space-x-3">
                <div className="text-right">
                  <div className="text-sm font-medium text-gray-900">
                    {user?.name}
                  </div>
                  <div className="text-xs text-gray-500">{user?.role}</div>
                </div>
                {user?.role === 'ADMIN' && (
                  <button
                    onClick={() => navigate('/admin')}
                    className="btn btn-secondary text-sm"
                  >
                    Admin
                  </button>
                )}
                <button
                  onClick={handleLogout}
                  className="btn btn-secondary text-sm"
                >
                  Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">
            Book lab resources and manage your schedule
          </p>
        </div>

        <div className="grid grid-cols-12 gap-6">
          {/* Left Sidebar - Resources */}
          <div className="col-span-12 lg:col-span-3">
            <ResourceList
              onSelectResource={handleResourceSelect}
              selectedResourceId={selectedResource?.id}
            />
          </div>

          {/* Middle - Calendar Grid */}
          <div className="col-span-12 lg:col-span-6">
            <SlotGrid
              resource={selectedResource}
              onSlotSelect={handleSlotSelect}
              selectedSlot={selectedSlot}
            />
          </div>

          {/* Right Sidebar - Booking Panel */}
          <div className="col-span-12 lg:col-span-3">
            <BookingPanel
              resource={selectedResource}
              selectedSlot={selectedSlot}
              onBookingComplete={handleBookingComplete}
            />
          </div>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
