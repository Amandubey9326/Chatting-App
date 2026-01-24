import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { CometChat } from "@cometchat/chat-sdk-javascript";
import "./Group.css";
import { Plus, } from "lucide";
import { PlusIcon } from "lucide-react";
const Group = ({ onCreateGroup }) => {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);

  // CREATE GROUP STATES
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupType, setGroupType] = useState("public");
  const [password, setPassword] = useState("");

  const navigate = useNavigate();

  // Expose create group function to parent
  useEffect(() => {
    if (onCreateGroup) {
      onCreateGroup(() => () => setShowCreateModal(true));
    }
  }, [onCreateGroup]);

  // FETCH GROUPS
  const fetchGroups = async () => {
    try {
      const groupsRequest = new CometChat.GroupsRequestBuilder()
        .setLimit(50)
        .build();

      const fetchedGroups = await groupsRequest.fetchNext();
      setGroups(fetchedGroups || []);
    } catch (error) {
      console.error("Error fetching groups:", error);
      setGroups([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, []);

  // CREATE GROUP
  const handleCreateGroup = async (group) => {
    if (!groupName.trim()) {
      group,
      alert("Group name is required");
      return;
    }

    if (groupType === "password" && !password.trim()) {
      alert("Password is required for protected group");
      return;
    }

    try {
      const guid = "group_" + Date.now();

      let type = CometChat.GROUP_TYPE.PUBLIC;
      if (groupType === "private") type = CometChat.GROUP_TYPE.PRIVATE;
      if (groupType === "password") type = CometChat.GROUP_TYPE.PROTECTED;

      const newGroup = new CometChat.Group(
        guid,
        groupName,
        type,
        groupType === "password" ? password : ""
      );

      await CometChat.createGroup(newGroup);

      // ✅ ADD GROUP IMMEDIATELY TO LIST
      setGroups((prev) => [newGroup, ...prev]);

      // optional backend sync
      fetchGroups();

      // RESET STATE
      setShowCreateModal(false);
      setGroupName("");
      setGroupType("public");
      setPassword("");

    } catch (err) {
      console.error("Create group failed", err);
      alert(err?.message || "Failed to create group");
    }
  };

  return (
    <div>
      {/* GROUP LIST */}
      <div className="group-list">
        {loading ? (
          <div className="loading-text">Loading groups...</div>
        ) : groups.length === 0 ? (
          <div className="loading-text">No groups found</div>
        ) : (
          groups.map((group) => (
            <div
              className="group-card"
              key={group.guid}
              onClick={async () => {
                try {
                  // For public groups, auto-join
                  if (group.type === CometChat.GROUP_TYPE.PUBLIC) {
                    try {
                      await CometChat.joinGroup(group.guid, CometChat.GROUP_TYPE.PUBLIC);
                    } catch (joinErr) {
                      // If already a member, ignore the error and proceed
                      if (joinErr.code !== 'ERR_ALREADY_JOINED') {
                        throw joinErr;
                      }
                    }
                    navigate(`/chat/group/${group.guid}`, { state: { group } });
                    return;
                  }

                  // For protected groups, ask for password
                  if (group.type === CometChat.GROUP_TYPE.PROTECTED) {
                    const password = prompt("Enter group password");
                    if (!password) return;
                    try {
                      await CometChat.joinGroup(group.guid, CometChat.GROUP_TYPE.PROTECTED, password);
                    } catch (joinErr) {
                      if (joinErr.code !== 'ERR_ALREADY_JOINED') {
                        throw joinErr;
                      }
                    }
                    navigate(`/chat/group/${group.guid}`, { state: { group } });
                    return;
                  }

                  // For private groups, just navigate (user must be added by admin)
                  navigate(`/chat/group/${group.guid}`, { state: { group } });
                } catch (err) {
                  console.error("Group join failed:", err);
                  alert(err?.message || "Unable to join group");
                }
              }}
            >
              {group.icon ? (
                <img src={group.icon} alt="" className="group-avatar" />
              ) : (
                <div className="group-avatar fallback-avatar">
                  {group.name?.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="group-item">{group.name}</div>
            </div>
          ))
        )}
      </div>

      {/* CREATE GROUP MODAL */}
      {showCreateModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h3>Create Group</h3>

            <input
              placeholder="Group name"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
            />

            <select
              value={groupType}
              onChange={(e) => setGroupType(e.target.value)}
            >
              <option value="public">Public</option>
              <option value="private">Private</option>
              <option value="password">Password</option>
            </select>

            {groupType === "password" && (
              <input
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}

            <div className="modal-actions">
              <button onClick={() => setShowCreateModal(false)}>Cancel</button>
              <button onClick={handleCreateGroup}>Create</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Group;
