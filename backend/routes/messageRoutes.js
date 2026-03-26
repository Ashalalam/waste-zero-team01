const express = require("express");
const router = express.Router();

const { sendMessage, getMessages, getConversations, getAllMessagesForDiagnostic, markMessagesAsRead } = require("../controllers/messageController");
const authMiddleware = require("../middleware/authMiddleware");

// 📬 Get all conversations (chat list)
router.get("/", authMiddleware, getConversations);

// 🔍 DIAGNOSTIC: Check all messages in DB (MUST BE BEFORE /:userId)
router.get("/diagnostic/all", authMiddleware, getAllMessagesForDiagnostic);

// ✉️ Send message
router.post("/", authMiddleware, sendMessage);

// � Mark messages as read
router.put("/read/:userId", authMiddleware, markMessagesAsRead);

// �💬 Get conversation with specific user
router.get("/:userId", authMiddleware, getMessages);

module.exports = router;