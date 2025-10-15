# Admin Dashboard Features - Implementation Summary

## Overview
Comprehensive admin functionality has been implemented for the Lab Resource Scheduler, allowing administrators to manage all aspects of the system through a tabbed interface.

## Backend API Endpoints

### Resource Management
- **POST /api/resources** - Create new lab resource (microscopes, 3D printers, etc.)
- **GET /api/resources** - List all resources
- **GET /api/resources/:id** - Get single resource details
- **PUT /api/resources/:id** - Update resource (name, description, capacity, hours, image)
- **DELETE /api/resources/:id** - Delete resource (prevents deletion if future bookings exist)

### Recurring Rules Management
- **POST /api/resources/:id/rules** - Add weekly recurring availability rule
- **GET /api/resources/:id/rules** - Get all rules for a resource
- **PUT /api/resources/:id/rules/:ruleId** - Update existing rule
- **DELETE /api/resources/:id/rules/:ruleId** - Delete rule

### Booking Management (Admin)
- **GET /api/admin/bookings** - View all bookings with filters (resourceId, status, userId, date range)
- **DELETE /api/admin/bookings/:id** - Admin cancels any booking (with optional reason)
- **POST /api/admin/bookings/:id/promote** - Manually promote waitlisted booking

### User Management
- **GET /api/admin/users** - View all users (with optional role filter)
- **PUT /api/admin/users/:id/role** - Change user role (STUDENT, TA, ADMIN)

### Analytics
- **GET /api/admin/analytics** - Get analytics data (utilization, popular slots, waitlist stats)

## Frontend Admin Dashboard

### Tab Structure
The admin dashboard (`/admin`) features 4 main tabs:

#### 1. Resources & Rules Tab
**Features:**
- View all lab resources in a list
- Create new resources with:
  - Name, description, capacity
  - Slot duration (15-480 minutes)
  - Operating hours (start/end hour)
  - Image URL (optional)
- Edit existing resources (inline form)
- Delete resources (with validation)
- Manage recurring availability rules per resource:
  - Day of week (Sunday-Saturday)
  - Start/end time
  - Active date range
  - Add, edit, delete rules

**UI Layout:**
- Left column: Resources list with add/edit forms
- Right column: Recurring rules for selected resource

#### 2. Bookings Tab
**Features:**
- View all bookings across all resources
- Filter by:
  - Resource
  - Status (CONFIRMED, WAITLISTED, CANCELLED)
  - User ID
- Table displays:
  - User info (name, email, role)
  - Resource name and capacity
  - Start/end times
  - Status badges (color-coded)
  - Waitlist position (if applicable)
- Actions:
  - **Promote** - Manually promote waitlisted booking
  - **Cancel** - Admin cancellation with reason prompt

**Real-time Updates:**
- Socket.IO events notify users of cancellations
- Waitlist promotions trigger emails
- Slot counts update automatically

#### 3. Users Tab
**Features:**
- View all users with statistics
- Filter by role (STUDENT, TA, ADMIN)
- Table displays:
  - Name, email
  - Current role (color-coded badge)
  - Total bookings count
  - Join date
- **Change Role** dropdown:
  - Instant role updates
  - Confirmation prompt
  - Socket event notifies user

#### 4. Analytics Tab
**Features:**
- Date range selector (default: last 7 days)
- Three charts using Recharts:

**Resource Utilization Chart:**
- Bar chart showing % of available slots that were booked
- Per resource breakdown
- Helps identify underutilized resources

**Average Waitlist Length Chart:**
- Bar chart of average waitlist size per resource
- Indicates demand vs capacity issues

**Popular Time Slots Chart:**
- Bar chart by hour of day
- Shows peak usage times
- Helps optimize resource scheduling

## Authentication & Authorization
All admin routes are protected by:
```typescript
authenticateJWT,
authorizeRole(Role.ADMIN)
```

Frontend checks user role to show/hide Admin button:
```jsx
{user?.role === 'ADMIN' && (
  <button onClick={() => navigate('/admin')}>Admin</button>
)}
```

## Data Flow Examples

### Creating a Resource
1. Admin fills form in ResourcesTab
2. POST /api/resources with validation
3. Resource created in database
4. List refreshes automatically
5. Admin can immediately add recurring rules

### Admin Cancelling Booking
1. Admin clicks "Cancel" in BookingsTab
2. Prompt for reason (optional)
3. DELETE /api/admin/bookings/:id
4. Booking marked CANCELLED
5. Socket.IO event to user
6. Email notification sent
7. If CONFIRMED, waitlist promotion attempted
8. UI updates with new counts

### Changing User Role
1. Admin selects new role in UsersTab dropdown
2. Confirmation dialog
3. PUT /api/admin/users/:id/role
4. Database updated
5. Socket.IO event to user (roleUpdated)
6. User's JWT remains valid but role checked on next request

## Validation & Error Handling

### Resource Validation
- Capacity must be ≥ 1
- Slot duration: 15-480 minutes
- Hours: 0-24, startHour < endHour
- Cannot delete resource with future bookings

### Recurring Rule Validation
- Day of week: 0-6 (Sunday-Saturday)
- Time format: HH:MM
- startTime < endTime
- endDate > startDate (if provided)

### Booking Operations
- Cannot promote if slot at capacity
- Cannot promote non-waitlisted bookings
- Cancellation cascades to waitlist promotion

### User Management
- Role must be STUDENT, TA, or ADMIN
- User must exist

## Socket.IO Events

### Booking Cancellation
```typescript
SocketService.emitBookingCancelled(
  bookingId, resourceId, userId, startTime, endTime
)
```
Emits to: user room, resource room, slot room

### Waitlist Promotion
```typescript
SocketService.emitWaitlistPromoted(booking, previousPosition)
```
Emits to: user room, resource room, slot room

### Slot Updates
```typescript
SocketService.emitSlotUpdated(
  resourceId, startTime, endTime,
  confirmedCount, waitlistCount, capacity
)
```
Emits to: resource room, slot room

### Role Updates
```typescript
io.to(`user:${userId}`).emit('roleUpdated', {
  userId, newRole
})
```

## Email Notifications

### Booking Cancelled (Admin)
- Sent to booking owner
- Includes resource, time, reason (if provided)
- Template: EmailService.bookingCancelled()

### Waitlist Promoted
- Sent when admin promotes or cancellation triggers promotion
- Includes previous waitlist position
- Template: EmailService.waitlistPromoted()

## UI Components

### New Files Created
```
client/src/components/admin/
  ├── ResourcesTab.jsx      - Resource & rules management
  ├── BookingsTab.jsx       - Booking management
  ├── UsersTab.jsx          - User management
  └── AnalyticsTab.jsx      - Charts and stats
```

### Updated Files
```
client/src/pages/AdminDashboard.jsx  - Tabbed layout
src/routes/resources.ts              - Added PUT/DELETE endpoints
src/routes/admin.ts                  - Added booking/user management
```

## Testing Instructions

### 1. Test Resource Management
```bash
# Login as admin
Email: admin@lab.com
Password: admin123

# Navigate to /admin → Resources & Rules tab
- Click "+ Add Resource"
- Fill: name="3D Printer", capacity=5, slotDuration=120
- Submit → Should appear in list
- Click resource → Add recurring rule (Monday, 08:00-22:00)
- Edit resource → Change capacity to 10
- Delete rule → Confirm deletion
```

### 2. Test Booking Management
```bash
# In Bookings tab
- Select resource filter: "Computer Lab A"
- Select status: "CONFIRMED"
- Click "Apply Filters"
- Click "Cancel" on a booking → Enter reason
- Click "Promote" on waitlisted booking
- Verify email sent to user
```

### 3. Test User Management
```bash
# In Users tab
- Filter by role: "STUDENT"
- Select new role: "TA" for student1
- Confirm change
- Verify role updated in table
- Login as student1 → Check if permissions changed
```

### 4. Test Analytics
```bash
# In Analytics tab
- Set date range: last 30 days
- Click "Refresh"
- Verify charts populate:
  * Utilization % per resource
  * Average waitlist length
  * Popular time slots by hour
```

## Database Schema (No Changes Required)
All existing Prisma models support these features:
- `Resource` - has imageUrl field (nullable)
- `RecurringRule` - supports CRUD operations
- `Booking` - has waitlistPosition and status
- `User` - has role enum (STUDENT, TA, ADMIN)

## Security Considerations

### Authorization Middleware
```typescript
authorizeRole(Role.ADMIN)
```
- Verifies JWT token
- Checks user.role === 'ADMIN'
- Returns 403 Forbidden if not admin

### Frontend Protection
- Admin button only visible to ADMIN role
- API calls use JWT bearer token
- Role checked on every request (stateless)

### Data Validation
- All inputs validated on backend
- Frontend forms have HTML5 validation
- Error messages returned to UI
- SQL injection prevented (Prisma ORM)

## Performance Optimizations

### Database Queries
- Booking filters use indexed fields
- Includes minimize N+1 queries
- Analytics uses aggregations (groupBy, count)

### Frontend
- Lazy loading of tabs (only active tab rendered)
- Charts use ResponsiveContainer
- Filters debounced to reduce API calls

### Real-time
- Socket rooms prevent broadcasting to all users
- Events only emit to affected users/resources

## Future Enhancements

1. **Image Upload**
   - Currently accepts URL string
   - Could integrate with S3/Cloudinary

2. **Bulk Operations**
   - Delete multiple bookings
   - Import resources from CSV

3. **Advanced Analytics**
   - Revenue tracking (if paid bookings)
   - User engagement metrics
   - Resource maintenance schedules

4. **Notifications Dashboard**
   - View all sent emails
   - Notification templates
   - Schedule notifications

5. **Audit Log**
   - Track admin actions (who changed what/when)
   - Rollback capabilities
   - Compliance reporting

## Deployment Checklist

✅ Backend compiled (npm run build)
✅ Frontend built (npm run build)
✅ All TypeScript errors resolved
✅ Socket.IO events tested
✅ Email service integrated
✅ Admin routes protected
✅ Database migrations complete

## Environment Variables Required

```bash
# .env (Backend)
DATABASE_URL="postgresql://..."
JWT_SECRET="your-secret-key"
PORT=3000

# Email (optional but recommended)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
EMAIL_FROM=Lab Scheduler <your-email@gmail.com>
```

## API Response Examples

### GET /api/admin/bookings
```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "bookings": [
    {
      "id": "booking-id",
      "status": "CONFIRMED",
      "startTime": "2025-10-20T08:00:00Z",
      "endTime": "2025-10-20T10:00:00Z",
      "waitlistPosition": null,
      "user": {
        "id": "user-id",
        "name": "John Doe",
        "email": "john@example.com",
        "role": "STUDENT"
      },
      "resource": {
        "id": "resource-id",
        "name": "Computer Lab A",
        "capacity": 20
      }
    }
  ],
  "count": 1
}
```

### GET /api/admin/users
```json
{
  "success": true,
  "message": "Users retrieved successfully",
  "users": [
    {
      "id": "user-id",
      "email": "admin@lab.com",
      "name": "Admin User",
      "role": "ADMIN",
      "createdAt": "2025-01-15T10:00:00Z",
      "_count": {
        "bookings": 5
      }
    }
  ],
  "count": 1
}
```

## Troubleshooting

### "Cannot delete resource with X future booking(s)"
- Cancel all future bookings first
- Or wait until bookings pass
- Prevents orphaned bookings

### "Cannot promote: slot is at full capacity"
- Check confirmed count vs capacity
- Cancel a confirmed booking first
- Or increase resource capacity

### Charts not showing data
- Verify date range has bookings
- Check analytics endpoint response
- Ensure recharts installed

### Role change not taking effect
- User must logout/login for JWT refresh
- Or implement token refresh mechanism
- Backend validates role on each request

## Conclusion

The admin dashboard is now fully functional with:
✅ Complete CRUD for resources and recurring rules
✅ Comprehensive booking management (view, cancel, promote)
✅ User management (view, role changes)
✅ Analytics with interactive charts
✅ Real-time updates via Socket.IO
✅ Email notifications
✅ Secure authorization
✅ Professional UI with tabs

Admins can now efficiently manage all aspects of the lab resource scheduling system from a single, intuitive interface.
