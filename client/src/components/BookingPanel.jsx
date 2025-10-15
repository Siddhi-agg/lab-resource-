import React, { useState, useEffect } from 'react';
import { bookingsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { format, parseISO } from 'date-fns';
import toast from 'react-hot-toast';

const BookingPanel = ({ resource, selectedSlot, onBookingComplete }) => {
  const { user } = useAuth();
  const [myBookings, setMyBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [bookingInProgress, setBookingInProgress] = useState(false);
  const [isRecurring, setIsRecurring] = useState(false);
  const [numberOfWeeks, setNumberOfWeeks] = useState(1);

  useEffect(() => {
    if (resource) {
      fetchMyBookings();
    }
  }, [resource]);

  const fetchMyBookings = async () => {
    try {
      setLoading(true);
      const response = await bookingsAPI.getAll({
        resource_id: resource.id,
      });
      setMyBookings(response.data.bookings || []);
    } catch (error) {
      console.error('Error fetching bookings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleBook = async () => {
    if (!selectedSlot) {
      toast.error('Please select a time slot');
      return;
    }

    try {
      setBookingInProgress(true);
      
      let response;
      if (isRecurring && numberOfWeeks > 1) {
        // Create recurring booking
        response = await bookingsAPI.createRecurring({
          resourceId: resource.id,
          startTime: selectedSlot.startTime,
          endTime: selectedSlot.endTime,
          numberOfWeeks: numberOfWeeks,
        });
        
        if (response.data.success) {
          const summary = response.data.summary;
          toast.success(
            `Created ${summary.confirmed} confirmed and ${summary.waitlisted} waitlisted bookings!${
              summary.failed > 0 ? ` (${summary.failed} failed)` : ''
            }`
          );
        }
      } else {
        // Create single booking
        response = await bookingsAPI.create(
          resource.id,
          selectedSlot.startTime,
          selectedSlot.endTime
        );
        
        if (response.data.success) {
          toast.success(response.data.message);
        }
      }

      await fetchMyBookings();
      if (onBookingComplete) onBookingComplete();
      
      // Reset recurring options
      setIsRecurring(false);
      setNumberOfWeeks(1);
    } catch (error) {
      const message =
        error.response?.data?.message || 'Failed to create booking';
      toast.error(message);
    } finally {
      setBookingInProgress(false);
    }
  };

  const handleCancel = async (bookingId) => {
    if (!confirm('Are you sure you want to cancel this booking?')) {
      return;
    }

    try {
      const response = await bookingsAPI.cancel(bookingId);
      if (response.data.success) {
        toast.success(response.data.message);
        await fetchMyBookings();
        if (onBookingComplete) onBookingComplete();
      }
    } catch (error) {
      const message =
        error.response?.data?.message || 'Failed to cancel booking';
      toast.error(message);
    }
  };

  const getStatusBadge = (status) => {
    const styles = {
      CONFIRMED: 'bg-green-100 text-green-800 border-green-200',
      WAITLISTED: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      CANCELLED: 'bg-gray-100 text-gray-800 border-gray-200',
    };

    return (
      <span
        className={`px-2 py-1 text-xs font-medium rounded-full border ${
          styles[status] || 'bg-gray-100 text-gray-800'
        }`}
      >
        {status}
      </span>
    );
  };

  if (!resource) {
    return (
      <div className="card text-center py-12">
        <svg
          className="w-16 h-16 mx-auto mb-4 text-gray-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
          />
        </svg>
        <p className="text-gray-500">Select a resource to manage bookings</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Booking Form */}
      <div className="card">
        <h3 className="font-semibold text-gray-900 mb-4">Book a Slot</h3>

        {selectedSlot ? (
          <div className="space-y-4">
            <div className="bg-primary-50 border border-primary-200 rounded-lg p-4">
              <div className="text-sm text-gray-600 mb-2">
                Selected Time Slot
              </div>
              <div className="font-medium text-gray-900">
                {format(parseISO(selectedSlot.startTime), 'EEEE, MMM d, yyyy')}
              </div>
              <div className="text-sm text-gray-600 mt-1">
                {format(parseISO(selectedSlot.startTime), 'h:mm a')} -{' '}
                {format(parseISO(selectedSlot.endTime), 'h:mm a')}
              </div>
              <div className="mt-2 text-sm">
                <span className="text-gray-600">Availability: </span>
                <span className="font-medium">
                  {selectedSlot.confirmedCount || 0}/{resource.capacity} booked
                </span>
              </div>
              {selectedSlot.waitlistCount > 0 && (
                <div className="text-sm text-orange-600 mt-1">
                  {selectedSlot.waitlistCount} on waitlist
                </div>
              )}
            </div>

            {/* Recurring Booking Options */}
            <div className="border border-gray-200 rounded-lg p-4 space-y-3">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => {
                    setIsRecurring(e.target.checked);
                    if (!e.target.checked) setNumberOfWeeks(1);
                  }}
                  className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                />
                <span className="text-sm font-medium text-gray-700">
                  Repeat weekly (recurring booking)
                </span>
              </label>

              {isRecurring && (
                <div className="pl-6 space-y-2">
                  <label className="block text-sm text-gray-600">
                    Number of weeks (including this week)
                  </label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="number"
                      min="1"
                      max="12"
                      value={numberOfWeeks}
                      onChange={(e) => {
                        const value = parseInt(e.target.value) || 1;
                        setNumberOfWeeks(Math.max(1, Math.min(12, value)));
                      }}
                      className="input w-20 text-center"
                    />
                    <span className="text-sm text-gray-600">
                      (max 12 weeks)
                    </span>
                  </div>
                  <p className="text-xs text-gray-500">
                    This will book the same time slot every {' '}
                    {format(parseISO(selectedSlot.startTime), 'EEEE')} for{' '}
                    {numberOfWeeks} week{numberOfWeeks > 1 ? 's' : ''}
                  </p>
                </div>
              )}
            </div>

            <button
              onClick={handleBook}
              disabled={bookingInProgress}
              className="btn btn-primary w-full"
            >
              {bookingInProgress ? (
                <span className="flex items-center justify-center">
                  <svg
                    className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Booking...
                </span>
              ) : (
                'Confirm Booking'
              )}
            </button>
          </div>
        ) : (
          <div className="text-center py-6 text-gray-500">
            <svg
              className="w-12 h-12 mx-auto mb-2 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122"
              />
            </svg>
            <p>Select a time slot from the calendar</p>
          </div>
        )}
      </div>

      {/* My Bookings */}
      <div className="card">
        <h3 className="font-semibold text-gray-900 mb-4">My Bookings</h3>

        {loading ? (
          <div className="animate-pulse space-y-3">
            <div className="h-16 bg-gray-200 rounded"></div>
            <div className="h-16 bg-gray-200 rounded"></div>
          </div>
        ) : myBookings.length === 0 ? (
          <div className="text-center py-6 text-gray-500">
            <svg
              className="w-12 h-12 mx-auto mb-2 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
              />
            </svg>
            <p>No bookings yet for this resource</p>
          </div>
        ) : (
          <div className="space-y-3">
            {myBookings
              .filter((b) => b.status !== 'CANCELLED')
              .map((booking) => (
                <div
                  key={booking.id}
                  className="border border-gray-200 rounded-lg p-3 hover:border-gray-300 transition-colors"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <div className="font-medium text-gray-900">
                        {format(
                          parseISO(booking.startTime),
                          'EEE, MMM d, yyyy'
                        )}
                      </div>
                      <div className="text-sm text-gray-600">
                        {format(parseISO(booking.startTime), 'h:mm a')} -{' '}
                        {format(parseISO(booking.endTime), 'h:mm a')}
                      </div>
                    </div>
                    {getStatusBadge(booking.status)}
                  </div>

                  {booking.status === 'WAITLISTED' &&
                    booking.waitlistPosition && (
                      <div className="text-sm text-yellow-700 mb-2">
                        Position #{booking.waitlistPosition} in waitlist
                      </div>
                    )}

                  {booking.status === 'CONFIRMED' && (
                    <button
                      onClick={() => handleCancel(booking.id)}
                      className="btn btn-danger btn-sm w-full text-sm"
                    >
                      Cancel Booking
                    </button>
                  )}

                  {booking.status === 'WAITLISTED' && (
                    <button
                      onClick={() => handleCancel(booking.id)}
                      className="btn btn-secondary btn-sm w-full text-sm"
                    >
                      Leave Waitlist
                    </button>
                  )}
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default BookingPanel;
