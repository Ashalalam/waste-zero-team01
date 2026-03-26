import { useEffect, useState } from "react";
import API, { searchUsers } from "../../services/api";
import { getSocket } from "../../services/socket";
import "./ConversationList.css";

const ConversationList = ({ 
  selectedUser, 
  onSelectUser, 
  currentUserId,
  unreadCounts = {} 
}) => {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [searching, setSearching] = useState(false);

  // Fetch conversations on mount
  useEffect(() => {
    console.log("🔄 ConversationList mounted, fetching conversations...");
    fetchConversations();
  }, []);

  const fetchConversations = async () => {
    try {
      setLoading(true);
      console.log("📡 API call: GET /messages");
      const res = await API.get("/messages");
      console.log("📥 Raw API Response:", res);
      console.log("📥 API Response Data:", res.data);
      
      if (res.data.success) {
        const convs = res.data.conversations || [];
        console.log(`✅ Got ${convs.length} conversations`);
        
        if (convs.length === 0) {
          console.warn("⚠️ No conversations returned. Possible reasons:");
          console.warn("  1. No messages exist between users");
          console.warn("  2. Messages not saved to database");
          console.warn("  3. User IDs don't match between messages");
        } else {
          console.log("📌 Conversations:", convs);
          convs.forEach((conv, idx) => {
            console.log(`  [${idx}] ${conv.userName} (${conv.userId}): "${conv.lastMessage}"`);
          });
        }
        
        setConversations(convs);
      } else {
        console.error("❌ API returned error:", res.data);
      }
    } catch (error) {
      console.error("❌ Failed to fetch conversations:", {
        message: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        fullError: error,
      });
      
      // Show helpful error message
      if (error.response?.status === 500) {
        console.error("💥 Server error! Check backend logs for details");
      } else if (error.response?.status === 401) {
        console.error("🔐 Authentication issue - user not authenticated");
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle search users by name
  const handleSearch = async (query) => {
    setSearchTerm(query);

    if (!query.trim()) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }

    try {
      setSearching(true);
      const res = await searchUsers(query);
      if (res.data.success) {
        setSearchResults(res.data.users || []);
        setShowSearchResults(true);
        console.log("✅ Found users:", res.data.users);
      }
    } catch (error) {
      console.error("❌ Search failed:", error);
    } finally {
      setSearching(false);
    }
  };

  // Start conversation with user from search
  const handleSelectSearchResult = (user) => {
    console.log("💬 Selected user from search:", user.name, user._id);
    onSelectUser({
      userId: user._id,
      userName: user.name,
      userEmail: user.email,
      userRole: user.role,
      lastMessage: "",
      lastMessageTime: new Date(),
      unreadCount: 0,
    });
    setSearchTerm("");
    setSearchResults([]);
    setShowSearchResults(false);
  };

  // Listen for new messages and update conversations
  useEffect(() => {
    const sock = getSocket();
    if (!sock || !sock.connected) return;

    const handleNewMessage = (message) => {
      console.log("📬 New message received in conversation list:", message);
      // Refetch conversations to show updated last message
      fetchConversations();
    };

    sock.on("newMessage", handleNewMessage);
    return () => {
      sock.off("newMessage", handleNewMessage);
    };
  }, []);

  return (
    <div className="conversation-list">
      {/* Header */}
      <div className="conv-header">
        <h2>Messages</h2>
        <button 
          className="refresh-btn" 
          onClick={() => {
            console.log("🔄 Manual refresh clicked");
            fetchConversations();
          }}
          title="Refresh conversations"
        >
          🔄
        </button>
      </div>

      {/* Search Bar */}
      <div className="conv-search">
        <input
          type="text"
          placeholder="Search or start new chat..."
          value={searchTerm}
          onChange={(e) => handleSearch(e.target.value)}
          className="search-input"
        />
        {searching && <span className="search-loading">Searching...</span>}
      </div>

      {/* Search Results */}
      {showSearchResults && searchResults.length > 0 && (
        <div className="search-results">
          <div className="results-header">Start Chat</div>
          {searchResults.map((user) => (
            <div
              key={user._id}
              className="search-result-item"
              onClick={() => handleSelectSearchResult(user)}
            >
              <div className="result-avatar">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="result-info">
                <div className="result-name">{user.name}</div>
                <div className="result-email">{user.email}</div>
              </div>
              <div className="result-role">{user.role}</div>
            </div>
          ))}
        </div>
      )}

      {/* Conversations */}
      <div className="conv-list">
        {loading ? (
          <div className="loading">Loading conversations...</div>
        ) : searchResults.length > 0 && showSearchResults ? null : conversations.length === 0 ? (
          <div className="empty">
            <p>No conversations yet</p>
            <small>Search for someone to start a conversation</small>
          </div>
        ) : (
          conversations.map((conv) => (
            <div
              key={conv.userId}
              className={`conv-item ${
                selectedUser?.userId === conv.userId ? "active" : ""
              }`}
              onClick={() => {
                setShowSearchResults(false);
                onSelectUser(conv);
              }}
            >
              {/* Avatar */}
              <div className="conv-avatar">
                <div className="avatar-circle">
                  {conv.userName.charAt(0).toUpperCase()}
                </div>
              </div>

              {/* Info */}
              <div className="conv-info">
                <div className="conv-name">
                  {conv.userName}
                  {conv.unreadCount > 0 && (
                    <span className="unread-badge">{conv.unreadCount}</span>
                  )}
                </div>
                <div className="conv-preview">
                  {conv.lastMessage?.substring(0, 40)}...
                </div>
              </div>

              {/* Time */}
              <div className="conv-time">
                {new Date(conv.lastMessageTime).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default ConversationList;
