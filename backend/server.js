  const express = require("express");
  const cors = require("cors");
  require("dotenv").config();
  const passport = require("passport");

  const connectDB = require("./config/db");
  const errorHandler = require("./middleware/errorHandler");

  const helmet = require("helmet");
  const rateLimit = require("express-rate-limit");

  // ✅ NEW: required for socket
  const http = require("http");
  const { Server } = require("socket.io");

  require("./config/passport");

  const matchRoutes = require("./routes/matchRoutes");
  const messageRoutes = require("./routes/messageRoutes");

  const app = express();

  // 🔥 DEBUG: check if env is loading
  console.log("MONGO_URI:", process.env.MONGO_URI);

  // ✅ CREATE HTTP SERVER
  const server = http.createServer(app);

  // ✅ CONNECT DATABASE (MOVE UP)
  connectDB();

  // ✅ INITIALIZE SOCKET.IO
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
    credentials: true
  }
});

  // ✅ STORE CONNECTED USERS
  const users = {};

  // ✅ SOCKET CONNECTION
  io.on("connection", (socket) => {
    console.log("🔌 User connected:", socket.id);

    // 📝 User Registration - Maps userId to socketId
    socket.on("register", (userId) => {
      users[userId] = socket.id;
      console.log(
        `✅ User ${userId} registered with socket ${socket.id}. Online users: ${Object.keys(users).length}`
      );

      // Join user's personal room (for direct messages)
      socket.join(userId);

      // Emit online status to all users
      io.emit("userOnline", {
        userId,
        timestamp: new Date(),
        onlineUsers: Object.keys(users),
      });
    });

    // 💬 MESSAGE EVENT - Forward message to recipient
    socket.on("sendMessage", (data) => {
      const { senderId, receiverId, content } = data;

      console.log(`📨 Message from ${senderId} to ${receiverId}: "${content}"`);

      // Send to receiver's personal room if online
      if (users[receiverId]) {
        io.to(users[receiverId]).emit("newMessage", {
          senderId,
          receiverId,
          content,
          timestamp: new Date(),
        });
      }

      // Acknowledge to sender
      socket.emit("messageSent", {
        receiverId,
        status: "sent",
        timestamp: new Date(),
      });
    });

    // 🔔 TYPING INDICATOR
    socket.on("typing", (data) => {
      const { senderId, receiverId } = data;
      if (users[receiverId]) {
        io.to(users[receiverId]).emit("userTyping", {
          senderId,
          timestamp: new Date(),
        });
      }
    });

    // 🛑 STOP TYPING
    socket.on("stopTyping", (data) => {
      const { senderId, receiverId } = data;
      if (users[receiverId]) {
        io.to(users[receiverId]).emit("userStoppedTyping", {
          senderId,
        });
      }
    });

    // 🔌 DISCONNECT
    socket.on("disconnect", () => {
      let disconnectedUserId = null;
      for (let userId in users) {
        if (users[userId] === socket.id) {
          disconnectedUserId = userId;
          delete users[userId];
          break;
        }
      }

      if (disconnectedUserId) {
        console.log(
          `❌ User ${disconnectedUserId} disconnected. Online users: ${Object.keys(users).length}`
        );

        // Emit offline status
        io.emit("userOffline", {
          userId: disconnectedUserId,
          timestamp: new Date(),
          onlineUsers: Object.keys(users),
        });
      } else {
        console.log(`❌ Socket ${socket.id} disconnected`);
      }
    });
  });

  // ✅ MAKE io AVAILABLE IN ROUTES
  app.set("io", io);
  app.set("users", users);

  // Security headers
  app.use(helmet());

  // Rate limiting
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: "Too many requests, please try again later.",
  });
  app.use(limiter);

  // CORS


app.use(cors({
  origin: "http://localhost:5173",
  credentials: true
}));

  // Body parser
  app.use(express.json());

  // Passport
  app.use(passport.initialize());

  // Routes
  app.use("/api/auth", require("./routes/authRoutes"));
  app.use("/api/users", require("./routes/userRoutes"));
  app.use("/api/opportunities", require("./routes/opportunityRoutes"));
  app.use("/api/matches", matchRoutes);
  app.use("/api/messages", messageRoutes);

  // Root route
  app.get("/", (req, res) => {
    res.send("Backend is running 🚀");
  });

  // Health check endpoint
  app.get("/health", (req, res) => {
    const mongoose = require("mongoose");
    res.json({
      success: true,
      message: "Backend is healthy",
      timestamp: new Date().toISOString(),
      environment: {
        NODE_ENV: process.env.NODE_ENV,
        PORT: process.env.PORT || 5000,
      },
      database: {
        connected: mongoose.connection.readyState === 1,
        state: mongoose.connection.readyState,
        host: mongoose.connection.host || "Not connected",
      },
      uptime: process.uptime(),
    });
  });

  // Error handler
  app.use(errorHandler);

  // Start server
  const PORT = process.env.PORT || 5000;

  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
