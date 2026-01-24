# CometChat Calling Implementation Guide

## What Was Fixed

The error `setSessionID is not a function` occurred because the implementation was using the old CometChat SDK v2 API, but your app has CometChat SDK v4 installed.

### Key Changes Made:

1. **Initialized CometChat Calls SDK** in `App.jsx`:
   - Added `CometChatCalls.init()` during app initialization
   - This is required for calling functionality to work

2. **Updated CallScreen.jsx** to use the new API:
   - Changed from `CometChat.startCall()` to `CometChatCalls.startSession()`
   - Added token generation using `CometChatCalls.generateToken()`
   - Updated CallSettingsBuilder to use correct methods
   - Added proper call listener with `onCallEndButtonPressed` callback

3. **Updated CallUI.jsx**:
   - Changed end call logic to use `CometChat.endCall()`
   - Added `CometChat.clearActiveCall()` and `CometChatCalls.endSession()`

## How It Works Now

### Call Flow:

1. **Initiate Call** (Caller):
   ```javascript
   const call = new CometChat.Call(receiverId, callType, receiverType);
   CometChat.initiateCall(call);
   ```

2. **Receive Call** (Receiver):
   - `onIncomingCallReceived()` callback fires
   - Shows incoming call UI with accept/reject buttons

3. **Accept Call** (Receiver):
   ```javascript
   CometChat.acceptCall(sessionId);
   ```

4. **Start Session** (Both parties):
   ```javascript
   // Get auth token
   const loggedInUser = await CometChat.getLoggedinUser();
   const authToken = loggedInUser.getAuthToken();
   
   // Generate call token
   const callToken = await CometChatCalls.generateToken(sessionId, authToken);
   
   // Configure settings
   const callSettings = new CometChatCalls.CallSettingsBuilder()
     .enableDefaultLayout(true)
     .setIsAudioOnlyCall(isAudioCall)
     .setCallListener(callListener)
     .build();
   
   // Start session
   CometChatCalls.startSession(callToken, callSettings, htmlElement);
   ```

5. **End Call**:
   ```javascript
   CometChat.endCall(sessionId);
   CometChat.clearActiveCall();
   CometChatCalls.endSession();
   ```

## Features Implemented

✅ **One-to-One Calls**: Audio and video calls between users
✅ **Group Calls**: Audio and video calls with multiple participants
✅ **Call States**: Incoming, outgoing, ringing, accepted
✅ **Call Controls**: Mute, pause video, end call (via default UI)
✅ **Call History**: Track all calls with status
✅ **Global Call Management**: Calls work across all screens
✅ **Proper Cleanup**: Resources are released when calls end

## Testing the Implementation

1. **Start the app**:
   ```bash
   cd Chatting_app
   npm run dev
   ```

2. **Login with two different users** (in two browser windows/tabs)

3. **Initiate a call**:
   - Open a chat with another user
   - Click the phone icon (audio) or video icon (video)

4. **Accept the call** in the other window

5. **Test features**:
   - Mute/unmute audio
   - Pause/resume video
   - End call from either side

## Troubleshooting

### Call not connecting?
- Check browser console for errors
- Ensure both users are logged in
- Verify camera/microphone permissions are granted
- Check network connection

### "generateToken failed" error?
- Ensure CometChat Calls SDK is initialized
- Verify user is logged in
- Check auth token is valid

### No incoming call notification?
- Verify CallListener is registered
- Check user is logged in
- Ensure app is in foreground

## API Reference

### CometChat (Chat SDK)
- `CometChat.initiateCall(call)` - Start a call
- `CometChat.acceptCall(sessionId)` - Accept incoming call
- `CometChat.rejectCall(sessionId, status)` - Reject/cancel call
- `CometChat.endCall(sessionId)` - End active call
- `CometChat.clearActiveCall()` - Clear active call reference
- `CometChat.addCallListener(id, listener)` - Register call events

### CometChatCalls (Calls SDK)
- `CometChatCalls.init(settings)` - Initialize Calls SDK
- `CometChatCalls.generateToken(sessionId, authToken)` - Generate call token
- `CometChatCalls.startSession(token, settings, element)` - Start call session
- `CometChatCalls.endSession()` - End call session
- `CometChatCalls.CallSettingsBuilder()` - Configure call settings

## Next Steps

You can further customize the calling experience by:

1. **Custom UI**: Disable default layout and build your own UI
2. **Call Settings**: Configure audio/video quality, layout modes
3. **Advanced Features**: Screen sharing, recording (if needed)
4. **Call Analytics**: Track call duration, quality metrics
5. **Push Notifications**: Notify users of incoming calls when app is closed

## Documentation

- [CometChat Default Calling](https://www.cometchat.com/docs/sdk/javascript/default-call)
- [CometChat Calls Setup](https://www.cometchat.com/docs/sdk/javascript/calling-setup)
- [Call Session Guide](https://www.cometchat.com/docs/sdk/javascript/call-session)
