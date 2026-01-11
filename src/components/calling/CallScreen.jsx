import { CometChat } from "@cometchat/chat-sdk-javascript";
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
    const startCallSession = () => {
      const container = document.getElementById("call-container");
      if (!container) {
        console.error("Call container not found!");
        return;
      }

      console.log("Starting call session:", activeCall);
      callStarted = true;
      setIsCallActive(true);

      const callSettings = new CometChat.CallSettingsBuilder()
        .setSessionID(activeCall.sessionId)
        .enableDefaultLayout(true)
        .build();

      CometChat.startCall(
        callSettings,
        container,
        {
          onCallEnded: () => {
            console.log("Call ended in CallScreen");
            callStarted = false;
            setIsCallActive(false);
            clearCall();
          },
          onError: (error) => {
            console.error("Call error in CallScreen:", error);
            callStarted = false;
            setIsCallActive(false);
            clearCall();
          }
        }
      );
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
