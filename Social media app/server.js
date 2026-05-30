const fs = require("fs/promises");
const path = require("path");
const express = requireExpress();

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "db.json");
const EXAMPLE_DATA_FILE = path.join(DATA_DIR, "db.example.json");

app.use(express.json({ limit: "30mb" }));
app.use(express.static(path.join(__dirname, "public")));

async function readDb() {
  await ensureDb();
  const raw = await fs.readFile(DATA_FILE, "utf8");
  return JSON.parse(raw);
}

async function writeDb(db) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(db, null, 2));
}

async function ensureDb() {
  try {
    await fs.access(DATA_FILE);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await fs.mkdir(DATA_DIR, { recursive: true });
    const example = await fs.readFile(EXAMPLE_DATA_FILE, "utf8");
    await fs.writeFile(DATA_FILE, example);
  }
}

function nextId(items, prefix) {
  const max = items.reduce((highest, item) => {
    const value = Number(String(item.id).replace(prefix, ""));
    return Number.isFinite(value) && value > highest ? value : highest;
  }, 0);
  return `${prefix}${max + 1}`;
}

function publicUser(user, db) {
  if (!user) return null;
  const followerCount = db.follows.filter((follow) => follow.followingId === user.id).length;
  const followingCount = db.follows.filter((follow) => follow.followerId === user.id).length;
  const postCount = db.posts.filter((post) => post.userId === user.id).length;

  return {
    id: user.id,
    name: user.name,
    username: user.username,
    bio: user.bio,
    avatar: user.avatar,
    photoUrl: user.photoUrl || "",
    location: user.location,
    followerCount,
    followingCount,
    postCount
  };
}

function enrichPost(post, db, viewerId) {
  const user = db.users.find((item) => item.id === post.userId);
  const comments = db.comments
    .filter((comment) => comment.postId === post.id)
    .map((comment) => ({
      ...comment,
      user: publicUser(db.users.find((item) => item.id === comment.userId), db)
    }));

  return {
    ...post,
    user: publicUser(user, db),
    comments,
    likeCount: post.likes.length,
    likedByViewer: post.likes.includes(viewerId)
  };
}

function enrichReel(reel, db, viewerId) {
  const comments = (db.reelComments || [])
    .filter((comment) => comment.reelId === reel.id)
    .map((comment) => ({
      ...comment,
      user: publicUser(db.users.find((item) => item.id === comment.userId), db)
    }));

  return {
    ...reel,
    user: publicUser(db.users.find((user) => user.id === reel.userId), db),
    comments,
    commentCount: comments.length,
    likedByViewer: (reel.likes || []).includes(viewerId),
    likeCount: (reel.likes || []).length
  };
}

function userDisplayName(db, userId) {
  const user = db.users.find((item) => item.id === userId);
  return user?.name || user?.username || "Someone";
}

function addNotification(db, { userId, actorId, type, title, body, entityId }) {
  db.notifications = db.notifications || [];
  db.notifications.push({
    id: nextId(db.notifications, "n"),
    userId,
    actorId,
    type,
    title,
    body,
    entityId: entityId || "",
    read: false,
    createdAt: new Date().toISOString()
  });
}

function unreadForConversation(conversation) {
  if (Array.isArray(conversation.unreadFor)) {
    return conversation.unreadFor;
  }
  if (!conversation.unread) {
    return [];
  }
  const lastMessage = conversation.messages?.[conversation.messages.length - 1];
  return conversation.participantIds.filter((id) => id !== lastMessage?.from);
}

function findUserOrFail(db, id, res) {
  const user = db.users.find((item) => item.id === id);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return null;
  }
  return user;
}

function clearStaleUserReferences(db, userId) {
  db.posts = (db.posts || []).filter((post) => post.userId !== userId);
  db.posts.forEach((post) => {
    post.likes = (post.likes || []).filter((id) => id !== userId);
  });
  db.comments = (db.comments || []).filter((comment) => comment.userId !== userId);
  db.follows = (db.follows || []).filter(
    (follow) => follow.followerId !== userId && follow.followingId !== userId
  );
  db.notifications = (db.notifications || []).filter(
    (notification) => notification.userId !== userId && notification.actorId !== userId
  );
  db.messages = (db.messages || []).filter((message) => !message.participantIds.includes(userId));
  db.reels = (db.reels || []).filter((reel) => reel.userId !== userId);
  db.reels.forEach((reel) => {
    reel.likes = (reel.likes || []).filter((id) => id !== userId);
  });
  db.reelComments = (db.reelComments || []).filter((comment) => comment.userId !== userId);
}

app.get("/api/session", async (req, res) => {
  const db = await readDb();
  const viewer = db.users.find((user) => user.id === req.query.userId) || null;
  res.json({ viewer: publicUser(viewer, db) });
});

app.post("/api/login", async (req, res) => {
  const db = await readDb();
  const username = String(req.body.username || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const user = db.users.find(
    (item) => item.username.toLowerCase() === username && item.password === password
  );

  if (!user) {
    return res.status(401).json({ error: "Invalid username or password" });
  }

  res.json({ viewer: publicUser(user, db) });
});

app.post("/api/signup", async (req, res) => {
  const db = await readDb();
  const name = String(req.body.name || "").trim();
  const username = String(req.body.username || "").trim().toLowerCase().replace(/\s+/g, "");
  const password = String(req.body.password || "");

  if (!name || !username || !password) {
    return res.status(400).json({ error: "Name, username, and password are required" });
  }

  if (db.users.some((user) => user.username.toLowerCase() === username)) {
    return res.status(409).json({ error: "Username is already taken" });
  }

  const user = {
    id: nextId(db.users, "u"),
    name,
    username,
    password,
    bio: "New to WeConnect and ready to share updates.",
    avatar: name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase(),
    photoUrl: "",
    location: "Online"
  };

  clearStaleUserReferences(db, user.id);
  db.users.push(user);
  await writeDb(db);
  res.status(201).json({ viewer: publicUser(user, db) });
});

app.get("/api/feed", async (req, res) => {
  const db = await readDb();
  const viewerId = req.query.viewerId || db.users[0]?.id || "";
  const posts = db.posts
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((post) => enrichPost(post, db, viewerId));

  res.json({ posts });
});

app.post("/api/posts", async (req, res) => {
  const db = await readDb();
  const userId = req.body.userId || db.users[0]?.id;
  const body = String(req.body.body || "").trim();

  if (!body) {
    return res.status(400).json({ error: "Post body is required" });
  }

  if (!findUserOrFail(db, userId, res)) return;

  const post = {
    id: nextId(db.posts, "p"),
    userId,
    body,
    imageUrl: req.body.imageUrl || "",
    createdAt: new Date().toISOString(),
    likes: []
  };

  db.posts.push(post);
  await writeDb(db);
  res.status(201).json({ post: enrichPost(post, db, userId) });
});

app.post("/api/posts/:postId/edit", async (req, res) => {
  const db = await readDb();
  const viewerId = req.body.userId || db.users[0]?.id;
  const body = String(req.body.body || "").trim();
  const post = db.posts.find((item) => item.id === req.params.postId);

  if (!post) {
    return res.status(404).json({ error: "Post not found" });
  }

  if (!body) {
    return res.status(400).json({ error: "Post text is required" });
  }

  if (!findUserOrFail(db, viewerId, res)) return;

  if (post.userId !== viewerId) {
    return res.status(403).json({ error: "You can only edit your own posts" });
  }

  post.body = body;
  post.updatedAt = new Date().toISOString();
  await writeDb(db);
  res.json({ post: enrichPost(post, db, viewerId) });
});

app.post("/api/posts/:postId/delete", async (req, res) => {
  const db = await readDb();
  const viewerId = req.body.userId || db.users[0]?.id;
  const post = db.posts.find((item) => item.id === req.params.postId);

  if (!post) {
    return res.status(404).json({ error: "Post not found" });
  }

  if (!findUserOrFail(db, viewerId, res)) return;

  if (post.userId !== viewerId) {
    return res.status(403).json({ error: "You can only delete your own posts" });
  }

  db.posts = db.posts.filter((item) => item.id !== post.id);
  db.comments = (db.comments || []).filter((comment) => comment.postId !== post.id);
  db.notifications = (db.notifications || []).filter((notification) => notification.entityId !== post.id);

  await writeDb(db);
  res.json({ ok: true, postId: post.id });
});

app.post("/api/posts/:postId/like", async (req, res) => {
  const db = await readDb();
  const viewerId = req.body.userId || db.users[0]?.id;
  const post = db.posts.find((item) => item.id === req.params.postId);

  if (!post) {
    return res.status(404).json({ error: "Post not found" });
  }

  if (!findUserOrFail(db, viewerId, res)) return;

  const alreadyLiked = post.likes.includes(viewerId);
  post.likes = alreadyLiked
    ? post.likes.filter((id) => id !== viewerId)
    : [...post.likes, viewerId];

  if (!alreadyLiked) {
    const actor = userDisplayName(db, viewerId);
    if (post.userId !== viewerId) {
      addNotification(db, {
        userId: post.userId,
        actorId: viewerId,
        type: "like",
        title: `${actor} liked your post`,
        body: post.body.slice(0, 90) || "Your post got a new like.",
        entityId: post.id
      });
    }
  }

  await writeDb(db);
  res.json({ post: enrichPost(post, db, viewerId) });
});

app.post("/api/posts/:postId/comments", async (req, res) => {
  const db = await readDb();
  const userId = req.body.userId || db.users[0]?.id;
  const body = String(req.body.body || "").trim();
  const post = db.posts.find((item) => item.id === req.params.postId);

  if (!post) {
    return res.status(404).json({ error: "Post not found" });
  }

  if (!body) {
    return res.status(400).json({ error: "Comment body is required" });
  }

  if (!findUserOrFail(db, userId, res)) return;

  const comment = {
    id: nextId(db.comments, "c"),
    postId: post.id,
    userId,
    body,
    createdAt: new Date().toISOString()
  };

  db.comments.push(comment);
  if (post.userId !== userId) {
    addNotification(db, {
      userId: post.userId,
      actorId: userId,
      type: "comment",
      title: `${userDisplayName(db, userId)} commented on your post`,
      body,
      entityId: post.id
    });
  }
  await writeDb(db);
  res.status(201).json({ post: enrichPost(post, db, userId) });
});

app.get("/api/users", async (req, res) => {
  const db = await readDb();
  const viewerId = req.query.viewerId || db.users[0]?.id || "";
  const users = db.users.map((user) => ({
    ...publicUser(user, db),
    isFollowing: db.follows.some(
      (follow) => follow.followerId === viewerId && follow.followingId === user.id
    )
  }));

  res.json({ users });
});

app.get("/api/notifications", async (req, res) => {
  const db = await readDb();
  const viewerId = req.query.viewerId || db.users[0]?.id || "";
  const notifications = (db.notifications || [])
    .filter((notification) => notification.userId === viewerId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  res.json({ notifications });
});

app.post("/api/notifications/read", async (req, res) => {
  const db = await readDb();
  const viewerId = req.body.userId || db.users[0]?.id || "";
  db.notifications = db.notifications || [];
  db.notifications.forEach((notification) => {
    if (notification.userId === viewerId) notification.read = true;
  });
  await writeDb(db);
  res.json({ ok: true });
});

app.get("/api/messages", async (req, res) => {
  const db = await readDb();
  const viewerId = req.query.viewerId || "";

  if (!viewerId || !db.users.some((user) => user.id === viewerId)) {
    return res.json({ conversations: [] });
  }

  const conversations = (db.messages || [])
    .filter((message) => message.participantIds.includes(viewerId))
    .map((message) => ({
      ...message,
      unreadFor: unreadForConversation(message),
      unread: unreadForConversation(message).includes(viewerId),
      participants: message.participantIds.map((id) => publicUser(db.users.find((user) => user.id === id), db))
    }));

  res.json({ conversations });
});

app.post("/api/messages", async (req, res) => {
  const db = await readDb();
  const fromId = req.body.fromId || db.users[0]?.id;
  const toId = req.body.toId;
  const body = String(req.body.body || "").trim();

  if (!body) {
    return res.status(400).json({ error: "Message body is required" });
  }

  if (!findUserOrFail(db, fromId, res) || !findUserOrFail(db, toId, res)) return;

  if (fromId === toId) {
    return res.status(400).json({ error: "You cannot message yourself" });
  }

  db.messages = db.messages || [];
  const conversation = db.messages.find(
    (message) => message.participantIds.includes(fromId) && message.participantIds.includes(toId)
  );
  const entry = {
    from: fromId,
    body,
    createdAt: new Date().toISOString()
  };

  if (conversation) {
    conversation.messages.push(entry);
    conversation.preview = body;
    conversation.unreadFor = [...new Set([...(conversation.unreadFor || []), toId])].filter((id) => id !== fromId);
    conversation.unread = conversation.unreadFor.length > 0;
    conversation.createdAt = entry.createdAt;
  } else {
    db.messages.push({
      id: nextId(db.messages, "m"),
      participantIds: [fromId, toId],
      preview: body,
      unread: true,
      unreadFor: [toId],
      createdAt: entry.createdAt,
      messages: [entry]
    });
  }

  addNotification(db, {
    userId: toId,
    actorId: fromId,
    type: "message",
    title: `New message from ${userDisplayName(db, fromId)}`,
    body,
    entityId: conversation?.id || db.messages[db.messages.length - 1].id
  });

  await writeDb(db);
  const conversations = db.messages
    .filter((message) => message.participantIds.includes(fromId))
    .map((message) => ({
      ...message,
      unreadFor: unreadForConversation(message),
      unread: unreadForConversation(message).includes(fromId),
      participants: message.participantIds.map((id) => publicUser(db.users.find((user) => user.id === id), db))
    }));

  res.status(201).json({ conversations });
});

app.post("/api/messages/:conversationId/read", async (req, res) => {
  const db = await readDb();
  const viewerId = req.body.userId || db.users[0]?.id || "";
  const conversation = (db.messages || []).find((message) => message.id === req.params.conversationId);

  if (!conversation) {
    return res.status(404).json({ error: "Conversation not found" });
  }

  if (!findUserOrFail(db, viewerId, res)) return;

  if (!conversation.participantIds.includes(viewerId)) {
    return res.status(403).json({ error: "You can only read your own conversations" });
  }

  conversation.unreadFor = (conversation.unreadFor || []).filter((id) => id !== viewerId);
  conversation.unread = conversation.unreadFor.length > 0;
  await writeDb(db);
  res.json({ ok: true });
});

app.get("/api/users/:userId", async (req, res) => {
  const db = await readDb();
  const viewerId = req.query.viewerId || db.users[0]?.id || "";
  const user = findUserOrFail(db, req.params.userId, res);
  if (!user) return;

  const posts = db.posts
    .filter((post) => post.userId === user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((post) => enrichPost(post, db, viewerId));

  res.json({
    user: {
      ...publicUser(user, db),
      isFollowing: db.follows.some(
        (follow) => follow.followerId === viewerId && follow.followingId === user.id
      )
    },
    posts
  });
});

app.post("/api/users/:userId/follow", async (req, res) => {
  const db = await readDb();
  const viewerId = req.body.viewerId || db.users[0]?.id;
  const targetId = req.params.userId;

  if (viewerId === targetId) {
    return res.status(400).json({ error: "You cannot follow yourself" });
  }

  if (!findUserOrFail(db, viewerId, res) || !findUserOrFail(db, targetId, res)) return;

  const existing = db.follows.find(
    (follow) => follow.followerId === viewerId && follow.followingId === targetId
  );

  if (existing) {
    db.follows = db.follows.filter((follow) => follow !== existing);
  } else {
    db.follows.push({
      id: nextId(db.follows, "f"),
      followerId: viewerId,
      followingId: targetId,
      createdAt: new Date().toISOString()
    });
    addNotification(db, {
      userId: targetId,
      actorId: viewerId,
      type: "follow",
      title: `${userDisplayName(db, viewerId)} followed you`,
      body: "You have a new follower on WeConnect.",
      entityId: viewerId
    });
  }

  await writeDb(db);
  const user = db.users.find((item) => item.id === targetId);
  res.json({
    user: {
      ...publicUser(user, db),
      isFollowing: !existing
    }
  });
});

app.post("/api/users/:userId/photo", async (req, res) => {
  const db = await readDb();
  const user = findUserOrFail(db, req.params.userId, res);
  if (!user) return;

  const photoUrl = String(req.body.photoUrl || "");
  if (!photoUrl) {
    return res.status(400).json({ error: "Profile photo is required" });
  }

  user.photoUrl = photoUrl;
  await writeDb(db);
  res.json({ user: publicUser(user, db) });
});

app.post("/api/users/:userId/bio", async (req, res) => {
  const db = await readDb();
  const viewerId = req.body.userId || req.params.userId;
  const user = findUserOrFail(db, req.params.userId, res);
  if (!user) return;

  if (!findUserOrFail(db, viewerId, res)) return;

  if (viewerId !== user.id) {
    return res.status(403).json({ error: "You can only update your own bio" });
  }

  const bio = String(req.body.bio || "").trim();
  if (!bio) {
    return res.status(400).json({ error: "Bio cannot be empty" });
  }

  if (bio.length > 160) {
    return res.status(400).json({ error: "Bio must be 160 characters or less" });
  }

  user.bio = bio;
  await writeDb(db);
  res.json({ user: publicUser(user, db) });
});

app.get("/api/reels", async (req, res) => {
  const db = await readDb();
  const viewerId = req.query.viewerId || db.users[0]?.id || "";
  const reels = (db.reels || [])
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((reel) => enrichReel(reel, db, viewerId));

  res.json({ reels });
});

app.post("/api/reels", async (req, res) => {
  const db = await readDb();
  const userId = req.body.userId || db.users[0]?.id;
  const caption = String(req.body.caption || "").trim();
  const mediaUrl = String(req.body.mediaUrl || "");
  const mediaType = req.body.mediaType === "video" ? "video" : "image";

  if (!findUserOrFail(db, userId, res)) return;

  if (!mediaUrl) {
    return res.status(400).json({ error: "Reel media is required" });
  }

  const reel = {
    id: nextId(db.reels || [], "r"),
    userId,
    caption: caption || "New WeConnect reel",
    imageUrl: mediaUrl,
    videoUrl: mediaUrl,
    mediaType,
    comments: 0,
    shares: 0,
    track: mediaType === "video" ? "Uploaded video" : "Uploaded reel",
    createdAt: new Date().toISOString(),
    likes: []
  };

  db.reels = db.reels || [];
  db.reels.push(reel);
  await writeDb(db);
  res.status(201).json({ reel });
});

app.post("/api/reels/:reelId/edit", async (req, res) => {
  const db = await readDb();
  const viewerId = req.body.userId || db.users[0]?.id;
  const caption = String(req.body.caption || "").trim();
  const reel = (db.reels || []).find((item) => item.id === req.params.reelId);

  if (!reel) {
    return res.status(404).json({ error: "Reel not found" });
  }

  if (!caption) {
    return res.status(400).json({ error: "Reel title is required" });
  }

  if (!findUserOrFail(db, viewerId, res)) return;

  if (reel.userId !== viewerId) {
    return res.status(403).json({ error: "You can only edit your own reels" });
  }

  reel.caption = caption;
  reel.updatedAt = new Date().toISOString();
  await writeDb(db);
  res.json({ reel: enrichReel(reel, db, viewerId) });
});

app.post("/api/reels/:reelId/delete", async (req, res) => {
  const db = await readDb();
  const viewerId = req.body.userId || db.users[0]?.id;
  const reel = (db.reels || []).find((item) => item.id === req.params.reelId);

  if (!reel) {
    return res.status(404).json({ error: "Reel not found" });
  }

  if (!findUserOrFail(db, viewerId, res)) return;

  if (reel.userId !== viewerId) {
    return res.status(403).json({ error: "You can only delete your own reels" });
  }

  db.reels = (db.reels || []).filter((item) => item.id !== reel.id);
  db.reelComments = (db.reelComments || []).filter((comment) => comment.reelId !== reel.id);
  db.notifications = (db.notifications || []).filter((notification) => notification.entityId !== reel.id);

  await writeDb(db);
  res.json({ ok: true, reelId: reel.id });
});

app.post("/api/reels/:reelId/like", async (req, res) => {
  const db = await readDb();
  const viewerId = req.body.userId || db.users[0]?.id;
  const reel = (db.reels || []).find((item) => item.id === req.params.reelId);

  if (!reel) {
    return res.status(404).json({ error: "Reel not found" });
  }

  if (!findUserOrFail(db, viewerId, res)) return;

  reel.likes = reel.likes || [];
  const alreadyLiked = reel.likes.includes(viewerId);
  reel.likes = alreadyLiked
    ? reel.likes.filter((id) => id !== viewerId)
    : [...reel.likes, viewerId];

  if (!alreadyLiked) {
    if (reel.userId !== viewerId) {
      addNotification(db, {
        userId: reel.userId,
        actorId: viewerId,
        type: "like",
        title: `${userDisplayName(db, viewerId)} liked your reel`,
        body: reel.caption.slice(0, 90) || "Your reel got a new like.",
        entityId: reel.id
      });
    }
  }

  await writeDb(db);
  res.json({ reel: enrichReel(reel, db, viewerId) });
});

app.post("/api/reels/:reelId/comments", async (req, res) => {
  const db = await readDb();
  const userId = req.body.userId || db.users[0]?.id;
  const body = String(req.body.body || "").trim();
  const reel = (db.reels || []).find((item) => item.id === req.params.reelId);

  if (!reel) {
    return res.status(404).json({ error: "Reel not found" });
  }

  if (!body) {
    return res.status(400).json({ error: "Comment body is required" });
  }

  if (!findUserOrFail(db, userId, res)) return;

  db.reelComments = db.reelComments || [];
  db.reelComments.push({
    id: nextId(db.reelComments, "rc"),
    reelId: reel.id,
    userId,
    body,
    createdAt: new Date().toISOString()
  });

  if (reel.userId !== userId) {
    addNotification(db, {
      userId: reel.userId,
      actorId: userId,
      type: "comment",
      title: `${userDisplayName(db, userId)} commented on your reel`,
      body,
      entityId: reel.id
    });
  }

  await writeDb(db);
  res.status(201).json({ reel: enrichReel(reel, db, userId) });
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`WeConnect running at http://localhost:${PORT}`);
});

function requireExpress() {
  try {
    return require("express");
  } catch (error) {
    return require("./src/express-fallback");
  }
}
