# Admin Panel - Recurring Booking Management

## ✅ Feature Overview

The admin panel now includes comprehensive recurring booking management capabilities, allowing administrators to:

1. **View all recurring booking series** in a dedicated tab
2. **See detailed statistics** for each series (confirmed, waitlisted, cancelled counts)
3. **View individual occurrences** within each series
4. **Cancel entire series** or just future occurrences
5. **Track recurring bookings** in the all bookings view with special badges

---

## 🎯 New Features Added

### 1. View Mode Toggle

The Bookings tab now has two view modes:

- **All Bookings**: Shows individual bookings with recurring indicators
- **Recurring Series**: Shows aggregated recurring booking series

```
┌────────────────────────────────────┐
│  [All Bookings] [Recurring Series] │
└────────────────────────────────────┘
```

### 2. Recurring Series View

Shows a table with:
- **User**: Name and email of the person who created the series
- **Resource**: Which lab/equipment was booked
- **Day/Time**: Day of week and time slot (e.g., "Mondays 2:00 PM - 4:00 PM")
- **Total Bookings**: Number of occurrences in the series
- **Status Breakdown**: Visual badges showing confirmed/waitlisted/cancelled counts
- **Actions**: View details and cancel series buttons

### 3. Enhanced All Bookings View

Individual bookings now show:
- **Recurring badge**: Purple badge showing "📅 Week X" for recurring bookings
- Helps identify which bookings are part of a series

---

## 🔧 Backend API Endpoints

### GET /api/admin/recurring-bookings
**Purpose**: Retrieve all recurring booking series

**Response**:
```json
{
  "success": true,
  "message": "Recurring booking series retrieved successfully",
  "series": [
    {
      "recurringBookingId": "uuid-here",
      "userId": "user-id",
      "userName": "John Doe",
      "userEmail": "john@example.com",
      "resourceId": "comp-lab-a",
      "resourceName": "Computer Lab A",
      "firstBooking": "2025-10-21T14:00:00.000Z",
      "totalCount": 8,
      "confirmedCount": 6,
      "waitlistedCount": 1,
      "cancelledCount": 1,
      "bookings": [/* array of all bookings in series */]
    }
  ],
  "count": 5
}
```

### DELETE /api/admin/recurring-bookings/:recurringBookingId
**Purpose**: Cancel an entire recurring booking series

**Query Parameters**:
- `cancelFuture=true` - Only cancel future occurrences (optional)

**Response**:
```json
{
  "success": true,
  "message": "Cancelled 5 booking(s) from the recurring series",
  "cancelled": 5,
  "total": 8
}
```

---

## 📱 Frontend Components Modified

### BookingsTab.jsx

**New State Variables**:
```javascript
const [viewMode, setViewMode] = useState('all'); // 'all' or 'recurring'
const [recurringSeries, setRecurringSeries] = useState([]);
```

**New Functions**:
```javascript
loadRecurringSeries()        // Fetch all recurring series
handleCancelRecurringSeries() // Cancel a series
handleViewSeriesDetails()     // View individual occurrences
```

**UI Enhancements**:
- Toggle buttons for view mode
- Recurring series table with statistics
- Badges showing status breakdown
- Action buttons for management

---

## 💡 How to Use (Admin)

### Viewing Recurring Series

1. **Login as admin**: `admin@lab.com` / `admin123`
2. **Go to Admin Dashboard**
3. **Click Bookings tab**
4. **Click "Recurring Series" button**
5. **See all recurring booking series** with statistics

### Viewing Series Details

1. In the Recurring Series view
2. Click **"View Details"** button for any series
3. See popup with all occurrences:
   ```
   Recurring Series Details:
   
   Week 1: Oct 21, 2025 2:00 PM - CONFIRMED
   Week 2: Oct 28, 2025 2:00 PM - CONFIRMED
   Week 3: Nov 4, 2025 2:00 PM - WAITLISTED
   Week 4: Nov 11, 2025 2:00 PM - CONFIRMED
   ...
   ```

### Cancelling a Series

1. In the Recurring Series view
2. Click **"Cancel Series"** button
3. Confirm the cancellation
4. System will:
   - Cancel all future bookings (past bookings preserved)
   - Trigger waitlist promotions for each cancelled slot
   - Send email notification to the user
   - Emit Socket.IO events for real-time updates

### Identifying Recurring Bookings

In the "All Bookings" view:
- Look for the purple **📅 Week X** badge
- This indicates the booking is part of a recurring series
- The number shows which week in the series (1, 2, 3, etc.)

---

## 🎨 UI Examples

### Recurring Series Table

```
┌──────────────┬─────────────────┬──────────────┬───────┬─────────────┬──────────┐
│ User         │ Resource        │ Day/Time     │ Total │ Status      │ Actions  │
├──────────────┼─────────────────┼──────────────┼───────┼─────────────┼──────────┤
│ John Doe     │ Computer Lab A  │ Mondays      │   8   │ ✓6 ⏳1 ✗1 │ View     │
│ john@lab.com │                 │ 2:00 PM      │       │             │ Cancel   │
│              │                 │ Starting     │       │             │          │
│              │                 │ Oct 21       │       │             │          │
└──────────────┴─────────────────┴──────────────┴───────┴─────────────┴──────────┘
```

### Status Badges

- **✓ 6** - Green badge: 6 confirmed bookings
- **⏳ 1** - Yellow badge: 1 waitlisted booking
- **✗ 1** - Red badge: 1 cancelled booking

---

## 🔐 Security & Permissions

- Only **ADMIN** role can access recurring booking management
- JWT authentication required
- All endpoints protected with `authorizeRole(Role.ADMIN)`
- User can only see their own recurring series in user dashboard
- Admin can see and manage ALL recurring series

---

## 📊 Business Logic

### Cancellation Flow

When admin cancels a recurring series:

1. **Identify bookings**: Find all bookings with matching `recurringBookingId`
2. **Filter by date**: Only cancel future bookings (if `cancelFuture=true`)
3. **Cancel each booking**:
   - Update status to `CANCELLED`
   - Emit Socket.IO cancellation event
   - Try to promote from waitlist (if confirmed)
   - Update slot availability counts
4. **Send notification**: Single email to user about series cancellation
5. **Return summary**: Count of cancelled vs total bookings

### Series Grouping Logic

Backend groups bookings by `recurringBookingId`:

```typescript
const seriesMap = new Map();

for (const booking of recurringBookings) {
  const seriesId = booking.recurringBookingId!;
  
  if (!seriesMap.has(seriesId)) {
    seriesMap.set(seriesId, {
      recurringBookingId: seriesId,
      totalCount: 0,
      confirmedCount: 0,
      waitlistedCount: 0,
      cancelledCount: 0,
      bookings: [],
    });
  }
  
  // Aggregate counts...
}
```

---

## 🧪 Testing

### Test Scenario 1: View Recurring Series

```powershell
# Login as admin
$login = Invoke-RestMethod -Uri "http://localhost:3000/api/auth/login" `
  -Method POST -ContentType "application/json" `
  -Body '{"email":"admin@lab.com","password":"admin123"}'
$token = $login.data.token

# Get all recurring series
$headers = @{"Authorization"="Bearer $token"}
$series = Invoke-RestMethod -Uri "http://localhost:3000/api/admin/recurring-bookings" `
  -Method GET -Headers $headers

$series.series | Format-Table
```

### Test Scenario 2: Cancel a Series

```powershell
# Get series ID from previous call
$seriesId = $series.series[0].recurringBookingId

# Cancel the series (future bookings only)
Invoke-RestMethod -Uri "http://localhost:3000/api/admin/recurring-bookings/$seriesId?cancelFuture=true" `
  -Method DELETE -Headers $headers
```

### Test Scenario 3: Create and Manage

1. Login as student
2. Create 8-week recurring booking
3. Logout and login as admin
4. Go to Recurring Series tab
5. See the new series
6. View details
7. Cancel it
8. Verify cancellation

---

## 📈 Benefits for Admins

1. **Quick Overview**: See all recurring patterns at a glance
2. **Efficient Management**: Cancel multiple bookings with one action
3. **Better Insights**: Understand booking patterns and resource usage
4. **Conflict Resolution**: Identify and resolve issues with recurring bookings
5. **User Support**: Quickly help users with their recurring booking questions

---

## 🚀 What's Next

Potential future enhancements:

1. **Edit Series**: Allow admin to modify all future occurrences
2. **Analytics**: Track most common recurring patterns
3. **Bulk Operations**: Cancel multiple series at once
4. **Export**: Download recurring series data as CSV
5. **Notifications**: Alert admin when series has conflicts
6. **Auto-cancellation**: Set expiration dates for series

---

## 📞 Support

**Admin Dashboard Location**: `http://localhost:5173/admin`

**Admin Credentials** (default):
- Email: `admin@lab.com`
- Password: `admin123`

**Documentation**:
- Main docs: `RECURRING_BOOKINGS.md`
- Testing: `TEST_RECURRING_BOOKINGS.md`
- This file: `ADMIN_RECURRING_FEATURES.md`

---

## ✨ Summary

✅ **Backend**: 2 new admin API endpoints  
✅ **Frontend**: Enhanced Bookings tab with recurring series view  
✅ **Features**: View, filter, and cancel recurring booking series  
✅ **Security**: Admin-only access with proper authentication  
✅ **UI**: Clean, intuitive interface with statistics and actions  

**Your admin panel now has full recurring booking management! 🎉**
