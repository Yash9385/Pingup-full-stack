import fs from "fs";
import imagekit from "../configs/imageKit.js";
import Post from "../models/Post.js";
import User from "../models/User.js";


// ================= ADD POST =================
export const addPost = async (req, res) => {
    try {
        const { userId } = req.auth(); // Clerk ID
        const { content, post_type } = req.body;
        const images = req.files || [];

        // 🔹 Find Mongo user from Clerk ID
        const user = await User.findOne({ clerkId: userId });
        if (!user) return res.json({ success: false, message: "User not found" });

        let image_urls = [];

        if (images.length) {
            image_urls = await Promise.all(
                images.map(async (image) => {
                    const fileBuffer = fs.readFileSync(image.path);

                    const response = await imagekit.upload({
                        file: fileBuffer,
                        fileName: image.originalname,
                        folder: "posts",
                    });

                    return imagekit.url({
                        path: response.filePath,
                        transformation: [
                            { quality: "auto" },
                            { format: "webp" },
                            { width: "1280" },
                        ],
                    });
                })
            );
        }

        await Post.create({
            user: user._id,   // ✅ Mongo ObjectId
            content,
            image_urls,
            post_type,
        });

        res.json({ success: true, message: "Post created successfully" });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};


// ================= GET FEED POSTS =================
export const getFeedPosts = async (req, res) => {
    try {
        const { userId } = req.auth(); // Clerk ID

        // 🔹 Find Mongo user
        const user = await User.findOne({ clerkId: userId });
        if (!user) return res.json({ success: false, message: "User not found" });

        // 🔹 Get all relevant user ObjectIds
        const userIds = [user._id, ...user.connections, ...user.following];

        const posts = await Post.find({ user: { $in: userIds } })
            .populate("user")
            .sort({ createdAt: -1 });

        res.json({ success: true, posts });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};


// ================= LIKE / UNLIKE POST =================
export const likePost = async (req, res) => {
    try {
        const { userId } = req.auth(); // Clerk ID
        const { postId } = req.body;

        const user = await User.findOne({ clerkId: userId });
        if (!user) return res.json({ success: false, message: "User not found" });

        const post = await Post.findById(postId);
        if (!post) return res.json({ success: false, message: "Post not found" });

        const alreadyLiked = post.likes_count.includes(user._id);

        if (alreadyLiked) {
            post.likes_count = post.likes_count.filter(
                (id) => id.toString() !== user._id.toString()
            );
            await post.save();
            res.json({ success: true, message: "Post unliked" });
        } else {
            post.likes_count.push(user._id);
            await post.save();
            res.json({ success: true, message: "Post liked" });
        }
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};
