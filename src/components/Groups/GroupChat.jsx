import { useLocation, useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { CometChat } from "@cometchat/chat-sdk-javascript";
import MessageHeader from "../MessageHeader/Messageheader";
import "./GroupChat.css";

function GroupChat({ globalCallState }) {
  const { state } = useLocation();
  const { guid } = useParams();
  const [group, setGroup] = useState(state?.group);
  const [loading, setLoading] = useState(!group);

  // Fetch group data if not available (on refresh)
  useEffect(() => {
    const fetchGroupData = async () => {
      if (group) {
        setLoading(false);
        return;
      }

      if (!guid) return;

      try {
        setLoading(true);
        const fetchedGroup = await CometChat.getGroup(guid);
        setGroup(fetchedGroup);
        setLoading(false);
      } catch (error) {
        console.error("Error fetching group data:", error);
        setLoading(false);
      }
    };

    fetchGroupData();
  }, [guid, group]);

  // If loading
  if (loading) {
    return (
      <div className="group-chat-container" style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        fontSize: '18px',
        color: '#667eea'
      }}>
        Loading group...
      </div>
    );
  }

  // If no group found
  if (!group) {
    return (
      <div className="group-chat-container" style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        fontSize: '18px',
        color: '#e53935'
      }}>
        Group not found
      </div>
    );
  }

  return (
    <div className="group-chat-container">
      <MessageHeader globalCallState={globalCallState} />
    </div>
  );
}
export default GroupChat;


