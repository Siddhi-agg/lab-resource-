# Testing Recurring Bookings - Quick Start

## ✅ Feature Implemented Successfully!

The recurring bookings feature is now live and ready to test!

## What's New

### Backend
- ✅ Database schema updated with `recurringBookingId` and `occurrenceNumber` fields
- ✅ New API endpoints:
  - `POST /api/bookings/recurring` - Create recurring bookings
  - `GET /api/bookings/recurring/:id` - View series
  - `DELETE /api/bookings/recurring/:id` - Cancel series
- ✅ Smart booking creation (handles conflicts, capacity, waitlist)
- ✅ Email notifications for series

### Frontend
- ✅ Checkbox in booking panel: "Repeat weekly (recurring booking)"
- ✅ Number input for weeks (1-12)
- ✅ Live preview of what will be booked
- ✅ Success message with booking summary

## How to Test

### Option 1: Use the Frontend (Recommended)

1. **Open the app**: http://localhost:5174 (or check your terminal for the actual port)

2. **Login** with any student account:
   - Email: `student1@lab.com`
   - Password: `student123`

3. **Select a resource** (e.g., Computer Lab A)

4. **Click on a time slot** in the calendar

5. **Check "Repeat weekly"** checkbox

6. **Enter number of weeks** (try 4 or 8)

7. **Click "Confirm Booking"**

8. **See the result**:
   - Success message shows: "Created X confirmed and Y waitlisted bookings!"
   - Your bookings panel updates with all bookings

### Option 2: Test via API (PowerShell)

```powershell
# 1. Login as student
$loginBody = @{
    email = "student1@lab.com"
    password = "student123"
} | ConvertTo-Json

$login = Invoke-RestMethod -Uri "http://localhost:3000/api/auth/login" `
    -Method POST `
    -ContentType "application/json" `
    -Body $loginBody

$token = $login.data.token
Write-Host "✅ Logged in. Token: $($token.Substring(0,20))..." -ForegroundColor Green

# 2. Create recurring booking (4 weeks, every Monday 2-4pm)
$bookingBody = @{
    resourceId = "comp-lab-a"
    startTime = "2025-10-21T14:00:00.000Z"
    endTime = "2025-10-21T16:00:00.000Z"
    numberOfWeeks = 4
} | ConvertTo-Json

$headers = @{
    "Authorization" = "Bearer $token"
    "Content-Type" = "application/json"
}

$result = Invoke-RestMethod -Uri "http://localhost:3000/api/bookings/recurring" `
    -Method POST `
    -Headers $headers `
    -Body $bookingBody

Write-Host "`n✅ Recurring booking created!" -ForegroundColor Green
Write-Host "Summary: $($result.summary.confirmed) confirmed, $($result.summary.waitlisted) waitlisted, $($result.summary.failed) failed" -ForegroundColor Cyan
Write-Host "Recurring ID: $($result.recurringBookingId)" -ForegroundColor Yellow

# 3. Get all bookings in the series
$seriesId = $result.recurringBookingId
$series = Invoke-RestMethod -Uri "http://localhost:3000/api/bookings/recurring/$seriesId" `
    -Method GET `
    -Headers $headers

Write-Host "`n✅ Series contains $($series.count) bookings:" -ForegroundColor Green
$series.bookings | ForEach-Object {
    Write-Host "  Week $($_.occurrenceNumber): $($_.startTime) [$($_.status)]"
}

# 4. Cancel the series (optional)
# Uncomment to test cancellation:
# $cancel = Invoke-RestMethod -Uri "http://localhost:3000/api/bookings/recurring/$seriesId" `
#     -Method DELETE `
#     -Headers $headers
# Write-Host "`n✅ Series cancelled: $($cancel.message)" -ForegroundColor Green
```

## Test Scenarios

### Scenario 1: Basic Recurring Booking
- Login as student1
- Select "Computer Lab A"
- Pick Monday 2-4pm
- Check "Repeat weekly"
- Enter 4 weeks
- Confirm
- **Expected**: 4 bookings created for the next 4 Mondays

### Scenario 2: Some Weeks Full (Waitlist)
- Create a recurring booking for a popular time
- **Expected**: Some weeks confirmed, some waitlisted (mixed status)

### Scenario 3: Already Booked Conflict
- Create a single booking for Week 3
- Then try recurring booking for 4 weeks including Week 3
- **Expected**: Weeks 1,2,4 succeed, Week 3 skipped (already booked)

### Scenario 4: Maximum Weeks
- Try booking 12 weeks (maximum)
- **Expected**: All 12 weeks created
- Try booking 13 weeks
- **Expected**: Error "numberOfWeeks must be between 1 and 12"

### Scenario 5: Cancel Series
- Create recurring booking
- Use DELETE endpoint to cancel all
- **Expected**: All bookings in series cancelled, waitlist promotions triggered

## Frontend UI Features

When you check "Repeat weekly", you'll see:

```
☑ Repeat weekly (recurring booking)
  
  Number of weeks (including this week)
  [  4  ] (max 12 weeks)
  
  This will book the same time slot every Monday for 4 weeks
```

## API Response Example

```json
{
  "success": true,
  "message": "Created 4 out of 4 requested bookings",
  "recurringBookingId": "550e8400-e29b-41d4-a716-446655440000",
  "summary": {
    "requested": 4,
    "confirmed": 3,
    "waitlisted": 1,
    "failed": 0
  },
  "bookings": [
    {
      "id": "booking-1",
      "week": 1,
      "startTime": "2025-10-21T14:00:00.000Z",
      "endTime": "2025-10-21T16:00:00.000Z",
      "status": "CONFIRMED",
      "waitlistPosition": null
    },
    // ... more bookings
  ],
  "failedWeeks": []
}
```

## Database Verification

Check the database directly:

```powershell
# Connect to PostgreSQL
psql -U yourusername -d authdb

# See all recurring bookings
SELECT 
  "recurringBookingId",
  "occurrenceNumber",
  "startTime"::date as date,
  status
FROM bookings 
WHERE "recurringBookingId" IS NOT NULL
ORDER BY "recurringBookingId", "occurrenceNumber";

# Count bookings per series
SELECT 
  "recurringBookingId",
  COUNT(*) as total_bookings,
  COUNT(CASE WHEN status = 'CONFIRMED' THEN 1 END) as confirmed,
  COUNT(CASE WHEN status = 'WAITLISTED' THEN 1 END) as waitlisted
FROM bookings
WHERE "recurringBookingId" IS NOT NULL
GROUP BY "recurringBookingId";
```

## Troubleshooting

### Issue: "recurringBookingId does not exist" error
**Solution**: Run `npx prisma generate` and `npm run build`

### Issue: Frontend doesn't show recurring option
**Solution**: Hard refresh the browser (Ctrl+Shift+R) or clear cache

### Issue: TypeScript errors in VS Code
**Solution**: Restart TypeScript server (Ctrl+Shift+P → "TypeScript: Restart TS Server")

### Issue: All bookings going to waitlist
**Solution**: Check resource capacity and existing bookings for those time slots

## Next Steps

1. **Test the feature** using the frontend
2. **Try different scenarios** (conflicts, waitlist, cancellation)
3. **Check email notifications** (if configured)
4. **Verify Socket.IO updates** (open two browser windows)

## Future Enhancements (Not Yet Implemented)

- Group recurring bookings visually in "My Bookings"
- "Cancel all future" button (keep past occurrences)
- Admin view of all recurring series
- Calendar export (.ics file)
- Edit recurring series

---

**🎉 Feature is ready to use!**

For detailed documentation, see: `RECURRING_BOOKINGS.md`
