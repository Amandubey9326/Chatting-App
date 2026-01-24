import { useEffect, useState, useRef } from "react";
import "./ThreadPanel.css";
import MessageComposer from "../MessageComposer/MessageComposer";
import { useMessages } from "../../Context/usemessagecontext.jsx";
import { CometChat } from "@cometchat/chat-sdk-javascript";
import ImageViewer from "../ImageViewer/ImageViewer";
import menuIcon from "../../assets/menu.png";

function ThreadPanel({ parent, onClose, receiver, isGroup }) {
  const { messages, addReaction, removeReaction, openThread } = useMessages();
  const [loggedInUser, setLoggedInUser] = useState(null);
  const [activeReactionId, setActiveReactionId] = useState(null);
  const [activeMenuId, setActiveMenuId] = useState(null);
  const [imageViewerOpen, setImageViewerOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedMediaType, setSelectedMediaType] = useState("image");
  const reactionOptions = ['👍','❤️','😂','😮','😢','👏'];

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

  const handleDelete = async (msg) => {
    try {
      await CometChat.deleteMessage(msg.id);
      setActiveMenuId(null);
    } catch (err) {
      console.log("Delete failed", err);
    }
  };

  const handleEdit = (msg) => {
    // open composer in edit mode via event
    const receiverId = receiver?.guid || receiver?.uid;
    const receiverType = receiver?.guid ? CometChat.RECEIVER_TYPE.GROUP : CometChat.RECEIVER_TYPE.USER;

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
    // For thread messages, we can show a nested thread or just close current thread
    // For now, let's just close the current thread and open the new one
    if (msg?.metadata?.parentMessageId) {
      const parentMsg = messages.find((p) => p.id === msg.metadata.parentMessageId);
      if (parentMsg) {
        openThread(parentMsg);
      }
    } else {
      openThread(msg);
    }
    setActiveMenuId(null);
  };

  // replies in chronological order
  const replies = [...messages.filter((m) => m?.metadata?.parentMessageId === parent?.id)].sort((a, b) => (a.sentAt || 0) - (b.sentAt || 0));

  // mark replies as read when opening thread panel
  useEffect(() => {
    const markReplies = async () => {
      try {
        const user = await CometChat.getLoggedinUser();
        setLoggedInUser(user);
        replies.forEach(async (r) => {
          if (r?.sender?.uid && user && r.sender.uid !== user.uid) {
            try {
              if (typeof CometChat.markAsRead === 'function') {
                await CometChat.markAsRead(r);
              } else if (typeof CometChat.markMessageAsRead === 'function') {
                await CometChat.markMessageAsRead(r);
              }
            } catch (e) {
              // ignore
            }
          }
        });
      } catch (e) {
        // ignore
      }
    };

    markReplies();
  }, [parent?.id]);

  const renderReceipt = (msg) => {
    // only show receipts for messages sent by this client
    if (!loggedInUser) return null;
    const isSentByMe = msg?.sender?.uid === loggedInUser?.uid;
    if (!isSentByMe) return null;

    if (msg?.readAt) return <span className="receipt seen">✓✓</span>;
    if (msg?.deliveredAt) return <span className="receipt delivered">✓✓</span>;
    if (msg?.sentAt) return <span className="receipt sent">✓</span>;
    return null;
  };

  // auto-scroll to bottom when replies change
  const repliesRef = useRef(null);
  useEffect(() => {
    try {
      if (repliesRef.current) {
        repliesRef.current.scrollTop = repliesRef.current.scrollHeight;
      }
    } catch (e) {
      console.error("Error scrolling to bottom of replies:", e);
    }
  }, [replies.length]);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (activeMenuId && !event.target.closest('.thread-message-menu') && !event.target.closest('.thread-menu-icon')) {
        setActiveMenuId(null);
      }
      if (activeReactionId && !event.target.closest('.reaction-picker') && !event.target.closest('.emoji-button')) {
        setActiveReactionId(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [activeMenuId, activeReactionId]);

  return (
    <div className="thread-panel">
      <div className="thread-header">
        <div className="thread-title">Thread</div>
        <button className="thread-close" onClick={onClose}>✕</button>
      </div>

      <div className="thread-parent">
        <div className="parent-sender">{parent?.sender?.name}</div>
        <div className="parent-text">
          {parent?.deletedAt ? (
            <i className="deleted-text">Message was deleted</i>
          ) : (
            <>
              {(parent?.type === "text" || !parent?.type) && (parent?.text || parent?.data?.text)}
              {parent?.type === "image" && (
                <img 
                  src={parent?.data?.url} 
                  alt="parent-media" 
                  className="parent-media"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleImageClick(parent.data.url);
                  }}
                />
              )}
              {parent?.type === "video" && (
                <video 
                  controls 
                  className="parent-media"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleVideoClick(parent.data.url);
                  }}
                >
                  <source src={parent.data.url} />
                </video>
              )}
              {parent?.type === "audio" && parent?.data?.url && (
                <audio controls src={parent.data.url} className="parent-audio">
                  Your browser does not support the audio element.
                </audio>
              )}
              {parent?.type === "file" && (
                <a href={parent?.data?.url} download className="parent-file">
                  📎 Download File
                </a>
              )}
            </>
          )}
        </div>
      </div>

      <div className="thread-replies" ref={repliesRef}>
        {replies.map((r) => {
          const isSentByMe = r?.sender?.uid === loggedInUser?.uid;
          return (
            <div key={r.id || r.muid} className={`thread-message-item ${isSentByMe ? 'sent' : 'received'}`}>
              {!isSentByMe && <div className="thread-sender-name">{r.sender?.name}</div>}

              <div className="thread-message-wrapper">
                <div className="thread-message-content">
                  {r.deletedAt ? (
                    <i className="deleted-text">Message was deleted</i>
                  ) : (
                    <>
                      {r.type === "text" && <span>{r.text}</span>}
                      {r.type === "image" && (
                        <img 
                          src={r.data.url} 
                          alt="img" 
                          className="thread-chat-image" 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleImageClick(r.data.url);
                          }}
                        />
                      )}
                      {r.type === "video" && (
                        <video 
                          controls 
                          className="thread-chat-video"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleVideoClick(r.data.url);
                          }}
                        >
                          <source src={r.data.url} />
                        </video>
                      )}
                      {r.type === "audio" && <audio controls src={r.data.url} />}
                      {r.type === "file" && <a href={r.data.url} download>Download File</a>}
                      {!r.type && (r.data?.text || r.text || "(media)")}
                    </>
                  )}
                </div>

                {/* MENU ICON (hide if deleted) */}
                {!r.deletedAt && (
                  <div className="thread-message-actions">
                    <img
                      src={menuIcon}
                      alt="Menu"
                      className={`thread-menu-icon ${isSentByMe ? "menu-right" : "menu-left"}`}
                      onClick={(e) => { 
                        e.stopPropagation(); 
                        setActiveMenuId(activeMenuId === r.id ? null : r.id); 
                      }}
                    />

                    <button
                      className={`emoji-button ${isSentByMe ? "menu-right" : "menu-left"}`}
                      onClick={(e) => { 
                        e.stopPropagation(); 
                        setActiveReactionId(activeReactionId === r.id ? null : r.id); 
                      }}
                      aria-label="Quick emojis"
                    >
                      😊
                    </button>

                    {activeMenuId === r.id && (
                      <div 
                        className="thread-message-menu"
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
                        {!isSentByMe && (
                          <div onClick={() => handleOpenThread(r)}>Open Thread</div>
                        )}
                        {isSentByMe && (
                          <>
                            <div onClick={() => handleEdit(r)}>Edit</div>
                            <div onClick={() => handleDelete(r)}>Delete</div>
                          </>
                        )}
                      </div>
                    )}

                    {activeReactionId === r.id && (
                      <div className="reaction-picker" onClick={(e) => e.stopPropagation()}>
                        {reactionOptions.map((rEmoji) => (
                          <div key={rEmoji} onClick={() => { addReaction(r, rEmoji); setActiveReactionId(null); }}>{rEmoji}</div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Reactions display */}
                <div className="thread-message-meta">
                  <div className="reactions">
                    {r?.reactions && Object.keys(r.reactions).length > 0 && (
                      <div className="reaction-list">
                        {Object.entries(r.reactions).map(([emoji, info]) => {
                          const reactedByMe = info.users && info.users.includes(loggedInUser?.uid);
                          return (
                            <button
                              key={emoji}
                              className={`reaction ${reactedByMe ? 'reacted' : ''}`}
                              onClick={() => {
                                if (reactedByMe) removeReaction(r, emoji); else addReaction(r, emoji);
                              }}
                            >
                              {emoji} {info.count}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Time and receipt */}
              <div className="thread-message-time">
                {r.sentAt ? new Date(r.sentAt * 1000).toLocaleTimeString([], {
                  hour12: true, 
                  hour: '2-digit', 
                  minute: '2-digit'
                }) : ''}
                {renderReceipt(r)}
              </div>
            </div>
          );
        })}
      </div>

      <div className="thread-composer">
        <MessageComposer receiver={receiver} isGroup={isGroup} threadParent={parent} />
      </div>

      {/* Image Viewer */}
      <ImageViewer
        imageUrl={selectedImage}
        isOpen={imageViewerOpen}
        onClose={handleCloseImageViewer}
        altText={selectedMediaType === "video" ? "Thread Video" : "Thread Image"}
        mediaType={selectedMediaType}
      />
    </div>
  );
}

export default ThreadPanel;