import { useLocation, useNavigate, useParams } from "react-router-dom";
import { CometChat } from "@cometchat/chat-sdk-javascript";
import phone from "../../assets/phone.png";
import info from "../../assets/info.png";
import video from "../../assets/video.png";
import back from "../../assets/back.png";
import MessageComposer from "../MessageComposer/MessageComposer";
import MessageList from "../MessageList/MessageList";
import ThreadPanel from "../ThreadPanel/ThreadPanel";
import "../MessageHeader/Messageheader.css";
import { useState, useEffect } from "react";
import ProfilePanel from "../ProfilePanel/ProfilePanel";
import { useBlock } from "../../Context/BlockContext";
import { useMessages } from "../../Context/usemessagecontext.jsx";
import CallListener from "../calling/CallListener.jsx";
import CallScreen from "../calling/CallScreen.jsx";
import CallUI from "../calling/CallUI.jsx";

function MessageHeader({ selecteduser, globalCallState }) {
  // Use global call state if provided, otherwise fall back to local state
  const [localIncomingCall, setLocalIncomingCall] = useState(null);
  const [localOutgoingCall, setLocalOutgoingCall] = useState(null);
  const [localCallState, setLocalCallState] = useState(null);
  
  const incomingCall = globalCallState?.incomingCall || localIncomingCall;
  const outgoingCall = globalCallState?.outgoingCall || localOutgoingCall;
  const callState = globalCallState?.callState || localCallState;
  const setIncomingCall = globalCallState?.setIncomingCall || setLocalIncomingCall;
  const setOutgoingCall = globalCallState?.setOutgoingCall || setLocalOutgoingCall;
  const setCallState = globalCallState?.setCallState || setLocalCallState;
  
  const { state } = useLocation();
  const { uid } = useParams();
  const navigate = useNavigate();

  const [typingUser, setTypingUser] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  const [leftGroup, setLeftGroup] = useState(false);
  const [isMember, setIsMember] = useState(false);
  const [conversation, setConversation] = useState(state?.conversation || state?.user || state?.group);
  const [loading, setLoading] = useState(!conversation);

  // Recalculate isGroup whenever conversation changes
  const isGroup = conversation?.type === "group" || conversation?.guid !== undefined;

  const { isBlocked } = useBlock();
  const blocked =
    !isGroup && conversation?.uid ? isBlocked(conversation.uid) : false;

  // Fetch conversation data if not available (on refresh)
  useEffect(() => {
    const fetchConversationData = async () => {
      if (conversation) {
        setLoading(false);
        return;
      }

      if (!uid) return;

      try {
        setLoading(true);
        // Try to fetch user data
        const user = await CometChat.getUser(uid);
        setConversation(user);
        setLoading(false);
      } catch (error) {
        console.error("Error fetching conversation data:", error);
        setLoading(false);
        // Optionally navigate back to chat list
        // navigate('/chat');
      }
    };

    fetchConversationData();
  }, [uid, conversation]);

  // Clear call function
  const clearCall = () => {
    if (globalCallState?.clearCall) {
      globalCallState.clearCall();
    } else {
      setLocalIncomingCall(null);
      setLocalOutgoingCall(null);
      setLocalCallState(null);
    }
  };

  /* ==============================
     CHECK GROUP MEMBERSHIP
  ============================== */
  useEffect(() => {
    if (!isGroup || !conversation?.guid) return;

    const fetchMembers = async () => {
      try {
        const loggedUser = await CometChat.getLoggedinUser();
        const request = new CometChat.GroupMembersRequestBuilder(
          conversation.guid
        )
          .setLimit(100)
          .build();

        const members = await request.fetchNext();
        const exists = members.some((m) => m.uid === loggedUser.uid);
        setIsMember(exists);
        setLeftGroup(!exists);
        
        // Update conversation member count
        setConversation(prev => ({
          ...prev,
          membersCount: members.length
        }));
      } catch (error) {
        console.error("Error fetching group members:", error);
        setIsMember(false);
        setLeftGroup(true);
      }
    };

    fetchMembers();

    // Add GroupListener for real-time updates
    const listenerID = "GROUP_LISTENER_" + conversation.guid;
    
    CometChat.addGroupListener(
      listenerID,
      new CometChat.GroupListener({
        onMemberAddedToGroup: (message, userAdded, userAddedBy, userAddedIn) => {
          console.log("Member added to group:", userAdded);
          // Update member count
          if (userAddedIn.guid === conversation.guid) {
            setConversation(prev => ({
              ...prev,
              membersCount: (prev?.membersCount || 0) + 1
            }));
          }
        },
        onMemberJoinedGroup: (message, joinedUser, joinedGroup) => {
          console.log("Member joined group:", joinedUser);
          // Update member count
          if (joinedGroup.guid === conversation.guid) {
            setConversation(prev => ({
              ...prev,
              membersCount: (prev?.membersCount || 0) + 1
            }));
          }
        },
        onMemberLeftGroup: (message, leftUser, leftGroup) => {
          console.log("Member left group:", leftUser);
          // Update member count
          if (leftGroup.guid === conversation.guid) {
            setConversation(prev => ({
              ...prev,
              membersCount: Math.max((prev?.membersCount || 1) - 1, 0)
            }));
          }
        },
        onMemberKickedFromGroup: (message, kickedUser, kickedBy, kickedFrom) => {
          console.log("Member kicked from group:", kickedUser);
          // Update member count
          if (kickedFrom.guid === conversation.guid) {
            setConversation(prev => ({
              ...prev,
              membersCount: Math.max((prev?.membersCount || 1) - 1, 0)
            }));
          }
        },
        onMemberBannedFromGroup: (message, bannedUser, bannedBy, bannedFrom) => {
          console.log("Member banned from group:", bannedUser);
          // Update member count
          if (bannedFrom.guid === conversation.guid) {
            setConversation(prev => ({
              ...prev,
              membersCount: Math.max((prev?.membersCount || 1) - 1, 0)
            }));
          }
        },
        onMemberUnbannedFromGroup: (message, unbannedUser, unbannedBy, unbannedFrom) => {
          console.log("Member unbanned from group:", unbannedUser);
          // Member unbanned doesn't automatically add them back
        }
      })
    );

    return () => {
      CometChat.removeGroupListener(listenerID);
    };
  }, [conversation?.guid, isGroup]);

  /* ==============================
     INFO BUTTON CLICK HANDLER
  ============================== */
  const handleInfoClick = async () => {
    if (!isGroup) {
      setShowProfile(true);
      return;
    }
    if (isMember) {
      setShowProfile(true);
      return;
    }
    try {
      if (conversation.type === CometChat.GROUP_TYPE.PUBLIC) {
        console.log("user joined the group")
      } else if (conversation.type === CometChat.GROUP_TYPE.PROTECTED) {
        const password = prompt("Enter group password");
        if (!password) return;
      } else {
        alert("You cannot join this group. Only admin can add you.");
        return;
      }

      // ✅ Joined successfully
      setIsMember(true);
      setLeftGroup(false);
      setShowProfile(true);
    } catch (err) {
      console.log("Join failed", err);
      alert(err?.message || "Unable to join group");
    }
  };

  /* ==============================
     TYPING LISTENER
  ============================== */
  useEffect(() => {
    if (!conversation) return;

    const listenerID =
      "TYPING_LISTENER_" + (conversation.uid || conversation.guid);

    CometChat.addMessageListener(
      listenerID,
      new CometChat.MessageListener({
        onTypingStarted: (typingIndicator) => {
          const sender = typingIndicator.getSender();
          if (sender.uid === CometChat.getLoggedinUser()?.uid) return;

          if (!isGroup && sender.uid === conversation.uid)
            setTypingUser(sender);
          if (isGroup && typingIndicator.getReceiverId() === conversation.guid)
            setTypingUser(sender);
        },
        onTypingEnded: () => setTypingUser(null),
      })
    );

    return () => CometChat.removeMessageListener(listenerID);
  }, [conversation, isGroup]);

  /* ==============================
     SUBTITLE
  ============================== */
  const getSubtitleView = () => {
    if (blocked || leftGroup) return null;
    if (typingUser) return "Typing...";
    if (isGroup) return `${conversation?.membersCount || 0} members`;
    return conversation?.status === "online" ? "Online" : "Offline";
  };

  const { threadParent, closeThread } = useMessages();

  const startAudioCall = () => {
    const receiverId = isGroup ? conversation.guid : conversation.uid;
    const receiverType = isGroup
      ? CometChat.RECEIVER_TYPE.GROUP
      : CometChat.RECEIVER_TYPE.USER;

    const call = new CometChat.Call(
      receiverId,
      CometChat.CALL_TYPE.AUDIO,
      receiverType
    );

    CometChat.initiateCall(call)
      .then((outgoingCall) => {
        console.log("Audio call initiated", outgoingCall);
        setOutgoingCall(outgoingCall);
        setCallState("calling");
        
        // Manually add to call history
        if (window.addCallToHistory) {
          console.log("📞 Adding outgoing audio call to history");
          window.addCallToHistory(outgoingCall, CometChat.CALL_STATUS.INITIATED);
        }
      })
      .catch((error) => {
        console.error("Error initiating audio call:", error);
      });
  };

  const startVideoCall = () => {
    const receiverId = isGroup ? conversation.guid : conversation.uid;
    const receiverType = isGroup
      ? CometChat.RECEIVER_TYPE.GROUP
      : CometChat.RECEIVER_TYPE.USER;

    const call = new CometChat.Call(
      receiverId,
      CometChat.CALL_TYPE.VIDEO,
      receiverType
    );

    CometChat.initiateCall(call)
      .then((outgoingCall) => {
        console.log("Video call initiated", outgoingCall);
        setOutgoingCall(outgoingCall);
        setCallState("calling");
        
        // Manually add to call history
        if (window.addCallToHistory) {
          console.log("📞 Adding outgoing video call to history");
          window.addCallToHistory(outgoingCall, CometChat.CALL_STATUS.INITIATED);
        }
      })
      .catch((error) => {
        console.error("Error initiating video call:", error);
      });
  };

  return (
    <div className="chat-wrapper">
      {loading ? (
        <div className="chat-container">
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            height: '100vh',
            fontSize: '18px',
            color: '#667eea'
          }}>
            Loading conversation...
          </div>
        </div>
      ) : !conversation ? (
        <div className="chat-container">
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            height: '100vh',
            fontSize: '18px',
            color: '#e53935'
          }}>
            Conversation not found
          </div>
        </div>
      ) : (
        <>
          {/* Only add CallListener if no global call state is provided */}
          {!globalCallState && (
            <CallListener 
              setIncomingCall={setIncomingCall}
          setOutgoingCall={setOutgoingCall}
          setCallState={setCallState}
          clearCall={clearCall}
        />
      )}

      <div className={`chat-container ${showProfile ? "shrink" : ""} ${threadParent ? 'thread-open' : ''}`}>
        {/* HEADER */}
        <div className="message-header">
          <img src={back} className="back-icon" onClick={() => navigate('/chat')} />

          <img
            src={
              conversation?.avatar ||
              conversation?.icon ||
              "https://cdn-icons-png.flaticon.com/512/615/615075.png"
            }
            className="avatar-image"
            alt=""
          />

          <div className="header-info">
            <div className="header-title">
              {conversation?.name || conversation?.username}
            </div>
            {!blocked && !leftGroup && (
              <div className="user-status">{getSubtitleView()}</div>
            )}
          </div>

          <div className="call-icons">
            {!blocked && (
              <>
                <img
                  src={phone}
                  alt="Audio Call"
                  onClick={startAudioCall}
                />
                <img
                  src={video}
                  alt="Video Call"
                  onClick={startVideoCall}
                />
              </>
            )}

            <img src={info} alt="Info" onClick={handleInfoClick} />
          </div>
        </div>

        {/* MESSAGE LIST */}
        <MessageList 
          conversation={conversation} 
          isGroup={isGroup} 
        />

        {/* COMPOSER AREA */}
        {!isGroup ? (
          blocked ? (
            <div className="blocked-message">
              User is blocked. Click profile to unblock.
            </div>
          ) : (
            <MessageComposer receiver={conversation} isGroup={false} />
          )
        ) : leftGroup ? (
          <div className="blocked-message">
            You are no longer a group member, click info to join .
          </div>
        ) : (
          <MessageComposer receiver={conversation} isGroup />
        )}
      </div>

      {/* PROFILE PANEL */}
      {showProfile && (
        <ProfilePanel
          conversation={conversation}
          isGroup={isGroup}
          setLeftGroup={setLeftGroup}
          onClose={() => setShowProfile(false)}
        />
      )}

      {/* THREAD PANEL */}
      {threadParent && (
        <ThreadPanel
          parent={threadParent}
          onClose={closeThread}
          receiver={conversation}
          isGroup={isGroup}
        />
      )}

      {/* CALL UI - Only show if no global call state is provided */}
      {!globalCallState && (
        <CallUI
          incomingCall={incomingCall}
          outgoingCall={outgoingCall}
          callState={callState}
          setCallState={setCallState}
          clearCall={clearCall}
        />
      )}

      {/* CALL SCREEN - Only show if no global call state is provided */}
      {!globalCallState && (
        <CallScreen
          incomingCall={incomingCall}
          outgoingCall={outgoingCall}
          clearCall={clearCall}
          callState={callState}
        />
      )}
        </>
      )}
    </div>
  );
}

export default MessageHeader;
