# Quick Start Guide - Admin Features

## Starting the Application

### 1. Start Backend
```bash
cd e:\rr
npm run start
```
Backend runs on: http://localhost:3000

### 2. Start Frontend
```bash
cd e:\rr\client
npm run dev
```
Frontend runs on: http://localhost:5173

## Admin Login Credentials

```
Email: admin@lab.com
Password: admin123
```

## Quick Feature Tour

### Step 1: Login and Access Admin Dashboard
1. Open http://localhost:5173
2. Login with admin credentials
3. Click **"Admin"** button in the top-right corner
4. You'll see 4 tabs: Resources & Rules, Bookings, Users, Analytics

### Step 2: Manage Resources
**Tab: Resources & Rules**

**Add a New Resource:**
1. Click "+ Add Resource"
2. Fill in the form:
   - Name: "3D Printer Lab"
   - Description: "Prusa i3 MK3S 3D Printers"
   - Capacity: 8
   - Slot Duration: 180 (minutes)
   - Start Hour: 9
   - End Hour: 20
   - Image URL: (optional)
3. Click "Create"

**Add Recurring Availability:**
1. Click the resource you just created
2. In the right panel, click "+ Add Rule"
3. Configure:
   - Day of Week: Monday
   - Start Time: 09:00
   - End Time: 20:00
   - Start Date: (today's date)
   - End Date: (leave blank for indefinite)
4. Click "Add Rule"
5. Repeat for other days of the week

**Edit/Delete:**
- Click "Edit" button on any resource
- Click "Delete" button to remove (only works if no future bookings)
- Click "Delete" on any rule to remove it

### Step 3: Manage Bookings
**Tab: Bookings**

**View All Bookings:**
1. See complete list of all bookings in the system
2. Use filters:
   - Resource dropdown
   - Status (CONFIRMED/WAITLISTED/CANCELLED)
3. Click "Apply Filters"

**Cancel a Booking:**
1. Find a CONFIRMED or WAITLISTED booking
2. Click "Cancel"
3. Enter reason: "Maintenance required"
4. Confirm
5. User receives email notification
6. If CONFIRMED, first waitlisted user gets promoted automatically

**Promote from Waitlist:**
1. Filter by Status: WAITLISTED
2. Find a booking with waitlist position
3. Click "Promote"
4. Confirm
5. Booking becomes CONFIRMED
6. User receives promotion email
7. Remaining waitlist positions shift down

### Step 4: Manage Users
**Tab: Users**

**View All Users:**
1. See list of all registered users
2. Filter by role: STUDENT, TA, ADMIN
3. View booking count per user

**Change User Role:**
1. Find user "Student One"
2. Click the role dropdown
3. Select "TA"
4. Confirm the change
5. User receives real-time notification via Socket.IO
6. User's permissions update immediately

**Example Use Cases:**
- Promote student to TA for lab assistance
- Demote TA back to student
- Create additional admins
- Audit user activity by booking count

### Step 5: View Analytics
**Tab: Analytics**

**Set Date Range:**
1. Select start date: 7 days ago
2. Select end date: today
3. Click "Refresh"

**Interpret Charts:**

**Resource Utilization (%):**
- Shows how much each resource is being used
- 100% = fully booked for all available slots
- Low % = underutilized, consider reducing hours
- High % = high demand, consider adding capacity

**Average Waitlist Length:**
- Higher numbers = demand exceeds capacity
- Resources with high waitlist need more slots or capacity
- Zero waitlist = capacity is sufficient

**Popular Time Slots:**
- X-axis: Hour of day (0-23)
- Y-axis: Number of bookings
- Identifies peak usage times
- Use to optimize resource scheduling

## Common Admin Tasks

### Task: Add Weekly Availability for New Resource
1. Resources & Rules tab → "+ Add Resource"
2. Create resource
3. Click the resource
4. Add 7 rules (one for each day):
   - Monday: 08:00-22:00
   - Tuesday: 08:00-22:00
   - Wednesday: 08:00-22:00
   - Thursday: 08:00-22:00
   - Friday: 08:00-18:00
   - Saturday: 10:00-16:00
   - Sunday: (no rule = closed)

### Task: Handle Maintenance Window
1. Bookings tab
2. Filter by resource: "Computer Lab A"
3. Filter by date range: maintenance period
4. Cancel all bookings with reason: "Scheduled maintenance - Oct 25-27"
5. Users receive email notifications
6. Waitlist users NOT promoted (since capacity = 0 during maintenance)

### Task: Bulk Role Change for New TA Hires
1. Users tab
2. Filter by role: STUDENT
3. Find students who are now TAs
4. Change each role to TA via dropdown
5. Each user gets real-time notification

### Task: Monthly Utilization Report
1. Analytics tab
2. Set date range: first day to last day of previous month
3. Click "Refresh"
4. Screenshot or export data
5. Review utilization percentages
6. Identify underutilized resources
7. Adjust availability rules or promote resource

## Tips & Best Practices

### Resources
- ✅ Use descriptive names: "Physics Lab - Oscilloscope Station"
- ✅ Set realistic capacities based on physical space
- ✅ Standard slot duration: 120 minutes (2 hours)
- ✅ Add image URLs for better UX
- ❌ Don't delete resources with future bookings (cancel bookings first)

### Recurring Rules
- ✅ Create rules for each day of week separately
- ✅ Use startDate = Monday of current week
- ✅ Leave endDate blank for ongoing availability
- ✅ Set endDate when resource is temporary or seasonal
- ❌ Don't overlap rules for same day (causes duplicate slots)

### Bookings
- ✅ Provide clear cancellation reasons
- ✅ Use promote for VIP users or emergencies
- ✅ Check waitlist before manual promotion
- ❌ Don't cancel too late (user may already be on-site)

### Users
- ✅ Verify user before promoting to ADMIN
- ✅ TAs can have different permissions (configure in code)
- ✅ Monitor booking count to identify power users
- ❌ Don't change role without notifying user

### Analytics
- ✅ Review weekly for operational insights
- ✅ Use 30-day range for trend analysis
- ✅ Compare weekday vs weekend utilization
- ✅ Identify popular hours to add more resources
- ❌ Don't make decisions on single-day data

## Keyboard Shortcuts

- **Tab** - Navigate between form fields
- **Esc** - Close forms/modals
- **Enter** - Submit forms
- **Ctrl+Click** (future) - Multi-select for bulk actions

## Real-time Features

### Socket.IO Events (Automatic)
- **Booking Cancelled** → User receives instant notification
- **Waitlist Promoted** → User sees confirmation immediately
- **Role Updated** → User dashboard updates without refresh
- **Slot Updated** → All users viewing resource see new capacity

### Email Notifications (Automatic)
- Booking confirmed (new or promoted)
- Booking cancelled (by admin or user)
- Waitlist promoted (with previous position)

## Troubleshooting

### "Failed to load resources"
- Check backend is running: http://localhost:3000
- Verify JWT token is valid (try logout/login)
- Check browser console for errors

### "Cannot delete resource with X future booking(s)"
- This is expected behavior
- Cancel all future bookings first
- Or wait until bookings are in the past
- Prevents data integrity issues

### "Cannot promote: slot is at full capacity"
- Check resource capacity (e.g., 20)
- Count current confirmed bookings
- If equal, cancel one confirmed booking
- Or increase resource capacity first

### Charts showing "No data"
- Verify date range contains bookings
- Check Analytics tab → Date Range
- Ensure bookings exist in that period
- Check browser console for API errors

### Role change not reflected
- User must logout and login again
- JWT token contains old role
- Backend validates role on each request
- Consider implementing token refresh (future)

## Next Steps

1. **Create test bookings** as student1@lab.com to populate data
2. **Test cancellation flow** to verify email notifications
3. **Add more resources** for your lab equipment
4. **Configure SMTP** for email notifications (.env file)
5. **Review analytics** after 1 week of real usage

## Support

If you encounter issues:
1. Check browser console (F12)
2. Check backend logs (terminal)
3. Verify database connection
4. Review ADMIN_FEATURES.md for detailed docs
5. Check Socket.IO connection status

## Security Notes

- Only users with role="ADMIN" can access /admin routes
- JWT tokens expire after 24 hours (refresh required)
- All admin actions are authenticated via JWT
- Frontend hides admin features for non-admins
- Backend validates role on every request (stateless)

## Production Deployment

Before deploying to production:

1. ✅ Set strong JWT_SECRET in .env
2. ✅ Use environment-specific database URLs
3. ✅ Enable HTTPS/TLS
4. ✅ Configure SMTP for email
5. ✅ Set up database backups
6. ✅ Enable rate limiting (future)
7. ✅ Add monitoring/logging (future)
8. ✅ Test all admin features thoroughly
9. ✅ Create admin user accounts
10. ✅ Document internal procedures

Enjoy managing your lab resources! 🔬📊
