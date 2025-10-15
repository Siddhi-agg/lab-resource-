import React, { createContext, useContext, useState, useEffect } from 'react';
import socketService, { SOCKET_EVENTS } from '../services/socket';
import toast from 'react-hot-toast';

const SocketContext = createContext(null);

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within SocketProvider');
  }
  return context;
};

export const SocketProvider = ({ children }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      socketService.connect(token);
      setIsConnected(true);

      // Set up global event listeners
      socketService.on('connect', () => {
        setIsConnected(true);
      });

      socketService.on('disconnect', () => {
        setIsConnected(false);
      });

      socketService.on(SOCKET_EVENTS.BOOKING_CREATED, (data) => {
        addNotification({
          type: 'booking_created',
          message: `Booking created for ${data.booking.resource.name}`,
          data,
          timestamp: new Date(),
        });
        toast.success('Booking created successfully!');
      });

      socketService.on(SOCKET_EVENTS.BOOKING_CANCELLED, (data) => {
        addNotification({
          type: 'booking_cancelled',
          message: 'Booking cancelled',
          data,
          timestamp: new Date(),
        });
        toast.error('Booking cancelled');
      });

      socketService.on(SOCKET_EVENTS.WAITLIST_PROMOTED, (data) => {
        addNotification({
          type: 'waitlist_promoted',
          message: `🎉 You've been promoted from the waitlist!`,
          data,
          timestamp: new Date(),
        });
        toast.success("You've been promoted from the waitlist!", {
          icon: '🎉',
          duration: 5000,
        });
      });

      socketService.on(SOCKET_EVENTS.SLOT_UPDATED, (data) => {
        addNotification({
          type: 'slot_updated',
          message: 'Slot availability updated',
          data,
          timestamp: new Date(),
        });
      });
    }

    return () => {
      socketService.disconnect();
    };
  }, []);

  const addNotification = (notification) => {
    setNotifications((prev) => [notification, ...prev].slice(0, 50)); // Keep last 50
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  const markAsRead = (index) => {
    setNotifications((prev) =>
      prev.map((notif, i) => (i === index ? { ...notif, read: true } : notif))
    );
  };

  return (
    <SocketContext.Provider
      value={{
        socket: socketService,
        isConnected,
        notifications,
        clearNotifications,
        markAsRead,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};
