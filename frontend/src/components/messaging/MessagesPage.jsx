import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import Sidebar from "../layout/Sidebar";
import ConversationList from "./ConversationList";
import ChatWindow from "./ChatWindow";
import "./MessagesPage.css";

const MessagesPage = () => {
  const { user, socket } = useAuth();
  const [selectedUser, setSelectedUser] = useState(null);
  const [isMobileView, setIsMobileView] = useState(window.innerWidth <= 768);

  // Handle responsive view
  useEffect(() => {
    const handleResize = () => {
      setIsMobileView(window.innerWidth <= 768);
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Ensure socket is ready
  useEffect(() => {
    if (!socket && user) {
      console.log("Socket not ready yet");
    }
  }, [socket, user]);

  if (!user) {
    return (
      <div style={{ display: "flex", height: "100vh" }}>
        <Sidebar />
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="messages-page-container">
      <Sidebar />

      <div className="messages-main">
        {/* Mobile: Show conversation list or chat based on selection */}
        {isMobileView ? (
          selectedUser ? (
            <div className="mobile-chat-wrapper">
              <button 
                className="back-btn"
                onClick={() => setSelectedUser(null)}
              >
                ← Back
              </button>
              <ChatWindow
                selectedUser={selectedUser}
                currentUser={user}
                socket={socket}
              />
            </div>
          ) : (
            <ConversationList
              selectedUser={selectedUser}
              onSelectUser={setSelectedUser}
              currentUserId={user._id || user.id}
            />
          )
        ) : (
          /* Desktop: Show both conversation list and chat side by side */
          <>
            <ConversationList
              selectedUser={selectedUser}
              onSelectUser={setSelectedUser}
              currentUserId={user._id || user.id}
            />
            <ChatWindow
              selectedUser={selectedUser}
              currentUser={user}
              socket={socket}
            />
          </>
        )}
      </div>
    </div>
  );
};

export default MessagesPage;
