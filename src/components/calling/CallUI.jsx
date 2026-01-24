import { CometChat } from "@cometchat/chat-sdk-javascript";
import { CometChatCalls } from "@cometchat/calls-sdk-javascript";
import { useState, useEffect } from "react";
import "./CallUI.css";

const CallUI = ({ 
  incomingCall, 
  outgoingCall, 
  callState, 
  setCallState, 
  clearCall 
}) => {
  const [callDuration, setCallDuration] = useState(0);

  // Timer for call duration
  useEffect(() => {
    let interval;
    if (callState === "accepted") {
      interval = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    } else {
      setCallDuration(0);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [callState]);

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleAcceptCall = () => {
    console.log("Accepting call:", incomingCall);
    CometChat.acceptCall(incomingCall.sessionId)
      .then((call) => {
        console.log("Call accepted successfully", call);
        setCallState("accepted");
        // Give a small delay to ensure the call screen is ready
        setTimeout(() => {
          console.log("Call acceptance complete, should start call screen");
        }, 100);
      })
      .catch((error) => {
        console.error("Error accepting call:", error);
        clearCall();
      });
  };

  const handleRejectCall = () => {
    CometChat.rejectCall(
      incomingCall.sessionId,
      CometChat.CALL_STATUS.REJECTED
    )
    .then(() => {
      console.log("Call rejected");
      clearCall();
    })
    .catch((error) => {
      console.error("Error rejecting call:", error);
      clearCall();
    });
  };

  const handleEndCall = () => {
    const sessionId = incomingCall?.sessionId || outgoingCall?.sessionId;
    if (sessionId) {
      // End the call using CometChat.endCall
      CometChat.endCall(sessionId)
        .then(() => {
          console.log("Call ended successfully");
          // Clear active call and end session
          CometChat.clearActiveCall();
          try {
            CometChatCalls.endSession();
          } catch (error) {
            console.log("No active session to end:", error);
          }
          clearCall();
        })
        .catch((error) => {
          console.error("Error ending call:", error);
          // Still clear the call UI even if there's an error
          clearCall();
        });
    } else {
      clearCall();
    }
  };

  // Incoming call UI (receiver side) - only show when call is incoming, not when accepted
  if (incomingCall && callState === "incoming") {
    const caller = incomingCall.sender;
    const isVideoCall = incomingCall.type === CometChat.CALL_TYPE.VIDEO;
    const isGroupCall = incomingCall.receiverType === CometChat.RECEIVER_TYPE.GROUP;

    return (
      <div className="call-ui-overlay">
        <div className="incoming-call-container">
          <div className="caller-info">
            <img 
              src={caller.avatar || "https://cdn-icons-png.flaticon.com/512/615/615075.png"} 
              alt={caller.name}
              className="caller-avatar"
            />
            <h2 className="caller-name">{caller.name}</h2>
            <p className="call-type">
              {isGroupCall ? "Group " : ""}{isVideoCall ? "Video Call" : "Voice Call"}
            </p>
            <p className="call-status">
              {isGroupCall ? "Incoming group call..." : "Incoming call..."}
            </p>
            {isGroupCall && incomingCall.receiver && (
              <p className="group-name">in {incomingCall.receiver.name}</p>
            )}
          </div>
          
          <div className="call-actions">
            <button 
              className="accept-btn"
              onClick={handleAcceptCall}
            >
              <span className="btn-icon">📞</span>
              Accept
            </button>
            <button 
              className="reject-btn"
              onClick={handleRejectCall}
            >
              <span className="btn-icon">📵</span>
              Decline
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Outgoing call UI (initiator side)
  if (outgoingCall && (callState === "calling" || callState === "ringing")) {
    const receiver = outgoingCall.receiver;
    const isVideoCall = outgoingCall.type === CometChat.CALL_TYPE.VIDEO;
    const isGroupCall = outgoingCall.receiverType === CometChat.RECEIVER_TYPE.GROUP;

    return (
      <div className="call-ui-overlay">
        <div className="outgoing-call-container">
          <div className="receiver-info">
            <img 
              src={receiver.avatar || receiver.icon || "https://cdn-icons-png.flaticon.com/512/615/615075.png"} 
              alt={receiver.name}
              className="receiver-avatar"
            />
            <h2 className="receiver-name">{receiver.name}</h2>
            <p className="call-type">
              {isGroupCall ? "Group " : ""}{isVideoCall ? "Video Call" : "Voice Call"}
            </p>
            <p className="call-status">
              {callState === "calling" ? "Calling..." : "Ringing..."}
            </p>
            {isGroupCall && (
              <p className="group-members">
                {receiver.membersCount ? `${receiver.membersCount} members` : "Group call"}
              </p>
            )}
          </div>
          
          <div className="call-actions">
            <button 
              className="end-call-btn"
              onClick={handleEndCall}
            >
              <span className="btn-icon">📵</span>
              End Call
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Call in progress UI (minimal overlay) - only show if not using full call screen
  if (callState === "accepted" && !incomingCall && !outgoingCall) {
    return (
      <div className="call-duration-overlay">
        <div className="call-duration-info">
          <span className="duration-text">{formatDuration(callDuration)}</span>
          <button 
            className="end-call-small-btn"
            onClick={handleEndCall}
          >
            End
          </button>
        </div>
      </div>
    );
  }

  return null;
};

export default CallUI;