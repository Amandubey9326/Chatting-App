import { CometChat } from "@cometchat/chat-sdk-javascript";
import { useEffect } from "react";

const CallListener = ({ 
  setIncomingCall, 
  setOutgoingCall, 
  setCallState, 
  clearCall 
}) => {
  useEffect(() => {
    const listenerID = "GLOBAL_CALL_LISTENER";

    CometChat.removeCallListener(listenerID);

    CometChat.addCallListener(
      listenerID,
      new CometChat.CallListener({
        onIncomingCallReceived: (call) => {
          console.log("Incoming call received", call);
          console.log("Call details:", {
            sessionId: call.sessionId,
            sender: call.sender?.name,
            receiver: call.receiver?.name || call.receiver?.guid,
            type: call.type,
            receiverType: call.receiverType
          });
          setIncomingCall(call);
          setCallState("incoming");
          
          // Add to call history
          if (window.addCallToHistory) {
            console.log("📞 Global listener - adding incoming call to history");
            window.addCallToHistory(call, CometChat.CALL_STATUS.INITIATED);
          }
        },

        onOutgoingCallAccepted: (call) => {
          console.log("Outgoing call accepted", call);
          setOutgoingCall(call); // Keep the outgoing call reference
          setCallState("accepted");
          
          // Update call history status
          if (window.addCallToHistory) {
            console.log("📞 Global listener - updating call status to accepted");
            window.addCallToHistory(call, CometChat.CALL_STATUS.ONGOING);
          }
        },

        onOutgoingCallRejected: (call) => {
          console.log("Outgoing call rejected", call);
          clearCall();
          
          // Update call history status
          if (window.addCallToHistory) {
            console.log("📞 Global listener - updating call status to rejected");
            window.addCallToHistory(call, CometChat.CALL_STATUS.REJECTED);
          }
        },

        onIncomingCallCancelled: (call) => {
          console.log("Incoming call cancelled", call);
          clearCall();
          
          // Update call history status
          if (window.addCallToHistory) {
            console.log("📞 Global listener - updating call status to cancelled");
            window.addCallToHistory(call, CometChat.CALL_STATUS.CANCELLED);
          }
        },

        onCallEnded: (call) => {
          console.log("Call ended", call);
          clearCall();
          
          // Update call history status
          if (window.addCallToHistory) {
            console.log("📞 Global listener - updating call status to ended");
            window.addCallToHistory(call, CometChat.CALL_STATUS.ENDED);
          }
        },
      })
    );

    return () => CometChat.removeCallListener(listenerID);
  }, [setIncomingCall, setOutgoingCall, setCallState, clearCall]);

  return null;
};

export default CallListener;
