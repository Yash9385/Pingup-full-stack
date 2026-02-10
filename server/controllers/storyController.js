import fs from "fs";
import imagekit from "../configs/imageKit.js";
import Story from "../models/Story.js";
import User from "../models/User.js";
import { inngest } from "../inngest/index.js";


// ================= ADD USER STORY =================
export const addUserStory = async (req, res) => {
    try {
        const { userId } = req.auth(); // Clerk ID
        const { content, media_type, background_color } = req.body;
        const media = req.file;

        // 🔹 Find Mongo user
        const user = await User.findOne({ clerkId: userId });
        if (!user) return res.json({ success: false, message: "User not found" });

        let media_url = "";

        // Upload media if exists
        if (media && (media_type === "image" || media_type === "video")) {
            const fileBuffer = fs.readFileSync(media.path);

            const response = await imagekit.upload({
                file: fileBuffer,
                fileName: media.originalname,
                folder: "stories",
            });

            media_url = response.url;
        }

        // Create story
        const story = await Story.create({
            user: user._id,
            clerkId: userId,   // ⭐ ADD THIS LINE
            content,
            media_url,
            media_type,
            background_color,
        });


        // Schedule story deletion after 24 hours
        await inngest.send({
            name: "app/story.delete",
            data: { storyId: story._id },
        });

        res.json({ success: true });

    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};


// ================= GET STORIES (FEED) =================
export const getStories = async (req, res) => {
    try {
        const { userId } = req.auth(); // Clerk ID

        // 🔹 Find Mongo user
        const user = await User.findOne({ clerkId: userId });
        if (!user) return res.json({ success: false, message: "User not found" });

        // 🔹 Relevant user ObjectIds
        const userIds = [user._id, ...user.connections, ...user.following];

        const stories = await Story.find({ user: { $in: userIds } })
            .populate("user")
            .sort({ createdAt: -1 });

        res.json({ success: true, stories });

    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};


// ================= DELETE STORY =================
export const deleteStory = async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.auth(); // Clerk ID

    const story = await Story.findById(id);
    if (!story) return res.status(404).json({ message: "Story not found" });

    // Match Clerk ID
    if (story.clerkId !== userId)
      return res.status(403).json({ message: "Not authorized" });

    await story.deleteOne();

    res.json({ success: true, message: "Story deleted" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Delete failed" });
  }
};
