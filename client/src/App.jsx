import React, { useRef, useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { useUser, useAuth } from "@clerk/clerk-react";
import { useDispatch } from "react-redux";
import toast, { Toaster } from "react-hot-toast";

import Login from "./pages/Login";
import Feed from "./pages/Feed";
import Messages from "./pages/Messages";
import ChatBox from "./pages/ChatBox";
import Connections from "./pages/Connections";
import Discover from "./pages/Discover";
import Profile from "./pages/Profile";
import CreatePost from "./pages/CreatePost";
import Layout from "./pages/Layout";
import Notification from "./components/Notification";

import { fetchUser } from "./features/user/userSlice";
import { fetchConnections } from "./features/connections/connectionsSlice";
import { addMessage } from "./features/messages/messagesSlice";

const App = () => {
  const { user, isLoaded } = useUser(); // ⭐ important
  const { getToken } = useAuth();
  const { pathname } = useLocation();
  const pathnameRef = useRef(pathname);
  const dispatch = useDispatch();

  // ✅ Keep pathname updated for notification logic
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  // ✅ Fetch user + connections
  useEffect(() => {
    const loadData = async () => {
      try {
        if (user) {
          const token = await getToken();
          if (!token) return;

          dispatch(fetchUser(token));
          dispatch(fetchConnections(token));
        }
      } catch (err) {
        console.log("Auth fetch error:", err);
      }
    };

    if (isLoaded) loadData();
  }, [user, isLoaded, getToken, dispatch]);

  // ✅ SSE (Real-time messages)
  useEffect(() => {
    if (!user) return;

    const baseUrl = import.meta.env.VITE_BASEURL;
    if (!baseUrl) {
      console.error("VITE_BASEURL missing in .env");
      return;
    }

    const eventSource = new EventSource(`${baseUrl}/api/message/${user.id}`);

    eventSource.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);

        if (pathnameRef.current === `/messages/${message.from_user_id._id}`) {
          dispatch(addMessage(message));
        } else {
          toast.custom((t) => <Notification t={t} message={message} />, {
            position: "bottom-right",
          });
        }
      } catch (err) {
        console.log("Message parse error:", err);
      }
    };

    eventSource.onerror = (err) => {
      console.log("SSE connection error:", err);
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, [user, dispatch]);

  // ✅ Clerk still loading
  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center h-screen text-xl">
        Loading...
      </div>
    );
  }

  return (
    <>
      <Toaster />
      <Routes>
        <Route path="/" element={!user ? <Login /> : <Layout />}>
          <Route index element={<Feed />} />
          <Route path="messages" element={<Messages />} />
          <Route path="messages/:userId" element={<ChatBox />} />
          <Route path="connections" element={<Connections />} />
          <Route path="discover" element={<Discover />} />
          <Route path="profile" element={<Profile />} />
          <Route path="profile/:profileId" element={<Profile />} />
          <Route path="create-post" element={<CreatePost />} />
        </Route>
      </Routes>
    </>
  );
};

export default App;
