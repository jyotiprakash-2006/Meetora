
import httpStatus from "http-status";
import { User } from "../models/user.model.js";
import bcrypt from "bcrypt";
import crypto from "crypto";
import { Meeting } from "../models/meeting.model.js";

// LOGIN
const login = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !password
    ) {
      return res.status(httpStatus.BAD_REQUEST).json({
        success: false,
        message: "Username and password are required"
      });
    }

    const normalizedUsername = username.trim().toLowerCase();
    const user = await User.findOne({ username: normalizedUsername });

    if (!user) {
      return res.status(httpStatus.UNAUTHORIZED).json({
        success: false,
        message: "Invalid username or password"
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      return res.status(httpStatus.UNAUTHORIZED).json({
        success: false,
        message: "Invalid username or password"
      });
    }

    const token = crypto.randomBytes(32).toString("hex");

    user.token = token;
    await user.save();

    return res.status(httpStatus.OK).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        name: user.name,
        username: user.username
      }
    });

  } catch (error) {
    console.error("Login Error:", error);

    return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: "Internal server error"
    });
  }
};


// REGISTER
const register = async (req, res) => {
  try {
    const { name, username, password } = req.body;

    if (
      typeof name !== "string" ||
      typeof username !== "string" ||
      typeof password !== "string" ||
      !name.trim() ||
      !username.trim() ||
      !password
    ) {
      return res.status(httpStatus.BAD_REQUEST).json({
        success: false,
        message: "Name, username and password are required"
      });
    }

    const normalizedUsername = username.trim().toLowerCase();
    const existingUser = await User.findOne({ username: normalizedUsername });

    if (existingUser) {
      return res.status(httpStatus.CONFLICT).json({
        success: false,
        message: "Username already exists"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new User({
      name: name.trim(),
      username: normalizedUsername,
      password: hashedPassword
    });

    await newUser.save();

    return res.status(httpStatus.CREATED).json({
      success: true,
      message: "User registered successfully"
    });

  } catch (error) {
    console.error("Register Error:", error);

    if (error.code === 11000) {
      return res.status(httpStatus.CONFLICT).json({
        success: false,
        message: "Username already exists"
      });
    }

    return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: "Registration failed"
    });
  }
};


// GET USER MEETING HISTORY
const getUserHistory = async (req, res) => {
  try {
    const { token } = req.query;

    if (typeof token !== "string" || !token.trim()) {
      return res.status(httpStatus.BAD_REQUEST).json({
        message: "Token is required"
      });
    }

    const user = await User.findOne({ token: token.trim() }).lean();

    if (!user) {
      return res.status(httpStatus.UNAUTHORIZED).json({
        message: "Invalid token"
      });
    }

    const meetings = await Meeting.find({
      user_id: user.username
    })
      .sort({ date: -1 })
      .lean();

    return res.status(httpStatus.OK).json(meetings);

  } catch (error) {
    console.error("History Error:", error);

    return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
      message: "Unable to fetch meeting history"
    });
  }
};


// ADD MEETING TO HISTORY
const addToHistory = async (req, res) => {
  try {
    const { token, meeting_code } = req.body;

    if (
      typeof token !== "string" ||
      typeof meeting_code !== "string" ||
      !token.trim() ||
      !meeting_code.trim()
    ) {
      return res.status(httpStatus.BAD_REQUEST).json({
        message: "Token and meeting code are required"
      });
    }

    const user = await User.findOne({ token: token.trim() });

    if (!user) {
      return res.status(httpStatus.UNAUTHORIZED).json({
        message: "Invalid token"
      });
    }

    const newMeeting = new Meeting({
      user_id: user.username,
      meetingCode: meeting_code.trim()
    });

    await newMeeting.save();

    return res.status(httpStatus.CREATED).json({
      success: true,
      message: "Meeting added to history"
    });

  } catch (error) {
    console.error("Add History Error:", error);

    return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({
      message: "Unable to add meeting history"
    });
  }
};


export {
  login,
  register,
  getUserHistory,
  addToHistory
};
