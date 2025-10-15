# Lab Scheduler - React Frontend

A modern, real-time lab resource booking system built with React, TailwindCSS, and Socket.IO.

## Features

- 🔐 **Authentication** - JWT-based login and registration
- 📅 **Weekly Calendar** - Visual 7-day schedule grid with color-coded availability
- ⚡ **Real-time Updates** - Socket.IO integration for instant notifications
- 🔔 **Notification Bell** - In-app notifications for booking events
- 🎨 **Modern UI** - Clean interface built with TailwindCSS
- 📱 **Responsive Design** - Works on desktop and mobile devices

## Tech Stack

- **React** 18.2 - UI library
- **Vite** 5.0 - Build tool and dev server
- **TailwindCSS** 3.3 - Utility-first CSS framework
- **React Router** 6.20 - Client-side routing
- **Socket.IO Client** 4.7 - Real-time WebSocket communication
- **Axios** 1.6 - HTTP client
- **date-fns** 2.30 - Date manipulation
- **react-hot-toast** 2.4 - Toast notifications

## Components

### Core Components

- **ResourceList.jsx** - Displays all available lab resources
- **SlotGrid.jsx** - Weekly calendar grid showing 2-hour time slots
  - Green = Available
  - Yellow = Partially booked
  - Red = Fully booked
  - Gray = Unavailable
- **BookingPanel.jsx** - Booking form and user's booking list
- **NotificationBell.jsx** - Real-time notification dropdown

### Pages

- **Login.jsx** - Authentication page (login/register)
- **Dashboard.jsx** - Main dashboard with all components

## Socket.IO Events

The frontend listens for these real-time events:

- `booking_created` - When a new booking is created
- `booking_cancelled` - When a booking is cancelled
- `waitlist_promoted` - When user is promoted from waitlist
- `slot_updated` - When slot availability changes

## Getting Started

### Prerequisites

- Node.js 18+ installed
- Backend server running on `http://localhost:3000`

### Installation

1. Install dependencies:

```bash
npm install
```

2. Create environment file:

```bash
cp .env.example .env
```

3. Update `.env` if needed:

```
VITE_API_URL=http://localhost:3000/api
VITE_SOCKET_URL=http://localhost:3000
```

### Development

Start the development server:

```bash
npm run dev
```

The app will be available at `http://localhost:5173`

### Build for Production

```bash
npm run build
```

Build output will be in the `dist` directory.

### Preview Production Build

```bash
npm run preview
```

## Project Structure

```
client/
├── src/
│   ├── components/
│   │   ├── BookingPanel.jsx
│   │   ├── NotificationBell.jsx
│   │   ├── ResourceList.jsx
│   │   └── SlotGrid.jsx
│   ├── context/
│   │   ├── AuthContext.jsx
│   │   └── SocketContext.jsx
│   ├── pages/
│   │   ├── Dashboard.jsx
│   │   └── Login.jsx
│   ├── services/
│   │   ├── api.js
│   │   └── socket.js
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── public/
├── index.html
├── package.json
├── vite.config.js
└── tailwind.config.js
```

## Usage

### Login/Register

1. Navigate to `/login`
2. Toggle between login and register modes
3. For registration, select role: Student, TA, or Admin
4. Enter credentials and submit

### Booking a Resource

1. Select a resource from the left sidebar
2. Calendar grid shows weekly availability
3. Click on an available (green or yellow) slot
4. Review slot details in the booking panel
5. Click "Confirm Booking"
6. Get instant toast notification on success

### Managing Bookings

- View all your bookings in the booking panel
- Cancel confirmed bookings
- Leave waitlist if needed
- Get notified when promoted from waitlist

### Real-time Features

- Slot colors update automatically when others book
- Toast notifications for important events
- Notification bell shows all recent activity
- WebSocket connection status indicator in header

## API Integration

The frontend communicates with the backend through:

- **REST API** - For CRUD operations (login, bookings, resources)
- **WebSocket** - For real-time updates via Socket.IO

All API calls are authenticated with JWT tokens stored in localStorage.

## Styling

The app uses TailwindCSS with custom utility classes:

- `.btn` - Base button styles
- `.btn-primary` - Primary action buttons
- `.btn-secondary` - Secondary buttons
- `.btn-danger` - Destructive actions
- `.card` - Container with shadow and border
- `.input` - Form inputs with focus states
- `.label` - Form labels

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## License

MIT
