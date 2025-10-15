# 🎯 RECURRING BOOKINGS - QUICK START

## ✅ STATUS: READY TO USE!

**Backend**: ✅ Running on http://localhost:3000  
**Frontend**: ✅ Running on http://localhost:5173  
**Database**: ✅ Schema updated  
**Build**: ✅ No errors  

---

## 🚀 TRY IT NOW (30 seconds)

### Step 1: Open the App
Go to: **http://localhost:5173**

### Step 2: Login
- Email: `student1@lab.com`
- Password: `student123`

### Step 3: Book Recurring Slot
1. Click on **"Computer Lab A"**
2. Click any **time slot** in the calendar
3. Check the box: **☑ Repeat weekly (recurring booking)**
4. Enter number of weeks: **4**
5. Click **"Confirm Booking"**

### Step 4: See Results
You'll see: **"Created 4 confirmed bookings!"**

**That's it! You've created a recurring booking! 🎉**

---

## 🧪 QUICK API TEST

```powershell
# Login and get token
$login = Invoke-RestMethod -Uri "http://localhost:3000/api/auth/login" `
  -Method POST -ContentType "application/json" `
  -Body '{"email":"student1@lab.com","password":"student123"}'
$token = $login.data.token

# Create 8-week recurring booking
$headers = @{"Authorization"="Bearer $token"; "Content-Type"="application/json"}
$body = '{"resourceId":"comp-lab-a","startTime":"2025-10-21T14:00:00.000Z","endTime":"2025-10-21T16:00:00.000Z","numberOfWeeks":8}'

Invoke-RestMethod -Uri "http://localhost:3000/api/bookings/recurring" `
  -Method POST -Headers $headers -Body $body | ConvertTo-Json -Depth 5
```

---

## 📋 WHAT YOU GET

- ✅ Book same time slot for multiple weeks (up to 12)
- ✅ See summary: confirmed, waitlisted, failed
- ✅ Email notification
- ✅ Real-time updates via Socket.IO
- ✅ Smart conflict handling
- ✅ Individual capacity validation per week

---

## 📖 MORE INFO

- **Full Docs**: `RECURRING_BOOKINGS.md`
- **Test Guide**: `TEST_RECURRING_BOOKINGS.md`
- **Implementation**: `IMPLEMENTATION_SUMMARY.md`

---

## ❓ NEED HELP?

**Q: Where's the checkbox?**  
A: Select a time slot first, then it appears below

**Q: Can I book more than 12 weeks?**  
A: No, max is 12 weeks per series

**Q: What if a week is full?**  
A: You'll be waitlisted for that week

**Q: Can I cancel the series?**  
A: Yes! Use: `DELETE /api/bookings/recurring/{recurringBookingId}`

---

## 🎉 ENJOY YOUR RECURRING BOOKINGS!

**Original Question**: "how we can book the recurring booking one"  
**Answer**: It's done! Just check the "Repeat weekly" box when booking!

---

Last updated: October 15, 2025  
Status: 🟢 PRODUCTION READY
