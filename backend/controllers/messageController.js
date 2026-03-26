const Message = require("../models/Message");
const User = require("../models/User");
const Opportunity = require("../models/Opportunity");

/* ─────────────────────────────
   VALIDATE SENDER-RECEIVER RELATIONSHIP
───────────────────────────── */

const validateRelationship = async (senderId, receiverId) => {
  try {
    // Check if sender and receiver are different users
    if (senderId.toString() === receiverId.toString()) {
      return { valid: false, message: "Cannot message yourself" };
    }

    // Get sender and receiver details
    const sender = await User.findById(senderId).lean();
    const receiver = await User.findById(receiverId).lean();

    if (!sender || !receiver) {
      return { valid: false, message: "User not found" };
    }

    // Check if there's a connection (volunteer matched with NGO opportunity)
    if (sender.role === "volunteer" && receiver.role === "ngo") {
      // Volunteer messaging NGO - check if volunteer applied/matched to their opportunity
      return { valid: true };
    } else if (sender.role === "ngo" && receiver.role === "volunteer") {
      // NGO messaging volunteer
      return { valid: true };
    } else if (sender.role === receiver.role) {
      // Same role users can message each other
      return { valid: true };
    }

    return { valid: true }; // Allow messaging for now, can restrict later
  } catch (error) {
    console.error("Validate Relationship Error:", error);
    return { valid: false, message: "Validation error" };
  }
};

/* ─────────────────────────────
   SEND MESSAGE
   POST /messages
───────────────────────────── */

exports.sendMessage = async (req, res) => {
  try {
    let { receiver_id, content } = req.body;
    const sender_id = req.user._id;

    // ✅ If receiver_id looks like a username (not MongoDB ObjectId), search for user
    if (receiver_id && !/^[0-9a-f]{24}$/i.test(receiver_id)) {
      const foundUser = await User.findOne({
        $or: [
          { name: { $regex: receiver_id, $options: "i" } },
          { email: receiver_id },
        ],
      }).lean();

      if (!foundUser) {
        return res.status(404).json({
          success: false,
          message: `User "${receiver_id}" not found`,
        });
      }

      receiver_id = foundUser._id;
      console.log(`✅ Resolved username "${req.body.receiver_id}" to user ID ${receiver_id}`);
    }

    // ✅ INPUT VALIDATION
    if (!receiver_id || !content || content.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Receiver ID and message content are required",
      });
    }

    if (content.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Message cannot exceed 5000 characters",
      });
    }

    // ✅ VALIDATE SENDER-RECEIVER RELATIONSHIP
    const relationshipValid = await validateRelationship(sender_id, receiver_id);
    if (!relationshipValid.valid) {
      return res.status(403).json({
        success: false,
        message: relationshipValid.message,
      });
    }

    // ✅ CREATE MESSAGE
    const message = await Message.create({
      sender_id,
      receiver_id,
      content: content.trim(),
    });

    // ✅ POPULATE SENDER INFO
    await message.populate("sender_id", "name email");
    await message.populate("receiver_id", "name email");

    console.log("✅ Message sent from", sender_id, "to", receiver_id);

    // 🔥 SOCKET EMIT (REAL-TIME MESSAGE TO BOTH USERS)
    const io = req.app.get("io");
    const users = req.app.get("users");

    // Create payload with CLEAN IDs (not nested objects)
    const messagePayload = {
      _id: message._id,
      sender_id: message.sender_id._id || message.sender_id, // Extract ID if populated
      receiver_id: message.receiver_id._id || message.receiver_id, // Extract ID if populated
      content: message.content,
      isRead: message.isRead,
      createdAt: message.createdAt,
    };

    console.log("📤 Message payload for Socket.IO:", messagePayload);

    // Emit to receiver if online
    if (users[receiver_id]) {
      io.to(users[receiver_id]).emit("newMessage", messagePayload);
      console.log(`📨 Message emitted to receiver ${receiver_id}`);
    } else {
      console.log(`⚠️ Receiver ${receiver_id} is not online`);
    }

    // Emit to sender for confirmation (important for real-time updates in sender's chat)
    if (users[sender_id]) {
      io.to(users[sender_id]).emit("messageSent", messagePayload);
      console.log(`✅ Sent confirmation to sender ${sender_id}`);
    }

    // 🔔 NOTIFICATION EVENT
    io.emit("notification", {
      type: "message",
      to: receiver_id,
      from: sender_id,
      message: `You have a new message from ${req.user.name}`,
      timestamp: message.createdAt,
    });

    res.status(201).json({
      success: true,
      message: "Message sent successfully",
      data: message,
    });

  } catch (error) {
    console.error("❌ Send Message Error:", {
      message: error.message,
      stack: error.stack,
    });
    res.status(500).json({
      success: false,
      message: "Server error: " + error.message,
    });
  }
};


/* ─────────────────────────────
   GET MESSAGE HISTORY
   GET /messages/:userId?limit=50&skip=0
───────────────────────────── */

exports.getMessages = async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUserId = req.user._id;
    const limit = Math.min(parseInt(req.query.limit) || 50, 100);
    const skip = parseInt(req.query.skip) || 0;

    // ✅ INPUT VALIDATION
    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
      });
    }

    // ✅ VERIFY USER EXISTS
    const otherUser = await User.findById(userId).lean();
    if (!otherUser) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // ✅ FETCH MESSAGES (BIDIRECTIONAL CONVERSATION)
    const messages = await Message.find({
      $or: [
        { sender_id: currentUserId, receiver_id: userId },
        { sender_id: userId, receiver_id: currentUserId },
      ],
    })
      .populate("sender_id", "name email")
      .populate("receiver_id", "name email")
      .sort({ createdAt: -1 })
      .limit(limit)
      .skip(skip)
      .lean();

    // ✅ REVERSE TO GET CHRONOLOGICAL ORDER
    const chronologicalMessages = messages.reverse();

    // ✅ MARK RECEIVED MESSAGES AS READ
    await Message.updateMany(
      {
        receiver_id: currentUserId,
        sender_id: userId,
        isRead: false,
      },
      { isRead: true, readAt: new Date() }
    );

    // ✅ GET TOTAL COUNT FOR PAGINATION
    const totalMessages = await Message.countDocuments({
      $or: [
        { sender_id: currentUserId, receiver_id: userId },
        { sender_id: userId, receiver_id: currentUserId },
      ],
    });

    console.log(
      `✅ Fetched ${chronologicalMessages.length} messages between ${currentUserId} and ${userId}`
    );

    res.status(200).json({
      success: true,
      messages: chronologicalMessages,
      pagination: {
        limit,
        skip,
        total: totalMessages,
        hasMore: skip + limit < totalMessages,
      },
    });

  } catch (error) {
    console.error("❌ Get Messages Error:", {
      message: error.message,
      stack: error.stack,
    });
    res.status(500).json({
      success: false,
      message: "Server error: " + error.message,
    });
  }
};

/* ─────────────────────────────
   MARK MESSAGES AS READ
   PUT /messages/read/:userId
───────────────────────────── */
exports.markMessagesAsRead = async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUserId = req.user._id;

    console.log(`📖 Marking messages from ${userId} as read for ${currentUserId}`);

    // Mark all unread messages from this user to current user as read
    const result = await Message.updateMany(
      {
        sender_id: userId,
        receiver_id: currentUserId,
        isRead: false,
      },
      {
        isRead: true,
        readAt: new Date(),
      }
    );

    console.log(`✅ Marked ${result.modifiedCount} messages as read`);

    // Emit real-time update via Socket.IO
    const io = req.app.get("io");
    const users = req.app.get("users");

    // Notify both users that messages were read
    io.emit("messagesRead", {
      readBy: currentUserId,
      from: userId,
      timestamp: new Date(),
    });

    res.status(200).json({
      success: true,
      message: `Marked ${result.modifiedCount} messages as read`,
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("❌ Mark Read Error:", error);
    res.status(500).json({
      success: false,
      message: "Server error: " + error.message,
    });
  }
};

/* ─────────────────────────────
   GET ALL CONVERSATIONS (CHAT LIST)
   GET /messages
───────────────────────────── */

exports.getConversations = async (req, res) => {
  try {
    const currentUserId = req.user._id;
    
    console.log("🔍 Getting conversations for user:", currentUserId);

    // ✅ GET UNIQUE USERS WE'VE MESSAGED WITH (Simplified approach)
    const messages = await Message.find({
      $or: [
        { sender_id: currentUserId },
        { receiver_id: currentUserId },
      ],
    })
      .sort({ createdAt: -1 })
      .lean();

    console.log(`📨 Found ${messages.length} total messages for this user`);

    if (messages.length === 0) {
      return res.status(200).json({
        success: true,
        conversations: [],
      });
    }

    // Group messages by conversation partner
    const conversationMap = new Map();

    messages.forEach((msg) => {
      // Determine the "other" user in the conversation
      const otherUserId = 
        msg.sender_id.toString() === currentUserId.toString() 
          ? msg.receiver_id 
          : msg.sender_id;

      const otherUserIdStr = otherUserId.toString();

      // Only keep the most recent message for each conversation
      if (!conversationMap.has(otherUserIdStr)) {
        conversationMap.set(otherUserIdStr, {
          otherUserId,
          lastMessage: msg.content,
          lastMessageTime: msg.createdAt,
          unreadCount: msg.receiver_id.toString() === currentUserId.toString() && !msg.isRead ? 1 : 0,
        });
      } else {
        // Update unread count
        const conv = conversationMap.get(otherUserIdStr);
        if (msg.receiver_id.toString() === currentUserId.toString() && !msg.isRead) {
          conv.unreadCount += 1;
        }
      }
    });

    // Convert map to array
    let conversations = Array.from(conversationMap.values());
    
    console.log(`✅ Found ${conversations.length} unique conversations`);

    // Populate user details for each conversation
    conversations = await Promise.all(
      conversations.map(async (conv) => {
        const user = await User.findById(conv.otherUserId).lean();
        return {
          userId: conv.otherUserId,
          userName: user?.name || "Unknown User",
          userEmail: user?.email || "",
          userRole: user?.role || "volunteer",
          lastMessage: conv.lastMessage,
          lastMessageTime: conv.lastMessageTime,
          unreadCount: conv.unreadCount,
        };
      })
    );

    // Sort by latest message time
    conversations.sort((a, b) => 
      new Date(b.lastMessageTime) - new Date(a.lastMessageTime)
    );

    console.log(`📬 Returning ${conversations.length} conversations:`, conversations);

    res.status(200).json({
      success: true,
      conversations,
    });

  } catch (error) {
    console.error("❌ Get Conversations Error:", {
      message: error.message,
      stack: error.stack,
    });
    res.status(500).json({
      success: false,
      message: "Server error: " + error.message,
    });
  }
};

/* ─────────────────────────────
   DIAGNOSTIC: Check all messages in DB
   GET /messages/diagnostic/all
───────────────────────────── */
exports.getAllMessagesForDiagnostic = async (req, res) => {
  try {
    const allMessages = await Message.find()
      .populate("sender_id", "name email")
      .populate("receiver_id", "name email")
      .sort({ createdAt: -1 })
      .limit(50);

    console.log(`📊 Total messages in DB: ${allMessages.length}`);

    res.status(200).json({
      success: true,
      totalMessages: allMessages.length,
      messages: allMessages,
      currentUserId: req.user._id,
    });
  } catch (error) {
    console.error("❌ Diagnostic Error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};