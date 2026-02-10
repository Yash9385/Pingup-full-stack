import User from "../models/User.js";
import { clerkClient } from "@clerk/express";

export const syncUser = async (req, res, next) => {
  try {
    if (!req.auth) return next();
    const { userId } = req.auth();
    if (!userId) return next();

    const clerkUser = await clerkClient.users.getUser(userId);

    // 🔹 STEP 1: base username clean
    let baseUsername = (clerkUser.username || clerkUser.firstName || "user")
      .toLowerCase()
      .replace(/\s+/g, "");

    let username = baseUsername;
    let count = 1;

    // 🔹 STEP 2: ensure username is unique
    while (true) {
      const existing = await User.findOne({ username });
      if (!existing || existing.clerkId === userId) break;
      username = `${baseUsername}${count++}`;
    }

    // 🔹 STEP 3: upsert user (create or update)
    await User.findOneAndUpdate(
      { clerkId: userId },
      {
        clerkId: userId,
        email: clerkUser.emailAddresses?.[0]?.emailAddress || "",
        username,
        full_name: clerkUser.fullName || "",
        profile_picture: clerkUser.imageUrl || "",
      },
      { upsert: true, new: true }
    );

    next();
  } catch (err) {
    console.log("SYNC ERROR:", err.message);
    next();
  }
};
