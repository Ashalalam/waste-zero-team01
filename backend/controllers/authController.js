const User = require("../models/User");
const bcrypt = require("bcrypt");
const validator = require("validator");
const generateToken = require("../utils/generateToken");


// ================= REGISTER =================
exports.registerUser = async (req, res) => {
  try {
    const { name, email, username, password, role } = req.body;

    if (!name || !email || !username || !password || !role) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const normalizedRole = role.toLowerCase();

    if (!validator.isEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email format",
      });
    }

    if (!validator.isStrongPassword(password)) {
      return res.status(400).json({
        success: false,
        message:
          "Password must be at least 8 characters and include uppercase, lowercase, number, and symbol",
      });
    }

    if (!["volunteer", "ngo", "admin"].includes(normalizedRole)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role",
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User already exists",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name,
      email: normalizedEmail,
      username,
      password: hashedPassword,
      role: normalizedRole,
    });

    const token = generateToken(user._id, user.role);

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        username: user.username,
        role: user.role,
        skills: user.skills,
        location: user.location,
        bio: user.bio,
      },
    });

  } catch (error) {
    console.error("❌ Register Error:", {
      message: error.message,
      code: error.code,
      stack: error.stack,
    });
    
    // Handle specific MongoDB errors
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: "User already exists with this email",
      });
    }
    
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Invalid user data: " + Object.values(error.errors).map(e => e.message).join(", "),
      });
    }
    
    res.status(500).json({
      success: false,
      message: "Server error: " + error.message,
    });
  }
};


// ================= LOGIN =================


exports.loginUser = async (req, res) => {
  try {
    

    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail });


    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid email or password",
      });
    }


    let isMatch = false;

    // If password is hashed
    if (
      typeof user.password === "string" &&
      (user.password.startsWith("$2a$") ||
        user.password.startsWith("$2b$") ||
        user.password.startsWith("$2y$"))
    ) {
      isMatch = await bcrypt.compare(password, user.password);
    } else {
      // Plain text password fallback (for old accounts)
      if (password === user.password) {
        isMatch = true;

        // Upgrade to hashed password automatically
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        user.password = hashedPassword;
        await user.save();

        console.log("Password upgraded to bcrypt hash");
      }
    }

   

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const token = generateToken(user._id, user.role);

    res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        username: user.username,
        role: user.role,
        skills: user.skills,
        location: user.location,
        bio: user.bio,
      },
    });
  } catch (error) {
    console.error("❌ Login Error:", {
      message: error.message,
      code: error.code,
      stack: error.stack,
    });

    res.status(500).json({
      success: false,
      message: "Server error: " + error.message,
    });
  }
};


// ================= GET PROFILE =================
exports.getUserProfile = async (req, res) => {
  try {
    // ✅ Fetch FRESH user data from database instead of using stale JWT data
    const freshUser = await User.findById(req.user._id);
    
    if (!freshUser) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      user: {
        id: freshUser._id,
        name: freshUser.name,
        email: freshUser.email,
        username: freshUser.username,
        role: freshUser.role,
        skills: freshUser.skills,
        location: freshUser.location,
        bio: freshUser.bio,
        profilePic: freshUser.profilePic,
      },
    });
  } catch (error) {
    console.error("❌ Get Profile Error:", error);
    res.status(500).json({
      success: false,
      message: "Server error: " + error.message,
    });
  }
};


// ================= UPDATE PROFILE =================
exports.updateUserProfile = async (req, res) => {
  try {
    const { name, skills, location, bio } = req.body;

    // Find user by ID from token
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Update only provided fields
    if (name !== undefined && name !== "") user.name = name;
    if (skills !== undefined) user.skills = Array.isArray(skills) ? skills : [];
    if (location !== undefined && location !== "") user.location = location;
    if (bio !== undefined && bio !== "") user.bio = bio;

    // Save to database
    const updatedUser = await user.save();
    
    console.log("✅ User profile updated:", {
      userId: updatedUser._id,
      name: updatedUser.name,
      location: updatedUser.location,
      skills: updatedUser.skills,
    });

    // Return updated user data
    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: {
        id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        username: updatedUser.username,
        role: updatedUser.role,
        skills: updatedUser.skills,
        location: updatedUser.location,
        bio: updatedUser.bio,
        profilePic: updatedUser.profilePic,
      },
    });

  } catch (error) {
    console.error("❌ Update Profile Error:", {
      message: error.message,
      code: error.code,
      stack: error.stack,
    });
    
    res.status(500).json({
      success: false,
      message: "Server error: " + error.message,
    });
  }
};


// ================= CHANGE PASSWORD =================
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required",
      });
    }

    if (!validator.isStrongPassword(newPassword)) {
      return res.status(400).json({
        success: false,
        message:
          "Password must be at least 8 characters and include uppercase, lowercase, number, and symbol",
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: "New password cannot be same as current password",
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    user.password = hashedPassword;
    await user.save();

    console.log("✅ Password changed for user:", user._id);

    res.status(200).json({
      success: true,
      message: "Password updated successfully",
    });

  } catch (error) {
    console.error("❌ Change Password Error:", {
      message: error.message,
      code: error.code,
      stack: error.stack,
    });
    res.status(500).json({
      success: false,
      message: "Server error: " + error.message,
    });
  }
};