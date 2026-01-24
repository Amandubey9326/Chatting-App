import { useState, useEffect } from "react";
import { CometChat } from "@cometchat/chat-sdk-javascript";
import { useNavigate } from "react-router-dom";
import "./CallHistory.css";

const CallHistory = () => {
  const [callHistory, setCallHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // Helper functions
  const getCallTypeIcon = (type) => {
    return type === CometChat.CALL_TYPE.VIDEO ? "📹" : "📞";
  };

  const getAvatarUrl = (call) => {
    const otherParty = call.otherParty;
    
    if (!otherParty) {
      return "https://cdn-icons-png.flaticon.com/512/615/615075.png";
    }
    
    // For groups, use icon property, for users use avatar property
    if (call.receiverType === CometChat.RECEIVER_TYPE.GROUP) {
      return otherParty.icon || otherParty.avatar || "https://cdn-icons-png.flaticon.com/512/615/615075.png";
    } else {
      return otherParty.avatar || "https://cdn-icons-png.flaticon.com/512/615/615075.png";
    }
  };

  const getDisplayName = (call) => {
    const otherParty = call.otherParty;
    
    if (!otherParty) {
      return "Unknown User";
    }
    
    // For groups, show group name
    if (call.receiverType === CometChat.RECEIVER_TYPE.GROUP) {
      return otherParty.name || otherParty.guid || "Unknown Group";
    } else {
      // For users, show user name
      return otherParty.name || otherParty.uid || "Unknown User";
    }
  };

  const getCallDataStatus = (call) => {
    const isAnswered = call.status === CometChat.CALL_STATUS.ENDED && call.duration > 0;
    const isOngoing = call.status === CometChat.CALL_STATUS.ONGOING;
    
    if (isAnswered || isOngoing) {
      return call.isIncoming ? "answered" : "outgoing";
    } else if (call.status === CometChat.CALL_STATUS.REJECTED) {
      return call.isIncoming ? "missed" : "declined";
    } else if (call.status === CometChat.CALL_STATUS.CANCELLED) {
      return call.isIncoming ? "missed" : "cancelled";
    } else if (call.status === CometChat.CALL_STATUS.INITIATED) {
      return call.isIncoming ? "missed" : "cancelled";
    } else {
      return call.isIncoming ? "missed" : "cancelled";
    }
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp * 1000);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
    const callDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

    const timeString = date.toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true 
    });

    if (callDate.getTime() === today.getTime()) {
      return timeString;
    } else if (callDate.getTime() === yesterday.getTime()) {
      return `Yesterday ${timeString}`;
    } else {
      return `${date.toLocaleDateString()} ${timeString}`;
    }
  };

  // Function to clear call history
  const clearCallHistory = () => {
    localStorage.removeItem('chatapp_call_history');
    setCallHistory([]);
    console.log("Call history cleared");
  };

  // Function to add call to history
  const addCallToHistory = async (call, status = null) => {
    try {
      const loggedInUser = await CometChat.getLoggedinUser();
      if (!loggedInUser) return;

      // Determine the other party (who we're calling or who's calling us)
      let otherParty;
      let isIncoming;

      if (call.receiverType === CometChat.RECEIVER_TYPE.GROUP) {
        // For group calls
        otherParty = call.receiver; // The group
        isIncoming = call.initiator?.uid !== loggedInUser.uid;
      } else {
        // For one-to-one calls
        if (call.initiator?.uid === loggedInUser.uid) {
          // We initiated the call
          otherParty = call.receiver;
          isIncoming = false;
        } else {
          // Someone called us
          otherParty = call.initiator || call.sender;
          isIncoming = true;
        }
      }

      const callHistoryItem = {
        id: call.sessionId || Date.now().toString(),
        sessionId: call.sessionId,
        initiator: call.initiator || call.sender,
        receiver: call.receiver,
        receiverType: call.receiverType,
        type: call.type,
        status: status || call.status || CometChat.CALL_STATUS.INITIATED,
        initiatedAt: Math.floor(Date.now() / 1000),
        joinedAt: 0,
        endedAt: 0,
        duration: 0,
        isIncoming: isIncoming,
        otherParty: otherParty
      };

      console.log("📞 Adding call to history:", {
        callHistoryItem,
        loggedInUser: loggedInUser.uid,
        originalCall: call
      });

      // Get existing history
      const storedHistory = localStorage.getItem('chatapp_call_history');
      let history = [];
      
      if (storedHistory) {
        try {
          history = JSON.parse(storedHistory);
        } catch (e) {
          history = [];
        }
      }

      // Check if call already exists (to avoid duplicates)
      const existingIndex = history.findIndex(item => item.sessionId === call.sessionId);
      
      if (existingIndex >= 0) {
        // Update existing call
        history[existingIndex] = { ...history[existingIndex], ...callHistoryItem };
        console.log("📞 Updated existing call in history");
      } else {
        // Add new call to beginning of array
        history.unshift(callHistoryItem);
        console.log("📞 Added new call to history");
      }

      // Keep only last 100 calls
      history = history.slice(0, 100);

      // Save to localStorage
      localStorage.setItem('chatapp_call_history', JSON.stringify(history));
      
      // Update state
      setCallHistory(history);
      
      console.log("📞 Call history updated, total calls:", history.length);
    } catch (error) {
      console.error("Error adding call to history:", error);
    }
  };

  // Make addCallToHistory available globally
  useEffect(() => {
    window.addCallToHistory = addCallToHistory;
    return () => {
      delete window.addCallToHistory;
    };
  }, []);

  const fetchCallHistory = async () => {
    setLoading(true);
    try {
      // Ensure user is logged in
      const loggedInUser = await CometChat.getLoggedinUser();
      if (!loggedInUser) {
        console.warn("user not login");
        setCallHistory([]);
        setLoading(false);
        return;
      }

      // Try to load existing call history from localStorage
      const storedHistory = localStorage.getItem('chatapp_call_history');
      let existingHistory = [];
      
      if (storedHistory) {
        try {
          existingHistory = JSON.parse(storedHistory);
          console.log("Loaded call history from storage:", existingHistory);
        } catch (parseError) {
          console.log("Could not parse stored call history:", parseError);
          existingHistory = [];
        }
      }

      // Show the stored history (real call data)
      setCallHistory(existingHistory);
      
    } catch (error) {
      console.error("Error fetching call history:", error);
      setCallHistory([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Clear any existing sample data on first load
    const storedHistory = localStorage.getItem('chatapp_call_history');
    if (storedHistory) {
      try {
        const parsed = JSON.parse(storedHistory);
        // Check if it contains sample data (has specific sample user IDs)
        const hasSampleData = parsed.some(call => 
          call.otherParty?.uid === 'john_paul' || 
          call.otherParty?.uid === 'george_alan'
        );
        
        if (hasSampleData) {
          console.log("Clearing sample data...");
          localStorage.removeItem('chatapp_call_history');
        }
      } catch (e) {
        // If parsing fails, clear the storage
        localStorage.removeItem('chatapp_call_history');
      }
    }

    fetchCallHistory();

    // Add call listener to update history in real-time
    const callListenerID = "CALL_HISTORY_LISTENER_UNIQUE";
    
    console.log("Setting up call history listener...");
    
    CometChat.addCallListener(
      callListenerID,
      new CometChat.CallListener({
        onIncomingCallReceived: (call) => {
          console.log("📞 Call history - incoming call received", call);
          addCallToHistory(call, CometChat.CALL_STATUS.INITIATED);
        },
        onOutgoingCallAccepted: (call) => {
          console.log("📞 Call history - outgoing call accepted", call);
          addCallToHistory(call, CometChat.CALL_STATUS.ONGOING);
        },
        onOutgoingCallRejected: (call) => {
          console.log("📞 Call history - outgoing call rejected", call);
          addCallToHistory(call, CometChat.CALL_STATUS.REJECTED);
        },
        onIncomingCallCancelled: (call) => {
          console.log("📞 Call history - incoming call cancelled", call);
          addCallToHistory(call, CometChat.CALL_STATUS.CANCELLED);
        },
        onCallEnded: (call) => {
          console.log("📞 Call history - call ended", call);
          addCallToHistory(call, CometChat.CALL_STATUS.ENDED);
        },
        // Additional listeners for better coverage
        onCallInitiated: (call) => {
          console.log("📞 Call history - call initiated", call);
          addCallToHistory(call, CometChat.CALL_STATUS.INITIATED);
        },
        onCallRejected: (call) => {
          console.log("📞 Call history - call rejected", call);
          addCallToHistory(call, CometChat.CALL_STATUS.REJECTED);
        }
      })
    );

    return () => {
      console.log("Removing call history listener...");
      CometChat.removeCallListener(callListenerID);
    };
  }, []);

  const handleCallItemClick = (call) => {
    // Navigate to chat with the other party
    if (call.receiverType === CometChat.RECEIVER_TYPE.GROUP) {
      navigate(`/chat/group/${call.otherParty.guid}`, { state: { group: call.otherParty } });
    } else {
      navigate(`/chat/message/${call.otherParty.uid}`, { state: { user: call.otherParty } });
    }
  };

  const initiateCall = (call, callType) => {
    // Initiate a new call to the same party
    const receiverId = call.receiverType === CometChat.RECEIVER_TYPE.GROUP 
      ? call.otherParty.guid 
      : call.otherParty.uid;
    
    const newCall = new CometChat.Call(
      receiverId,
      callType,
      call.receiverType
    );

    CometChat.initiateCall(newCall)
      .then((outgoingCall) => {
        console.log("Call initiated from history", outgoingCall);
        // Navigate to the chat screen where the call UI will be handled
        if (call.receiverType === CometChat.RECEIVER_TYPE.GROUP) {
          navigate(`/chat/group/${call.otherParty.guid}`, { state: { group: call.otherParty } });
        } else {
          navigate(`/chat/message/${call.otherParty.uid}`, { state: { user: call.otherParty } });
        }
      })
      .catch((error) => {
        console.error("Error initiating call from history:", error);
      });
  };

  if (loading) {
    return (
      <div className="call-history-container">
        <div className="loading-text">Loading call history...</div>
      </div>
    );
  }

  if (callHistory.length === 0) {
    return (
      <div className="call-history-container">
        <div className="no-calls-container">
          <div className="no-calls-icon">📞</div>
          <div className="no-calls-text">No recent calls</div>          
        </div>
      </div>
    );
  }

  return (
    <div className="call-history-container">
      <div className="call-history-list">
        {callHistory.map((call) => (
          <div 
            key={call.id} 
            className="call-history-item"
            onClick={() => handleCallItemClick(call)}
          >
            <div className="call-avatar-container">
              <img
                src={getAvatarUrl(call)}
                alt={getDisplayName(call)}
                className="call-avatar"
                onError={(e) => {
                  e.target.src = "https://cdn-icons-png.flaticon.com/512/615/615075.png";
                }}
              />
            </div>

            <div className="call-info">
              <div className="call-name">{getDisplayName(call)}</div>
              <div className="call-details">
                <span className={`call-direction-icon ${call.isIncoming ? 'incoming' : 'outgoing'} ${getCallDataStatus(call)}`}>
                  {call.isIncoming ? '↙' : '↗'}
                </span>
                <span className="call-time-text">
                  {formatTime(call.initiatedAt)}
                </span>
              </div>
            </div>

            <div className="call-action">
              <button
                className="call-type-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  initiateCall(call, call.type);
                }}
                title={call.type === CometChat.CALL_TYPE.VIDEO ? "Video Call" : "Audio Call"}
              >
                {call.type === CometChat.CALL_TYPE.VIDEO ? "" :"" }
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default CallHistory;