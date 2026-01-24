import { CometChat } from "@cometchat/chat-sdk-javascript";
import { CometChatCalls } from "@cometchat/calls-sdk-javascript";
import { useEffect, useState } from "react";
import "./CallScreen.css";

let callStarted = false;

const CallScreen = ({ incomingCall, outgoingCall, clearCall, callState }) => {
  const [isCallActive, setIsCallActive] = useState(false);

  useEffect(() => {
    // Handle both incoming and outgoing calls when they're accepted
    const activeCall = incomingCall || outgoingCall;
    
    if (!activeCall || callStarted || callState !== "accepted") return;

    // Wait a bit to ensure the DOM is ready
    const startCallSession = async () => {
      const container = document.getElementById("call-container");
      if (!container) {
        console.error("Call container not found!");
        return;
      }

      console.log("Starting call session:", activeCall);
      callStarted = true;
      setIsCallActive(true);

      try {
        // Step 1: Get logged in user and auth token
        const loggedInUser = await CometChat.getLoggedinUser();
        if (!loggedInUser) {
          throw new Error("No logged in user found");
        }
        
        // Get auth token - this should be available after login
        let authToken = loggedInUser.getAuthToken();
        
        // If no auth token, try to get it from the user object directly
        if (!authToken) {
          authToken = loggedInUser.authToken;
        }
        
        const sessionId = activeCall.sessionId;

        console.log("Generating call token with:", {
          sessionId,
          userId: loggedInUser.uid,
          hasAuthToken: !!authToken,
          authTokenLength: authToken?.length,
          userObject: loggedInUser
        });

        if (!authToken) {
          throw new Error("Auth token not available. User might not be properly logged in.");
        }

        // Step 2: Generate call token
        const response = await CometChatCalls.generateToken(sessionId, authToken);
        const callToken = response?.token || response;
        
        if (!callToken) {
          throw new Error("No call token received in response");
        }
        
        console.log("Call token generated successfully", { hasToken: !!callToken });

        // Step 3: Configure call listener
        const callListener = new CometChatCalls.OngoingCallListener({
          onCallEnded: () => {
            console.log("Call ended in CallScreen");
            CometChat.clearActiveCall();
            CometChatCalls.endSession();
            callStarted = false;
            setIsCallActive(false);
            clearCall();
          },
          onCallEndButtonPressed: () => {
            console.log("End call button pressed");
            CometChat.endCall(sessionId).then(
              () => {
                console.log("Call ended successfully");
                CometChat.clearActiveCall();
                CometChatCalls.endSession();
                callStarted = false;
                setIsCallActive(false);
                clearCall();
              },
              (error) => {
                console.error("End call failed:", error);
                callStarted = false;
                setIsCallActive(false);
                clearCall();
              }
            );
          },
          onUserJoined: (user) => {
            console.log("User joined call:", user);
          },
          onUserLeft: (user) => {
            console.log("User left call:", user);
          },
          onUserListUpdated: (userList) => {
            console.log("User list updated:", userList);
          },
          onError: (error) => {
            console.error("Call error in CallScreen:", error);
            callStarted = false;
            setIsCallActive(false);
            clearCall();
          }
        });

        // Step 4: Configure call settings
        const callSettings = new CometChatCalls.CallSettingsBuilder()
          .enableDefaultLayout(true)
          .setIsAudioOnlyCall(activeCall.type === CometChat.CALL_TYPE.AUDIO)
          .setCallListener(callListener)
          .build();

        // Step 5: Start the session
        CometChatCalls.startSession(callToken, callSettings, container);
        console.log("Call session started successfully");

      } catch (error) {
        console.error("Error starting call session:", error);
        callStarted = false;
        setIsCallActive(false);
        clearCall();
      }
    };

    // Small delay to ensure DOM is ready
    const timer = setTimeout(startCallSession, 200);

    return () => {
      clearTimeout(timer);
      // Cleanup when component unmounts or call changes
      if (callStarted) {
        console.log("Cleaning up call session");
        callStarted = false;
        setIsCallActive(false);
      }
    };
  }, [incomingCall, outgoingCall, callState, clearCall]);

  // Reset callStarted when call is cleared
  useEffect(() => {
    if (!incomingCall && !outgoingCall && callState === null) {
      callStarted = false;
      setIsCallActive(false);
    }
  }, [incomingCall, outgoingCall, callState]);

  const activeCall = incomingCall || outgoingCall;
  
  if (!activeCall || callState !== "accepted") return null;

  return (
    <div className="call-screen-overlay">
      <div id="call-container" style={{ height: "100vh", width: "100%" }} />
    </div>
  );
};

export default CallScreen;
