import { useLocation } from "react-router-dom";
import MessageHeader from "../MessageHeader/Messageheader";
import "./GroupChat.css";

function GroupChat({ globalCallState }) {
  const { state } = useLocation();
  const group = state?.group;

  // If no group found
  if (!group) return <h2>No group selected</h2>
  return (
    <div className="group-chat-container">
      <MessageHeader globalCallState={globalCallState} />
    </div>
  );
}
export default GroupChat;


