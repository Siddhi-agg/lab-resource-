import React, { useState, useEffect } from 'react';
import { resourcesAPI } from '../services/api';
import { useSocket } from '../context/SocketContext';
import { SOCKET_EVENTS } from '../services/socket';
import {
  format,
  addDays,
  startOfWeek,
  isSameDay,
  parseISO,
  isToday,
  getISOWeek,
} from 'date-fns';
import toast from 'react-hot-toast';

const SlotGrid = ({ resource, onSlotSelect, selectedSlot }) => {
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(false);
  const [weekStart, setWeekStart] = useState(
    startOfWeek(new Date(), { weekStartsOn: 1 })
  );
  const { socket } = useSocket();

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  useEffect(() => {
    if (resource) {
      fetchSlots();
      // Join resource room for real-time updates
      socket.joinResource(resource.id);

      return () => {
        socket.leaveResource(resource.id);
      };
    }
  }, [resource, weekStart]);

  useEffect(() => {
    // Listen for slot updates
    const handleSlotUpdate = (data) => {
      if (data.resourceId === resource?.id) {
        fetchSlots(); // Refresh slots when updates occur
      }
    };

    socket.on(SOCKET_EVENTS.SLOT_UPDATED, handleSlotUpdate);
    socket.on(SOCKET_EVENTS.BOOKING_CREATED, handleSlotUpdate);
    socket.on(SOCKET_EVENTS.BOOKING_CANCELLED, handleSlotUpdate);

    return () => {
      socket.off(SOCKET_EVENTS.SLOT_UPDATED, handleSlotUpdate);
      socket.off(SOCKET_EVENTS.BOOKING_CREATED, handleSlotUpdate);
      socket.off(SOCKET_EVENTS.BOOKING_CANCELLED, handleSlotUpdate);
    };
  }, [resource]);

  const fetchSlots = async () => {
    if (!resource) return;

    try {
      setLoading(true);
      const isoWeek = getISOWeek(weekStart);
      const year = weekStart.getFullYear();
      const weekStr = `${year}-W${String(isoWeek).padStart(2, '0')}`;

      const response = await resourcesAPI.getAvailability(resource.id, weekStr);
      // Server returns slots with { date: YYYY-MM-DD, startTime: HH:MM, endTime: HH:MM, available }
      const raw = response.data.slots || [];
      // Map to UI-friendly slots. Keep ISO strings for API calls and labels for display.
      const mapped = raw.map((s) => {
        const startISO = new Date(`${s.date}T${s.startTime}:00`).toISOString();
        const endISO = new Date(`${s.date}T${s.endTime}:00`).toISOString();
        return {
          ...s,
          startTime: startISO,
          endTime: endISO,
          startLabel: s.startTime,
          endLabel: s.endTime,
          isAvailable: s.available,
          confirmedCount: s.confirmedCount || 0,
          waitlistCount: s.waitlistCount || 0,
        };
      });
      setSlots(mapped);
    } catch (error) {
      console.error('Error fetching slots:', error);
      toast.error('Failed to load availability');
    } finally {
      setLoading(false);
    }
  };

  const getSlotsForDay = (day) => {
    const dayStr = format(day, 'yyyy-MM-dd');
    return slots.filter((slot) => slot.date === dayStr);
  };

  const getSlotStatus = (slot) => {
    if (!slot.isAvailable) {
      return 'unavailable';
    }

    const confirmedCount = slot.confirmedCount || 0;
    const capacity = resource.capacity || 0;

    if (confirmedCount >= capacity) {
      return 'full'; // Red - fully booked
    } else if (confirmedCount > 0) {
      return 'partial'; // Yellow - partially booked
    }
    return 'available'; // Green - fully available
  };

  const getSlotColor = (status) => {
    switch (status) {
      case 'available':
        return 'bg-green-100 border-green-300 hover:bg-green-200 text-green-900';
      case 'partial':
        return 'bg-yellow-100 border-yellow-300 hover:bg-yellow-200 text-yellow-900';
      case 'full':
        return 'bg-red-100 border-red-300 hover:bg-red-200 text-red-900';
      case 'unavailable':
        return 'bg-gray-100 border-gray-300 text-gray-500 cursor-not-allowed';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const handleSlotClick = (slot) => {
    const status = getSlotStatus(slot);
    if (status === 'unavailable') {
      toast.error('This time slot is not available');
      return;
    }
    onSlotSelect(slot);
  };

  const previousWeek = () => {
    setWeekStart(addDays(weekStart, -7));
  };

  const nextWeek = () => {
    setWeekStart(addDays(weekStart, 7));
  };

  const goToToday = () => {
    setWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }));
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
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
        <p className="text-gray-500">Select a resource to view availability</p>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            {resource.name} - Weekly Schedule
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            {format(weekStart, 'MMM d')} -{' '}
            {format(addDays(weekStart, 6), 'MMM d, yyyy')}
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={previousWeek}
            className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>
          <button onClick={goToToday} className="btn btn-secondary text-sm">
            Today
          </button>
          <button
            onClick={nextWeek}
            className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center space-x-4 mb-4 text-sm">
        <div className="flex items-center">
          <div className="w-4 h-4 bg-green-100 border border-green-300 rounded mr-2"></div>
          <span className="text-gray-600">Available</span>
        </div>
        <div className="flex items-center">
          <div className="w-4 h-4 bg-yellow-100 border border-yellow-300 rounded mr-2"></div>
          <span className="text-gray-600">Partial</span>
        </div>
        <div className="flex items-center">
          <div className="w-4 h-4 bg-red-100 border border-red-300 rounded mr-2"></div>
          <span className="text-gray-600">Full</span>
        </div>
        <div className="flex items-center">
          <div className="w-4 h-4 bg-gray-100 border border-gray-300 rounded mr-2"></div>
          <span className="text-gray-600">Unavailable</span>
        </div>
      </div>

      {loading ? (
        <div className="animate-pulse grid grid-cols-7 gap-3">
          {weekDays.map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="h-8 bg-gray-200 rounded"></div>
              <div className="h-12 bg-gray-200 rounded"></div>
              <div className="h-12 bg-gray-200 rounded"></div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-3">
          {weekDays.map((day) => {
            const daySlots = getSlotsForDay(day);
            return (
              <div key={day.toISOString()} className="min-h-0">
                <div
                  className={`text-center py-2 mb-2 rounded-lg font-medium ${
                    isToday(day)
                      ? 'bg-primary-100 text-primary-900'
                      : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  <div className="text-xs">{format(day, 'EEE')}</div>
                  <div className="text-lg">{format(day, 'd')}</div>
                </div>
                <div className="space-y-2">
                  {daySlots.length === 0 ? (
                    <div className="text-center py-4 text-xs text-gray-400">
                      No slots
                    </div>
                  ) : (
                    daySlots.map((slot, idx) => {
                      const status = getSlotStatus(slot);
                      const isSelected =
                        selectedSlot &&
                        selectedSlot.startTime === slot.startTime &&
                        selectedSlot.endTime === slot.endTime;

                      return (
                        <button
                          key={idx}
                          onClick={() => handleSlotClick(slot)}
                          disabled={status === 'unavailable'}
                          className={`w-full p-2 border rounded-lg text-xs transition-all ${getSlotColor(
                            status
                          )} ${
                            isSelected
                              ? 'ring-2 ring-primary-500 ring-offset-2'
                              : ''
                          }`}
                        >
                          <div className="font-medium">{slot.startLabel}</div>
                          <div className="text-xs opacity-75">
                            {slot.confirmedCount || 0}/{resource.capacity}
                          </div>
                          {slot.waitlistCount > 0 && (
                            <div className="text-xs mt-1 text-orange-600">
                              +{slot.waitlistCount} wait
                            </div>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SlotGrid;
