import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import LoginPage from "./components/Login page/Login";
import Users from "./components/UsersPage/Users";
import MessageHeader from "./components/MessageHeader/Messageheader";
import GroupChat from "./components/Groups/GroupChat";
import { CometChat } from "@cometchat/chat-sdk-javascript";
import { CometChatCalls } from "@cometchat/calls-sdk-javascript";
import CallListener from "./components/calling/CallListener";
import CallUI from "./components/calling/CallUI";
import CallScreen from "./components/calling/CallScreen";

import "./App.css";

// Add loading spinner CSS
const loadingSpinnerCSS = `
@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
`;

// Inject CSS
if (typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = loadingSpinnerCSS;
  document.head.appendChild(style);
}


// Component to conditionally show CallUI based on current route and call type
const ConditionalCallUI = ({ incomingCall, outgoingCall, callState, setCallState, clearCall }) => {
  const location = useLocation();
  
  // Check if user is in a chat screen (message or group)
  const isInChatScreen = location.pathname.startsWith('/message/') || location.pathname.startsWith('/group/');
  
  // Always show incoming calls regardless of current screen
  // Only show outgoing calls when user is in chat screen
  const shouldShowCallUI = incomingCall || (outgoingCall && isInChatScreen);
  
  // Debug logging
  useEffect(() => {
    if (incomingCall || outgoingCall) {
      console.log("ConditionalCallUI - Call state:", {
        currentPath: location.pathname,
        isInChatScreen,
        hasIncomingCall: !!incomingCall,
        hasOutgoingCall: !!outgoingCall,
        callState,
        shouldShowCallUI
      });
    }
  }, [incomingCall, outgoingCall, callState, location.pathname, isInChatScreen, shouldShowCallUI]);
  
  // Always show CallUI for incoming calls, regardless of screen
  // For outgoing calls, only show when in chat screen OR when call is accepted (to show call screen)
  const shouldShow = incomingCall || (outgoingCall && (isInChatScreen || callState === "accepted"));
  
  if (shouldShow) {
    return (
      <CallUI
        incomingCall={incomingCall}
        outgoingCall={outgoingCall}
        callState={callState}
        setCallState={setCallState}
        clearCall={clearCall}
      />
    );
  }
  
  return null;
};

const App = () => {
  let appID = "26926520bebe809b";
  let region = "in";
  
  // Global call state
  const [incomingCall, setIncomingCall] = useState(null);
  const [outgoingCall, setOutgoingCall] = useState(null);
  const [callState, setCallState] = useState(null); // "incoming", "calling", "ringing", "accepted", null
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true); // Add loading state
  const [user, setUser] = useState(null);

  // Clear call function
  const clearCall = () => {
    setIncomingCall(null);
    setOutgoingCall(null);
    setCallState(null);
  };

  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Initialize Chat SDK
        const appSetting = new CometChat.AppSettingsBuilder()
          .subscribePresenceForAllUsers()
          .setRegion(region)
          .autoEstablishSocketConnection(true)
          .build();

        await CometChat.init(appID, appSetting);
        console.log("CometChat initialized");

        // Initialize Calls SDK
        const callAppSettings = new CometChatCalls.CallAppSettingsBuilder()
          .setAppId(appID)
          .setRegion(region)
          .build();

        await CometChatCalls.init(callAppSettings);
        console.log("CometChat Calls SDK initialized");
        
        // Check if user is already logged in
        try {
          const loggedInUser = await CometChat.getLoggedinUser();
          if (loggedInUser) {
            console.log("User already logged in:", loggedInUser.name);
            setUser(loggedInUser);
            setIsLoggedIn(true);
          } else {
            console.log("No user logged in");
            setIsLoggedIn(false);
          }
        } catch (userError) {
          console.log("No user logged in:", userError);
          setIsLoggedIn(false);
        }
      } catch (error) {
        console.error("Initialization failed:", error);
        setIsLoggedIn(false);
      } finally {
        setIsLoading(false);
      }
    };

    initializeApp();
  }, []);

  // Handle login
  const handleLogin = (loggedInUser) => {
    setUser(loggedInUser);
    setIsLoggedIn(true);
  };

  // Handle logout
  const handleLogout = () => {
    CometChat.logout()
      .then(() => {
        console.log("User logged out successfully");
        setUser(null);
        setIsLoggedIn(false);
        clearCall();
      })
      .catch((error) => {
        console.error("Logout failed:", error);
      });
  };

  // Debug call states
  useEffect(() => {
    if (incomingCall || outgoingCall) {
      console.log("App - Call state changed:", {
        hasIncomingCall: !!incomingCall,
        hasOutgoingCall: !!outgoingCall,
        callState,
        isLoggedIn,
        incomingCallDetails: incomingCall ? {
          sessionId: incomingCall.sessionId,
          sender: incomingCall.sender?.name,
          type: incomingCall.type,
          receiverType: incomingCall.receiverType
        } : null
      });
    }
  }, [incomingCall, outgoingCall, callState, isLoggedIn]);



  
  // Show loading screen while checking authentication
  if (isLoading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        backgroundColor: '#0b141a',
        color: 'white',
        fontSize: '18px'
      }}>
        <div>
          <div style={{ marginBottom: '20px', textAlign: 'center' }}>
            Loading...
          </div>
          <div style={{ 
            width: '40px', 
            height: '40px', 
            border: '3px solid #2a2f32',
            borderTop: '3px solid #00a884',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto'
          }}></div>
        </div>
      </div>
    );
  }

  return (
    <Router>
      {/* Global Call Listener - only active when user is logged in */}
      {isLoggedIn && (
        <CallListener 
          setIncomingCall={setIncomingCall}
          setOutgoingCall={setOutgoingCall}
          setCallState={setCallState}
          clearCall={clearCall}
        />
      )}

      {/* Global Call UI - shows incoming calls on all screens, outgoing calls only in chat screens */}
      <ConditionalCallUI
        incomingCall={incomingCall}
        outgoingCall={outgoingCall}
        callState={callState}
        setCallState={setCallState}
        clearCall={clearCall}
      />

      {/* Global Call Screen - handles actual call session */}
      <CallScreen
        incomingCall={incomingCall}
        outgoingCall={outgoingCall}
        clearCall={clearCall}
        callState={callState}
      />

      <Routes>
        <Route 
          path="/" 
          element={
            isLoggedIn ? 
            <Users user={user} onLogout={handleLogout} /> : 
            <LoginPage onLogin={handleLogin} />
          } 
        />
        <Route 
          path="/chat" 
          element={
            isLoggedIn ? 
            <Users user={user} onLogout={handleLogout} /> : 
            <LoginPage onLogin={handleLogin} />
          } 
        />
        <Route 
          path="/message/:uid" 
          element={
            isLoggedIn ? 
            <MessageHeader 
              user={user}
              onLogout={handleLogout}
              globalCallState={{
                incomingCall,
                outgoingCall,
                callState,
                setIncomingCall,
                setOutgoingCall,
                setCallState,
                clearCall
              }}
            /> :
            <LoginPage onLogin={handleLogin} />
          } 
        />
        <Route 
          path="/group/:guid" 
          element={
            isLoggedIn ?
            <GroupChat 
              user={user}
              onLogout={handleLogout}
              globalCallState={{
                incomingCall,
                outgoingCall,
                callState,
                setIncomingCall,
                setOutgoingCall,
                setCallState,
                clearCall
              }}
            /> :
            <LoginPage onLogin={handleLogin} />
          } 
        />
      </Routes>
    </Router>
  );
}


export default App;
