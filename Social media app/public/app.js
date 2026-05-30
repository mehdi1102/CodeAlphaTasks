const state = {
  viewer: null,
  feed: [],
  users: [],
  notifications: [],
  conversations: [],
  reels: [],
  selectedImage: "",
  activeHashtag: "",
  peopleQuery: "",
  notificationIds: null,
  showSavedOnly: false,
  savedPostIds: [],
  hiddenPostIds: [],
  selectedProfileId: null,
  selectedConversationId: null,
  activeView: "feed"
};

const els = {
  authScreen: document.querySelector("#authScreen"),
  appFrame: document.querySelector("#appFrame"),
  loginForm: document.querySelector("#loginForm"),
  signupForm: document.querySelector("#signupForm"),
  composerAvatar: document.querySelector("#composerAvatar"),
  postForm: document.querySelector("#postForm"),
  postInput: document.querySelector("#postInput"),
  hashtagPopup: document.querySelector("#hashtagPopup"),
  customImageInput: document.querySelector("#customImageInput"),
  reelUploadInput: document.querySelector("#reelUploadInput"),
  dmSearchInput: document.querySelector("#dmSearchInput"),
  dmSearchResults: document.querySelector("#dmSearchResults"),
  peopleSearchInput: document.querySelector("#peopleSearchInput"),
  selectedImagePreview: document.querySelector("#selectedImagePreview"),
  clearSelectedImage: document.querySelector("#clearSelectedImage"),
  savedPostsToggle: document.querySelector("#savedPostsToggle"),
  mediaModal: document.querySelector("#mediaModal"),
  mediaModalClose: document.querySelector("#mediaModalClose"),
  postCounter: document.querySelector("#postCounter"),
  feedList: document.querySelector("#feedList"),
  profileHeader: document.querySelector("#profileHeader"),
  profilePosts: document.querySelector("#profilePosts"),
  peopleGrid: document.querySelector("#peopleGrid"),
  reelsGrid: document.querySelector("#reelsGrid"),
  notificationsList: document.querySelector("#notificationsList"),
  messagesList: document.querySelector("#messagesList"),
  profileShortcut: document.querySelector("#profileShortcut"),
  darkModeToggle: document.querySelector("#darkModeToggle"),
  logoutButton: document.querySelector("#logoutButton"),
  toast: document.querySelector("#toast")
};

const seedFollows = [
  { followerId: "u1", followingId: "u2" },
  { followerId: "u1", followingId: "u3" },
  { followerId: "u3", followingId: "u1" }
];

const starterHashtags = ["WeConnect", "Lifestyle", "Photography", "Reels", "Design", "Friends", "Travel"];
const restoredHiddenUsernames = new Set(["haniahehe", "kashkashaf"]);

function savedPostsKey() {
  return `weconnectSavedPosts:${state.viewer?.id || "guest"}`;
}

function hiddenPostsKey() {
  return `weconnectHiddenPosts:${state.viewer?.id || "guest"}`;
}

function loadPostPrefs() {
  try {
    state.savedPostIds = JSON.parse(localStorage.getItem(savedPostsKey()) || "[]");
    state.hiddenPostIds = JSON.parse(localStorage.getItem(hiddenPostsKey()) || "[]");
  } catch (error) {
    state.savedPostIds = [];
    state.hiddenPostIds = [];
  }
}

function savePostPrefs() {
  localStorage.setItem(savedPostsKey(), JSON.stringify(state.savedPostIds));
  localStorage.setItem(hiddenPostsKey(), JSON.stringify(state.hiddenPostIds));
}

function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
}

function avatar(user, className = "") {
  const safeName = escapeHtml(user.name || user.username || "WeConnect user");
  const safeInitials = escapeHtml(user.avatar || "WC");
  const classes = `avatar ${className}`.trim();
  const photoUrl = user.photoUrl || "";
  if (photoUrl) {
    return `<img class="${classes}" src="${escapeHtml(photoUrl)}" alt="${safeName}" />`;
  }
  return `<span class="${classes}">${safeInitials}</span>`;
}

function localConversationKey() {
  return `weconnectDms:${state.viewer?.id || "guest"}`;
}

function selectedConversationKey() {
  return `weconnectSelectedDm:${state.viewer?.id || "guest"}`;
}

function notificationSeenKey() {
  return `weconnectSeenNotifications:${state.viewer?.id || "guest"}`;
}

function clearUserLocalCache(userId) {
  [
    `weconnectDms:${userId}`,
    `weconnectSelectedDm:${userId}`,
    `weconnectSeenNotifications:${userId}`,
    `weconnectSavedPosts:${userId}`,
    `weconnectHiddenPosts:${userId}`
  ].forEach((key) => localStorage.removeItem(key));
}

function getLocalConversations() {
  try {
    return JSON.parse(localStorage.getItem(localConversationKey()) || "[]");
  } catch (error) {
    return [];
  }
}

function saveLocalConversations(conversations) {
  localStorage.setItem(localConversationKey(), JSON.stringify(conversations));
}

function cacheConversations(conversations) {
  const safeConversations = conversations.map((conversation) => ({
    id: conversation.id,
    participantIds: conversation.participantIds,
    preview: conversation.preview,
    unread: conversation.unread,
    unreadFor: conversation.unreadFor || [],
    createdAt: conversation.createdAt,
    messages: conversation.messages || []
  }));
  saveLocalConversations(safeConversations);
}

function setSelectedConversation(id) {
  state.selectedConversationId = id || null;
  localStorage.removeItem(selectedConversationKey());
  if (id) markConversationRead(id);
}

function loadSeenNotificationIds() {
  try {
    return JSON.parse(localStorage.getItem(notificationSeenKey()) || "[]");
  } catch (error) {
    return [];
  }
}

function saveSeenNotificationIds(ids) {
  localStorage.setItem(notificationSeenKey(), JSON.stringify(ids.slice(0, 120)));
}

function conversationBetween(userId) {
  return state.conversations.find(
    (conversation) =>
      conversation.participantIds.includes(state.viewer.id) && conversation.participantIds.includes(userId)
  );
}

function hydrateConversation(conversation) {
  return {
    ...conversation,
    participants: conversation.participantIds
      .map((id) => state.users.find((user) => user.id === id) || (state.viewer?.id === id ? state.viewer : null))
      .filter(Boolean)
  };
}

function mergeConversations(apiConversations) {
  const combined = [...apiConversations, ...getLocalConversations()];
  const seen = new Map();
  combined.forEach((conversation) => {
    const key = conversation.participantIds.slice().sort().join(":");
    const current = seen.get(key);
    if (!current || new Date(conversation.createdAt) > new Date(current.createdAt)) {
      seen.set(key, hydrateConversation(conversation));
    }
  });
  return [...seen.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function unreadMessageCount() {
  return state.conversations.filter((conversation) => conversation.unread).length;
}

function renderMessagesBadge() {
  const messageButton = document.querySelector('.tab-button[data-view="messages"]');
  const count = unreadMessageCount();
  if (!messageButton) return;
  messageButton.classList.toggle("has-alert", count > 0);
  messageButton.dataset.count = count ? String(count) : "";
}

function markConversationRead(conversationId) {
  const conversation = state.conversations.find((item) => item.id === conversationId);
  if (!conversation || !conversation.unread) {
    renderMessagesBadge();
    return;
  }
  conversation.unread = false;
  conversation.unreadFor = (conversation.unreadFor || []).filter((id) => id !== state.viewer.id);
  cacheConversations(state.conversations);
  renderMessagesBadge();
  if (conversationId.startsWith("local-")) return;
  api(`/api/messages/${conversationId}/read`, {
    method: "POST",
    body: JSON.stringify({ userId: state.viewer.id })
  }).catch(() => {});
}

function followingIdsFor(userId) {
  if (userId === state.viewer.id) {
    return state.users.filter((user) => user.isFollowing).map((user) => user.id);
  }
  return seedFollows.filter((follow) => follow.followerId === userId).map((follow) => follow.followingId);
}

function followerIdsFor(userId) {
  const ids = seedFollows.filter((follow) => follow.followingId === userId).map((follow) => follow.followerId);
  if (state.users.some((user) => user.id === userId && user.isFollowing)) {
    ids.push(state.viewer.id);
  }
  return [...new Set(ids)].filter((id) => id !== userId);
}

function userChips(ids, emptyText) {
  const chips = ids
    .map((id) => state.users.find((user) => user.id === id))
    .filter(Boolean)
    .map(
      (user) => `
        <button class="mini-user-chip" type="button" data-open-profile="${user.id}">
          ${avatar(user, "small")}
          <span>${escapeHtml(user.name.split(" ")[0])}</span>
        </button>
      `
    )
    .join("");
  return chips || `<p class="empty-note">${emptyText}</p>`;
}

function extractHashtags(text) {
  return [...String(text).matchAll(/#([a-z0-9_]+)/gi)].map((match) => match[1]);
}

function allHashtags() {
  const tags = new Set(starterHashtags);
  state.feed.forEach((post) => extractHashtags(post.body).forEach((tag) => tags.add(tag)));
  state.reels.forEach((reel) => extractHashtags(reel.caption).forEach((tag) => tags.add(tag)));
  return [...tags].sort((a, b) => a.localeCompare(b));
}

function postMatchesHashtag(post) {
  if (!state.activeHashtag) return true;
  return extractHashtags(post.body).some((tag) => tag.toLowerCase() === state.activeHashtag.toLowerCase());
}

function postVisibleInFeed(post) {
  if (state.hiddenPostIds.includes(post.id)) return false;
  if (state.showSavedOnly && !state.savedPostIds.includes(post.id)) return false;
  return postMatchesHashtag(post);
}

function restoreHiddenPostsForRequestedUsers() {
  if (!state.hiddenPostIds.length) return;
  const restoreIds = new Set(
    state.feed
      .filter((post) => restoredHiddenUsernames.has(post.user?.username))
      .map((post) => post.id)
  );
  if (!restoreIds.size) return;
  const nextHiddenIds = state.hiddenPostIds.filter((id) => !restoreIds.has(id));
  if (nextHiddenIds.length === state.hiddenPostIds.length) return;
  state.hiddenPostIds = nextHiddenIds;
  savePostPrefs();
}

function setHashtagFilter(tag) {
  state.activeHashtag = tag || "";
  document.querySelectorAll("[data-hashtag-filter]").forEach((button) => {
    button.classList.toggle("active", button.dataset.hashtagFilter.toLowerCase() === state.activeHashtag.toLowerCase());
  });
  renderFeed();
  setView("feed");
}

function currentHashtagQuery() {
  const cursor = els.postInput.selectionStart;
  const beforeCursor = els.postInput.value.slice(0, cursor);
  const match = beforeCursor.match(/(^|\s)#([a-z0-9_]*)$/i);
  if (!match) return null;
  return {
    start: cursor - match[2].length - 1,
    end: cursor,
    query: match[2]
  };
}

function renderHashtagPopup() {
  const current = currentHashtagQuery();
  if (!current) {
    els.hashtagPopup.classList.remove("open");
    els.hashtagPopup.innerHTML = "";
    return;
  }

  const suggestions = allHashtags()
    .filter((tag) => tag.toLowerCase().startsWith(current.query.toLowerCase()))
    .slice(0, 6);

  if (!suggestions.length) {
    els.hashtagPopup.classList.remove("open");
    els.hashtagPopup.innerHTML = "";
    return;
  }

  els.hashtagPopup.innerHTML = suggestions
    .map((tag) => `<button type="button" data-insert-hashtag="${escapeHtml(tag)}">${icon("hash")} #${escapeHtml(tag)}</button>`)
    .join("");
  els.hashtagPopup.classList.add("open");
}

function insertHashtag(tag) {
  const current = currentHashtagQuery();
  if (!current) return;
  const value = els.postInput.value;
  const nextValue = `${value.slice(0, current.start)}#${tag} ${value.slice(current.end)}`;
  els.postInput.value = nextValue;
  const nextCursor = current.start + tag.length + 2;
  els.postInput.focus();
  els.postInput.setSelectionRange(nextCursor, nextCursor);
  els.postCounter.textContent = `${els.postInput.value.length}/280`;
  renderHashtagPopup();
}

function setSelectedImage(imageUrl, source = "") {
  state.selectedImage = imageUrl || "";
  document.querySelectorAll("[data-image]").forEach((button) => {
    button.classList.toggle("active", button.dataset.image === state.selectedImage && source !== "upload");
  });
  if (source === "upload") {
    document.querySelectorAll("[data-image]").forEach((button) => button.classList.remove("active"));
  }
  const noImageButton = document.querySelector('[data-image=""]');
  if (!state.selectedImage && noImageButton) {
    noImageButton.classList.add("active");
  }
  renderSelectedImagePreview();
}

function renderSelectedImagePreview() {
  const img = els.selectedImagePreview.querySelector("img");
  if (!state.selectedImage) {
    els.selectedImagePreview.classList.add("hidden");
    img.removeAttribute("src");
    return;
  }
  img.src = state.selectedImage;
  els.selectedImagePreview.classList.remove("hidden");
}

function replacePostInState(post) {
  state.feed = state.feed.map((item) => (item.id === post.id ? post : item));
  renderFeed();
}

function replaceReelInState(reel) {
  state.reels = state.reels.map((item) => (item.id === reel.id ? reel : item));
  renderReels();
}

function replaceUserInState(user) {
  state.users = state.users.map((item) => (item.id === user.id ? { ...item, ...user } : item));
  renderPeople();
  renderDmSearchResults(els.dmSearchInput.value);
}

async function refreshNotificationsOnly() {
  if (!state.viewer) return;
  const [{ notifications }, { conversations }] = await Promise.all([
    api(`/api/notifications?viewerId=${state.viewer.id}`),
    api(`/api/messages?viewerId=${state.viewer.id}`)
  ]);
  const previousNotificationIds = state.notificationIds || loadSeenNotificationIds();
  const seenNotifications = new Set(previousNotificationIds);
  const freshNotifications = state.notificationIds === null
    ? []
    : notifications.filter((notification) => !seenNotifications.has(notification.id));
  state.notifications = notifications;
  state.notificationIds = notifications.map((notification) => notification.id);
  state.conversations = mergeConversations(conversations);
  if (state.selectedConversationId) markConversationRead(state.selectedConversationId);
  cacheConversations(state.conversations);
  saveSeenNotificationIds(state.notificationIds);
  renderNotifications();
  renderMessagesBadge();
  if (state.activeView === "messages") renderMessages();
  if (freshNotifications.length && els.appFrame && !els.appFrame.classList.contains("hidden")) {
    showToast(freshNotifications[0].title);
  }
}

function fileToCompressedDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Please choose an image file."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read this image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not load this image."));
      img.onload = () => {
        const maxEdge = 850;
        const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const context = canvas.getContext("2d");
        context.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read this file."));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

function renderDmSearchResults(query = "") {
  const term = query.trim().toLowerCase();
  if (!term) {
    els.dmSearchResults.innerHTML = "";
    return;
  }

  const matches = state.users
    .filter((user) => user.id !== state.viewer.id)
    .filter(
      (user) =>
        user.name.toLowerCase().includes(term) ||
        user.username.toLowerCase().includes(term)
    )
    .slice(0, 6);

  els.dmSearchResults.innerHTML =
    matches
      .map(
        (user) => `
          <button class="dm-search-result" type="button" data-message-user="${user.id}">
            ${avatar(user, "small")}
            <span>
              <strong>${escapeHtml(user.name)}</strong>
              <small>@${escapeHtml(user.username)}</small>
            </span>
          </button>
        `
      )
      .join("") || '<p class="empty-note">No user found.</p>';
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went wrong");
  return data;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function timeAgo(dateValue) {
  const seconds = Math.floor((Date.now() - new Date(dateValue).getTime()) / 1000);
  const units = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60]
  ];
  const unit = units.find(([, amount]) => seconds >= amount);
  if (!unit) return "just now";
  const value = Math.floor(seconds / unit[1]);
  return `${value} ${unit[0]}${value === 1 ? "" : "s"} ago`;
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => els.toast.classList.remove("show"), 2200);
}

function showApp() {
  els.authScreen.classList.add("hidden");
  els.appFrame.classList.remove("hidden");
}

function showAuth() {
  els.appFrame.classList.add("hidden");
  els.authScreen.classList.remove("hidden");
}

function renderViewer() {
  const user = state.viewer;
  els.composerAvatar.innerHTML = avatar(user, "fill");
  els.profileShortcut.innerHTML = `${avatar(user, "small")}<span>${escapeHtml(user.name.split(" ")[0])}</span>`;
}

function clearAppDataForSwitch() {
  state.feed = [];
  state.users = [];
  state.notifications = [];
  state.conversations = [];
  state.reels = [];
  state.activeHashtag = "";
  state.peopleQuery = "";
  state.notificationIds = null;
  state.showSavedOnly = false;
  state.selectedProfileId = null;
  state.selectedConversationId = null;
  els.peopleSearchInput.value = "";
  els.dmSearchInput.value = "";
  renderFeed();
  renderPeople();
  renderReels();
  renderNotifications();
  renderMessages();
  renderDmSearchResults("");
}

function postTemplate(post) {
  const saved = state.savedPostIds.includes(post.id);
  const ownPost = post.user.id === state.viewer.id;
  const comments = post.comments
    .map(
      (comment) => `
      <div class="comment">
        ${avatar(comment.user, "comment-avatar")}
        <div>
          <div class="comment-meta"><strong>${escapeHtml(comment.user.name)}</strong> - ${timeAgo(comment.createdAt)}</div>
          <p>${escapeHtml(comment.body)}</p>
        </div>
      </div>
    `
    )
    .join("");

  return `
    <article class="post-card" data-post-id="${post.id}">
      <div class="post-top">
          <div class="profile-row">
          ${avatar(post.user, post.user.id === state.viewer.id ? "" : "alt")}
          <div>
            <h3>${escapeHtml(post.user.name)}</h3>
            <div class="meta">@${escapeHtml(post.user.username)} - ${timeAgo(post.createdAt)}</div>
          </div>
        </div>
      </div>
      <p class="post-body">${escapeHtml(post.body)}</p>
      ${
        post.imageUrl
          ? `<div class="post-media-wrap" data-preview-image="${escapeHtml(post.imageUrl)}" data-dbl-like="${post.id}">
              <img class="post-image" src="${escapeHtml(post.imageUrl)}" alt="WeConnect post image" />
              <div class="heart-burst">${icon("heart")}</div>
            </div>`
          : ""
      }
      <div class="post-actions">
        <button class="action-icon-button ${post.likedByViewer ? "active" : ""}" type="button" data-like="${post.id}" aria-label="${post.likedByViewer ? "Unlike" : "Like"} post" title="${post.likedByViewer ? "Liked" : "Like"}">
          ${icon("heart")} <span>${post.likeCount}</span>
        </button>
        <button class="action-icon-button" type="button" data-toggle-comments="${post.id}" aria-label="Show comments" title="Comments">
          ${icon("comment")} <span>${post.comments.length}</span>
        </button>
        <button class="action-icon-button ${saved ? "active save-active" : ""}" type="button" data-save-post="${post.id}" aria-label="${saved ? "Unsave" : "Save"} post" title="${saved ? "Saved" : "Save"}">
          ${icon("bookmark")}
        </button>
        ${
          ownPost
            ? `<button class="action-icon-button" type="button" data-edit-post="${post.id}" aria-label="Edit post" title="Edit post">${icon("edit")}</button>
               <button class="action-icon-button danger-action" type="button" data-delete-post="${post.id}" aria-label="Delete post" title="Delete">${icon("trash")}</button>`
            : ""
        }
      </div>
      <div class="comment-panel" id="comments-${post.id}">
        <div class="comments">${comments || '<p class="empty-note">No comments yet.</p>'}</div>
        <form class="comment-form" data-comment-form="${post.id}">
          <input maxlength="160" name="body" placeholder="Write a comment..." aria-label="Comment on post" />
          <button class="primary-button icon-only-mobile" type="submit">${icon("send")} <span>Send</span></button>
        </form>
      </div>
    </article>
  `;
}

function renderFeed() {
  const posts = state.feed.filter(postVisibleInFeed);
  const heading = document.querySelector("#feedView .section-head p");
  if (heading) {
    heading.textContent = state.showSavedOnly
      ? "Your saved posts."
      : state.activeHashtag
      ? `Showing posts tagged #${state.activeHashtag}.`
      : "Latest posts from people on WeConnect.";
  }
  els.savedPostsToggle?.classList.toggle("active", state.showSavedOnly);
  els.feedList.innerHTML =
    posts.map(postTemplate).join("") ||
    `<article class="empty-state"><h3>${state.showSavedOnly ? "No saved posts yet" : `No posts for #${escapeHtml(state.activeHashtag)}`}</h3><p>${state.showSavedOnly ? "Tap the bookmark on a post to save it here." : "Try another hashtag or create a post with this tag."}</p><button class="ghost-button" type="button" data-clear-feed-filter>Clear filter</button></article>`;
}

async function renderProfile() {
  const profileId = state.selectedProfileId || state.viewer.id;
  const { user, posts } = await api(`/api/users/${profileId}?viewerId=${state.viewer.id}`);
  const isViewer = user.id === state.viewer.id;
  const followingIds = followingIdsFor(user.id);
  const followerIds = followerIdsFor(user.id);
  els.profileHeader.innerHTML = `
    <article class="profile-hero">
      <div class="profile-cover"></div>
      <div class="profile-row profile-main">
        ${avatar(user, "large")}
        <div>
          <h1>${escapeHtml(user.name)}</h1>
          <div class="meta">@${escapeHtml(user.username)} - ${escapeHtml(user.location)}</div>
        </div>
      </div>
      <p class="profile-bio-text">${escapeHtml(user.bio)}</p>
      <div class="profile-actions">
        ${
          isViewer
            ? `<span class="profile-badge">Your profile</span>
               <label class="image-upload-choice profile-photo-upload">
                 ${icon("image")}
                 Update PFP
                 <input data-profile-photo-input type="file" accept="image/*" />
               </label>
               <button class="ghost-button" type="button" data-edit-bio>${icon("edit")} Edit Bio</button>`
            : `<button class="primary-button" type="button" data-message-user="${user.id}">${icon("message")} Message</button>
               <button class="follow-button ${user.isFollowing ? "following" : ""}" data-follow="${user.id}" type="button">${icon(user.isFollowing ? "users" : "plus")} ${user.isFollowing ? "Following" : "Follow"}</button>`
        }
      </div>
      ${
        isViewer
          ? `<form class="bio-edit-form hidden" data-bio-form>
              <textarea name="bio" maxlength="160" aria-label="Update bio">${escapeHtml(user.bio)}</textarea>
              <div class="bio-edit-actions">
                <span class="meta" data-bio-count>${String(user.bio || "").length}/160</span>
                <button class="ghost-button" type="button" data-cancel-bio>Cancel</button>
                <button class="primary-button" type="submit">${icon("send")} Save</button>
              </div>
            </form>`
          : ""
      }
      <div class="stats">
        <div class="stat"><strong>${user.postCount}</strong><span>Posts</span></div>
        <div class="stat"><strong>${user.followerCount}</strong><span>Followers</span></div>
        <div class="stat"><strong>${user.followingCount}</strong><span>Following</span></div>
      </div>
      <div class="profile-network">
        <section>
          <h3>Followers</h3>
          <div class="mini-user-row">${userChips(followerIds, "No followers shown yet.")}</div>
        </section>
        <section>
          <h3>Following</h3>
          <div class="mini-user-row">${userChips(followingIds, "Not following anyone yet.")}</div>
        </section>
      </div>
    </article>
  `;
  els.profilePosts.innerHTML = posts.filter((post) => !state.hiddenPostIds.includes(post.id)).map(postTemplate).join("");
}

function renderPeople() {
  const term = state.peopleQuery.trim().toLowerCase();
  const users = state.users.filter(
    (user) =>
      !term ||
      user.name.toLowerCase().includes(term) ||
      user.username.toLowerCase().includes(term) ||
      String(user.bio || "").toLowerCase().includes(term)
  );

  els.peopleGrid.innerHTML =
    users
    .map((user) => {
      const isViewer = user.id === state.viewer.id;
      return `
        <article class="person-card">
          <div class="person-top">
            <div class="profile-row">
              ${avatar(user, isViewer ? "" : "alt")}
              <div>
                <h3>${escapeHtml(user.name)}</h3>
                <div class="meta">@${escapeHtml(user.username)}</div>
              </div>
            </div>
          </div>
          <p>${escapeHtml(user.bio)}</p>
          <div class="stats">
            <div class="stat"><strong>${user.postCount}</strong><span>Posts</span></div>
            <div class="stat"><strong>${user.followerCount}</strong><span>Followers</span></div>
            <div class="stat"><strong>${user.followingCount}</strong><span>Following</span></div>
          </div>
          <div class="person-actions">
            <button class="ghost-button" type="button" data-open-profile="${user.id}">${icon("user")} View Profile</button>
            ${
              isViewer
                ? `<span class="profile-badge person-self-badge">${icon("user")} You</span>`
                : `<button class="primary-button" type="button" data-message-user="${user.id}">${icon("message")} Message</button>
                   <button class="follow-button ${user.isFollowing ? "following" : ""}" data-follow="${user.id}" type="button">${icon(user.isFollowing ? "users" : "plus")} ${user.isFollowing ? "Following" : "Follow"}</button>`
            }
          </div>
        </article>
      `;
    })
    .join("") || `<article class="empty-state"><h3>No people found</h3><p>Try another name or username.</p></article>`;
}

function renderReels() {
  if (!state.reels.length) {
    els.reelsGrid.innerHTML = `
      <article class="empty-state">
        <h3>No reels yet</h3>
        <p>Upload the first WeConnect reel and it will stay visible for every account.</p>
      </article>
    `;
    return;
  }

  els.reelsGrid.innerHTML = state.reels
    .map((reel) => {
      const user = reel.user || state.users.find((item) => item.id === reel.userId) || state.viewer;
      const likeCount = reel.likeCount ?? (Array.isArray(reel.likes) ? reel.likes.length : reel.likes || 0);
      const reelComments = Array.isArray(reel.comments) ? reel.comments : [];
      const commentCount = reel.commentCount ?? reelComments.length ?? reel.comments ?? 0;
      const ownReel = reel.userId === state.viewer.id;
      const comments = reelComments
        .map(
          (comment) => `
            <div class="comment reel-comment">
              ${avatar(comment.user, "comment-avatar")}
              <div>
                <div class="comment-meta"><strong>${escapeHtml(comment.user.name)}</strong> - ${timeAgo(comment.createdAt)}</div>
                <p>${escapeHtml(comment.body)}</p>
              </div>
            </div>
          `
        )
        .join("");
      return `
        <article class="reel-card" style="--reel-image: url('${escapeHtml(reel.videoUrl || reel.imageUrl)}')">
          ${
            reel.mediaType === "video"
              ? `<video class="reel-media" src="${escapeHtml(reel.videoUrl)}" autoplay muted loop playsinline></video>`
              : `<img class="reel-media" src="${escapeHtml(reel.videoUrl || reel.imageUrl)}" alt="${escapeHtml(reel.caption)}" />`
          }
          <div class="reel-shade"></div>
          <div class="reel-info">
            <div class="profile-row">
              ${avatar(user, "small")}
              <div>
                <h3>${escapeHtml(user.name)}</h3>
                <span>@${escapeHtml(user.username)} - ${escapeHtml(reel.track)}</span>
              </div>
            </div>
            <p>${escapeHtml(reel.caption)}</p>
          </div>
          <div class="reel-actions">
            <button class="reel-action ${reel.likedByViewer ? "active" : ""}" type="button" data-reel-like="${reel.id}" aria-label="Like reel" title="Like reel">${icon("heart")}<span>${likeCount}</span></button>
            <button class="reel-action" type="button" data-toggle-reel-comments="${reel.id}" aria-label="Reel comments" title="Comments">${icon("comment")}<span>${commentCount}</span></button>
            <button class="reel-action" type="button" data-reel-share="${reel.id}" aria-label="Share reel" title="Share reel">${icon("share")}<span>${reel.shares}</span></button>
            ${
              ownReel
                ? `<button class="reel-action" type="button" data-edit-reel="${reel.id}" aria-label="Edit reel title" title="Edit reel title">${icon("edit")}</button>
                   <button class="reel-action danger-action" type="button" data-delete-reel="${reel.id}" aria-label="Delete reel" title="Delete reel">${icon("trash")}</button>`
                : ""
            }
          </div>
          <div class="reel-comment-panel" id="reel-comments-${reel.id}">
            <div class="comments">${comments || '<p class="empty-note">No reel comments yet.</p>'}</div>
            <form class="comment-form" data-reel-comment-form="${reel.id}">
              <input maxlength="160" name="body" placeholder="Write a comment..." aria-label="Comment on reel" />
              <button class="primary-button icon-only-mobile" type="submit">${icon("send")} <span>Send</span></button>
            </form>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderNotifications() {
  const notificationButton = document.querySelector('.tab-button[data-view="notifications"]');
  const unreadCount = state.notifications.filter((notification) => !notification.read).length;
  if (notificationButton) {
    notificationButton.classList.toggle("has-alert", unreadCount > 0);
    notificationButton.dataset.count = unreadCount ? String(unreadCount) : "";
  }

  els.notificationsList.innerHTML =
    state.notifications
    .map(
      (notification) => `
        <article class="activity-card ${notification.read ? "" : "unread"}">
          <div class="activity-icon">${icon(notification.type === "comment" ? "comment" : notification.type === "follow" ? "users" : notification.type === "message" ? "message" : "heart")}</div>
          <div>
            <h3>${escapeHtml(notification.title)}</h3>
            <p>${escapeHtml(notification.body)}</p>
            <span class="meta">${timeAgo(notification.createdAt)}</span>
          </div>
        </article>
      `
    )
    .join("") || '<article class="empty-state"><h3>No notifications yet</h3><p>New messages, likes, comments, and follows will appear here.</p></article>';
}

function renderMessages() {
  renderMessagesBadge();
  const selected = state.selectedConversationId
    ? state.conversations.find((conversation) => conversation.id === state.selectedConversationId)
    : null;
  const activeThread = selected
    ? `
      <article class="dm-thread">
        <div class="dm-thread-head">
          <button class="icon-button dm-back-button" type="button" data-close-thread aria-label="Back to inbox">Back</button>
          ${avatar(selected.participants.find((user) => user.id !== state.viewer.id) || selected.participants[0], "alt")}
          <div>
            <h3>${escapeHtml((selected.participants.find((user) => user.id !== state.viewer.id) || selected.participants[0]).name)}</h3>
            <span class="meta">Private conversation</span>
          </div>
        </div>
        <div class="thread-preview">
          ${selected.messages
            .map((message) => `<p class="bubble ${message.from === state.viewer.id ? "mine" : ""}">${escapeHtml(message.body)}</p>`)
            .join("")}
        </div>
        <form class="quick-reply" data-dm-form="${selected.id}">
          <input name="body" placeholder="Type a private message..." aria-label="Private message" />
          <button class="primary-button" type="submit">${icon("send")} Send</button>
        </form>
      </article>
    `
    : "";

  const inboxRows = state.conversations
    .map((conversation) => {
      const other = conversation.participants.find((user) => user.id !== state.viewer.id) || conversation.participants[0];
      const lastMessage = conversation.messages[conversation.messages.length - 1];
      return `
        <button class="message-row ${conversation.unread ? "unread" : ""}" type="button" data-select-conversation="${conversation.id}">
          <div class="profile-row">
            ${avatar(other, "alt")}
            <div>
              <h3>${escapeHtml(other.name)}${conversation.unread ? '<span class="unread-dot" aria-label="Unread message"></span>' : ""}</h3>
              <p>${escapeHtml(lastMessage?.body || conversation.preview)}</p>
            </div>
          </div>
          <span class="message-time">${timeAgo(lastMessage?.createdAt || conversation.createdAt)}</span>
        </button>
      `;
    })
    .join("");

  els.messagesList.innerHTML =
    activeThread ||
    `<div class="inbox-list">${inboxRows || '<p class="empty-note">Open a profile and press Message to start a private DM.</p>'}</div>`;
}

async function refreshReelsOnly() {
  if (!state.viewer) return;
  const { reels } = await api(`/api/reels?viewerId=${state.viewer.id}`);
  state.reels = reels;
  renderReels();
}

async function refreshAll({ includeReels = true } = {}) {
  const viewerId = state.viewer.id;
  const [{ viewer }, { posts }, { users }, { notifications }, { conversations }, reelsResult] = await Promise.all([
    api(`/api/session?userId=${viewerId}`),
    api(`/api/feed?viewerId=${viewerId}`),
    api(`/api/users?viewerId=${viewerId}`),
    api(`/api/notifications?viewerId=${viewerId}`),
    api(`/api/messages?viewerId=${viewerId}`),
    includeReels ? api(`/api/reels?viewerId=${viewerId}`) : Promise.resolve({ reels: state.reels })
  ]);

  if (!viewer) {
    localStorage.removeItem("weconnectUserId");
    showAuth();
    return;
  }

  state.viewer = viewer;
  loadPostPrefs();
  state.feed = posts;
  state.users = users;
  restoreHiddenPostsForRequestedUsers();
  state.notifications = notifications;
  state.notificationIds = notifications.map((notification) => notification.id);
  saveSeenNotificationIds(state.notificationIds);
  state.conversations = mergeConversations(conversations);
  state.reels = reelsResult.reels;
  cacheConversations(state.conversations);
  if (
    state.selectedConversationId &&
    !state.conversations.some((conversation) => conversation.id === state.selectedConversationId)
  ) {
    const selectedParticipants = getLocalConversations().find((conversation) => conversation.id === state.selectedConversationId)?.participantIds;
    const matchingConversation = selectedParticipants
      ? state.conversations.find((conversation) =>
          selectedParticipants.every((participantId) => conversation.participantIds.includes(participantId))
        )
      : null;
    setSelectedConversation(matchingConversation?.id || state.selectedConversationId);
  }
  renderViewer();
  renderFeed();
  renderPeople();
  renderReels();
  renderNotifications();
  renderMessages();
  renderDmSearchResults(els.dmSearchInput.value);
  if (state.activeView === "profile") await renderProfile();
}

function setView(view) {
  state.activeView = view;
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === view && button.classList.contains("tab-button"));
  });
  document.querySelectorAll(".content-view").forEach((section) => {
    section.classList.toggle("active", section.id === `${view}View`);
  });
  if (view === "profile") renderProfile();
  if (view === "notifications" && state.viewer) {
    api("/api/notifications/read", {
      method: "POST",
      body: JSON.stringify({ userId: state.viewer.id })
    })
      .then(() => {
        state.notifications = state.notifications.map((notification) => ({ ...notification, read: true }));
        renderNotifications();
      })
      .catch(() => {});
  }
}

function openProfile(userId) {
  state.selectedProfileId = userId;
  setView("profile");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function ensureLocalConversation(userId) {
  const existing = conversationBetween(userId);
  if (existing) return existing;

  const target = state.users.find((user) => user.id === userId);
  const conversation = hydrateConversation({
    id: `local-${Date.now()}`,
    participantIds: [state.viewer.id, userId],
    preview: `Started a private chat with ${target?.name || "this profile"}.`,
    unread: false,
    createdAt: new Date().toISOString(),
    messages: []
  });
  const locals = getLocalConversations();
  locals.unshift(conversation);
  saveLocalConversations(locals);
  state.conversations = mergeConversations(state.conversations);
  return conversation;
}

function openMessage(userId) {
  if (userId === state.viewer.id) {
    showToast("This is your own profile.");
    return;
  }
  const conversation = ensureLocalConversation(userId);
  setSelectedConversation(conversation.id);
  renderMessages();
  setView("messages");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function sendPrivateMessage(conversationId, body) {
  const conversation = state.conversations.find((item) => item.id === conversationId);
  if (!conversation || !body.trim()) return;

  const other = conversation.participantIds.find((id) => id !== state.viewer.id);
  const entry = {
    from: state.viewer.id,
    body: body.trim(),
    createdAt: new Date().toISOString()
  };

  try {
    const { conversations } = await api("/api/messages", {
      method: "POST",
      body: JSON.stringify({ fromId: state.viewer.id, toId: other, body: entry.body })
    });
    state.conversations = mergeConversations(conversations);
    cacheConversations(state.conversations);
    const saved = conversationBetween(other);
    if (saved) setSelectedConversation(saved.id);
  } catch (error) {
    const locals = getLocalConversations();
    let local = locals.find((item) => item.id === conversation.id);
    if (!local) {
      local = {
        id: conversation.id.startsWith("local-") ? conversation.id : `local-${Date.now()}`,
        participantIds: conversation.participantIds,
        preview: entry.body,
        unread: false,
        createdAt: entry.createdAt,
        messages: conversation.messages.slice()
      };
      locals.unshift(local);
    }
    local.messages.push(entry);
    local.preview = entry.body;
    local.createdAt = entry.createdAt;
    saveLocalConversations(locals);
    state.conversations = mergeConversations(state.conversations);
    cacheConversations(state.conversations);
  }

  if (!conversationBetween(other)) {
    setSelectedConversation(conversationId);
  }
  renderMessages();
  showToast("Private message sent.");
}

async function authenticate(viewer) {
  if (!viewer) {
    localStorage.removeItem("weconnectUserId");
    showAuth();
    return;
  }
  state.viewer = viewer;
  localStorage.setItem("weconnectUserId", viewer.id);
  loadPostPrefs();
  clearAppDataForSwitch();
  renderViewer();
  showApp();
  setView("feed");
  await refreshAll({ includeReels: false });
  window.setTimeout(() => {
    refreshReelsOnly().catch(() => {});
  }, 0);
}

async function restoreSession() {
  const userId = localStorage.getItem("weconnectUserId");
  const dark = localStorage.getItem("weconnectTheme") === "dark";
  document.body.classList.toggle("dark", dark);
  els.darkModeToggle.innerHTML = icon(dark ? "sun" : "moon");
  if (!userId) return showAuth();

  const { viewer } = await api(`/api/session?userId=${userId}`);
  if (!viewer) {
    localStorage.removeItem("weconnectUserId");
    return showAuth();
  }
  await authenticate(viewer);
}

document.querySelectorAll("[data-auth-mode]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-auth-mode]").forEach((item) => item.classList.remove("active"));
    document.querySelectorAll(".auth-form").forEach((form) => form.classList.remove("active"));
    button.classList.add("active");
    document.querySelector(`#${button.dataset.authMode}Form`).classList.add("active");
  });
});

els.loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(els.loginForm);
  const { viewer } = await api("/api/login", {
    method: "POST",
    body: JSON.stringify({
      username: form.get("username"),
      password: form.get("password")
    })
  });
  await authenticate(viewer);
});

els.signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(els.signupForm);
  const { viewer } = await api("/api/signup", {
    method: "POST",
    body: JSON.stringify({
      name: form.get("name"),
      username: form.get("username"),
      password: form.get("password")
    })
  });
  clearUserLocalCache(viewer.id);
  await authenticate(viewer);
});

els.postInput.addEventListener("input", () => {
  els.postCounter.textContent = `${els.postInput.value.length}/280`;
  renderHashtagPopup();
});

els.postInput.addEventListener("click", renderHashtagPopup);

els.postInput.addEventListener("blur", () => {
  window.setTimeout(() => els.hashtagPopup.classList.remove("open"), 160);
});

els.customImageInput.addEventListener("change", async () => {
  const [file] = els.customImageInput.files;
  if (!file) return;
  try {
    const dataUrl = await fileToCompressedDataUrl(file);
    setSelectedImage(dataUrl, "upload");
    showToast("Custom image selected.");
  } catch (error) {
    showToast(error.message);
  }
});

document.addEventListener("change", async (event) => {
  const input = event.target.closest("[data-profile-photo-input]");
  if (!input) return;
  const [file] = input.files;
  if (!file) return;
  try {
    const dataUrl = await fileToCompressedDataUrl(file);
    await api(`/api/users/${state.viewer.id}/photo`, {
      method: "POST",
      body: JSON.stringify({ photoUrl: dataUrl })
    });
    input.value = "";
    await refreshAll();
    showToast("Profile photo updated everywhere.");
  } catch (error) {
    showToast(error.message);
  }
});

els.reelUploadInput.addEventListener("change", async () => {
  const [file] = els.reelUploadInput.files;
  if (!file) return;
  try {
    if (file.size > 24 * 1024 * 1024) {
      showToast("Choose a reel under 24MB.");
      return;
    }
    const isVideo = file.type.startsWith("video/");
    const mediaUrl = await fileToDataUrl(file);
    await api("/api/reels", {
      method: "POST",
      body: JSON.stringify({
        userId: state.viewer.id,
        caption: file.name.replace(/\.[^.]+$/, "") || "My uploaded reel",
        mediaUrl,
        mediaType: isVideo ? "video" : "image"
      })
    });
    els.reelUploadInput.value = "";
    await refreshAll();
    setView("reels");
    showToast("Reel uploaded.");
  } catch (error) {
    showToast("Could not upload this reel.");
  }
});

els.dmSearchInput.addEventListener("input", () => {
  renderDmSearchResults(els.dmSearchInput.value);
});

document.addEventListener("input", (event) => {
  const bioInput = event.target.closest('[name="bio"]');
  if (!bioInput || !bioInput.closest("[data-bio-form]")) return;
  const count = bioInput.closest("[data-bio-form]").querySelector("[data-bio-count]");
  if (count) count.textContent = `${bioInput.value.length}/160`;
});

els.peopleSearchInput.addEventListener("input", () => {
  state.peopleQuery = els.peopleSearchInput.value;
  renderPeople();
});

els.clearSelectedImage.addEventListener("click", () => {
  els.customImageInput.value = "";
  setSelectedImage("");
});

els.postForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const body = els.postInput.value.trim();
  if (!body) return showToast("Write something before posting.");

  const { post } = await api("/api/posts", {
    method: "POST",
    body: JSON.stringify({ userId: state.viewer.id, body, imageUrl: state.selectedImage })
  });
  els.postInput.value = "";
  els.customImageInput.value = "";
  setSelectedImage("");
  els.postCounter.textContent = "0/280";
  state.feed = [post, ...state.feed.filter((item) => item.id !== post.id)];
  renderFeed();
  showToast("Post published.");
});

document.addEventListener("click", async (event) => {
  const tab = event.target.closest("[data-view]");
  const like = event.target.closest("[data-like]");
  const editPost = event.target.closest("[data-edit-post]");
  const savePost = event.target.closest("[data-save-post]");
  const deletePost = event.target.closest("[data-delete-post]");
  const previewImage = event.target.closest("[data-preview-image]");
  const follow = event.target.closest("[data-follow]");
  const imageChoice = event.target.closest("[data-image]");
  const hashtagFilter = event.target.closest("[data-hashtag-filter]");
  const clearHashtag = event.target.closest("[data-clear-hashtag]");
  const clearFeedFilter = event.target.closest("[data-clear-feed-filter]");
  const savedPostsToggle = event.target.closest("#savedPostsToggle");
  const insertHashtagButton = event.target.closest("[data-insert-hashtag]");
  const toggleComments = event.target.closest("[data-toggle-comments]");
  const reelLike = event.target.closest("[data-reel-like]");
  const reelShare = event.target.closest("[data-reel-share]");
  const toggleReelComments = event.target.closest("[data-toggle-reel-comments]");
  const editReel = event.target.closest("[data-edit-reel]");
  const deleteReel = event.target.closest("[data-delete-reel]");
  const openProfileButton = event.target.closest("[data-open-profile]");
  const messageUser = event.target.closest("[data-message-user]");
  const selectConversation = event.target.closest("[data-select-conversation]");
  const closeThread = event.target.closest("[data-close-thread]");
  const editBio = event.target.closest("[data-edit-bio]");
  const cancelBio = event.target.closest("[data-cancel-bio]");
  const reply = event.target.closest("[data-reply]");

  if (tab) {
    if (tab.id === "profileShortcut") {
      state.selectedProfileId = state.viewer.id;
    }
    if (tab.dataset.view === "messages" || state.activeView === "messages") {
      setSelectedConversation(null);
      renderMessages();
    }
    setView(tab.dataset.view);
  }

  if (hashtagFilter) {
    const tag = hashtagFilter.dataset.hashtagFilter;
    state.showSavedOnly = false;
    setHashtagFilter(state.activeHashtag.toLowerCase() === tag.toLowerCase() ? "" : tag);
  }

  if (clearHashtag) {
    setHashtagFilter("");
  }

  if (savedPostsToggle) {
    state.showSavedOnly = !state.showSavedOnly;
    if (state.showSavedOnly) state.activeHashtag = "";
    renderFeed();
    setView("feed");
  }

  if (clearFeedFilter) {
    state.activeHashtag = "";
    state.showSavedOnly = false;
    renderFeed();
  }

  if (insertHashtagButton) {
    insertHashtag(insertHashtagButton.dataset.insertHashtag);
  }

  if (openProfileButton) {
    openProfile(openProfileButton.dataset.openProfile);
  }

  if (messageUser) {
    openMessage(messageUser.dataset.messageUser);
    els.dmSearchInput.value = "";
    renderDmSearchResults("");
  }

  if (selectConversation) {
    setSelectedConversation(selectConversation.dataset.selectConversation);
    renderMessages();
    setView("messages");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (closeThread) {
    setSelectedConversation(null);
    renderMessages();
    setView("messages");
  }

  if (editBio) {
    const form = document.querySelector("[data-bio-form]");
    form?.classList.remove("hidden");
    form?.querySelector("textarea")?.focus();
  }

  if (cancelBio) {
    const form = cancelBio.closest("[data-bio-form]");
    form?.classList.add("hidden");
    const textarea = form?.elements.bio;
    if (textarea) textarea.value = state.viewer.bio || "";
    const count = form?.querySelector("[data-bio-count]");
    if (count) count.textContent = `${String(state.viewer.bio || "").length}/160`;
  }

  if (imageChoice) {
    els.customImageInput.value = "";
    setSelectedImage(imageChoice.dataset.image);
  }

  if (like) {
    const count = like.querySelector("span");
    const wasLiked = like.classList.contains("active");
    like.classList.toggle("active", !wasLiked);
    like.setAttribute("aria-label", wasLiked ? "Like post" : "Unlike post");
    if (count) count.textContent = String(Math.max(0, Number(count.textContent || 0) + (wasLiked ? -1 : 1)));
    api(`/api/posts/${like.dataset.like}/like`, {
      method: "POST",
      body: JSON.stringify({ userId: state.viewer.id })
    })
      .then(({ post }) => replacePostInState(post))
      .catch(() => {
        like.classList.toggle("active", wasLiked);
        if (count) count.textContent = String(Math.max(0, Number(count.textContent || 0) + (wasLiked ? 1 : -1)));
        showToast("Could not update like.");
      });
  }

  if (editPost) {
    const post = state.feed.find((item) => item.id === editPost.dataset.editPost);
    const body = window.prompt("Edit post text", post?.body || "");
    if (body === null) return;
    const trimmed = body.trim();
    if (!trimmed) return showToast("Post text cannot be empty.");
    const { post: updatedPost } = await api(`/api/posts/${editPost.dataset.editPost}/edit`, {
      method: "POST",
      body: JSON.stringify({ userId: state.viewer.id, body: trimmed })
    });
    replacePostInState(updatedPost);
    showToast("Post updated.");
  }

  if (savePost) {
    const postId = savePost.dataset.savePost;
    state.savedPostIds = state.savedPostIds.includes(postId)
      ? state.savedPostIds.filter((id) => id !== postId)
      : [...state.savedPostIds, postId];
    savePostPrefs();
    renderFeed();
    showToast(state.savedPostIds.includes(postId) ? "Post saved." : "Post removed from saved.");
  }

  if (deletePost) {
    const postId = deletePost.dataset.deletePost;
    const card = deletePost.closest(".post-card");
    card?.remove();
    try {
      await api(`/api/posts/${postId}/delete`, {
        method: "POST",
        body: JSON.stringify({ userId: state.viewer.id })
      });
      state.feed = state.feed.filter((post) => post.id !== postId);
      state.savedPostIds = state.savedPostIds.filter((id) => id !== postId);
      state.hiddenPostIds = state.hiddenPostIds.filter((id) => id !== postId);
      savePostPrefs();
      renderFeed();
      if (state.activeView === "profile") await renderProfile();
      showToast("Post deleted.");
    } catch (error) {
      renderFeed();
      if (state.activeView === "profile") await renderProfile();
      showToast("Could not delete post.");
    }
  }

  if (previewImage && !event.target.closest("button")) {
    const img = els.mediaModal.querySelector("img");
    img.src = previewImage.dataset.previewImage;
    els.mediaModal.classList.remove("hidden");
  }

  if (follow) {
    const wasFollowing = follow.classList.contains("following");
    follow.classList.toggle("following", !wasFollowing);
    follow.innerHTML = `${icon(!wasFollowing ? "users" : "plus")} ${!wasFollowing ? "Following" : "Follow"}`;
    api(`/api/users/${follow.dataset.follow}/follow`, {
      method: "POST",
      body: JSON.stringify({ viewerId: state.viewer.id })
    })
      .then(({ user }) => replaceUserInState(user))
      .catch(() => {
        follow.classList.toggle("following", wasFollowing);
        follow.innerHTML = `${icon(wasFollowing ? "users" : "plus")} ${wasFollowing ? "Following" : "Follow"}`;
        showToast("Could not update follow.");
      });
  }

  if (toggleComments) {
    const panel = document.querySelector(`#comments-${toggleComments.dataset.toggleComments}`);
    panel.classList.toggle("open");
    toggleComments.classList.toggle("open", panel.classList.contains("open"));
    if (panel.classList.contains("open")) {
      panel.querySelector("input").focus();
    }
  }

  if (reelLike) {
    const count = reelLike.querySelector("span");
    const wasLiked = reelLike.classList.contains("active");
    reelLike.classList.toggle("active", !wasLiked);
    if (count) count.textContent = String(Math.max(0, Number(count.textContent || 0) + (wasLiked ? -1 : 1)));
    api(`/api/reels/${reelLike.dataset.reelLike}/like`, {
      method: "POST",
      body: JSON.stringify({ userId: state.viewer.id })
    })
      .then(({ reel }) => replaceReelInState(reel))
      .catch(() => {
        reelLike.classList.toggle("active", wasLiked);
        if (count) count.textContent = String(Math.max(0, Number(count.textContent || 0) + (wasLiked ? 1 : -1)));
        showToast("Could not update reel like.");
      });
  }

  if (toggleReelComments) {
    const panel = document.querySelector(`#reel-comments-${toggleReelComments.dataset.toggleReelComments}`);
    panel.classList.toggle("open");
    toggleReelComments.classList.toggle("open", panel.classList.contains("open"));
    if (panel.classList.contains("open")) {
      panel.querySelector("input").focus();
    }
  }

  if (editReel) {
    const reel = state.reels.find((item) => item.id === editReel.dataset.editReel);
    const caption = window.prompt("Edit reel title", reel?.caption || "");
    if (caption === null) return;
    const trimmed = caption.trim();
    if (!trimmed) return showToast("Reel title cannot be empty.");
    const { reel: updatedReel } = await api(`/api/reels/${editReel.dataset.editReel}/edit`, {
      method: "POST",
      body: JSON.stringify({ userId: state.viewer.id, caption: trimmed })
    });
    replaceReelInState(updatedReel);
    showToast("Reel title updated.");
  }

  if (deleteReel) {
    const reelId = deleteReel.dataset.deleteReel;
    const card = deleteReel.closest(".reel-card");
    card?.remove();
    try {
      await api(`/api/reels/${reelId}/delete`, {
        method: "POST",
        body: JSON.stringify({ userId: state.viewer.id })
      });
      state.reels = state.reels.filter((reel) => reel.id !== reelId);
      renderReels();
      showToast("Reel deleted.");
    } catch (error) {
      renderReels();
      showToast("Could not delete reel.");
    }
  }

  if (reelShare) {
    const reel = state.reels.find((item) => item.id === reelShare.dataset.reelShare);
    reel.shares += 1;
    reelShare.querySelector("span").textContent = reel.shares;
    showToast("Reel shared.");
  }

  if (reply) showToast("Reply drafted.");
});

document.addEventListener("dblclick", async (event) => {
  const media = event.target.closest("[data-dbl-like]");
  if (!media) return;
  const postId = media.dataset.dblLike;
  media.classList.add("liked-burst");
  window.setTimeout(() => media.classList.remove("liked-burst"), 650);
  const post = state.feed.find((item) => item.id === postId);
  if (post?.likedByViewer) return;
  api(`/api/posts/${postId}/like`, {
    method: "POST",
    body: JSON.stringify({ userId: state.viewer.id })
  })
    .then(({ post: updatedPost }) => replacePostInState(updatedPost))
    .catch(() => showToast("Could not update like."));
});

els.mediaModalClose.addEventListener("click", () => {
  els.mediaModal.classList.add("hidden");
  els.mediaModal.querySelector("img").removeAttribute("src");
});

els.mediaModal.addEventListener("click", (event) => {
  if (event.target === els.mediaModal) {
    els.mediaModalClose.click();
  }
});

document.addEventListener("submit", async (event) => {
  const bioForm = event.target.closest("[data-bio-form]");
  if (bioForm) {
    event.preventDefault();
    const input = bioForm.elements.bio;
    const bio = input.value.trim();
    if (!bio) return showToast("Bio cannot be empty.");
    if (bio.length > 160) return showToast("Bio must stay under 160 characters.");
    const submitButton = bioForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;
    try {
      const { user } = await api(`/api/users/${state.viewer.id}/bio`, {
        method: "POST",
        body: JSON.stringify({ userId: state.viewer.id, bio })
      });
      state.viewer = { ...state.viewer, ...user };
      replaceUserInState(user);
      await renderProfile();
      renderViewer();
      showToast("Bio updated.");
    } catch (error) {
      showToast(error.message || "Could not update bio.");
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
    return;
  }

  const dmForm = event.target.closest("[data-dm-form]");
  if (dmForm) {
    event.preventDefault();
    const input = dmForm.elements.body;
    await sendPrivateMessage(dmForm.dataset.dmForm, input.value);
    input.value = "";
    return;
  }

  const reelCommentForm = event.target.closest("[data-reel-comment-form]");
  if (reelCommentForm) {
    event.preventDefault();
    const input = reelCommentForm.elements.body;
    const submitButton = reelCommentForm.querySelector("button");
    const body = input.value.trim();
    if (!body) return showToast("Comment cannot be empty.");

    input.value = "";
    if (submitButton) submitButton.disabled = true;
    try {
      const { reel } = await api(`/api/reels/${reelCommentForm.dataset.reelCommentForm}/comments`, {
        method: "POST",
        body: JSON.stringify({ userId: state.viewer.id, body })
      });
      replaceReelInState(reel);
      const panel = document.querySelector(`#reel-comments-${reelCommentForm.dataset.reelCommentForm}`);
      panel?.classList.add("open");
    } catch (error) {
      input.value = body;
      showToast("Could not add comment.");
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
    return;
  }

  const form = event.target.closest("[data-comment-form]");
  if (!form) return;

  event.preventDefault();
  const input = form.elements.body;
  const submitButton = form.querySelector("button");
  const body = input.value.trim();
  if (!body) return showToast("Comment cannot be empty.");

  input.value = "";
  if (submitButton) submitButton.disabled = true;
  try {
    const { post } = await api(`/api/posts/${form.dataset.commentForm}/comments`, {
      method: "POST",
      body: JSON.stringify({ userId: state.viewer.id, body })
    });
    replacePostInState(post);
    const panel = document.querySelector(`#comments-${form.dataset.commentForm}`);
    panel?.classList.add("open");
  } catch (error) {
    input.value = body;
    showToast("Could not add comment.");
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
});

els.darkModeToggle.addEventListener("click", () => {
  const dark = !document.body.classList.contains("dark");
  document.body.classList.toggle("dark", dark);
  localStorage.setItem("weconnectTheme", dark ? "dark" : "light");
  els.darkModeToggle.innerHTML = icon(dark ? "sun" : "moon");
});

els.logoutButton.addEventListener("click", () => {
  localStorage.removeItem("weconnectUserId");
  state.notificationIds = null;
  state.viewer = null;
  state.feed = [];
  state.users = [];
  state.notifications = [];
  state.conversations = [];
  state.reels = [];
  state.selectedProfileId = null;
  state.selectedConversationId = null;
  showAuth();
});

restoreSession().catch((error) => {
  localStorage.removeItem("weconnectUserId");
  showAuth();
  showToast(error.message);
});

window.setInterval(async () => {
  if (!state.viewer || els.appFrame.classList.contains("hidden")) return;
  if (window.__weconnectRefreshing) return;
  window.__weconnectRefreshing = true;
  try {
    await refreshNotificationsOnly();
  } catch (error) {
    // Ignore transient polling failures; direct user actions still show errors.
  } finally {
    window.__weconnectRefreshing = false;
  }
}, 12000);
