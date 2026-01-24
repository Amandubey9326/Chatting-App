import React, { useState, useEffect } from "react";
import { useNavigate, Routes, Route, useLocation } from "react-router-dom";
import { CometChat } from "@cometchat/chat-sdk-javascript";
import Group from "../Groups/Group";
import chatting from "../../assets/chatting.png";
import people from "../../assets/people.png";
import phone from "../../assets/phone.png";
import ConversationList from "../ConersationMessage/ConversationMessage";
import CallHistory from "../calling/CallHistory";
import user_page_user from "../../assets/user_page_user.png";
import MessageHeader from "../MessageHeader/Messageheader";
import GroupChat from "../Groups/GroupChat";
import "./Users.css";

function Users({ user, onLogout, globalCallState }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(localStorage.getItem("activeTab") || "chat");
  const [userStatuses, setUserStatuses] = useState({});
  const [createGroupHandler, setCreateGroupHandler] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();

  // Check if we're on a chat route
  const isChatOpen = location.pathname.startsWith('/chat/message/') || location.pathname.startsWith('/chat/group/');


  useEffect(() => {
    localStorage.setItem("activeTab", activeTab);
  }, [activeTab]);

  // Fetch users from CometChat (ensure user is logged in first)
  const fetchUsers = async () => {
    setLoading(true);
    const limit = 50;
    try {
      const me = await CometChat.getLoggedinUser();
      if (!me) {
        console.warn('No logged-in user; redirecting to login');
        setLoading(false);
        navigate('/');
        return;
      }

      const usersRequest = new CometChat.UsersRequestBuilder()
        .setLimit(limit)
        .build();

      const fetchedUsers = await usersRequest.fetchNext();
      setUsers(fetchedUsers || []);
      
      // Set initial user statuses
      const statusMap = {};
      fetchedUsers.forEach(user => {
        statusMap[user.uid] = user.status;
      });
      setUserStatuses(statusMap);
      
      setLoading(false);
    } catch (error) {
      console.error("Failed to fetch users:", error);
      // If SDK returns a not-logged-in error, redirect to login
      if (error && (error.code === 'USER_NOT_LOGED_IN' || error.name === 'User not logged-in')) {
        navigate('/');
        return;
      }
      setLoading(false);
    }
  };

  useEffect(() => {
    // on mount, verify login and fetch users
    let mounted = true;
    (async () => {
      try {
        const me = await CometChat.getLoggedinUser();
        if (!me) {
          navigate('/');
          return;
        }
        if (mounted) await fetchUsers();
      } catch (e) {
        console.warn('Error checking logged-in user', e);
        navigate('/');
      }
    })();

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

    CometChat.addUserListener("users_status_listener", userStatusListener);

    return () => { 
      mounted = false; 
      CometChat.removeUserListener("users_status_listener");
    };
  }, [navigate]);

  const UserList = () => {
    if (loading) {
      return <p className="loading-text">Loading users...</p>;
    }
    if (users.length === 0) {
      return <p>No users found</p>;
    }
    return (
      <div className="users-list">
        {users.map((user) => (
          <div 
            key={user.uid} 
            className="user-item"
            onClick={() => navigate(`/chat/message/${user.uid}`, { state: { user } })}
          >
            <div className="avatar-container">
              <img
                src={user.avatar || "https://www.cometchat.com/assets/images/avatars/1.png"}
                alt=""
                className="user-avatar"
              />
              {userStatuses[user.uid] === CometChat.USER_STATUS.ONLINE && (
                <div className="online-indicator"></div>
              )}
            </div>
            <div className="user-name">
              {user.name}
            </div>
          </div>
        ))}
      </div>
    );
  };




  return (
    <div className="users-page">
      {/* Left Sidebar - 25% */}
      <div className="left-sidebar">
        <div className="sidebar-header">
          <h2>
            {activeTab === "chat" && "Chats"}
            {activeTab === "user" && "Users"}
            {activeTab === "group" && "Groups"}
            {activeTab === "calls" && "Calls"}
          </h2>
          {activeTab === "group" ? (
            <button onClick={() => {
              if (createGroupHandler) {
                createGroupHandler();
              }
            }}>
              + New
            </button>
          ) : (
            <button onClick={onLogout}>Logout</button>
          )}
        </div>

        <div className="main-content">
          {activeTab === "chat" && <ConversationList />}
          {activeTab === "user" && <UserList />}
          {activeTab === "group" && <Group onCreateGroup={setCreateGroupHandler} />}
          {activeTab === "calls" && <CallHistory />}
        </div>

        {/* Footer Navigation */}
        <div className="footer">
          <button
            className={`footer-button ${activeTab === "chat" ? "active" : ""}`}
            onClick={() => setActiveTab("chat")}
          >
            <img src={chatting} alt="Chat" />
            <span>Chat</span>
          </button>

          <button
            className={`footer-button ${activeTab === "calls" ? "active" : ""}`}
            onClick={() => setActiveTab("calls")}
          >
            <img src={phone} alt="Calls" />
            <span>Calls</span>
          </button>

          <button
            className={`footer-button ${activeTab === "user" ? "active" : ""}`}
            onClick={() => setActiveTab("user")}
          >
            <img src={user_page_user} alt="User" />
            <span>User</span>
          </button>

          <button
            className={`footer-button ${activeTab === "group" ? "active" : ""}`}
            onClick={() => setActiveTab("group")}
          >
            <img src={people} alt="Group" />
            <span>Group</span>
          </button>
        </div>
      </div>

      {/* Right Panel - 75% for chat */}
      <div className="right-panel">
        <Routes>
          <Route 
            path="/message/:uid" 
            element={
              <MessageHeader 
                user={user}
                onLogout={onLogout}
                globalCallState={globalCallState}
              />
            } 
          />
          <Route 
            path="/group/:guid" 
            element={
              <GroupChat 
                user={user}
                onLogout={onLogout}
                globalCallState={globalCallState}
              />
            } 
          />
          <Route 
            path="*" 
            element={
              <div className="empty-chat">
                <div className="empty-chat-icon">💬</div>
                <div>Select a conversation to start chatting</div>
              </div>
            } 
          />
        </Routes>
      </div>
    </div>
  );
}

export default Users;
