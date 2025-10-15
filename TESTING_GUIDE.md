# Lab Resource Scheduler - Complete Setup & Testing Guide

## ✅ System Status Check

### Backend Status

- ✅ TypeScript compilation: **PASSED** (no errors)
- ✅ Prisma schema: **VALID**
- ✅ Socket.IO integration: **READY**
- ✅ Dependencies: **INSTALLED** (227 packages)

### Frontend Status

- ✅ Dependencies: **INSTALLED** (211 packages)
- ✅ React + Vite: **CONFIGURED**
- ✅ TailwindCSS: **CONFIGURED**
- ✅ Socket.IO Client: **READY**

---

## 🚀 Quick Start Guide

### Prerequisites Checklist

- [ ] Node.js 18+ installed
- [ ] PostgreSQL installed and running
- [ ] Database created (e.g., `lab_scheduler`)

### Step 1: Database Setup

1. **Ensure PostgreSQL is running**:

```bash
# Check if PostgreSQL is running (PowerShell)
Get-Service postgresql*
```

2. **Create database**:

```bash
# Using psql
psql -U postgres
CREATE DATABASE lab_scheduler;
\q
```

3. **Configure environment variables**:

```bash
# Edit e:\rr\.env
DATABASE_URL="postgresql://postgres:yourpassword@localhost:5432/lab_scheduler"
JWT_SECRET="your-secret-key-change-this-in-production"
PORT=3000
```

4. **Run Prisma migrations**:

```bash
cd e:\rr
npx prisma migrate dev --name init
npx prisma generate
```

### Step 2: Start Backend Server

```bash
cd e:\rr
npm run dev
```

**Expected output**:

```
🚀 Server is running on port 3000
📝 Environment: development
🔗 Health check: http://localhost:3000/health
✅ Socket.IO initialized
🔌 Socket.IO ready for connections
```

**Test backend**:

```bash
# In new PowerShell window
Invoke-WebRequest -Uri http://localhost:3000/health -UseBasicParsing | Select-Object -ExpandProperty Content
```

**Expected response**:

```json
{
  "success": true,
  "message": "Server is running",
  "timestamp": "2025-10-15T..."
}
```

### Step 3: Start Frontend

```bash
# In new PowerShell window
cd e:\rr\client
npm run dev
```

**Expected output**:

```
VITE v5.0.8  ready in XXX ms

➜  Local:   http://localhost:5173/
➜  Network: use --host to expose
```

### Step 4: Access Application

Open browser and navigate to: **http://localhost:5173**

---

## 🧪 Testing Checklist

### Backend API Tests

#### 1. Health Check

```bash
Invoke-WebRequest -Uri http://localhost:3000/health
```

#### 2. User Registration

```bash
$body = @{
    name = "Test User"
    email = "test@example.com"
    password = "password123"
    role = "STUDENT"
} | ConvertTo-Json

Invoke-WebRequest -Uri http://localhost:3000/api/auth/register `
    -Method POST `
    -Body $body `
    -ContentType "application/json"
```

#### 3. User Login

```bash
$body = @{
    email = "test@example.com"
    password = "password123"
} | ConvertTo-Json

$response = Invoke-WebRequest -Uri http://localhost:3000/api/auth/login `
    -Method POST `
    -Body $body `
    -ContentType "application/json"

$token = ($response.Content | ConvertFrom-Json).token
```

#### 4. Create Resource (Admin only)

```bash
# First create an admin user or use TA/ADMIN role
$headers = @{
    "Authorization" = "Bearer $token"
}

$body = @{
    name = "Computer Lab A"
    description = "Main computer lab with 20 workstations"
    capacity = 20
} | ConvertTo-Json

Invoke-WebRequest -Uri http://localhost:3000/api/resources `
    -Method POST `
    -Headers $headers `
    -Body $body `
    -ContentType "application/json"
```

#### 5. View Resources

```bash
Invoke-WebRequest -Uri http://localhost:3000/api/resources `
    -Headers $headers
```

#### 6. Create Booking

```bash
$body = @{
    resourceId = "resource-id-from-previous-step"
    startTime = "2025-10-16T10:00:00Z"
    endTime = "2025-10-16T12:00:00Z"
} | ConvertTo-Json

Invoke-WebRequest -Uri http://localhost:3000/api/bookings `
    -Method POST `
    -Headers $headers `
    -Body $body `
    -ContentType "application/json"
```

### Frontend UI Tests

#### 1. Registration Flow

- [ ] Navigate to http://localhost:5173
- [ ] Should redirect to /login
- [ ] Click "Don't have an account? Sign up"
- [ ] Fill in: Name, Email, Password, Role
- [ ] Submit form
- [ ] Should redirect to /dashboard on success
- [ ] Toast notification should appear

#### 2. Login Flow

- [ ] Navigate to /login
- [ ] Enter credentials
- [ ] Click "Sign In"
- [ ] Should redirect to /dashboard
- [ ] User name and role should appear in header

#### 3. Resource Selection

- [ ] Resources should load in left sidebar
- [ ] Click on a resource
- [ ] Card should highlight with green border
- [ ] Calendar grid should populate

#### 4. Viewing Availability

- [ ] Week navigation buttons work (< Today >)
- [ ] Current day highlighted in primary color
- [ ] Slots show colored status:
  - Green = Available
  - Yellow = Partially booked
  - Red = Full
  - Gray = Unavailable
- [ ] Each slot shows capacity (e.g., "2/20")

#### 5. Booking Creation

- [ ] Click on available (green/yellow) slot
- [ ] Slot details appear in booking panel
- [ ] Click "Confirm Booking"
- [ ] Toast notification appears
- [ ] Booking appears in "My Bookings"
- [ ] Calendar updates in real-time

#### 6. Real-time Updates (requires 2 browser windows)

- [ ] Window 1: Login as User A
- [ ] Window 2: Login as User B
- [ ] Both select same resource and slot
- [ ] User A creates booking
- [ ] User B sees slot color change immediately
- [ ] User B sees capacity update in real-time

#### 7. Notification System

- [ ] Click notification bell icon
- [ ] Events should appear when bookings created/cancelled
- [ ] Unread count badge shows on bell
- [ ] Click notification to mark as read
- [ ] "Clear all" button works

#### 8. Waitlist Flow

- [ ] Fill all capacity for a slot (e.g., 20/20)
- [ ] Try to book same slot
- [ ] Should add to waitlist
- [ ] Status shows "WAITLISTED"
- [ ] Position number shown (e.g., "Position #1")
- [ ] Cancel a confirmed booking
- [ ] Waitlisted user gets promoted
- [ ] Toast notification: "🎉 You've been promoted from the waitlist!"

#### 9. Booking Management

- [ ] "My Bookings" section shows all user bookings
- [ ] Confirmed bookings have "Cancel Booking" button
- [ ] Waitlisted bookings have "Leave Waitlist" button
- [ ] Cancel button shows confirmation dialog
- [ ] After cancel, booking disappears
- [ ] Calendar updates automatically

#### 10. WebSocket Connection

- [ ] Green dot in header when connected
- [ ] Red dot when disconnected
- [ ] Auto-reconnect on connection loss

---

## 🐛 Common Issues & Solutions

### Issue: "Cannot connect to database"

**Solution**:

```bash
# Check PostgreSQL service
Get-Service postgresql*

# If not running, start it
Start-Service postgresql-x64-XX

# Verify DATABASE_URL in .env is correct
```

### Issue: "Port 3000 already in use"

**Solution**:

```bash
# Find process using port 3000
netstat -ano | findstr :3000

# Kill the process
taskkill /PID <process-id> /F

# Or change port in .env
PORT=3001
```

### Issue: "Module not found" errors

**Solution**:

```bash
# Backend
cd e:\rr
rm -rf node_modules
rm package-lock.json
npm install

# Frontend
cd e:\rr\client
rm -rf node_modules
rm package-lock.json
npm install
```

### Issue: Prisma client errors

**Solution**:

```bash
cd e:\rr
npx prisma generate
npx prisma migrate dev
```

### Issue: Frontend can't reach backend

**Solution**:

```bash
# Check backend is running on port 3000
# Check frontend proxy in vite.config.js
# Verify VITE_API_URL in client/.env
```

### Issue: Socket.IO not connecting

**Solution**:

1. Check backend logs show "Socket.IO initialized"
2. Check browser console for connection errors
3. Verify JWT token is valid
4. Check CORS settings allow frontend origin

### Issue: Real-time updates not working

**Solution**:

1. Check WebSocket connection status (green dot in header)
2. Open browser DevTools → Network → WS tab
3. Verify Socket.IO connection is established
4. Check for authentication errors in console

---

## 📊 Database Schema

### Users

- id (String, UUID)
- name (String)
- email (String, unique)
- password_hash (String)
- role (STUDENT | TA | ADMIN)

### Resources

- id (String, UUID)
- name (String)
- description (String, optional)
- capacity (Int)
- slotDuration (Int, default 120 minutes)

### RecurringRules

- id (String, UUID)
- resourceId (String, FK)
- dayOfWeek (Int, 0-6)
- startTime (String, "HH:MM")
- endTime (String, "HH:MM")
- startDate (DateTime)
- endDate (DateTime, optional)

### Bookings

- id (String, UUID)
- userId (String, FK)
- resourceId (String, FK)
- startTime (DateTime)
- endTime (DateTime)
- status (CONFIRMED | WAITLISTED | CANCELLED)
- waitlistPosition (Int, optional)

---

## 🔌 Socket.IO Events

### Client → Server

- `join-resource` - Join resource room for updates
- `leave-resource` - Leave resource room
- `join-slot` - Join specific slot room
- `leave-slot` - Leave slot room

### Server → Client

- `booking_created` - New booking created
- `booking_cancelled` - Booking cancelled
- `waitlist_promoted` - User promoted from waitlist
- `slot_updated` - Slot availability changed

---

## 📝 API Endpoints

### Authentication

- `POST /api/auth/register` - Create new user
- `POST /api/auth/login` - Login and get JWT

### Resources

- `GET /api/resources` - List all resources
- `GET /api/resources/:id` - Get resource details
- `POST /api/resources` - Create resource (TA/ADMIN)
- `PUT /api/resources/:id` - Update resource (TA/ADMIN)
- `DELETE /api/resources/:id` - Delete resource (ADMIN)
- `GET /api/resources/:id/availability` - Get weekly slots

### Bookings

- `GET /api/bookings` - List user's bookings
- `GET /api/bookings/:id` - Get booking details
- `POST /api/bookings` - Create booking
- `DELETE /api/bookings/:id` - Cancel booking

---

## 🎯 Success Criteria

Your system is working correctly when:

✅ Backend starts without errors on port 3000
✅ Frontend starts without errors on port 5173
✅ User can register and login
✅ Resources appear in left sidebar
✅ Calendar grid shows weekly slots
✅ User can create bookings
✅ Bookings appear in "My Bookings"
✅ Slot colors update in real-time
✅ Toast notifications appear
✅ Notification bell shows events
✅ Waitlist promotion works automatically
✅ WebSocket connection status indicator works
✅ Multiple users see updates simultaneously

---

## 📚 Next Steps

1. **Seed Sample Data**:

```bash
# Create sample resources and recurring rules
# See prisma/seed.ts for example
```

2. **Deploy to Production**:

- Configure environment variables
- Set up proper PostgreSQL database
- Use process manager (PM2) for backend
- Build and serve frontend with Nginx

3. **Enhancements**:

- Add admin panel for resource management
- Email notifications for waitlist promotions
- Export booking reports
- Resource usage analytics
- Mobile app with React Native

---

## 🆘 Support

If you encounter issues:

1. Check this guide's troubleshooting section
2. Review backend logs in terminal
3. Check browser console for frontend errors
4. Verify all environment variables are set
5. Ensure PostgreSQL is running

**Happy Scheduling! 🎉**
