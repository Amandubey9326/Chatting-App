import React, { useState, useEffect } from "react";
import { CometChat } from "@cometchat/chat-sdk-javascript";
import { useNavigate } from "react-router-dom";
import "./ConversationMessage.css";
import { TrashIcon } from "lucide-react";

const ConversationList = () => {
  const [conversations, setConversations] = useState([]);
  const [userStatuses, setUserStatuses] = useState({});
  const navigate = useNavigate();

  const fetchConversations = () => {
    const limit = 50;
    const conversationsRequest = new CometChat.ConversationsRequestBuilder()
      .setLimit(limit)
      .build();

    conversationsRequest.fetchNext().then(
      (conversationList) => {
        setConversations(conversationList);
        // Fetch online status for all users in conversations
        fetchUserStatuses(conversationList);
      },
      (error) => console.log("Error fetching conversations:", error)
    );
  };

  const fetchUserStatuses = async (conversationList) => {
    const userIds = conversationList
      .filter(conv => conv.getConversationType() === "user")
      .map(conv => conv.getConversationWith().uid);

    if (userIds.length === 0) return;

    try {
      const usersRequest = new CometChat.UsersRequestBuilder()
        .setUIDs(userIds)
        .build();

      const users = await usersRequest.fetchNext();
      const statusMap = {};
      
      users.forEach(user => {
        statusMap[user.uid] = user.status;
      });

      setUserStatuses(statusMap);
    } catch (error) {
      // console.log("Error fetching user statuses:", error);
    }
  };

  useEffect(() => {
    fetchConversations();

    const listenerID = "conversation_listener";
    CometChat.addMessageListener(
      listenerID,
      new CometChat.MessageListener({
        onTextMessageReceived: fetchConversations,
        onTextMessageSent: fetchConversations,
      })
    );

    // Add user status listener
    const userStatusListener = new CometChat.UserListener({
      onUserOnline: (onlineUser) => {
        setUserStatuses(prev => ({
          ...prev,
          [onlineUser.uid]: CometChat.USER_STATUS.ONLINE
        }));
      },
      onUserOffline: (offlineUser) => {
        setUserStatuses(prev => ({
          ...prev,
          [offlineUser.uid]: CometChat.USER_STATUS.OFFLINE
        }));
      }
    });

    CometChat.addUserListener("user_status_listener", userStatusListener);

    return () => {
      CometChat.removeMessageListener(listenerID);
      CometChat.removeUserListener("user_status_listener");
    };
  }, []);

  // -------------------------
  // CLICK HANDLER
  // -------------------------
  const handleConversationClick = async (conv) => {
    const userOrGroup = conv.getConversationWith();
    const isGroup = conv.getConversationType() === "group";

    if (!isGroup) {
      navigate(`/message/${userOrGroup.uid}`, { state: { user: userOrGroup } });
      return;
    }

    const group = userOrGroup;

    try {
      const loggedUser = await CometChat.getLoggedinUser();

      const memberRequest = new CometChat.GroupMembersRequestBuilder(group.guid)
        .setLimit(100)
        .build();

      const members = await memberRequest.fetchNext();
      const isMember = members.some((m) => m.uid === loggedUser.uid);

      if (!isMember) {
        if (group.type === CometChat.GROUP_TYPE.PUBLIC) {
          await CometChat.joinGroup(group.guid, CometChat.GROUP_TYPE.PUBLIC);
        } else if (group.type === CometChat.GROUP_TYPE.PROTECTED) {
          const password = prompt("Enter group password");
          if (!password) return;
          await CometChat.joinGroup(group.guid, CometChat.GROUP_TYPE.PROTECTED, password);
        } else {
          alert("This is a private group. Admin must add you.");
          return;
        }
      }

      navigate(`/group/${group.guid}`, { state: { group } });

    } catch (err) {
      console.error("Group join failed:", err);
      alert(err?.message || "Unable to join group");
    }
  };

  // -------------------------
  // DELETE CONVERSATION
  // -------------------------
  const handleDeleteConversation = async (e, conv) => {
    e.stopPropagation(); // Prevent opening chat

    const isGroup = conv.getConversationType() === "group";
    const withObj = conv.getConversationWith();

    if (isGroup) {
      try {
        await CometChat.deleteGroup(withObj.guid);
        setConversations(prev => prev.filter(c => c.getConversationId() !== conv.getConversationId()));
      } catch (err) {
        alert("Only group admin can delete the group");
        console.log(err);
      }
    } else {
      // 1-1 conversation → remove from UI only
      setConversations(prev => prev.filter(c => c.getConversationId() !== conv.getConversationId()));
    }
  };

  return (
    <div className="conversation_list">
      {conversations.map((conv) => {
        const user = conv.getConversationWith();
        const isGroup = conv.getConversationType() === "group";
        const lastMessage = conv.getLastMessage();

        return (
          <div
            key={conv.getConversationId()}
            className="conversation-item"
            onClick={() => handleConversationClick(conv)}
          >
            <div className="avatar-container">
              <img
                src={
                  user.avatar ||
                  (isGroup
                    ? "https://cdn-icons-png.flaticon.com/512/615/615075.png"
                    : "https://cdn-icons-png.flaticon.com/512/149/149071.png")
                }
                alt=""
                className="conversation-avatar"
              />
              {!isGroup && userStatuses[user.uid] === CometChat.USER_STATUS.ONLINE && (
                <div className="online-indicator"></div>
              )}
            </div>

            <div className="conversation-info">
              <div className="conversation-name">{user.name}</div>
              <div className="conversation-last">
                {lastMessage?.text
                  ? lastMessage.text.length > 20
                    ? lastMessage.text.substring(0, 20) + "..."
                    : lastMessage.text
                  : "Tap to start conversation"}
              </div>
            </div>

            {/* DELETE ICON */}
            <span
              className="conversation-delete"
              onClick={(e) => handleDeleteConversation(e, conv)}
            >
              <div><TrashIcon/></div>
            </span>
          </div>
        );
      })}
    </div>
  );
};

export default ConversationList;
