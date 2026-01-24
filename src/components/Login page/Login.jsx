import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { CometChat } from "@cometchat/chat-sdk-javascript";
import "./login.css";

 let appID = "26926520bebe809b";
  let region = "in";
const authKey = "6dc38a95116efe77fbfe6e0148809c10bf0353cc";


const LoginPage = ({ onLogin }) => {
  const [uid, setUid] = useState("");
  const navigate = useNavigate();
  const listenerID = "loginListener";

  // Initialize CometChat
  // const [isInitialized, setIsInitialized] = useState(false);
  // useEffect(() => {
  //   const appSetting = new CometChat.AppSettingsBuilder()
  //     .subscribePresenceForAllUsers()
  //     .setRegion(region)
  //     .autoEstablishSocketConnection(true)
  //     .build();

  //   CometChat.init(appID, appSetting)
  //     .then(() => {
  //       console.log("CometChat initialized");
  //       setIsInitialized(true);
  //     })
  //     .catch((error) => console.error("Initialization failed:", error));
  // }, []);

  // Add login listener
  // useEffect(() => {
  //   CometChat.addLoginListener(listenerID, new CometChat.LoginListener({
  //     loginSuccess: (user) => console.log("LoginListener :: loginSuccess", user),
  //     loginFailure: (error) => console.log("LoginListener :: loginFailure", error),
  //     logoutSuccess: () => console.log("LoginListener :: logoutSuccess"),
  //     logoutFailure: (error) => console.log("LoginListener :: logoutFailure", error),
  //   }));

  //   return () => {
  //     CometChat.removeLoginListener(listenerID);
  //   };
  // }, []);

  // Handle login
  const handleLogin = () => {
    // if(!isInitialized) {
    //   alert("CometChat is not initialized yet. Please wait.");
    //   return;
    // }
    if (!uid.trim()) {
      alert("Please enter UID");
      return;
    }

    CometChat.login(uid, authKey)
      .then((user) => {
        console.log("Login success:", user);
        if (onLogin) onLogin(user); // Pass the user object to the callback
        navigate("/chat");
        setUid("");
      })
      .catch((error) => {
        console.error("Login failed:", error);
        alert("Login failed. Check UID.");
      });
  };

  return (
    <div className="login-page">
      <div className="login-container">
        <h2>Login to Chatting App</h2>
        <input
          type="text"
          value={uid}
          onChange={(e) => setUid(e.target.value)}
          placeholder="Enter your UID"
          onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
        />
        <button 
          onClick={handleLogin}
          className="login-button" 
          disabled={!uid.trim()}
        >
          Login
        </button>
      </div>
    </div>
  );
};

export default LoginPage;
