import { createContext, useContext, useState } from "react";
import { CometChat } from "@cometchat/chat-sdk-javascript";

const BlockContext = createContext();
export const useBlock = () => useContext(BlockContext);

export const BlockProvider = ({ children }) => {
  const [blockedUsers, setBlockedUsers] = useState({}); 
  // Example: { uid1: true, uid2: false }

  const blockUser = (uid) => setBlockedUsers(prev => ({ ...prev, [uid]: true }));
  const unblockUser = (uid) => setBlockedUsers(prev => ({ ...prev, [uid]: false }));
  const isBlocked = (uid) => !!blockedUsers[uid];

  // Optional: load blocked users from CometChat on mount
  const fetchBlockedUsers = async () => {
    try {
      const result = await CometChat.getBlockedUsers();
      const blockedObj = {};
      result.forEach(user => { blockedObj[user.uid] = true; });
      setBlockedUsers(blockedObj);
    } catch (err) {
      console.log("Fetch blocked users failed", err);
    }
  };

  return (
    <BlockContext.Provider value={{ blockedUsers, blockUser, unblockUser, isBlocked, fetchBlockedUsers }}>
      {children}
    </BlockContext.Provider>
  );
};
