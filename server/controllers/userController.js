import imagekit from "../configs/imageKit.js"
import { inngest } from "../inngest/index.js"
import Connection from "../models/Connection.js"
import Post from "../models/Post.js"
import User from "../models/User.js"
import fs from "fs"
import { clerkClient } from "@clerk/express";


// Helper: get Mongo user from Clerk ID
const getMongoUser = async (clerkId) => {
  return await User.findOne({ clerkId });
};


// ================= GET USER DATA =================
export const getUserData = async (req, res) => {
  try {
    const { userId } = req.auth();
    const user = await getMongoUser(userId);

    if (!user) return res.json({ success: false, message: "User not found in DB" });

    res.json({ success: true, user });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};


// ================= UPDATE USER =================
export const updateUserData = async (req, res) => {
  try {
    const { userId } = req.auth();
    let { username, bio, location, full_name } = req.body;

    const tempUser = await getMongoUser(userId);
    if (!tempUser) return res.json({ success: false, message: "User not found" });

    if (!username) username = tempUser.username;

    if (username !== tempUser.username) {
      const exists = await User.findOne({ username });
      if (exists) username = tempUser.username;
    }

    const updatedData = { username, bio, location, full_name };

    const user = await User.findOneAndUpdate(
      { clerkId: userId },
      updatedData,
      { new: true }
    );

    res.json({ success: true, user, message: "Profile updated" });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};


// ================= DISCOVER USERS =================
export const discoverUsers = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { input } = req.body;

    const currentUser = await getMongoUser(userId);

    const users = await User.find({
      $or: [
        { username: new RegExp(input, "i") },
        { email: new RegExp(input, "i") },
        { full_name: new RegExp(input, "i") },
        { location: new RegExp(input, "i") },
      ],
    });

    const filtered = users.filter((u) => u._id.toString() !== currentUser._id.toString());

    res.json({ success: true, users: filtered });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};


// ================= FOLLOW =================
export const followUser = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { id } = req.body;

    const user = await getMongoUser(userId);
    const toUser = await User.findById(id);

    if (!user || !toUser) return res.json({ success: false, message: "User not found" });

    if (user.following.includes(id))
      return res.json({ success: false, message: "Already following" });

    user.following.push(id);
    toUser.followers.push(user._id);

    await user.save();
    await toUser.save();

    res.json({ success: true, message: "Now following" });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};


// ================= UNFOLLOW =================
export const unfollowUser = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { id } = req.body;

    const user = await getMongoUser(userId);
    const toUser = await User.findById(id);

    user.following = user.following.filter((u) => u.toString() !== id);
    toUser.followers = toUser.followers.filter((u) => u.toString() !== user._id.toString());

    await user.save();
    await toUser.save();

    res.json({ success: true, message: "Unfollowed" });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};


// ================= CONNECTION REQUEST =================
export const sendConnectionRequest = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { id } = req.body;

    const user = await getMongoUser(userId);

    const connection = await Connection.findOne({
      $or: [
        { from_user_id: user._id, to_user_id: id },
        { from_user_id: id, to_user_id: user._id },
      ],
    });

    if (connection) return res.json({ success: false, message: "Already requested/connected" });

    const newConnection = await Connection.create({
      from_user_id: user._id,
      to_user_id: id,
    });

    await inngest.send({
      name: "app/connection-request",
      data: { connectionId: newConnection._id },
    });

    res.json({ success: true, message: "Connection request sent" });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};


// ================= GET CONNECTIONS (CRASH FIXED HERE) =================
export const getUserConnections = async (req, res) => {
  try {
    const { userId } = req.auth();
    const user = await getMongoUser(userId).populate("connections followers following");

    if (!user) return res.json({ success: false, message: "User not found in DB" });

    const pending = await Connection.find({
      to_user_id: user._id,
      status: "pending",
    }).populate("from_user_id");

    res.json({
      success: true,
      connections: user.connections,
      followers: user.followers,
      following: user.following,
      pendingConnections: pending.map((p) => p.from_user_id),
    });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};


// ================= ACCEPT CONNECTION =================
export const acceptConnectionRequest = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { id } = req.body;

    const user = await getMongoUser(userId);
    const toUser = await User.findById(id);

    user.connections.push(id);
    toUser.connections.push(user._id);

    await user.save();
    await toUser.save();

    await Connection.findOneAndUpdate(
      { from_user_id: id, to_user_id: user._id },
      { status: "accepted" }
    );

    res.json({ success: true, message: "Connection accepted" });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};


// ================= USER PROFILE =================
export const getUserProfiles = async (req, res) => {
  try {
    const { profileId } = req.body;
    const profile = await User.findById(profileId);
    const posts = await Post.find({ user: profileId }).populate("user");

    res.json({ success: true, profile, posts });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};
