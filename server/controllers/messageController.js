import fs from "fs";
import imagekit from "../configs/imageKit.js";
import Message from "../models/Message.js";
import User from "../models/User.js";

// Store SSE connections
const connections = {};


// ================= SSE CONTROLLER =================
export const sseController = (req, res) => {
    const { userId } = req.params; // Clerk ID
    console.log("New client connected :", userId);

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("Access-Control-Allow-Origin", "*");

    connections[userId] = res;

    res.write("log: Connected to SSE stream\n\n");

    req.on("close", () => {
        delete connections[userId];
        console.log("Client disconnected");
    });
};


// ================= SEND MESSAGE =================
export const sendMessage = async (req, res) => {
    try {
        const { userId } = req.auth(); // Clerk ID (sender)
        const { to_user_id, text } = req.body; // Clerk ID (receiver)
        const image = req.file;

        // 🔹 Find Mongo users
        const fromUser = await User.findOne({ clerkId: userId });
        const toUser = await User.findOne({ clerkId: to_user_id });

        if (!fromUser || !toUser)
            return res.json({ success: false, message: "User not found" });

        let media_url = "";
        let message_type = image ? "image" : "text";

        if (image) {
            const fileBuffer = fs.readFileSync(image.path);

            const response = await imagekit.upload({
                file: fileBuffer,
                fileName: image.originalname,
                folder: "messages",
            });

            media_url = imagekit.url({
                path: response.filePath,
                transformation: [
                    { quality: "auto" },
                    { format: "webp" },
                    { width: "1280" },
                ],
            });
        }

        // Create message using Mongo ObjectIds
        const message = await Message.create({
            from_user_id: fromUser._id,
            to_user_id: toUser._id,
            text,
            message_type,
            media_url,
        });

        res.json({ success: true, message });

        // Send message to receiver using SSE (Clerk ID channel)
        const messageWithUser = await Message.findById(message._id).populate(
            "from_user_id"
        );

        if (connections[to_user_id]) {
            connections[to_user_id].write(
                `data: ${JSON.stringify(messageWithUser)}\n\n`
            );
        }
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};


// ================= GET CHAT MESSAGES =================
export const getChatMessages = async (req, res) => {
    try {
        const { userId } = req.auth(); // Clerk ID
        const { to_user_id } = req.body; // Clerk ID

        const fromUser = await User.findOne({ clerkId: userId });
        const toUser = await User.findOne({ clerkId: to_user_id });

        if (!fromUser || !toUser)
            return res.json({ success: false, message: "User not found" });

        const messages = await Message.find({
            $or: [
                { from_user_id: fromUser._id, to_user_id: toUser._id },
                { from_user_id: toUser._id, to_user_id: fromUser._id },
            ],
        })
            .populate("from_user_id to_user_id")
            .sort({ created_at: -1 });

        // Mark messages as seen
        await Message.updateMany(
            { from_user_id: toUser._id, to_user_id: fromUser._id },
            { seen: true }
        );

        res.json({ success: true, messages });
    } catch (error) {
        res.json({ success: false, message: error.message });
    }
};


// ================= RECENT MESSAGES =================
export const getUserRecentMessages = async (req, res) => {
    try {
        const { userId } = req.auth(); // Clerk ID
        const user = await User.findOne({ clerkId: userId });

        if (!user)
            return res.json({ success: false, message: "User not found" });

        const messages = await Message.find({ to_user_id: user._id })
            .populate("from_user_id to_user_id")
            .sort({ created_at: -1 });

        res.json({ success: true, messages });
    } catch (error) {
        res.json({ success: false, message: error.message });
    }
};
