import { io } from "socket.io-client";
import { API_BASE_URL } from "./config";

let socket = null;
let lastAuthToken = null;
let lastUserId = null;
let messageListeners = [];
let typingListeners = [];
let onlineStatusListeners = [];

const getSocketServerUrl = () => {
  return API_BASE_URL.replace(/\/api\/?$/, "");
};

export const connectSocket = ({ token, userId, ...options } = {}) => {
  const shouldReuse =
    socket &&
    socket.connected &&
    token === lastAuthToken &&
    userId === lastUserId;

  if (shouldReuse) {
    if (userId) {
      socket.emit("register", userId);
    }
    return socket;
  }

  if (socket) {
    socket.disconnect();
    socket = null;
  }

  lastAuthToken = token || null;
  lastUserId = userId || null;

  const url = getSocketServerUrl();

  socket = io(url, {
    withCredentials: true,
    transports: ["websocket"],
    reconnection: true,
    ...options,
  });

  socket.on("connect", () => {
    console.log("✅ Socket connected:", socket.id);

    if (userId) {
      socket.emit("register", userId);
    }
  });

  socket.on("disconnect", (reason) => {
    console.log("❌ Socket disconnected:", reason);
  });

  socket.on("connect_error", (error) => {
    console.error("❌ Socket connection error:", error);
  });

  // 📨 INCOMING MESSAGE EVENT
  socket.on("newMessage", (message) => {
    console.log("📨 New message received:", message);
    messageListeners.forEach((listener) => listener(message));
  });

  // ✅ MESSAGE SENT ACKNOWLEDGMENT
  socket.on("messageSent", (data) => {
    console.log("✅ Message acknowledged:", data);
  });

  // ✏️ USER TYPING INDICATOR
  socket.on("userTyping", (data) => {
    console.log("✏️ User typing:", data);
    typingListeners.forEach((listener) => listener({ ...data, typing: true }));
  });

  // 🛑 USER STOPPED TYPING
  socket.on("userStoppedTyping", (data) => {
    console.log("⏹️ User stopped typing:", data);
    typingListeners.forEach((listener) => listener({ ...data, typing: false }));
  });

  // 🟢 USER ONLINE
  socket.on("userOnline", (data) => {
    console.log("🟢 User online:", data);
    onlineStatusListeners.forEach((listener) => listener({ ...data, online: true }));
  });

  // 🔴 USER OFFLINE
  socket.on("userOffline", (data) => {
    console.log("🔴 User offline:", data);
    onlineStatusListeners.forEach((listener) => listener({ ...data, online: false }));
  });

  // 🔔 NOTIFICATION EVENT
  socket.on("notification", (data) => {
    console.log("🔔 Notification:", data);
  });

  return socket;
};

// 📬 SEND MESSAGE VIA SOCKET
export const sendMessageSocket = (senderId, receiverId, content) => {
  if (socket && socket.connected) {
    socket.emit("sendMessage", {
      senderId,
      receiverId,
      content,
    });
    console.log("📤 Message sent via socket:", { senderId, receiverId });
  } else {
    console.warn("⚠️ Socket not connected, message not sent");
  }
};

// ✏️ EMIT TYPING EVENT
export const emitTyping = (senderId, receiverId) => {
  if (socket && socket.connected) {
    socket.emit("typing", { senderId, receiverId });
  }
};

// 🛑 EMIT STOP TYPING EVENT
export const emitStopTyping = (senderId, receiverId) => {
  if (socket && socket.connected) {
    socket.emit("stopTyping", { senderId, receiverId });
  }
};

// 📋 SUBSCRIBE TO INCOMING MESSAGES
export const onNewMessage = (callback) => {
  messageListeners.push(callback);
  return () => {
    messageListeners = messageListeners.filter((cb) => cb !== callback);
  };
};

// ✏️ SUBSCRIBE TO TYPING EVENTS
export const onTypingEvent = (callback) => {
  typingListeners.push(callback);
  return () => {
    typingListeners = typingListeners.filter((cb) => cb !== callback);
  };
};

// 🟢 SUBSCRIBE TO ONLINE STATUS CHANGES
export const onOnlineStatusChange = (callback) => {
  onlineStatusListeners.push(callback);
  return () => {
    onlineStatusListeners = onlineStatusListeners.filter(
      (cb) => cb !== callback
    );
  }
};

// ✅ GET SOCKET INSTANCE
export const getSocket = () => socket;

// 🔌 DISCONNECT SOCKET
export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
    lastAuthToken = null;
    lastUserId = null;
    messageListeners = [];
    typingListeners = [];
    onlineStatusListeners = [];
  }
};