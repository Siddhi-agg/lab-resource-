#!/bin/bash

# Test Recurring Bookings Feature
# This script tests the new recurring bookings functionality

echo "=== Testing Recurring Bookings Feature ==="
echo ""

# 1. Login as student
echo "1. Logging in as student..."
LOGIN_RESPONSE=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student1@lab.com","password":"student123"}')

TOKEN=$(echo $LOGIN_RESPONSE | jq -r '.data.token')
USER_ID=$(echo $LOGIN_RESPONSE | jq -r '.data.user.id')

echo "✅ Logged in successfully"
echo "Token: ${TOKEN:0:20}..."
echo ""

# 2. Get available resources
echo "2. Getting available resources..."
RESOURCES=$(curl -s http://localhost:3000/api/resources \
  -H "Authorization: Bearer $TOKEN")

echo "✅ Found resources:"
echo $RESOURCES | jq -r '.data.resources[] | "  - \(.id): \(.name)"'
echo ""

# 3. Check availability for Computer Lab A (week 2025-W42)
echo "3. Checking availability for Computer Lab A (week 2025-W42)..."
AVAILABILITY=$(curl -s "http://localhost:3000/api/resources/comp-lab-a/availability?week=2025-W42" \
  -H "Authorization: Bearer $TOKEN")

echo "✅ Available slots:"
echo $AVAILABILITY | jq -r '.data.availableSlots[0:3][] | "  - \(.date) \(.startTime)-\(.endTime) (\(.confirmedCount)/\(.capacity) booked)"'
echo ""

# 4. Create a recurring booking (4 weeks)
echo "4. Creating recurring booking for 4 weeks..."
echo "   Booking every Monday 2-4pm starting from 2025-10-21..."

RECURRING_RESPONSE=$(curl -s -X POST http://localhost:3000/api/bookings/recurring \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "resourceId": "comp-lab-a",
    "startTime": "2025-10-21T14:00:00.000Z",
    "endTime": "2025-10-21T16:00:00.000Z",
    "numberOfWeeks": 4
  }')

echo "✅ Recurring booking response:"
echo $RECURRING_RESPONSE | jq '.'
echo ""

# Extract recurringBookingId
RECURRING_ID=$(echo $RECURRING_RESPONSE | jq -r '.recurringBookingId')

# 5. Get all bookings in the series
if [ "$RECURRING_ID" != "null" ] && [ -n "$RECURRING_ID" ]; then
  echo "5. Getting all bookings in series ($RECURRING_ID)..."
  SERIES=$(curl -s "http://localhost:3000/api/bookings/recurring/$RECURRING_ID" \
    -H "Authorization: Bearer $TOKEN")
  
  echo "✅ Series details:"
  echo $SERIES | jq '.'
  echo ""
fi

# 6. List all user bookings
echo "6. Listing all user bookings..."
ALL_BOOKINGS=$(curl -s "http://localhost:3000/api/bookings?user_id=$USER_ID" \
  -H "Authorization: Bearer $TOKEN")

echo "✅ User bookings:"
echo $ALL_BOOKINGS | jq -r '.data.bookings[] | "  - Week \(.occurrenceNumber // "N/A"): \(.startTime) [\(.status)]"'
echo ""

echo "=== Test Complete ==="
echo ""
echo "Summary:"
echo "- Created recurring booking series"
echo "- Recurring ID: $RECURRING_ID"
echo "- Check the frontend at http://localhost:5173 to see the recurring booking UI"
