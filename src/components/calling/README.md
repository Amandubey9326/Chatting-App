# Enhanced Calling System

This enhanced calling system provides a complete UI flow for both audio and video calls with proper state management, supporting both direct user calls and group calls.

## Features

### 1. **Direct User Calls**
- Audio and video call buttons in the message header
- Direct calling between two users
- Real-time call UI with accept/reject options

### 2. **Group Calls**
- Audio and video call buttons available in group chats
- Call all group members simultaneously
- Shows "Group Video Call" or "Group Voice Call" in UI
- Displays group name and member count

### 3. **Call History**
- Complete call history with user avatars, names, time, and date
- Shows call status (incoming, outgoing, missed, declined, etc.)
- Supports both one-to-one and group call history
- Quick call actions (audio/video call buttons) from history
- Real-time updates when new calls are made
- Click to navigate to chat with contacts
- Refresh functionality to update call history

### 4. **Caller Side (Initiator)**
- Shows "Calling..." screen with receiver's avatar and name
- Displays call type (Audio/Video Call or Group Audio/Video Call)
- Shows group information for group calls
- Shows "End Call" button to cancel the call
- Transitions to call screen when accepted

### 5. **Receiver Side**
- Shows incoming call popup with caller's avatar and name
- Displays call type clearly (including "Group" prefix for group calls)
- Shows group name for group calls
- Provides "Accept" and "Decline" buttons
- Transitions to call screen when accepted

### 6. **Active Call**
- Full-screen call interface using CometChat's built-in UI
- Call duration timer in top-right corner
- End call button for terminating the call
- Supports both individual and group participants

## Components

### CallUI.jsx
- Manages all call UI states (incoming, outgoing, active)
- Handles accept/reject/end call actions
- Displays group call information when applicable
- Responsive design with animations

### CallListener.jsx
- Listens for CometChat call events
- Updates call states based on events
- Handles call lifecycle management for both user and group calls

### CallHistory.jsx
- Displays comprehensive call history
- Shows user avatars, names, timestamps, and call status
- Provides quick call actions from history
- Real-time updates and refresh functionality
- Navigation integration to open chats

### CallScreen.jsx
- Renders the actual call interface
- Uses CometChat's built-in call UI
- Only shows when call is accepted
- Supports group call participants

## Usage

### Direct User Calls
1. Open direct conversation with a user
2. Click phone icon for audio call or video icon for video call
3. Wait for user to accept/decline
4. Join call when accepted

### Group Calls
1. Open group conversation
2. Click phone icon for group audio call or video icon for group video call
3. All group members receive the call invitation
4. Members can accept/decline individually
5. Call starts with all accepting members

### Call History
1. Navigate to "Calls" tab in the main interface
2. View complete call history with timestamps and status
3. Click on any call entry to open chat with that contact
4. Use quick call buttons to initiate new calls
5. Pull down or click refresh to update history

## Call States

- `null`: No active call
- `"incoming"`: Receiving a call (shows accept/decline UI)
- `"calling"`: Initiating a call (shows calling UI)
- `"ringing"`: Call is ringing on receiver side
- `"accepted"`: Call is active (shows call screen)

## Call Types Supported

- **User Audio Call**: Direct audio call between two users
- **User Video Call**: Direct video call between two users
- **Group Audio Call**: Audio call with multiple group members
- **Group Video Call**: Video call with multiple group members