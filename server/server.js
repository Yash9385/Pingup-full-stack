import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import connectDB from './configs/db.js';
import { clerkMiddleware } from '@clerk/express';
import { syncUser } from './middleware/syncUser.js';

import { inngest, functions } from './inngest/index.js';
import { serve } from 'inngest/express';

import userRouter from './routes/userRotes.js';
import postRouter from './routes/postRoutes.js';
import storyRouter from './routes/storyRoutes.js';
import messageRouter from './routes/messageRoutes.js';

const app = express();

// 🔥 Connect Database
await connectDB();

// 🔥 Middlewares
app.use(express.json());
app.use(cors());

app.use(clerkMiddleware());  // Clerk authentication
app.use(syncUser);           // Auto create user in MongoDB

// Test route
app.get('/', (req, res) => res.send('Server is running'));

// Inngest
app.use('/api/inngest', serve({ client: inngest, functions }));

// Routes
app.use('/api/user', userRouter);
app.use('/api/post', postRouter);
app.use('/api/story', storyRouter);
app.use('/api/message', messageRouter);

// Server start
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Server is running on port ${PORT}`));
