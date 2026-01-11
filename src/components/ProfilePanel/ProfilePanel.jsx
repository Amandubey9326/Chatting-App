import { CometChat } from "@cometchat/chat-sdk-javascript";
import { useBlock } from "../../Context/BlockContext";
import { useMessages } from "../../Context/usemessagecontext";
import { useEffect, useState} from "react";
import "./ProfilePanel.css";

function ProfilePanel({ conversation, isGroup, onClose, setLeftGroup }) {
  if (!conversation) return null;

  const { blockUser, unblockUser, isBlocked } = useBlock();
  const { clearMessages } = useMessages();
  const blocked =
    !isGroup && conversation?.uid ? isBlocked(conversation.uid) : false;

  const [isMember, setIsMember] = useState(false);
  const [loadingMember, setLoadingMember] = useState(false);
  const [members, setMembers] = useState([]);
  const [isOwner, setIsOwner] = useState(false);
  const [loggedUser, setLoggedUser] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState(new Set());
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [currentUserScope, setCurrentUserScope] = useState(null);

  /* --------------------------------------------------
     CHECK GROUP MEMBERSHIP & FETCH MEMBERS
  -------------------------------------------------- */
  useEffect(() => {
    if (!isGroup || !conversation?.guid) return;

    setLoadingMember(true);

    CometChat.getLoggedinUser().then((loggedUser) => {
      setLoggedUser(loggedUser);
      const request = new CometChat.GroupMembersRequestBuilder(
        conversation.guid
      )
        .setLimit(100)
        .build();

      request.fetchNext().then(
        (fetched) => {
          // fetched is an array of members
          setMembers(fetched || []);

          const exists = fetched.some((m) => m.uid === loggedUser.uid);
          setIsMember(exists);
          if (setLeftGroup) setLeftGroup(!exists);

          // detect owner: check member scope if present
          const ownerMember = fetched.find((m) => m.scope === 'owner' || m.role === 'owner');
          if (ownerMember) {
            setIsOwner(ownerMember.uid === loggedUser.uid);
          } else if (conversation?.owner) {
            // fallback to conversation object
            setIsOwner(conversation.owner === loggedUser.uid || (conversation.owner?.uid === loggedUser.uid));
          }

          // detect current user's scope (owner/admin/moderator/participant)
          const myMember = fetched.find((m) => m.uid === loggedUser.uid);
          setCurrentUserScope(myMember?.scope || myMember?.role || null);

          setLoadingMember(false);
        },
        (err) => {
          console.log("Member fetch failed", err);
          setIsMember(false);
          setLoadingMember(false);
        }
      );

      // also fetch all users (for add members UI)
      (async () => {
        try {
          setLoadingUsers(true);
          const usersRequest = new CometChat.UsersRequestBuilder().setLimit(100).build();
          const fetchedUsers = await usersRequest.fetchNext();
          setAllUsers(fetchedUsers || []);
        } catch (e) {
          console.log('Fetch users failed', e);
          setAllUsers([]);
        } finally {
          setLoadingUsers(false);
        }
      })();

    });
  }, [conversation, isGroup, setLeftGroup]);

  /* --------------------------------------------------
     BLOCK / UNBLOCK USER (1-1 CHAT)
  -------------------------------------------------- */
  const handleBlock = () => {
    if (blocked) {
      CometChat.unblockUsers([conversation.uid])
        .then(() => unblockUser(conversation.uid))
        .catch(console.log);
    } else {
      CometChat.blockUsers([conversation.uid])
        .then(() => blockUser(conversation.uid))
        .catch(console.log);
    }
  };

  /* --------------------------------------------------
     LEAVE GROUP
  -------------------------------------------------- */
  const handleLeaveGroup = async () => {
    try {
      await CometChat.leaveGroup(conversation.guid);
      setIsMember(false);
      if (setLeftGroup) setLeftGroup(true);
    } catch (err) {
      console.log("Leave group failed", err);
    }
  };

  /* --------------------------------------------------
     JOIN GROUP (PUBLIC / PROTECTED / PRIVATE)
  -------------------------------------------------- */
  const handleJoinGroup = async () => {
    try {
      if (conversation.type === CometChat.GROUP_TYPE.PUBLIC) {
        await CometChat.joinGroup(
          conversation.guid,
          CometChat.GROUP_TYPE.PUBLIC
        );
      } 
      else if (conversation.type === CometChat.GROUP_TYPE.PROTECTED) {
        const password = prompt("Enter group password");
        if (!password) return;

        await CometChat.joinGroup(
          conversation.guid,
          CometChat.GROUP_TYPE.PROTECTED,
          password
        );
      } 
      else {
        alert("Only admin can add you to this group");
        return;
      }

      setIsMember(true);
      if (setLeftGroup) setLeftGroup(false);
    } catch (err) {
      console.log("Join group failed", err);
      alert(err?.message || "Unable to join group");
    }
  };

  /* --------------------------------------------------
     DELETE CHAT (DELETE MESSAGES FROM SERVER)
  -------------------------------------------------- */
  const handleDeleteChat = async () => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete this ${isGroup ? 'group' : 'chat'}? All messages will be permanently deleted from your side and cannot be recovered.`
    );
    
    if (!confirmDelete) return;

    try {
      // Show loading state
      const deleteButton = document.querySelector('.delete-chat-btn');
      if (deleteButton) {
        deleteButton.textContent = 'Deleting...';
        deleteButton.disabled = true;
      }

      let success = false;

      // Try to delete conversation using CometChat's conversation deletion API
      try {
        if (isGroup) {
          // For groups, try to delete conversation
          if (typeof CometChat.deleteConversation === 'function') {
            await CometChat.deleteConversation(conversation.guid, CometChat.RECEIVER_TYPE.GROUP);
            success = true;
          }
        } else {
          // For users, try to delete conversation
          if (typeof CometChat.deleteConversation === 'function') {
            await CometChat.deleteConversation(conversation.uid, CometChat.RECEIVER_TYPE.USER);
            success = true;
          }
        }
      } catch (conversationError) {
        console.log('Conversation deletion not available or failed:', conversationError);
        success = false;
      }

      // If conversation deletion failed, fall back to deleting individual messages
      if (!success) {
        const loggedUser = await CometChat.getLoggedinUser();
        
        // Fetch all messages for this conversation
        let request;
        if (isGroup) {
          request = new CometChat.MessagesRequestBuilder()
            .setGUID(conversation.guid)
            .setLimit(100)
            .build();
        } else {
          request = new CometChat.MessagesRequestBuilder()
            .setUID(conversation.uid)
            .setLimit(100)
            .build();
        }

        // Fetch messages in batches and delete them
        let hasMoreMessages = true;
        let deletedCount = 0;

        while (hasMoreMessages) {
          try {
            const messages = await request.fetchPrevious();
            
            if (!messages || messages.length === 0) {
              hasMoreMessages = false;
              break;
            }

            // Delete messages one by one (only messages sent by current user)
            for (const message of messages) {
              try {
                if (message.sender?.uid === loggedUser.uid) {
                  await CometChat.deleteMessage(message.id);
                  deletedCount++;
                }
              } catch (deleteError) {
                console.warn(`Failed to delete message ${message.id}:`, deleteError);
              }
            }

            // If we got fewer messages than requested, we've reached the end
            if (messages.length < 100) {
              hasMoreMessages = false;
            }
          } catch (fetchError) {
            console.error('Error fetching messages:', fetchError);
            hasMoreMessages = false;
          }
        }

        if (deletedCount > 0) {
          success = true;
        }
      }

      // Clear local messages regardless
      clearMessages();
      
      // Close profile panel
      onClose();
      
      // Show appropriate success message
      if (success) {
        alert(`Successfully deleted ${isGroup ? 'group' : 'chat'} messages.`);
      } else {
        alert(`Chat cleared locally. Note: You can only permanently delete messages you sent.`);
      }

    } catch (error) {
      console.error('Error deleting chat:', error);
      alert(`Failed to delete ${isGroup ? 'group' : 'chat'}. Please try again.`);
    } finally {
      // Reset button state
      const deleteButton = document.querySelector('.delete-chat-btn');
      if (deleteButton) {
        deleteButton.textContent = 'Delete chat';
        deleteButton.disabled = false;
      }
    }
  };

  const handleAddMember = async () => {
    const uid = prompt('Enter user id to add to group');
    if (!uid) return;
    
    try {
      // Try different approaches for adding a single member
      let success = false;
      
      // Approach 1: Simple UID
      try {
        await CometChat.addMembersToGroup(conversation.guid, [uid]);
        success = true;
      } catch (e1) {
        // Approach 2: Object with uid
        try {
          await CometChat.addMembersToGroup(conversation.guid, [{ uid }]);
          success = true;
        } catch (e2) {
          // Approach 3: GroupMember object
          try {
            let member;
            if (typeof CometChat.GroupMember === 'function') {
              member = new CometChat.GroupMember(uid, CometChat.GROUP_MEMBER_SCOPE.PARTICIPANT);
            } else {
              member = { uid, scope: CometChat.GROUP_MEMBER_SCOPE?.PARTICIPANT || 'participant' };
            }
            await CometChat.addMembersToGroup(conversation.guid, [member]);
            success = true;
          } catch (e3) {
            throw new Error('Unable to add member with any method');
          }
        }
      }
      
      if (success) {
        // refresh members
        const request = new CometChat.GroupMembersRequestBuilder(conversation.guid).setLimit(100).build();
        const fetched = await request.fetchNext();
        setMembers(fetched || []);
        alert('Member added successfully');
      }
    } catch (e) {
      console.error('add member failed', e);
      alert(e?.message || 'Unable to add member');
    }
  };

  return (
    <div className="profile-panel">
      {/* HEADER */}
      <div className="profile-header">
        <h3>{isGroup ? "Group Info" : "User Info"}</h3>
        <button onClick={onClose}>✕</button>
      </div>

      {/* AVATAR */}
      <img
        src={
          conversation.avatar ||
          "https://www.pngall.com/wp-content/uploads/5/User-Profile-PNG-High-Quality-Image.png"
        }
        className="profile-avatar"
        alt="avatar"
      />
      <h4>{conversation.name || conversation.username}</h4>

      {/* ACTIONS */}
      <div className="user-profile-action">
        <div>
          {/* 1-1 CHAT */}
          {!isGroup && (
            <>
              <button className="danger" onClick={handleBlock}>
                {blocked ? "Unblock" : "Block"}
              </button>
              <button className="danger delete-chat-btn" onClick={handleDeleteChat}>
                Delete chat
              </button>
            </>
          )}

          {/* GROUP CHAT */}
          {isGroup && !loadingMember && (
            <>
              {isMember ? (
                <button className="danger" onClick={handleLeaveGroup}>
                  Leave Group
                </button>
              ) : (
                <button className="success" onClick={handleJoinGroup}>
                 Join Group
                </button>
              )}
              <button className="danger delete-chat-btn" onClick={handleDeleteChat}>
                Delete chat
              </button>

              {/* Add Member for owners/admins */}
              {isOwner && (
                <button className="success" onClick={() => setShowAddPanel(!showAddPanel)}>
                  {showAddPanel ? 'Cancel' : 'Add Members'}
                </button>
              )}
            </>
          )}
        </div>

        {/* Add Members Panel */}
        {isGroup && isOwner && showAddPanel && (
          <div className="add-members-panel">
            <div className="profile-section-title">Select users to add</div>
            {loadingUsers ? (
              <div>Loading users...</div>
            ) : (
              <div className="add-users-list">
                {allUsers.filter(u => !members.some(m => m.uid === u.uid)).map(u => (
                  <label key={u.uid} className="user-checkbox">
                    <input type="checkbox" checked={selectedUsers.has(u.uid)} onChange={() => {
                      const next = new Set(selectedUsers);
                      if (next.has(u.uid)) next.delete(u.uid); else next.add(u.uid);
                      setSelectedUsers(next);
                    }} />
                    <img src={u.avatar || 'https://www.cometchat.com/assets/images/avatars/1.png'} alt="" className="user-avatar-sm" />
                    <span>{u.name || u.uid}</span>
                  </label>
                ))}
              </div>
            )}

            <div className="add-members-actions">
              <button className="success" onClick={async () => {
                if (selectedUsers.size === 0) return alert('Select at least one user');
                
                try {
                  // Create an array of user IDs
                  const membersToAdd = Array.from(selectedUsers);
                  console.log('Attempting to add members:', membersToAdd);
                  
                  let success = false;
                  
                  // Approach 1: Simple array of UIDs
                  try {
                    console.log('Trying approach 1: Simple UIDs');
                    await CometChat.addMembersToGroup(conversation.guid, membersToAdd);
                    console.log('Approach 1 succeeded');
                    success = true;
                  } catch (e1) {
                    console.log('Approach 1 failed:', e1.message);
                    
                    // Approach 2: Array of objects with uid property
                    try {
                      console.log('Trying approach 2: Objects with uid');
                      const memberObjects = membersToAdd.map(uid => ({ uid }));
                      await CometChat.addMembersToGroup(conversation.guid, memberObjects);
                      console.log('Approach 2 succeeded');
                      success = true;
                    } catch (e2) {
                      console.log('Approach 2 failed:', e2.message);
                      
                      // Approach 3: Try with scope property
                      try {
                        console.log('Trying approach 3: Objects with uid and scope');
                        const memberObjectsWithScope = membersToAdd.map(uid => ({ 
                          uid, 
                          scope: 'participant' 
                        }));
                        await CometChat.addMembersToGroup(conversation.guid, memberObjectsWithScope);
                        console.log('Approach 3 succeeded');
                        success = true;
                      } catch (e3) {
                        console.log('Approach 3 failed:', e3.message);
                        
                        // Approach 4: Try with different scope constant
                        try {
                          console.log('Trying approach 4: Using GROUP_MEMBER_SCOPE constant');
                          const memberObjectsWithConstant = membersToAdd.map(uid => ({ 
                            uid, 
                            scope: CometChat.GROUP_MEMBER_SCOPE?.PARTICIPANT || 'participant'
                          }));
                          await CometChat.addMembersToGroup(conversation.guid, memberObjectsWithConstant);
                          console.log('Approach 4 succeeded');
                          success = true;
                        } catch (e4) {
                          console.log('Approach 4 failed:', e4.message);
                          throw new Error('All approaches failed. Please check CometChat SDK documentation.');
                        }
                      }
                    }
                  }
                  
                  if (success) {
                    // refresh members list
                    const request = new CometChat.GroupMembersRequestBuilder(conversation.guid).setLimit(100).build();
                    const fetched = await request.fetchNext();
                    setMembers(fetched || []);
                    setSelectedUsers(new Set());
                    setShowAddPanel(false);
                    alert('Members added successfully');
                  }
                  
                } catch (e) {
                  console.error('Add members failed:', e);
                  alert(e?.message || 'Failed to add members. Please check console for details.');
                }
              }}>Add selected</button>
              <button onClick={() => { setSelectedUsers(new Set()); setShowAddPanel(false); }}>Cancel</button>
            </div>
          </div>
        )}
      </div>

      {/* MEMBERS LIST */}
      {isGroup && !loadingMember && (
        <div className="members-list">
          <h4>Members</h4>
          <ul>
            {members.map((m) => (
              <li key={m.uid} className="member-item">
                <div className="member-left">
                  <img src={m.avatar || 'https://www.cometchat.com/assets/images/avatars/1.png'} alt="" className="user-avatar-sm" />
                  <div>{m.name || m.uid}</div>
                </div>
                <div className="member-right">
                  <div className="member-scope">{m.scope || m.role || 'participant'}</div>

                  {/* Role change select (owner/admin can change others' scope) */}
                  {(isOwner || currentUserScope === 'admin') && (m.scope !== 'owner' && m.uid !== loggedUser?.uid) && (
                    <select
                      className="role-select"
                      value={m.scope || m.role || 'participant'}
                      onChange={async (e) => {
                        const newScope = e.target.value;
                        try {
                          // Attempt a few SDK methods to update scope (different SDK versions expose different names)
                          let success = false;
                          if (typeof CometChat.updateMembersScope === 'function') {
                            await CometChat.updateMembersScope(conversation.guid, [{ uid: m.uid }], newScope);
                            success = true;
                          } else if (typeof CometChat.updateMemberScope === 'function') {
                            await CometChat.updateMemberScope(conversation.guid, m.uid, newScope);
                            success = true;
                          } else if (typeof CometChat.updateGroupMemberScope === 'function') {
                            await CometChat.updateGroupMemberScope(conversation.guid, m.uid, newScope);
                            success = true;
                          }

                          if (!success) throw new Error('SDK does not expose a scope update method');

                          // update UI
                          setMembers(prev => prev.map(pm => pm.uid === m.uid ? { ...pm, scope: newScope } : pm));
                          alert('Role updated');
                        } catch (err) {
                          console.error('Change scope failed', err);
                          alert(err?.message || 'Unable to change role');
                        }
                      }}
                    >
                      <option value="admin">Admin</option>
                      <option value="moderator">Moderator</option>
                      <option value="participant">Participant</option>
                    </select>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default ProfilePanel;
