# CometChat Calling Troubleshooting Guide

## Error: "callToken must be valid please verify"

This error occurs when the `generateToken` method fails to create a valid call token. Here are the common causes and solutions:

### Cause 1: Auth Token Not Available

**Problem**: The user's auth token is not properly set or accessible.

**Solution**: Check the browser console for the debug logs. You should see:
```
Generating call token with: {
  sessionId: "...",
  userId: "...",
  hasAuthToken: true,
  authTokenLength: <some number>
}
```

If `hasAuthToken` is `false` or `authTokenLength` is 0, the auth token is missing.

### Cause 2: Login Method Issue

**Current Implementation**: Users are logging in with `authKey`:
```javascript
CometChat.login(uid, authKey)
```

**Issue**: When logging in with `authKey`, the auth token might not be properly generated or accessible.

**Solutions**:

#### Option 1: Use Auth Token Login (Recommended for Production)

For production apps, you should generate auth tokens on your backend server and use them for login:

```javascript
// Backend: Generate auth token
// POST https://api-{region}.cometchat.io/v3/users/{uid}/auth_tokens
// Headers: { apiKey: YOUR_API_KEY }

// Frontend: Login with auth token
CometChat.login(uid, authToken)
  .then(user => {
    console.log("Login success:", user);
  });
```

#### Option 2: Continue with Auth Key (Development Only)

If you're in development and want to continue using auth key, ensure:

1. The auth key is correct
2. The user exists in CometChat dashboard
3. After login, verify the user object has an auth token:

```javascript
CometChat.login(uid, authKey)
  .then(user => {
    console.log("User auth token:", user.getAuthToken());
    // Should print a valid token string
  });
```

### Cause 3: CometChat Calls SDK Not Initialized

**Problem**: The Calls SDK wasn't initialized before attempting to generate a token.

**Solution**: Verify in `App.jsx` that both SDKs are initialized:

```javascript
// Initialize Chat SDK
await CometChat.init(appID, appSetting);

// Initialize Calls SDK
const callAppSettings = new CometChatCalls.CallAppSettingsBuilder()
  .setAppId(appID)
  .setRegion(region)
  .build();
await CometChatCalls.init(callAppSettings);
```

### Cause 4: Invalid Session ID

**Problem**: The session ID from the call object is invalid or undefined.

**Solution**: Check the call object:
```javascript
console.log("Call object:", {
  sessionId: call.sessionId,
  type: call.type,
  receiverType: call.receiverType
});
```

The `sessionId` should be a valid string.

## Debugging Steps

### Step 1: Check Console Logs

Open browser console and look for these logs when a call is accepted:

```
Starting call session: {sessionId: "...", type: "audio", ...}
Generating call token with: {...}
Call token generated successfully
```

### Step 2: Verify User Login

In the browser console, run:
```javascript
CometChat.getLoggedinUser().then(user => {
  console.log("Logged in user:", user);
  console.log("Auth token:", user.getAuthToken());
});
```

You should see a user object with a valid auth token.

### Step 3: Test Token Generation Manually

In the browser console, try generating a token manually:
```javascript
const user = await CometChat.getLoggedinUser();
const authToken = user.getAuthToken();
const sessionId = "test-session-" + Date.now();

CometChatCalls.generateToken(sessionId, authToken)
  .then(response => console.log("Token generated:", response))
  .catch(error => console.error("Token generation failed:", error));
```

### Step 4: Check Network Requests

Open Network tab in browser DevTools and look for:
- Request to `generateToken` endpoint
- Check the request payload (should have sessionId and authToken)
- Check the response (should have a token)

## Common Solutions

### Solution 1: Re-login

Sometimes the auth token expires or becomes invalid. Try:
1. Logout
2. Login again
3. Try making a call

### Solution 2: Clear Browser Cache

Clear browser cache and localStorage:
```javascript
localStorage.clear();
// Then refresh the page and login again
```

### Solution 3: Verify CometChat Dashboard Settings

1. Go to CometChat Dashboard
2. Check your app settings
3. Ensure calling is enabled for your app
4. Verify your app ID and region are correct

### Solution 4: Update Login Flow

Modify `Login.jsx` to verify auth token after login:

```javascript
const handleLogin = () => {
  CometChat.login(uid, authKey)
    .then((user) => {
      console.log("Login success:", user);
      
      // Verify auth token
      const authToken = user.getAuthToken();
      if (!authToken) {
        console.error("Warning: No auth token available after login");
      } else {
        console.log("Auth token available:", authToken.substring(0, 20) + "...");
      }
      
      if (onLogin) onLogin(user);
      navigate("/chat");
    })
    .catch((error) => {
      console.error("Login failed:", error);
      alert("Login failed. Check UID.");
    });
};
```

## Still Having Issues?

If you're still experiencing problems:

1. **Check CometChat SDK versions**:
   ```bash
   npm list @cometchat/chat-sdk-javascript
   npm list @cometchat/calls-sdk-javascript
   ```

2. **Verify your CometChat plan** supports calling features

3. **Check CometChat service status**: Visit CometChat status page

4. **Enable verbose logging**:
   ```javascript
   // In App.jsx, add this before initialization
   CometChat.setLogLevel("DEBUG");
   ```

5. **Contact CometChat support** with:
   - App ID
   - Region
   - SDK versions
   - Console error logs
   - Network request/response details

## Expected Behavior

When everything works correctly:

1. User logs in → Auth token is available
2. User initiates call → Call object created with sessionId
3. Receiver accepts call → Both parties call startSession
4. Token generation succeeds → Call session starts
5. Call UI appears → Users can communicate
6. Either party ends call → Resources cleaned up

## Additional Resources

- [CometChat Calling Setup](https://www.cometchat.com/docs/sdk/javascript/calling-setup)
- [CometChat Default Call](https://www.cometchat.com/docs/sdk/javascript/default-call)
- [CometChat Authentication](https://www.cometchat.com/docs/sdk/javascript/authentication-overview)
