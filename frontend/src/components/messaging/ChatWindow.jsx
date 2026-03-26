import { useEffect, useState, useRef } from "react";
import API from "../../services/api";
import { getSocket } from "../../services/socket";
import "./ChatWindow.css";

const ChatWindow = ({ selectedUser, currentUser, socket }) => {
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);

  // Scroll to bottom when new messages arrive
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Scroll to bottom when user changes (VERY IMPORTANT)
  useEffect(() => {
    if (selectedUser) {
      setTimeout(() => {
        scrollToBottom();
      }, 200);
    }
  }, [selectedUser, scrollToBottom]);

  // Fetch messages when user is selected
  useEffect(() => {
    if (!selectedUser || !currentUser) return;

    const fetchMessages = async () => {
      setLoading(true);
      try {
        console.log(
          `📨 Fetching messages for user ${selectedUser.userName} (ID: ${selectedUser.userId})`
        );
        
        const res = await API.get(`/messages/${selectedUser.userId}`);
        
        if (res.data.success) {
          const msgs = res.data.messages || [];
          console.log(`✅ Loaded ${msgs.length} messages`);
          setMessages(msgs);

          // � Ensure scroll after DOM update
          setTimeout(() => {
            scrollToBottom();
          }, 100);

          // �📖 Mark messages as read when opening chat
          try {
            console.log(`📖 Marking messages from ${selectedUser.userId} as read`);
            await API.put(`/messages/read/${selectedUser.userId}`, {});
            console.log("✅ Messages marked as read");
          } catch (readError) {
            console.error("⚠️ Failed to mark as read:", readError);
          }
        }
      } catch (error) {
        console.error(
          "❌ Failed to fetch messages:",
          error.response?.data?.message || error.message
        );
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();
  }, [selectedUser, currentUser]);

  // Listen for incoming messages via Socket.IO
  useEffect(() => {
    if (!selectedUser || !currentUser) return;

    const sock = getSocket();
    if (!sock) {
      console.warn("⚠️ Socket instance not found");
      return;
    }

    if (!sock.connected) {
      console.warn("⚠️ Socket not connected, retrying...");
      // Try to reconnect
      sock.connect();
      return;
    }

    console.log("🔌 Setting up message listeners for", selectedUser.userName);
    console.log("   Current user ID:", currentUser._id);
    console.log("   Selected user ID:", selectedUser.userId);

    // Handle incoming messages from other user
    const handleNewMessage = (message) => {
      console.log("📨 Received 'newMessage' event:", message);

      // Normalize all ID fields
      const senderId = message.sender_id?._id || message.sender_id || message.senderId || message.sender;
      const receiverId = message.receiver_id?._id || message.receiver_id || message.receiverId || message.receiver;
      const currentUserId = currentUser._id || currentUser.id;
      const selectedUserId = selectedUser.userId;

      console.log("  Checking: from", senderId, "to", receiverId);
      console.log("  Current user:", currentUserId, "Selected user:", selectedUserId);

      // Message is FROM selected user TO current user
      const isRelevant = 
        senderId?.toString() === selectedUserId?.toString() &&
        receiverId?.toString() === currentUserId?.toString();

      if (isRelevant) {
        console.log("✅ Message is relevant, adding to chat");
        setMessages((prev) => [...prev, message]);
      } else {
        console.log("❌ Message not relevant to current conversation");
      }
    };

    // Handle confirmation of messages we just sent
    const handleMessageSent = (message) => {
      console.log("✅ Received 'messageSent' confirmation:", message);
      // Note: We don't add the message here because it was already added
      // via the REST API response. This event is just a confirmation.
      // The message was already added when we called API.post()
    };

    sock.on("newMessage", handleNewMessage);
    sock.on("messageSent", handleMessageSent);

    return () => {
      console.log("🧹 Cleaning up message listeners");
      sock.off("newMessage", handleNewMessage);
      sock.off("messageSent", handleMessageSent);
    };
  }, [selectedUser, currentUser]);

  // Send message
  const handleSendMessage = async (e) => {
    e.preventDefault();

    if (!inputValue.trim() || !selectedUser || !currentUser || sending) return;

    setSending(true);
    const messageContent = inputValue.trim(); // Store before clearing

    const messageData = {
      receiver_id: selectedUser.userId, // Can be ID or username
      content: messageContent,
    };

    try {
      console.log("📤 Sending message to", selectedUser.userName);
      
      const res = await API.post("/messages", messageData);

      if (res.data.success) {
        console.log("✅ Message sent successfully");
        
        // Add message to local state immediately
        setMessages((prev) => [...prev, res.data.data]);
        setInputValue("");
      }
    } catch (error) {
      console.error("❌ Failed to send message:", error.response?.data || error.message);
      alert(
        error.response?.data?.message || "Failed to send message"
      );
    } finally {
      setSending(false);
    }
  };

  if (!selectedUser) {
    return (
      <div className="chat-window empty-state">
        <div className="empty-illustration">
          <div className="chat-icon">💬</div>
          <h2>Select a conversation to start</h2>
          <p>Choose someone from your messages or search to send them a message</p>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-window">
      {/* Chat Header */}
      <div className="chat-header">
        <div className="chat-header-left">
          <div className="chat-avatar">
            {selectedUser.userName.charAt(0).toUpperCase()}
          </div>
          <div className="chat-header-info">
            <h3>{selectedUser.userName}</h3>
            <small>{selectedUser.userEmail}</small>
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div className="messages-container">
        {loading ? (
          <div className="loading-messages">Loading messages...</div>
        ) : messages.length === 0 ? (
          <div className="no-messages">
            <p>No messages yet</p>
            <small>Start the conversation!</small>
          </div>
        ) : (
          <>
            {messages.map((msg, idx) => {
              // Handle different message field names from different sources
              const senderId =
                msg.sender_id?._id ||
                msg.sender_id ||
                msg.senderId ||
                msg.sender;

              const isSent = senderId === currentUser._id || senderId === currentUser.id;

              const content = msg.content || msg.text || "";
              const timestamp = msg.createdAt || msg.timestamp || msg.sentAt || new Date();

              return (
                <div key={idx} className={`message ${isSent ? "sent" : "received"}`}>
                  <div className="message-content">{content}</div>
                  <div className="message-time">
                    {new Date(timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input Area */}
      <form onSubmit={handleSendMessage} className="message-input-area">
        <div className="input-wrapper">
          <button type="button" className="action-btn" title="Add attachment">
            ➕
          </button>
          <input
            type="text"
            placeholder="Aa"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            className="message-input"
            autoFocus
            disabled={sending}
          />
          <button type="button" className="action-btn" title="Emoji">
            😊
          </button>
          <button
            type="submit"
            className="send-btn"
            disabled={!inputValue.trim() || sending}
            title="Send message"
          >
            {sending ? "⏳" : "➤"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ChatWindow;
