import { createContext, useContext, useState } from "react";
import { CometChat } from "@cometchat/chat-sdk-javascript";

const MessageContext = createContext();
export const useMessages = () => useContext(MessageContext);

export const MessageProvider = ({ children }) => {

  // Store messages for multiple chats with caching
  const [messageCache, setMessageCache] = useState({}); // { "user_uid123": [...], "group_guid456": [...] }
  const [messages, setMessages] = useState([]);
  const [activeChat, setActiveChat] = useState(null); // { id, type }

  // Thread state
  const [threadParent, setThreadParent] = useState(null);

  // ============================
  // FETCH MESSAGES WITH CACHING
  // ============================
  const fetchMessages = async (id, type, forceRefresh = false) => {
    const cacheKey = `${type}_${id}`;
    
    // Set active chat immediately
    setActiveChat({ id, type });

    // If we have cached messages and not forcing refresh, use them
    if (!forceRefresh && messageCache[cacheKey]) {
      setMessages(messageCache[cacheKey]);
      return;
    }

    let request;

    if (type === "user") {
      request = new CometChat.MessagesRequestBuilder()
        .setUID(id)
        .setLimit(50)
        .build();
    } else {
      request = new CometChat.MessagesRequestBuilder()
        .setGUID(id)
        .setLimit(50)
        .build();
    }

    const msgs = await request.fetchPrevious();

    // Update both cache and current messages
    setMessageCache(prev => ({
      ...prev,
      [cacheKey]: msgs
    }));
    setMessages(msgs);

    // mark as read for fetched messages (so sender gets read receipts)
    markMessagesAsRead(msgs);
  };

  // try to mark messages as read for the currently logged in user
  const markMessagesAsRead = async (msgs = []) => {
    if (!msgs || !msgs.length) return;
    try {
      const user = await CometChat.getLoggedinUser();
      msgs.forEach(async (m) => {
        // only mark messages that are from others
        if (m?.sender?.uid && user && m.sender.uid !== user.uid) {
          try {
            if (typeof CometChat.markAsRead === 'function') {
              await CometChat.markAsRead(m);
            } else if (typeof CometChat.markMessageAsRead === 'function') {
              await CometChat.markMessageAsRead(m);
            }

            // Optimistically update local state so read receipts appear faster
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === m.id ? { ...msg, readAt: msg.readAt || Math.floor(Date.now() / 1000) } : msg
              )
            );
          } catch (e) {
            console.warn('mark as read failed for message', m.id, e);
          }
        }
      });
    } catch (e) {
      console.warn('markMessagesAsRead error', e);
    }
  };

  // ============================
  // ADD / UPSERT MESSAGE
  // Keeps message list consistent for edits/deletes
  // Updates both current messages and cache
  // ============================
  const addMessage = (message) => {
    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === message.id);
      let newMessages;
      if (idx !== -1) {
        // update existing
        newMessages = [...prev];
        newMessages[idx] = { ...newMessages[idx], ...message };
      } else {
        // append new
        newMessages = [...prev, message];
      }
      
      // Update cache for active chat
      if (activeChat) {
        const cacheKey = `${activeChat.type}_${activeChat.id}`;
        setMessageCache(cache => ({
          ...cache,
          [cacheKey]: newMessages
        }));
      }
      
      return newMessages;
    });
  };

  // ============================
  // Reactions helpers
  // ============================
  const applyReaction = (messageId, emoji, userId, action = 'add') => {
    setMessages((prev) => {
      const newMessages = prev.map((msg) => {
        if (msg.id !== messageId) return msg;

        const reactions = { ...(msg.reactions || {}) };
        const users = new Set(reactions[emoji]?.users || []);
        if (action === 'add') users.add(userId);
        if (action === 'remove') users.delete(userId);

        if (users.size === 0) {
          delete reactions[emoji];
        } else {
          reactions[emoji] = { users: Array.from(users), count: users.size };
        }

        return { ...msg, reactions };
      });
      
      // Update cache for active chat
      if (activeChat) {
        const cacheKey = `${activeChat.type}_${activeChat.id}`;
        setMessageCache(cache => ({
          ...cache,
          [cacheKey]: newMessages
        }));
      }
      
      return newMessages;
    });
  };

  const addReaction = async (message, emoji) => {
    try {
      const user = await CometChat.getLoggedinUser();
      // try SDK reaction API if available
      if (typeof CometChat.addReaction === 'function') {
        await CometChat.addReaction(message.id, emoji);
      } else if (typeof CometChat.reactToMessage === 'function') {
        await CometChat.reactToMessage(message.id, emoji);
      } else {
        // fallback: send a small custom message that contains reaction info
        const receiverId = activeChat?.type === 'group' ? activeChat.id : message.receiverUid || message.receiver; // best effort
        const receiverType = activeChat?.type === 'group' ? CometChat.RECEIVER_TYPE.GROUP : CometChat.RECEIVER_TYPE.USER;
        const customData = { type: 'reaction', messageId: message.id, emoji };
        const customMessage = new CometChat.CustomMessage(receiverId, JSON.stringify(customData), receiverType);
        await CometChat.sendCustomMessage(customMessage);
      }

      // Optimistic local update
      applyReaction(message.id, emoji, (await CometChat.getLoggedinUser()).uid, 'add');
    } catch (e) {
      console.warn('addReaction failed', e);
    }
  };

  const removeReaction = async (message, emoji) => {
    try {
      const user = await CometChat.getLoggedinUser();
      if (typeof CometChat.removeReaction === 'function') {
        await CometChat.removeReaction(message.id, emoji);
      } else if (typeof CometChat.unReactToMessage === 'function') {
        await CometChat.unReactToMessage(message.id, emoji);
      } else {
        const receiverId = activeChat?.type === 'group' ? activeChat.id : message.receiverUid || message.receiver;
        const receiverType = activeChat?.type === 'group' ? CometChat.RECEIVER_TYPE.GROUP : CometChat.RECEIVER_TYPE.USER;
        const customData = { type: 'reaction_remove', messageId: message.id, emoji };
        const customMessage = new CometChat.CustomMessage(receiverId, JSON.stringify(customData), receiverType);
        await CometChat.sendCustomMessage(customMessage);
      }

      applyReaction(message.id, emoji, (await CometChat.getLoggedinUser()).uid, 'remove');
    } catch (e) {
      console.warn('removeReaction failed', e);
    }
  };


  // ============================
  // HANDLE DELETED MESSAGE
  // ============================
  const markMessageDeleted = (deletedMsg) => {
    setMessages((prev) => {
      const newMessages = prev.map((msg) =>
        msg.id === deletedMsg.id
          ? { ...msg, deletedAt: deletedMsg.deletedAt || Math.floor(Date.now()/1000), isDeleted: true }
          : msg
      );
      
      // Update cache for active chat
      if (activeChat) {
        const cacheKey = `${activeChat.type}_${activeChat.id}`;
        setMessageCache(cache => ({
          ...cache,
          [cacheKey]: newMessages
        }));
      }
      
      return newMessages;
    });
  };

  // ============================
  // THREAD HELPERS
  // ============================
  const openThread = (message) => setThreadParent(message);
  const closeThread = () => setThreadParent(null);
  const getThreadReplies = (parentId) => messages.filter((m) => m?.metadata?.parentMessageId === parentId);

  // ============================
  // CLEAR MESSAGES (DELETE CHAT)
  // ============================
  const clearMessages = () => {
    setMessages([]);
    setThreadParent(null);
  };

  return (
    <MessageContext.Provider
      value={{
        messages,
        fetchMessages,
        addMessage,
        markMessageDeleted,
        threadParent,
        openThread,
        closeThread,
        getThreadReplies,
        setMessages,
        activeChat,
        applyReaction,
        addReaction,
        removeReaction,
        clearMessages,
      }}
    >
      {children}
    </MessageContext.Provider>
  );
};
