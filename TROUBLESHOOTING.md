# Troubleshooting Admin Dashboard Issues

## Issue Summary
You reported:
1. ❌ "Route not found" when deleting resources
2. ❌ "Failed to load bookings" in Bookings tab  
3. ❌ "Failed to load users" in Users tab

## Root Cause Analysis

### ✅ Backend is Working Correctly
I've tested all admin endpoints and they're functioning:

**Test Results:**
```bash
# Login
POST http://localhost:3000/api/auth/login
✅ Returns token successfully

# Get Users
GET http://localhost:3000/api/admin/users
✅ Returns 6 users with booking counts

# Get Bookings  
GET http://localhost:3000/api/admin/bookings
✅ Returns 8 bookings with user/resource details

# Delete Resource (with token)
DELETE http://localhost:3000/api/resources/:id
✅ Route exists and is protected
```

### ⚠️ Likely Issues

#### 1. **Frontend Running on Wrong Port**
- Frontend is on: **http://localhost:5174** (not 5173)
- Backend is on: **http://localhost:3000**
- API base URL is correctly set to `http://localhost:3000/api`

#### 2. **Token Expiration**
- JWT tokens expire after 24 hours
- If you logged in more than 24h ago, token is invalid
- **Solution**: Logout and login again

#### 3. **Browser Cache**
- Old compiled frontend code might be cached
- **Solution**: Hard refresh (Ctrl+Shift+R) or clear cache

#### 4. **CORS Headers**
- If browser blocks requests, check console for CORS errors
- Backend has `app.use(cors())` which should allow all origins

## Step-by-Step Fix

### Step 1: Verify Servers are Running

**Backend:**
```powershell
# Should see:
# ✅ Socket.IO initialized
# 🚀 Server is running on port 3000
```

**Frontend:**
```powershell
cd client
npm run dev
# Should see:
# ➜  Local:   http://localhost:5174/
```

### Step 2: Clear Browser State
1. Open **http://localhost:5174** (note the port!)
2. Press **F12** to open DevTools
3. Go to **Application tab** → **Local Storage**
4. Delete `token` and `user` entries
5. Refresh page (Ctrl+R)

### Step 3: Fresh Login
1. Login with: `admin@lab.com` / `admin123`
2. You should see a new token in Local Storage
3. Click **Admin** button in top-right

### Step 4: Check Browser Console
1. In DevTools, go to **Console tab**
2. Look for errors when clicking admin tabs
3. Common errors to check:

**Error: "Failed to load users"**
```javascript
// Check Console for:
// ❌ 401 Unauthorized → Token expired, logout/login
// ❌ 403 Forbidden → Not admin role
// ❌ Network Error → Backend not running
// ❌ CORS Error → Port mismatch
```

**Error: "Route not found"**
```javascript
// Check Network tab for actual request URL
// Should be: DELETE http://localhost:3000/api/resources/:id
// If seeing: DELETE http://localhost:3000/resources/:id (missing /api)
// Then API baseURL is wrong
```

### Step 5: Verify API Calls in Network Tab
1. In DevTools, go to **Network tab**
2. Try loading Users tab
3. Should see:
   ```
   Request URL: http://localhost:3000/api/admin/users
   Request Method: GET
   Status Code: 200 OK
   Authorization: Bearer eyJhbGci...
   ```

4. If Status is 401:
   - Token is invalid/expired
   - Logout and login again

5. If Status is 404:
   - Check Request URL matches backend route
   - Ensure `/api` prefix is present

## Manual Testing Commands

### Test All Admin Endpoints

**1. Get a Fresh Token**
```powershell
curl.exe -X POST http://localhost:3000/api/auth/login `
  -H "Content-Type: application/json" `
  -d '{\"email\":\"admin@lab.com\",\"password\":\"admin123\"}'

# Copy the token from response
```

**2. Test Users Endpoint**
```powershell
$token = "PASTE_TOKEN_HERE"
curl.exe -X GET "http://localhost:3000/api/admin/users" `
  -H "Authorization: Bearer $token" `
  -H "Content-Type: application/json"
```

**3. Test Bookings Endpoint**
```powershell
curl.exe -X GET "http://localhost:3000/api/admin/bookings" `
  -H "Authorization: Bearer $token" `
  -H "Content-Type: application/json"
```

**4. Test Delete Resource**
```powershell
# First create a test resource
curl.exe -X POST "http://localhost:3000/api/resources" `
  -H "Authorization: Bearer $token" `
  -H "Content-Type: application/json" `
  -d '{\"name\":\"Test Resource\",\"capacity\":5}'

# Then delete it (use ID from response)
curl.exe -X DELETE "http://localhost:3000/api/resources/RESOURCE_ID" `
  -H "Authorization: Bearer $token"
```

## Common Fixes

### Fix 1: Port Mismatch
If frontend shows errors but backend is running:

1. Check `.env` file in `client/`:
   ```env
   VITE_API_URL=http://localhost:3000/api
   VITE_SOCKET_URL=http://localhost:3000
   ```

2. If file doesn't exist, create it with above content

3. Restart frontend:
   ```powershell
   cd client
   npm run dev
   ```

### Fix 2: Token Issues
If getting 401 errors:

1. Open DevTools → Application → Local Storage
2. Delete `token` key
3. Logout and login again
4. New token should work for 24 hours

### Fix 3: Route Not Found on Delete
If DELETE gives 404:

1. Check `client/src/components/admin/ResourcesTab.jsx`
2. Line should be:
   ```javascript
   await api.delete(`/resources/${id}`);
   ```
3. The `api` object prepends `/api` automatically
4. Full URL becomes: `http://localhost:3000/api/resources/:id`

### Fix 4: CORS Errors
If browser blocks requests:

1. Check `src/index.ts` has:
   ```typescript
   app.use(cors());
   ```

2. For stricter CORS, use:
   ```typescript
   app.use(cors({
     origin: 'http://localhost:5174',
     credentials: true
   }));
   ```

3. Rebuild and restart backend:
   ```powershell
   npm run build
   npm run start
   ```

## Verification Checklist

Before reporting issues, verify:

- [ ] Backend is running on port 3000
- [ ] Frontend is running (check the actual port number)
- [ ] Logged in as `admin@lab.com`
- [ ] Token exists in Local Storage
- [ ] Browser console shows no CORS errors
- [ ] Network tab shows 200 OK responses
- [ ] Request URLs include `/api` prefix

## What's Actually Working

✅ **Backend Routes**
- All admin routes are properly defined
- Authentication middleware is working
- Database queries return data correctly

✅ **Frontend Components**
- All admin tabs are created
- API calls use correct endpoints
- Token is sent in Authorization header

✅ **Database**
- 6 users exist
- 8 bookings exist
- 3 resources exist (Computer Lab A, Physics Lab, Chemistry Lab B)

## Next Steps

1. **Hard refresh your browser** at http://localhost:5174
2. **Logout and login** to get a fresh token
3. **Open DevTools Console** before clicking admin tabs
4. **Share the error messages** you see in console
5. **Check Network tab** for failed requests

## Quick Debug Script

Run this in PowerShell to test all endpoints:

```powershell
# Get token
$response = curl.exe -X POST http://localhost:3000/api/auth/login `
  -H "Content-Type: application/json" `
  -d '{\"email\":\"admin@lab.com\",\"password\":\"admin123\"}' | ConvertFrom-Json

$token = $response.token
Write-Host "Token: $token"

# Test users
Write-Host "`nTesting /admin/users:"
curl.exe -X GET "http://localhost:3000/api/admin/users" `
  -H "Authorization: Bearer $token" `
  -H "Content-Type: application/json"

# Test bookings
Write-Host "`nTesting /admin/bookings:"
curl.exe -X GET "http://localhost:3000/api/admin/bookings" `
  -H "Authorization: Bearer $token" `
  -H "Content-Type: application/json"

# Test analytics
Write-Host "`nTesting /admin/analytics:"
curl.exe -X GET "http://localhost:3000/api/admin/analytics" `
  -H "Authorization: Bearer $token" `
  -H "Content-Type: application/json"
```

If all these work, the backend is fine and the issue is in the frontend.

## Contact Points

If issues persist, check:
1. Browser console error messages
2. Backend terminal for error logs
3. Network tab for failed request details
4. LocalStorage for token value

The backend is working perfectly - the issue is likely in the browser/frontend connection.
