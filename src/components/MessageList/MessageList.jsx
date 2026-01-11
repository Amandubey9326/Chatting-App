import { useEffect, useState } from "react";
import { CometChat } from "@cometchat/chat-sdk-javascript";
import "../MessageList/MessageList.css";
import { useMessages } from "../../Context/usemessagecontext.jsx";
import menuIcon from "../../assets/menu.png";
import ThreadPanel from "../ThreadPanel/ThreadPanel";
import ImageViewer from "../ImageViewer/ImageViewer";
import { GoReply } from "react-icons/go";


function MessageList({ conversation, isGroup }) {
  const { fetchMessages, messages, addMessage, markMessageDeleted, openThread, closeThread, threadParent, addReaction, removeReaction } = useMessages();
  const [loggedInUser, setLoggedInUser] = useState(null);
  const [activeMenuId, setActiveMenuId] = useState(null);
  const [activeReactionId, setActiveReactionId] = useState(null);
  const [imageViewerOpen, setImageViewerOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedMediaType, setSelectedMediaType] = useState("image");
  const reactionOptions = ['👍','❤️','😂','😮','😢','👏'];

  const isUserChat = !isGroup && !!conversation?.uid;
  const isGroupChat = isGroup && !!conversation?.guid;


  useEffect(() => {
    CometChat.getLoggedinUser()
      .then(user => setLoggedInUser(user))
      .catch(err => console.log("User fetch error", err));
  }, []);

  // ======================================================
  // FETCH MESSAGES
  // ======================================================

  useEffect(() => {
    if (!conversation) return;
    const openChat = async () => {
      if (isUserChat) {
        // console.log("✅ FETCH USER messages");
        fetchMessages(conversation.uid, "user");
        return;
      }

      if (isGroupChat) {
        // console.log("✅ FETCH GROUP messages");
        fetchMessages(conversation.guid, "group");
      }
    };
    openChat();
  }, [conversation, isGroupChat, isUserChat]);


  useEffect(() => {
    if (!conversation) return;
    const listenerID = "LISTENER_" + (isUserChat ? conversation.uid : conversation.guid);
    CometChat.addMessageListener(
      listenerID,
      new CometChat.MessageListener({
        onTextMessageReceived: (textMessage) => {
          console.log("Text received:", textMessage);
          addMessage(textMessage);
        },

        onMediaMessageReceived: (mediaMessage) => {
          console.log("Media received:", mediaMessage);
          addMessage(mediaMessage);
        },

        onCustomMessageReceived: (customMessage) => {
          console.log("Custom message received:", customMessage);

          // detect reaction custom messages (fallback)
          try {
            const payload = JSON.parse(customMessage.customData || customMessage.data || customMessage.metadata || '{}');
            if (payload && (payload.type === 'reaction' || payload.type === 'reaction_remove')) {
              const emoji = payload.emoji;
              const messageId = payload.messageId;
              const userId = customMessage.sender?.uid;
              if (payload.type === 'reaction') {
                applyReaction(messageId, emoji, userId, 'add');
              } else {
                applyReaction(messageId, emoji, userId, 'remove');
              }
              return; // don't treat as normal custom message
            }
          } catch (e) {
            // not a reaction payload
          }

          addMessage(customMessage);
        },

        onInteractiveMessageReceived: (interactiveMessage) => {
          console.log("Interactive message received:", interactiveMessage);
          addMessage(interactiveMessage);
        },

        // message delivery/read events (may vary by SDK version)
        onMessageDelivered: (deliveredMessage) => {
          console.log('Message delivered:', deliveredMessage);
          addMessage(deliveredMessage);
        },

        onMessageRead: (readMessage) => {
          console.log('Message read:', readMessage);
          addMessage(readMessage);
        },

        // reaction update listener (SDK may emit this)
        onMessageReactionsUpdated: (reactionEvent) => {
          try {
            console.log('Reaction event', reactionEvent);
            // reactionEvent might include message, action, emoji, user
            const { message, emoji, action, sender } = reactionEvent;
            if (message && emoji && action) {
              applyReaction(message.id || message.messageId, emoji, sender?.uid, action === 'added' ? 'add' : 'remove');
            }
          } catch (e) {}
        },

        onMessageDeleted: (deletedMessage) => {
          // mark as deleted so UI stays consistent
          markMessageDeleted(deletedMessage);
        },

        onMessageEdited: (editedMessage) => {
          addMessage(editedMessage);
        }
      })
    );

    return () => {
      CometChat.removeMessageListener(listenerID);
    };
  }, [conversation]);

  const handleDelete = async (msg) => {
    try {
      await CometChat.deleteMessage(msg.id);
      // update local state immediately
      markMessageDeleted(msg);
      setActiveMenuId(null);
    } catch (err) {
      console.log("Delete failed", err);
    }
  };

  const handleEdit = (msg) => {
    // open composer in edit mode via event
    const receiverId = isGroup ? conversation.guid : conversation.uid;
    const receiverType = isGroup ? CometChat.RECEIVER_TYPE.GROUP : CometChat.RECEIVER_TYPE.USER;

    window.dispatchEvent(new CustomEvent("EDIT_MESSAGE", {
      detail: {
        id: msg.id,
        text: msg.text || msg.data?.text || "",
        receiverId,
        receiverType,
      }
    }));

    setActiveMenuId(null);
  };


  const handleOpenThread = (msg) => {
    // If clicked message is itself a reply, open its parent thread; otherwise open this message's thread
    if (msg?.metadata?.parentMessageId) {
      const parent = messages.find((p) => p.id === msg.metadata.parentMessageId);
      if (parent) {
        openThread(parent);
      } else {
        // If parent not found in current messages, still open thread for this message
        openThread(msg);
      }
    } else {
      // This is a main message, open its thread
      openThread(msg);
    }
    setActiveMenuId(null);
  }

  const handleImageClick = (imageUrl) => {
    setSelectedImage(imageUrl);
    setSelectedMediaType("image");
    setImageViewerOpen(true);
  };

  const handleVideoClick = (videoUrl) => {
    setSelectedImage(videoUrl);
    setSelectedMediaType("video");
    setImageViewerOpen(true);
  };

  const handleCloseImageViewer = () => {
    setImageViewerOpen(false);
    setSelectedImage(null);
    setSelectedMediaType("image");
  };

  const handleJoinGroupCall = (callData) => {
    // Handle group call joining logic here
    console.log("Joining group call:", callData);
  };

  const renderReceipt = (msg, isSentByMe) => {
    if (!isSentByMe) return null;

    // Single tick = sent; Double tick = delivered; Blue double = seen
    if (msg?.readAt) {
      return <span className="receipt seen">✓✓</span>;
    }
    if (msg?.deliveredAt) {
      return <span className="receipt delivered">✓✓</span>;
    }
    if (msg?.sentAt) {
      return <span className="receipt sent">✓</span>;
    }
    return null;
  };

  return (
    <div className="chat-body">
      <div className="message-list-wrapper">
        {messages
          .filter((m) => !m?.metadata?.parentMessageId) // hide thread replies from main list
          .map((msg) => {
            const isSentByMe = msg?.sender?.uid === loggedInUser?.uid;

            return (
              <div
                key={msg.id || msg.muid}
                className={`message-item ${isSentByMe ? "sent" : "received"}`}
                onClick={(e) => {
                  // Don't open thread if clicking on menu, reactions, images, or videos
                  if (e.target.closest('.message-actions') || 
                      e.target.closest('.message-menu') || 
                      e.target.closest('.reaction-picker') ||
                      e.target.closest('.reaction-list') ||
                      e.target.closest('.chat-image') ||
                      e.target.closest('.chat-video') ||
                      e.target.closest('.join-call-btn')) {
                    return;
                  }
                  handleOpenThread(msg);
                }}
                style={{ cursor: 'pointer' }}
              >
                {isGroupChat && !isSentByMe && (
                  <div className="group-sender-name">{msg.sender?.name}</div>
                )}

                {/* MESSAGE + MENU WRAPPER */}
                <div className="message-wrapper">

                  {/* MESSAGE BUBBLE */}
                  <div className="message-content">
                    {msg.deletedAt ? (
                      <i className="deleted-text">Message was deleted</i>
                    ) : (
                      <>
                        {msg.type === "text" && (
                          <span>
                            {msg.text}
                            {msg.editedAt && <span className="edited-label"> (edited)</span>}
                          </span>
                        )}

                        {msg.type === "custom" && msg.customType === "group_call" && (
                          <div className="group-call-message">
                            <div className="call-message-header">
                              <div className="call-icon">
                                {msg.customData?.callType === "video" ? "🎥" : "📞"}
                              </div>
                              <div className="call-message-info">
                                <div className="call-type-title">
                                  {msg.customData?.callType === "video" ? "Video Call" : "Audio Call"}
                                </div>
                                <div className="call-initiator">
                                  Started by {msg.customData?.initiator?.name || msg.sender?.name}
                                </div>
                              </div>
                            </div>
                            {!isSentByMe && (
                              <div className="call-action-section">
                                <button 
                                  className="join-call-btn"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleJoinGroupCall(msg.customData);
                                  }}
                                >
                                  Join Call
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {msg.type === "image" && (
                          <img 
                            src={msg.data.url} 
                            alt="img" 
                            className="chat-image" 
                            onClick={(e) => {
                              e.stopPropagation();
                              handleImageClick(msg.data.url);
                            }}
                          />
                        )}
                        {msg.type === "video" && (
                          <video 
                            controls 
                            className="chat-video"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleVideoClick(msg.data.url);
                            }}
                          >
                            <source src={msg.data.url} />
                          </video>
                        )}
                        {msg.type === "audio" && <audio controls src={msg.data.url} />}
                        {msg.type === "file" && (
                          <a href={msg.data.url} download>Download File</a>
                        )}
                      </>
                    )}
                  </div>

                  {/* MENU ICON (hide if deleted) */}
                  {!msg.deletedAt && (
                    <>
                    <div className="message-actions">
                      <img
                        src={menuIcon}
                        alt="Menu"
                        className={`menu-icon ${isSentByMe ? "menu-right" : "menu-left"}`}
                        onClick={(e) => { e.stopPropagation(); setActiveMenuId(activeMenuId === msg.id ? null : msg.id); }}
                      />

                      <button
                        className={`emoji-button ${isSentByMe ? "menu-right" : "menu-left"}`}
                      onClick={(e) => { e.stopPropagation(); setActiveReactionId(activeReactionId === msg.id ? null : msg.id); }}
                      aria-label="Quick emojis"
                    >
                      😊
                    </button>
                      
                    </div>


                      {/* <button
                        className="react-button"
                        onClick={(e) => { e.stopPropagation(); setActiveReactionId(activeReactionId === msg.id ? null : msg.id); }}
                      >
                        React
                      </button> */}

                  

                    {activeMenuId === msg.id && (
                      <div 
                        className="message-menu"
                        ref={(menuRef) => {
                          if (menuRef) {
                            // Ensure menu stays within viewport
                            const rect = menuRef.getBoundingClientRect();
                            const viewportWidth = window.innerWidth;
                            const viewportHeight = window.innerHeight;
                            
                            // Adjust horizontal position if menu goes off-screen
                            if (rect.right > viewportWidth) {
                              menuRef.style.left = 'auto';
                              menuRef.style.right = '0';
                            }
                            if (rect.left < 0) {
                              menuRef.style.left = '0';
                              menuRef.style.right = 'auto';
                            }
                            
                            // Adjust vertical position if menu goes off-screen
                            if (rect.bottom > viewportHeight) {
                              menuRef.style.top = 'auto';
                              menuRef.style.bottom = '100%';
                              menuRef.style.marginTop = '0';
                              menuRef.style.marginBottom = '4px';
                            }
                          }
                        }}
                      >
                        <div onClick={() => handleOpenThread(msg)}>Open Thread</div>
                        {isSentByMe && (
                          <>
                            <div onClick={() => handleEdit(msg)}>Edit</div>
                            <div onClick={() => handleDelete(msg)}>Delete</div>
                          </>
                        )}
                      </div>
                    )}

                    {/* REACTION PICKER */}
                    {activeReactionId === msg.id && (
                      <div className="reaction-picker" onClick={(e) => e.stopPropagation()}>
                        {reactionOptions.map((r) => (
                          <div key={r} onClick={() => { addReaction(msg, r); setActiveReactionId(null); }}>{r}</div>
                        ))}
                      </div>
                    )}
                  </>
                )}

                  {/* REACTIONS - Hide if deleted */}
                  {!msg.deletedAt && (
                    <div className="message-meta">
                      <div className="reactions">
                        {(msg.reactions && Object.keys(msg.reactions).length > 0) && (
                          <div className="reaction-list">
                            {Object.entries(msg.reactions).map(([emoji, info]) => {
                              const reactedByMe = info.users && info.users.includes(loggedInUser?.uid);
                              return (
                                <button
                                  key={emoji}
                                  className={`reaction ${reactedByMe ? 'reacted' : ''}`}
                                  onClick={(e) => { e.stopPropagation(); if (reactedByMe) removeReaction(msg, emoji); else addReaction(msg, emoji); }}
                                >
                                  {emoji} {info.count}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                </div>

                {/* TIME + RECEIPT */}
                <div className="message-time">
                  {msg.sentAt ? new Date(msg.sentAt * 1000).toLocaleTimeString([], {
                    hour12: true,
                    hour: "2-digit",
                    minute: "2-digit"
                  }) : ''}
                  {renderReceipt(msg, isSentByMe)}
                </div>

                {/* THREAD ICON - Only show if message has replies */}
                {!msg.deletedAt && (() => {
                  const replyCount = messages.filter(m => m?.metadata?.parentMessageId === msg.id).length;
                  return replyCount > 0 ? (
                    <div 
                      className="thread-icon-container" 
                      onClick={(e) => { e.stopPropagation(); handleOpenThread(msg); }} 
                      title={`${replyCount} ${replyCount === 1 ? 'reply' : 'replies'}`}
                    >
                      <span className="thread-arrow"><GoReply /></span>
                      <span className="reply-count">{replyCount}</span>
                    </div>
                  ) : null;
                })()}
              </div>

            );
          })}

      </div>

      {/* Thread panel */}
      {threadParent && (
        <ThreadPanel parent={threadParent} onClose={closeThread} receiver={conversation} isGroup={isGroup} />
      )}

      {/* Image Viewer */}
      <ImageViewer
        imageUrl={selectedImage}
        isOpen={imageViewerOpen}
        onClose={handleCloseImageViewer}
        altText={selectedMediaType === "video" ? "Chat Video" : "Chat Image"}
        mediaType={selectedMediaType}
      />
    </div>
  );
}
export default MessageList;
