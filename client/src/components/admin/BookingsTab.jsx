import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

export default function BookingsTab() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    resourceId: '',
    status: '',
    userId: '',
  });
  const [resources, setResources] = useState([]);
  const [viewMode, setViewMode] = useState('all'); // 'all' or 'recurring'
  const [recurringSeries, setRecurringSeries] = useState([]);

  useEffect(() => {
    if (viewMode === 'all') {
      loadBookings();
    } else {
      loadRecurringSeries();
    }
    loadResources();
  }, [viewMode]);

  const loadResources = async () => {
    try {
      const res = await api.get('/resources');
      setResources(res.data.resources || []);
    } catch (err) {
      console.error('Failed to load resources', err);
    }
  };

  const loadBookings = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filters.resourceId) params.resourceId = filters.resourceId;
      if (filters.status) params.status = filters.status;
      if (filters.userId) params.userId = filters.userId;

      const res = await api.get('/admin/bookings', { params });
      setBookings(res.data.bookings || []);
    } catch (err) {
      toast.error('Failed to load bookings');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadRecurringSeries = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/recurring-bookings');
      setRecurringSeries(res.data.series || []);
    } catch (err) {
      toast.error('Failed to load recurring bookings');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBooking = async (id) => {
    const reason = prompt('Enter cancellation reason (optional):');
    if (reason === null) return; // User clicked cancel

    try {
      await api.delete(`/admin/bookings/${id}`, {
        data: { reason },
      });
      toast.success('Booking cancelled successfully');
      loadBookings();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel booking');
    }
  };

  const handlePromote = async (id) => {
    if (!confirm('Manually promote this waitlisted booking?')) return;

    try {
      await api.post(`/admin/bookings/${id}/promote`);
      toast.success('Booking promoted successfully');
      loadBookings();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to promote booking');
    }
  };

  const handleCancelRecurringSeries = async (recurringBookingId, userName) => {
    const confirmed = confirm(
      `Cancel entire recurring series for ${userName}?\n\nThis will cancel all future bookings in this series.`
    );
    if (!confirmed) return;

    try {
      await api.delete(`/admin/recurring-bookings/${recurringBookingId}?cancelFuture=true`);
      toast.success('Recurring series cancelled successfully');
      loadRecurringSeries();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel series');
    }
  };

  const handleViewSeriesDetails = async (recurringBookingId) => {
    try {
      const res = await api.get(`/bookings/recurring/${recurringBookingId}`);
      const details = res.data.bookings || [];
      
      // Create a formatted message
      const message = details.map(b => 
        `Week ${b.occurrenceNumber}: ${format(new Date(b.startTime), 'MMM d, yyyy h:mm a')} - ${b.status}`
      ).join('\n');
      
      alert(`Recurring Series Details:\n\n${message}`);
    } catch (err) {
      toast.error('Failed to load series details');
    }
  };

  const getStatusBadge = (status) => {
    const colors = {
      CONFIRMED: 'bg-green-100 text-green-800',
      WAITLISTED: 'bg-yellow-100 text-yellow-800',
      CANCELLED: 'bg-red-100 text-red-800',
    };
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${colors[status] || 'bg-gray-100 text-gray-800'}`}>
        {status}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* View Mode Toggle */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-lg">Booking Management</h3>
          <div className="flex gap-2">
            <button
              onClick={() => setViewMode('all')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                viewMode === 'all'
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              All Bookings
            </button>
            <button
              onClick={() => setViewMode('recurring')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                viewMode === 'recurring'
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              Recurring Series
            </button>
          </div>
        </div>
      </div>

      {/* Filters - Only for All Bookings view */}
      {viewMode === 'all' && (
        <div className="card">
          <h3 className="font-semibold text-lg mb-4">Filters</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <select
            value={filters.resourceId}
            onChange={(e) => setFilters({ ...filters, resourceId: e.target.value })}
            className="input"
          >
            <option value="">All Resources</option>
            {resources.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="input"
          >
            <option value="">All Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="WAITLISTED">Waitlisted</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <button onClick={loadBookings} className="btn btn-primary">
            Apply Filters
          </button>
        </div>
      </div>
      )}

      {/* Recurring Series View */}
      {viewMode === 'recurring' && (
        <div className="card">
          <h3 className="font-semibold text-lg mb-4">
            Recurring Booking Series ({recurringSeries.length})
          </h3>

          {loading ? (
            <p className="text-gray-500">Loading...</p>
          ) : recurringSeries.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <svg className="w-16 h-16 mx-auto mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <p>No recurring booking series found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      User
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Resource
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Day/Time
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Total Bookings
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Status Breakdown
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {recurringSeries.map((series) => (
                    <tr key={series.recurringBookingId} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm">
                        <div>
                          <p className="font-medium text-gray-900">{series.userName}</p>
                          <p className="text-gray-500 text-xs">{series.userEmail}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <p className="font-medium">{series.resourceName}</p>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <div>
                          <p className="font-medium">
                            {format(new Date(series.firstBooking), 'EEEE')}s
                          </p>
                          <p className="text-xs text-gray-600">
                            {format(new Date(series.firstBooking), 'h:mm a')} - {format(new Date(series.firstBooking).setHours(new Date(series.firstBooking).getHours() + 2), 'h:mm a')}
                          </p>
                          <p className="text-xs text-gray-500">
                            Starting {format(new Date(series.firstBooking), 'MMM d')}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-center">
                        <span className="font-semibold text-lg">{series.totalCount}</span>
                        <p className="text-xs text-gray-500">occurrences</p>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <div className="flex gap-2 flex-wrap">
                          {series.confirmedCount > 0 && (
                            <span className="px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-800">
                              ✓ {series.confirmedCount}
                            </span>
                          )}
                          {series.waitlistedCount > 0 && (
                            <span className="px-2 py-1 rounded text-xs font-medium bg-yellow-100 text-yellow-800">
                              ⏳ {series.waitlistedCount}
                            </span>
                          )}
                          {series.cancelledCount > 0 && (
                            <span className="px-2 py-1 rounded text-xs font-medium bg-red-100 text-red-800">
                              ✗ {series.cancelledCount}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <div className="flex gap-2 flex-col">
                          <button
                            onClick={() => handleViewSeriesDetails(series.recurringBookingId)}
                            className="text-blue-600 hover:text-blue-800 font-medium text-xs"
                          >
                            View Details
                          </button>
                          {(series.confirmedCount > 0 || series.waitlistedCount > 0) && (
                            <button
                              onClick={() => handleCancelRecurringSeries(series.recurringBookingId, series.userName)}
                              className="text-red-600 hover:text-red-800 font-medium text-xs"
                            >
                              Cancel Series
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* All Bookings List */}
      {viewMode === 'all' && (
      <div className="card">
        <h3 className="font-semibold text-lg mb-4">
          All Bookings ({bookings.length})
        </h3>

        {loading ? (
          <p className="text-gray-500">Loading...</p>
        ) : bookings.length === 0 ? (
          <p className="text-gray-500">No bookings found</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    User
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Resource
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Start Time
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    End Time
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Waitlist #
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {bookings.map((booking) => (
                  <tr key={booking.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm">
                      <div>
                        <p className="font-medium text-gray-900">{booking.user.name}</p>
                        <p className="text-gray-500">{booking.user.email}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs text-gray-400">{booking.user.role}</span>
                          {booking.recurringBookingId && (
                            <span className="px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-800">
                              📅 Week {booking.occurrenceNumber}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <div>
                        <p className="font-medium">{booking.resource.name}</p>
                        <p className="text-xs text-gray-500">Cap: {booking.resource.capacity}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm whitespace-nowrap">
                      {format(new Date(booking.startTime), 'MMM d, yyyy h:mm a')}
                    </td>
                    <td className="px-4 py-3 text-sm whitespace-nowrap">
                      {format(new Date(booking.endTime), 'h:mm a')}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {getStatusBadge(booking.status)}
                    </td>
                    <td className="px-4 py-3 text-sm text-center">
                      {booking.waitlistPosition || '-'}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <div className="flex gap-2">
                        {booking.status === 'WAITLISTED' && (
                          <button
                            onClick={() => handlePromote(booking.id)}
                            className="text-blue-600 hover:text-blue-800 font-medium"
                          >
                            Promote
                          </button>
                        )}
                        {booking.status !== 'CANCELLED' && (
                          <button
                            onClick={() => handleCancelBooking(booking.id)}
                            className="text-red-600 hover:text-red-800 font-medium"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
