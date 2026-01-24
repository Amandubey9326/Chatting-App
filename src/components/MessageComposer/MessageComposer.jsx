import { useState, useEffect, useRef } from "react";
import { CometChat } from "@cometchat/chat-sdk-javascript";
import send from "../../assets/send.png";
import "./MessageComposer.css";
import { useMessages } from "../../Context/usemessagecontext.jsx";
import add from "../../assets/add.png";


function MessageComposer({ receiver, isGroup, isBlocked, threadParent = null }) {
  const { addMessage } = useMessages();
  const [showAttachmentOptions, setShowAttachmentOptions] = useState(false);
  const [text, setText] = useState("");
  const [editingMessage, setEditingMessage] = useState(null);
  const [isSending, setIsSending] = useState(false);

  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);

  // ✅ Detect receiver
  const getReceiverDetails = () => {
    if (receiver?.uid) {
      return { id: receiver.uid, type: CometChat.RECEIVER_TYPE.USER };
    } else if (receiver?.guid) {
      return { id: receiver.guid, type: CometChat.RECEIVER_TYPE.GROUP };
    }
    return {};
  };

  // ✅ SEND TEXT MESSAGE or EDIT
  const handleSend = async () => {
    if (isBlocked || isSending) return null;

    const msgText = text.trim();
    if (!msgText || !receiver) return;

    // If editing a message, route to edit flow
    if (editingMessage) {
      return sendEditedMessage();
    }

    const { id, type } = getReceiverDetails();
    const typingIndicator = new CometChat.TypingIndicator(id, type);

    // 🔥 stop typing immediately
    CometChat.endTyping(typingIndicator);
    isTypingRef.current = false;

    const textMessage = new CometChat.TextMessage(id, msgText, type);

    // If this is a threaded reply, attach parent id via metadata
    if (threadParent?.id) {
      try {
        textMessage.setMetadata({ parentMessageId: threadParent.id });
      } catch (err) {
        // fallback: attach custom metadata key
        textMessage.setMetadata && textMessage.setMetadata({ parentMessageId: threadParent.id });
      }
    }

    setIsSending(true);
    try {
      const sentMessage = await CometChat.sendMessage(textMessage);
      addMessage(sentMessage);
      setText("");
    } catch (error) {
      console.error("Send message error:", error);
    } finally {
      setIsSending(false);
    }
  };


  // ✅ SEND MEDIA MESSAGE
  const sendMedia = async (e, messageType) => {
    e.stopPropagation();
    const file = e.target.files[0];
    if (!file || !receiver) return;

    const { id, type } = getReceiverDetails();

    const mediaMessage = new CometChat.MediaMessage(
      id,
      file,
      messageType,
      type
    );

    // If threaded, attach metadata
    if (threadParent?.id) {
      try {
        mediaMessage.setMetadata({ parentMessageId: threadParent.id });
      } catch (err) {}
    }

    try {
      const sentMessage = await CometChat.sendMediaMessage(mediaMessage);
      addMessage(sentMessage);
      setShowAttachmentOptions(false);
    } catch (error) {
      console.error("Media send error:", error);
    }
  };

  // ✅ CLOSE MENU IF CLICK OUTSIDE
  useEffect(() => {
    const close = () => setShowAttachmentOptions(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  const handleTyping = () => {
    if (!receiver) return;

    const receiverId = isGroup ? receiver.guid : receiver.uid;
    const receiverType = isGroup
      ? CometChat.RECEIVER_TYPE.GROUP
      : CometChat.RECEIVER_TYPE.USER;

    const typingIndicator = new CometChat.TypingIndicator(
      receiverId,
      receiverType
    );

    // Start typing only once
    if (!isTypingRef.current) {
      CometChat.startTyping(typingIndicator);
      isTypingRef.current = true;
    }

    // Reset debounce timer
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      CometChat.endTyping(typingIndicator);
      isTypingRef.current = false;  
    }, 1000);
  };

  // Listen for edits
  useEffect(() => {
    const listener = (e) => {
      setText(e.detail.text || "");
      setEditingMessage(e.detail);
    };

    window.addEventListener("EDIT_MESSAGE", listener);
    return () => window.removeEventListener("EDIT_MESSAGE", listener);
  }, []);

  const sendEditedMessage = async () => {
    if (!editingMessage || isSending) return;

    const editedMessage = new CometChat.TextMessage(
      editingMessage.receiverId,
      text,
      editingMessage.receiverType
    );

    editedMessage.setId(editingMessage.id);

    setIsSending(true);
    try {
      const response = await CometChat.editMessage(editedMessage);
      addMessage(response);
      setEditingMessage(null);
      setText("");
    } catch (err) {
      console.error("Edit message failed", err);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="composer-container">
      {/* INPUT */}
      <input
        className="composer-input"
        placeholder={editingMessage ? "Editing message..." : "Type a message..."}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          handleTyping();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            handleSend();
          }
        }}
      />

      {/* show cancel edit when editing */}
      {editingMessage && (
        <button className="cancel-edit" onClick={() => { setEditingMessage(null); setText(""); }}>
          Cancel
        </button>
      )}

      {/* ATTACH BUTTON */}
      <button
        className="attached-button"
        onClick={(e) => {
          e.stopPropagation();
          setShowAttachmentOptions(prev => !prev);
        }}
      >
        <img src={add} alt="Attach" style={{ width: "22px", border: "none" }} />
      </button>

      {/* ATTACHMENT MENU */}
      {showAttachmentOptions && (
        <div className="attach-menu" onClick={(e) => e.stopPropagation()}>
          <label>
            Attach Image
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => sendMedia(e, CometChat.MESSAGE_TYPE.IMAGE)}
            />
          </label>

          <label>
            Attach Video
            <input
              type="file"
              accept="video/*"
              hidden
              onChange={(e) => sendMedia(e, CometChat.MESSAGE_TYPE.VIDEO)}
            />
          </label>

          <label>
            Attach Audio
            <input
              type="file"
              accept="audio/*"
              hidden
              onChange={(e) => sendMedia(e, CometChat.MESSAGE_TYPE.AUDIO)}
            />
          </label>

          <label>
            Attach File
            <input
              type="file"
              hidden
              onChange={(e) => sendMedia(e, CometChat.MESSAGE_TYPE.FILE)}
            />
          </label>

        </div>
      )}
      
      {/* SEND BUTTON */}
      <button 
        className="send-button" 
        onClick={handleSend}
        disabled={isSending}
        style={{ opacity: isSending ? 0.5 : 1, cursor: isSending ? 'not-allowed' : 'pointer' }}
      >
        <img src={send} alt="Send"  />
      </button>

    </div>
    
  );
}

export default MessageComposer;
