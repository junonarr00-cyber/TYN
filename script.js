// --- DEFAULT AVATAR SVG ---
const DEFAULT_AVATAR = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://w3.org" viewBox="0 0 100 100">' +
  '<rect width="100" height="100" fill="#2b1e66"/>' +
  '<circle cx="50" cy="38" r="18" fill="#a87ffb"/>' +
  '<path d="M20 88 C20 65, 80 65, 80 88" fill="#a87ffb"/>' +
  '</svg>'
);

// --- SAFE STORAGE ---
let memoryUsersDB = {};
let memoryChatsDB = {};
let memoryChatBubblesDB = {};
let memoryBlogDB = [];

function getUsersDB() {
  try {
    const raw = localStorage.getItem('cosmic_users');
    return raw ? JSON.parse(raw) : memoryUsersDB;
  } catch (err) {
    return memoryUsersDB;
  }
}

function setUsersDB(db) {
  memoryUsersDB = db;
  try {
    localStorage.setItem('cosmic_users', JSON.stringify(db));
  } catch (err) {}
}

function getChatsDB() {
  try {
    const raw = localStorage.getItem('cosmic_chats');
    return raw ? JSON.parse(raw) : memoryChatsDB;
  } catch (err) {
    return memoryChatsDB;
  }
}

function setChatsDB(db) {
  memoryChatsDB = db;
  try {
    localStorage.setItem('cosmic_chats', JSON.stringify(db));
  } catch (err) {}
}

function getChatBubblesDB() {
  try {
    const raw = localStorage.getItem('cosmic_chat_bubbles');
    return raw ? JSON.parse(raw) : memoryChatBubblesDB;
  } catch (err) {
    return memoryChatBubblesDB;
  }
}

function setChatBubblesDB(db) {
  memoryChatBubblesDB = db;
  try {
    localStorage.setItem('cosmic_chat_bubbles', JSON.stringify(db));
  } catch (err) {}
}

function getBlogDB() {
  try {
    const raw = localStorage.getItem('cosmic_blog');
    return raw ? JSON.parse(raw) : memoryBlogDB;
  } catch (err) {
    return memoryBlogDB;
  }
}

function setBlogDB(posts) {
  memoryBlogDB = posts;
  try {
    localStorage.setItem('cosmic_blog', JSON.stringify(posts));
  } catch (err) {}
}

// --- GENERATE STARS ---
function initStars() {
  const starsContainer = document.getElementById('stars-bg');
  if (!starsContainer) return;
  starsContainer.innerHTML = '';

  for (let i = 0; i < 110; i++) {
    const star = document.createElement('div');
    star.className = 'star';
    const size = Math.random() * 2.5 + 1;
    star.style.width = size + 'px';
    star.style.height = size + 'px';
    star.style.top = (Math.random() * 100) + '%';
    star.style.left = (Math.random() * 100) + '%';
    star.style.animationDuration = (Math.random() * 3 + 1.5) + 's';
    starsContainer.appendChild(star);
  }
}

// --- STATE ---
let authMode = 'login';
let currentUser = null;
let userData = {
  thoughts: [],
  islands: [],
  achievements: [],
  friends: [],
  bestFriends: [],
  requests: [],
  wall: [],
  profile: { avatar: '', banner: '', pronouns: '', bio: '' }
};
let calDate = new Date();
let selectedCalDateStr = null;
let activeIslandId = null;
let activeGoalId = null;
let activeChatPartner = null;
let viewedPublicUser = null;

let animationFrameId = null;
let bubblesPhysics = [];

let chatBubbleAnimId = null;
let chatBubblesPhysics = [];

let pendingBlogMedia = null;
let mediaRecorder = null;
let audioChunks = [];
let isRecording = false;

function stopBubbleAnimation() {
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
}

function ensureUserSchema(data) {
  const d = data || {};
  return {
    thoughts: Array.isArray(d.thoughts) ? d.thoughts : [],
    islands: Array.isArray(d.islands) ? d.islands : [],
    achievements: Array.isArray(d.achievements) ? d.achievements : [],
    friends: Array.isArray(d.friends) ? d.friends : [],
    bestFriends: Array.isArray(d.bestFriends) ? d.bestFriends : [],
    requests: Array.isArray(d.requests) ? d.requests : [],
    wall: Array.isArray(d.wall) ? d.wall : [],
    profile: d.profile || { avatar: '', banner: '', pronouns: '', bio: '' }
  };
}

function saveUserData() {
  if (!currentUser) return;
  const db = getUsersDB();
  if (!db[currentUser]) {
    db[currentUser] = { password: '', data: userData };
  } else {
    db[currentUser].data = userData;
  }
  setUsersDB(db);
}

// --- AUTHENTICATION ---
function switchAuthTab(mode) {
  authMode = mode;
  document.getElementById('tab-login').classList.toggle('active', mode === 'login');
  document.getElementById('tab-register').classList.toggle('active', mode === 'register');
  document.getElementById('auth-submit-btn').textContent = mode === 'login' ? 'Enter Universe' : 'Create Account';
  document.getElementById('auth-error').textContent = '';
}

function handleAuth(e) {
  if (e) e.preventDefault();
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;
  const errorEl = document.getElementById('auth-error');

  if (!username || !password) {
    errorEl.textContent = 'Please enter both username and password.';
    return;
  }

  const db = getUsersDB();

  if (authMode === 'register') {
    if (db[username]) {
      errorEl.textContent = 'Username already exists!';
      return;
    }
    db[username] = {
      password: password,
      data: ensureUserSchema({})
    };
    setUsersDB(db);
    loginSuccess(username, db[username].data);
  } else {
    if (!db[username] || db[username].password !== password) {
      errorEl.textContent = 'Invalid username or password.';
      return;
    }
    loginSuccess(username, db[username].data);
  }
}

function loginSuccess(username, data) {
  currentUser = username;
  userData = ensureUserSchema(data);
  updateTopBarUser();
  document.getElementById('username').value = '';
  document.getElementById('password').value = '';
  document.getElementById('auth-error').textContent = '';
  goHome();
}

function updateTopBarUser() {
  document.getElementById('welcome-user').textContent = currentUser;
  const miniAv = document.getElementById('hub-mini-avatar');
  miniAv.src = userData.profile.avatar || DEFAULT_AVATAR;
  miniAv.style.display = 'block';

  const badge = document.getElementById('hub-req-badge');
  const reqCount = userData.requests ? userData.requests.length : 0;
  if (reqCount > 0) {
    badge.textContent = reqCount;
    badge.style.display = 'inline-block';
  } else {
    badge.style.display = 'none';
  }
}

function logout() {
  stopVoiceRecordingIfActive();
  stopChatBubbleAnimation();
  stopBubbleAnimation();
  currentUser = null;
  activeChatPartner = null;
  showScreen('auth-screen');
}

// --- NAVIGATION ---
function showScreen(id) {
  const screens = document.querySelectorAll('.screen');
  for (let i = 0; i < screens.length; i++) {
    screens[i].classList.remove('active');
  }
  const target = document.getElementById(id);
  if (target) target.classList.add('active');
}

function goHome() {
  stopBubbleAnimation();
  stopChatBubbleAnimation();
  stopVoiceRecordingIfActive();
  const db = getUsersDB();
  if (currentUser && db[currentUser]) {
    userData = ensureUserSchema(db[currentUser].data);
  }
  updateTopBarUser();
  showScreen('hub-screen');
}

function openSection(section) {
  stopBubbleAnimation();
  stopChatBubbleAnimation();
  stopVoiceRecordingIfActive();
  const db = getUsersDB();
  if (currentUser && db[currentUser]) {
    userData = ensureUserSchema(db[currentUser].data);
  }

  if (section === 'profile') {
    renderProfile();
    showScreen('profile-screen');
  } else if (section === 'blog') {
    const urlInput = document.getElementById('blog-video-url');
    if (urlInput) urlInput.placeholder = 'Optional website or video link (https://...)';
    renderBlogFeed();
    showScreen('blog-screen');
  } else if (section === 'calendar') {
    calDate = new Date();
    renderCalendar();
    showScreen('calendar-screen');
  } else if (section === 'thoughts') {
    renderThoughts();
    showScreen('thoughts-screen');
  } else if (section === 'goals') {
    const searchInput = document.getElementById('global-goal-search');
    const searchRes = document.getElementById('search-results');
    if (searchInput) searchInput.value = '';
    if (searchRes) searchRes.innerHTML = '';
    renderIslands();
    showScreen('goals-screen');
  } else if (section === 'achievements') {
    renderAchievements();
    showScreen('achievements-screen');
  } else if (section === 'friends') {
    const friendInput = document.getElementById('friend-username-input');
    const friendMsg = document.getElementById('friend-msg');
    if (friendInput) friendInput.value = '';
    if (friendMsg) friendMsg.textContent = '';
    renderFriendsAndRequests();
    showScreen('friends-screen');
  }
}

// --- PROFILE, BEST FRIENDS & WALL ---
function handleImageUpload(event, type) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const dataUrl = e.target.result;
    if (type === 'avatar') {
      userData.profile.avatar = dataUrl;
    } else if (type === 'banner') {
      userData.profile.banner = dataUrl;
    }
    saveUserData();
    renderProfile();
    updateTopBarUser();
  };
  reader.readAsDataURL(file);
}

function saveProfileDetails() {
  userData.profile.pronouns = document.getElementById('profile-pronouns-input').value.trim();
  userData.profile.bio = document.getElementById('profile-bio-input').value.trim();
  saveUserData();
  renderProfile();
  const msg = document.getElementById('profile-save-msg');
  msg.textContent = '✨ Profile saved!';
  setTimeout(function() { msg.textContent = ''; }, 2500);
}

function addBestFriend() {
  const select = document.getElementById('best-friend-select');
  const chosen = select.value;
  if (!chosen) return;

  if (userData.bestFriends.indexOf(chosen) === -1) {
    userData.bestFriends.push(chosen);
    saveUserData();
    renderProfile();
  }
}

function removeBestFriend(friendName, ev) {
  if (ev) ev.stopPropagation();
  userData.bestFriends = userData.bestFriends.filter(function(b) { return b !== friendName; });
  saveUserData();
  renderProfile();
}

function renderBestFriendsGrid(containerId, bestiesList, allowRemove) {
const grid = document.getElementById(containerId);
if (!grid) return;
const db = getUsersDB();
const validBesties = bestiesList.filter(function(name) { return !!db[name]; });
if (!validBesties.length) {
grid.innerHTML = 'No best friends selected yet.';
return;
}
grid.innerHTML = '';
validBesties.forEach(function(bName) {
const bProf = ensureUserSchema(db[bName].data).profile;
const card = document.createElement('div');
card.className = 'bestie-card';
card.onclick = function() {
closePublicProfile();
openPublicProfile(bName);
};
const bannerDiv = document.createElement('div');
bannerDiv.className = 'bestie-mini-banner';
if (bProf.banner) {
bannerDiv.style.backgroundImage = 'url("' + bProf.banner + '")';
}
const avatarImg = document.createElement('img');
avatarImg.className = 'bestie-mini-avatar';
avatarImg.src = bProf.avatar || DEFAULT_AVATAR;
const nameSpan = document.createElement('span');
nameSpan.className = 'bestie-name';
nameSpan.textContent = bName;
card.appendChild(bannerDiv);
card.appendChild(avatarImg);
card.appendChild(nameSpan);
if (allowRemove) {
const remBtn = document.createElement('button');
remBtn.type = 'button';
remBtn.className = 'bestie-remove';
remBtn.textContent = '✕';
remBtn.onclick = function(e) { removeBestFriend(bName, e); };
card.appendChild(remBtn);
}
grid.appendChild(card);
});
}
function postToWall(targetUsername, inputId) {
if (!targetUsername) return;
const input = document.getElementById(inputId);
const text = input.value.trim();
if (!text) return;
const db = getUsersDB();
if (!db[targetUsername]) return;
const tData = ensureUserSchema(db[targetUsername].data);
const now = new Date();
tData.wall.unshift({
id: Date.now(),
author: currentUser,
text: text,
createdAt: now.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
});
db[targetUsername].data = tData;
setUsersDB(db);
input.value = '';
if (targetUsername === currentUser) {
userData = tData;
renderProfile();
} else {
openPublicProfile(targetUsername);
}
}
function deleteWallEntry(targetUsername, entryId) {
const db = getUsersDB();
if (!db[targetUsername]) return;
const tData = ensureUserSchema(db[targetUsername].data);
tData.wall = tData.wall.filter(function(w) { return w.id !== entryId; });
db[targetUsername].data = tData;
setUsersDB(db);
if (targetUsername === currentUser) {
userData = tData;
renderProfile();
} else {
openPublicProfile(targetUsername);
}
}
function renderWallList(containerId, targetUsername, wallEntries) {
const box = document.getElementById(containerId);
if (!box) return;
const db = getUsersDB();
if (!wallEntries.length) {
box.innerHTML = 'No wall messages yet.';
return;
}
box.innerHTML = '';
wallEntries.forEach(function(entry) {
const authorRec = db[entry.author];
const authorAv = (authorRec && authorRec.data && authorRec.data.profile && authorRec.data.profile.avatar)
? authorRec.data.profile.avatar : DEFAULT_AVATAR;
const card = document.createElement('div');
card.className = 'wall-entry-card';
const left = document.createElement('div');
left.style.display = 'flex';
left.style.gap = '10px';
left.style.alignItems = 'flex-start';
const img = document.createElement('img');
img.className = 'mini-avatar';
img.style.cursor = 'pointer';
img.src = authorAv;
img.onclick = function() {
closePublicProfile();
openPublicProfile(entry.author);
};
    const content = document.createElement('div');

    const authorTitle = document.createElement('strong');
    authorTitle.style.fontSize = '0.9rem';
    authorTitle.style.cursor = 'pointer';
    authorTitle.textContent = entry.author;
    authorTitle.onclick = function() {
      closePublicProfile();
      openPublicProfile(entry.author);
    };

    const dateSmall = document.createElement('small');
    dateSmall.className = 'thought-date';
    dateSmall.style.marginTop = '1px';
    dateSmall.textContent = entry.createdAt;

    const bodyP = document.createElement('p');
    bodyP.style.marginTop = '4px';
    bodyP.style.fontSize = '0.9rem';
    bodyP.textContent = entry.text;

    content.appendChild(authorTitle);
    content.appendChild(dateSmall);
    content.appendChild(bodyP);

box.appendChild(card);
});
}
function renderProfile() {
const db = getUsersDB();
if (db[currentUser]) {
userData = ensureUserSchema(db[currentUser].data);
}
document.getElementById('profile-display-name').textContent = currentUser;
const pronouns = userData.profile.pronouns;
document.getElementById('profile-pronouns-badge').textContent = pronouns ? pronouns : 'no pronouns set';
document.getElementById('profile-avatar-preview').src = userData.profile.avatar || DEFAULT_AVATAR;
const bannerEl = document.getElementById('profile-banner-preview');
if (userData.profile.banner) {
bannerEl.style.backgroundImage = 'url("' + userData.profile.banner + '")';
} else {
bannerEl.style.backgroundImage = 'linear-gradient(135deg, #3a0ca3, #7209b7, #4361ee)';
}
document.getElementById('profile-pronouns-input').value = userData.profile.pronouns || '';
document.getElementById('profile-bio-input').value = userData.profile.bio || '';
let activeGoalsCount = 0;
userData.islands.forEach(function(isl) {
activeGoalsCount += isl.goals.length;
});
document.getElementById('prof-friends-count').textContent = userData.friends.length;
document.getElementById('prof-goals-count').textContent = activeGoalsCount;
document.getElementById('prof-ach-count').textContent = userData.achievements.length;
document.getElementById('prof-thoughts-count').textContent = userData.thoughts.length;
const select = document.getElementById('best-friend-select');
select.innerHTML = 'Select a friend to add...';
userData.friends.forEach(function(fName) {
if (userData.bestFriends.indexOf(fName) === -1) {
const opt = document.createElement('option');
opt.value = fName;
opt.textContent = fName;
select.appendChild(opt);
}
});
renderBestFriendsGrid('my-best-friends-grid', userData.bestFriends, true);
renderWallList('my-profile-wall-list', currentUser, userData.wall);
}
// --- PUBLIC PROFILE MODAL ---
function openPublicProfile(targetUsername) {
if (!targetUsername) return;
if (targetUsername === currentUser) {
openSection('profile');
return;
}
const db = getUsersDB();
const targetRec = db[targetUsername];
if (!targetRec) return;
viewedPublicUser = targetUsername;
userData = ensureUserSchema(db[currentUser].data);
const tData = ensureUserSchema(targetRec.data);
const tProf = tData.profile;
document.getElementById('pub-username').textContent = targetUsername;
document.getElementById('pub-pronouns').textContent = tProf.pronouns || 'explorer';
document.getElementById('pub-bio').textContent = tProf.bio || 'No bio written yet.';
document.getElementById('pub-avatar').src = tProf.avatar || DEFAULT_AVATAR;
const pubBanner = document.getElementById('pub-banner');
if (tProf.banner) {
pubBanner.style.backgroundImage = 'url("' + tProf.banner + '")';
} else {
pubBanner.style.backgroundImage = 'linear-gradient(135deg, #3a0ca3, #7209b7, #4361ee)';
}
document.getElementById('pub-friends-count').textContent = tData.friends.length;
document.getElementById('pub-ach-count').textContent = tData.achievements.length;
const actionArea = document.getElementById('pub-action-area');
actionArea.innerHTML = '';
if (userData.friends.indexOf(targetUsername) !== -1) {
const chatBtn = document.createElement('button');
chatBtn.className = 'primary-btn';
chatBtn.textContent = '💬 Open Chat';
chatBtn.onclick = function() {
closePublicProfile();
openChatWith(targetUsername);
};
actionArea.appendChild(chatBtn);
} else if (tData.requests.indexOf(currentUser) !== -1) {
actionArea.innerHTML = '⏳ Friend request already sent';
} else if (userData.requests.indexOf(targetUsername) !== -1) {
const accBtn = document.createElement('button');
accBtn.className = 'accept-btn';
accBtn.style.width = '100%';
accBtn.textContent = '✓ Accept Friend Request';
accBtn.onclick = function() {
acceptFriendRequest(targetUsername);
openPublicProfile(targetUsername);
};
actionArea.appendChild(accBtn);
} else {
const addBtn = document.createElement('button');
addBtn.className = 'primary-btn';
addBtn.textContent = '+ Send Friend Request';
addBtn.onclick = function() {
sendRequestToUser(targetUsername);
openPublicProfile(targetUsername);
};
actionArea.appendChild(addBtn);
}
const bestiesSec = document.getElementById('pub-besties-section');
if (tData.bestFriends && tData.bestFriends.length > 0) {
bestiesSec.style.display = 'block';
renderBestFriendsGrid('pub-besties-grid', tData.bestFriends, false);
} else {
bestiesSec.style.display = 'none';
}
renderWallList('pub-wall-list', targetUsername, tData.wall);
document.getElementById('public-profile-modal').classList.add('active');
}
function closePublicProfile() {
document.getElementById('public-profile-modal').classList.remove('active');
viewedPublicUser = null;
}
// --- BLOG ---
function previewBlogMedia(event) {
const file = event.target.files[0];
const previewBox = document.getElementById('blog-media-preview-box');
if (!file) {
pendingBlogMedia = null;
previewBox.innerHTML = '';
return;
}
const isVideo = file.type.startsWith('video/');
const reader = new FileReader();
reader.onload = function(e) {
pendingBlogMedia = {
type: isVideo ? 'video' : 'image',
dataUrl: e.target.result
};
if (isVideo) {
previewBox.innerHTML = '';
} else {
previewBox.innerHTML = '';
}
};
reader.readAsDataURL(file);
}
function cleanVideoId(str) {
return str.split('?')[0].split('&')[0].split('#')[0].split('/')[0];
}
function parseYoutubeEmbed(url) {
if (!url) return null;
let videoId = null;
if (url.indexOf('youtu.be/') !== -1) {
videoId = cleanVideoId(url.split('youtu.be/')[1]);
} else if (url.indexOf('v=') !== -1) {
videoId = cleanVideoId(url.split('v=')[1]);
} else if (url.indexOf('/shorts/') !== -1) {
videoId = cleanVideoId(url.split('/shorts/')[1]);
} else if (url.indexOf('/embed/') !== -1) {
videoId = cleanVideoId(url.split('/embed/')[1]);
}
return videoId ? 'youtube.com' + videoId : null;
}
function normalizeUrl(rawUrl) {
if (!rawUrl) return '';
if (rawUrl.indexOf('http://') === 0 || rawUrl.indexOf('https://') === 0) {
return rawUrl;
}
return 'https://' + rawUrl;
}
function publishBlogPost() {
const textEl = document.getElementById('blog-text-input');
const videoUrlEl = document.getElementById('blog-video-url');
const text = textEl.value.trim();
const rawLink = videoUrlEl.value.trim();
if (!text && !pendingBlogMedia && !rawLink) return;
const posts = getBlogDB();
const now = new Date();
posts.unshift({
id: Date.now(),
author: currentUser,
text: text,
media: pendingBlogMedia,
linkUrl: normalizeUrl(rawLink),
createdAt: now.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
});
setBlogDB(posts);
textEl.value = '';
videoUrlEl.value = '';
document.getElementById('blog-file-input').value = '';
document.getElementById('blog-media-preview-box').innerHTML = '';
pendingBlogMedia = null;
renderBlogFeed();
}
function deleteBlogPost(postId) {
let posts = getBlogDB();
posts = posts.filter(function(p) { return p.id !== postId; });
setBlogDB(posts);
renderBlogFeed();
}
function renderBlogFeed() {
const list = document.getElementById('blog-feed-list');
const posts = getBlogDB();
const db = getUsersDB();
if (!posts.length) {
list.innerHTML = 'No posts in the cosmos yet. Share the first one!';
return;
}
list.innerHTML = '';
posts.forEach(function(post) {
const authorRec = db[post.author];
const authorAv = (authorRec && authorRec.data && authorRec.data.profile && authorRec.data.profile.avatar)
? authorRec.data.profile.avatar
: DEFAULT_AVATAR;
const card = document.createElement('div');
card.className = 'blog-post-card';
const header = document.createElement('div');
header.className = 'blog-post-header';
const authorLink = document.createElement('div');
authorLink.className = 'blog-author-link';
const avImg = document.createElement('img');
avImg.className = 'mini-avatar';
avImg.src = authorAv;
const nameStrong = document.createElement('strong');
nameStrong.textContent = post.author;
authorLink.appendChild(avImg);
authorLink.appendChild(nameStrong);
authorLink.onclick = function() { openPublicProfile(post.author); };
const rightBox = document.createElement('div');
rightBox.className = 'blog-header-right';
const dateSpan = document.createElement('span');
dateSpan.className = 'blog-post-date';
dateSpan.textContent = post.createdAt;
rightBox.appendChild(dateSpan);
if (post.author === currentUser) {
const delBtn = document.createElement('button');
delBtn.className = 'delete-x';
delBtn.textContent = '✕';
delBtn.onclick = function() { deleteBlogPost(post.id); };
rightBox.appendChild(delBtn);
}
header.appendChild(authorLink);
header.appendChild(rightBox);
card.appendChild(header);
if (post.text) {
const p = document.createElement('p');
p.className = 'blog-post-text';
p.textContent = post.text;
card.appendChild(p);
}
const mediaDiv = document.createElement('div');
mediaDiv.className = 'blog-post-media';
if (post.media) {
if (post.media.type === 'video') {
mediaDiv.innerHTML += '';
} else {
mediaDiv.innerHTML += '';
}
}
const savedUrl = post.linkUrl || post.videoUrl || '';
if (savedUrl) {
const ytEmbed = parseYoutubeEmbed(savedUrl);
const lowerUrl = savedUrl.toLowerCase();
if (ytEmbed) {
mediaDiv.innerHTML += '';
} else if (lowerUrl.indexOf('.mp4') !== -1 || lowerUrl.indexOf('.webm') !== -1) {
mediaDiv.innerHTML += '';
} else {
const a = document.createElement('a');
a.className = 'blog-link-card';
a.href = savedUrl;
a.target = '_blank';
a.rel = 'noopener noreferrer';
a.textContent = '🔗 ' + savedUrl;
mediaDiv.appendChild(a);
}
}
if (mediaDiv.innerHTML) card.appendChild(mediaDiv);
list.appendChild(card);
});
}
// --- FRIEND REQUESTS & DIRECT CHAT ---
function sendRequestToUser(targetName) {
const db = getUsersDB();
if (!db[targetName]) return { ok: false, msg: 'Explorer "' + targetName + '" not found.' };
if (targetName === currentUser) return { ok: false, msg: 'You cannot add yourself.' };
userData = ensureUserSchema(db[currentUser].data);
const targetData = ensureUserSchema(db[targetName].data);
if (userData.friends.indexOf(targetName) !== -1) {
return { ok: false, msg: targetName + ' is already your friend.' };
}
if (targetData.requests.indexOf(currentUser) !== -1) {
return { ok: false, msg: 'Request already sent to ' + targetName + '.' };
}
if (userData.requests.indexOf(targetName) !== -1) {
acceptFriendRequest(targetName);
return { ok: true, msg: '✨ You and ' + targetName + ' are now friends!' };
}
targetData.requests.push(currentUser);
db[targetName].data = targetData;
setUsersDB(db);
return { ok: true, msg: '📩 Friend request sent to ' + targetName + '!' };
}
function sendFriendRequest() {
const input = document.getElementById('friend-username-input');
const msgEl = document.getElementById('friend-msg');
const targetName = input.value.trim();
if (!targetName) return;
const res = sendRequestToUser(targetName);
msgEl.className = 'feedback-msg ' + (res.ok ? 'success' : 'error');
msgEl.textContent = res.msg;
if (res.ok) input.value = '';
renderFriendsAndRequests();
}
function acceptFriendRequest(senderName) {
const db = getUsersDB();
if (!db[currentUser]) return;
const meData = ensureUserSchema(db[currentUser].data);
meData.requests = meData.requests.filter(function(r) { return r !== senderName; });
if (meData.friends.indexOf(senderName) === -1) {
meData.friends.push(senderName);
}
db[currentUser].data = meData;
userData = meData;
if (db[senderName]) {
const senderData = ensureUserSchema(db[senderName].data);
senderData.requests = senderData.requests.filter(function(r) { return r !== currentUser; });
if (senderData.friends.indexOf(currentUser) === -1) {
senderData.friends.push(currentUser);
}
db[senderName].data = senderData;
}
setUsersDB(db);
updateTopBarUser();
renderFriendsAndRequests();
}
function declineFriendRequest(senderName) {
const db = getUsersDB();
if (!db[currentUser]) return;
const meData = ensureUserSchema(db[currentUser].data);
meData.requests = meData.requests.filter(function(r) { return r !== senderName; });
db[currentUser].data = meData;
userData = meData;
setUsersDB(db);
updateTopBarUser();
renderFriendsAndRequests();
}
function removeFriend(friendName) {
const db = getUsersDB();
if (db[currentUser]) {
const meData = ensureUserSchema(db[currentUser].data);
meData.friends = meData.friends.filter(function(f) { return f !== friendName; });
meData.bestFriends = meData.bestFriends.filter(function(f) { return f !== friendName; });
db[currentUser].data = meData;
userData = meData;
}
if (db[friendName]) {
const fData = ensureUserSchema(db[friendName].data);
fData.friends = fData.friends.filter(function(f) { return f !== currentUser; });
fData.bestFriends = fData.bestFriends.filter(function(f) { return f !== currentUser; });
db[friendName].data = fData;
}
setUsersDB(db);
renderFriendsAndRequests();
}
function renderFriendsAndRequests() {
const db = getUsersDB();
if (db[currentUser]) {
userData = ensureUserSchema(db[currentUser].data);
}
const reqSection = document.getElementById('incoming-requests-section');
const reqList = document.getElementById('incoming-requests-list');
if (userData.requests.length > 0) {
reqSection.style.display = 'block';
reqList.innerHTML = '';
userData.requests.forEach(function(senderName) {
const sRec = db[senderName];
const sAv = (sRec && sRec.data && sRec.data.profile && sRec.data.profile.avatar)
? sRec.data.profile.avatar : DEFAULT_AVATAR;
const card = document.createElement('div');
card.className = 'friend-card';
const left = document.createElement('div');
left.className = 'friend-left';
left.style.cursor = 'pointer';
left.innerHTML = '' + escapeHtml(senderName) + '';
left.onclick = function() { openPublicProfile(senderName); };
const btns = document.createElement('div');
btns.className = 'friend-actions';
const accBtn = document.createElement('button');
accBtn.type = 'button';
accBtn.className = 'accept-btn';
accBtn.textContent = '✓ Accept';
accBtn.onclick = function() { acceptFriendRequest(senderName); };
const decBtn = document.createElement('button');
decBtn.type = 'button';
decBtn.className = 'decline-btn';
decBtn.textContent = '✕ Decline';
decBtn.onclick = function() { declineFriendRequest(senderName); };
btns.appendChild(accBtn);
btns.appendChild(decBtn);
card.appendChild(left);
card.appendChild(btns);
reqList.appendChild(card);
});
} else {
reqSection.style.display = 'none';
}
const list = document.getElementById('friends-list');
if (!userData.friends.length) {
list.innerHTML = 'No friends yet. Send a request or find explorers on the Blog!';
return;
}
list.innerHTML = '';
userData.friends.forEach(function(friendName) {
const fRec = db[friendName];
const fProf = (fRec && fRec.data && fRec.data.profile) ? fRec.data.profile : {};
const card = document.createElement('div');
card.className = 'friend-card';
const leftDiv = document.createElement('div');
leftDiv.className = 'friend-left';
leftDiv.style.cursor = 'pointer';
leftDiv.title = 'Click to view profile';
leftDiv.onclick = function() { openPublicProfile(friendName); };
const av = document.createElement('img');
av.className = 'mini-avatar';
av.src = fProf.avatar || DEFAULT_AVATAR;
const textDiv = document.createElement('div');
textDiv.innerHTML = '' + escapeHtml(friendName) + '';
leftDiv.appendChild(av);
leftDiv.appendChild(textDiv);
const actionsDiv = document.createElement('div');
actionsDiv.className = 'friend-actions';
const chatBtn = document.createElement('button');
chatBtn.type = 'button';
chatBtn.className = 'view-btn';
chatBtn.textContent = '💬 Chat';
chatBtn.onclick = function() { openChatWith(friendName); };
const delBtn = document.createElement('button');
delBtn.type = 'button';
delBtn.className = 'delete-x';
delBtn.textContent = '✕';
delBtn.onclick = function() { removeFriend(friendName); };
actionsDiv.appendChild(chatBtn);
actionsDiv.appendChild(delBtn);
card.appendChild(leftDiv);
card.appendChild(actionsDiv);
list.appendChild(card);
});
}
function getChatThreadKey(userA, userB) {
return [userA, userB].sort().join('__');
}
function openChatWith(friendName) {
activeChatPartner = friendName;
const db = getUsersDB();
const fRec = db[friendName];
const fProf = (fRec && fRec.data && fRec.data.profile) ? fRec.data.profile : {};
document.getElementById('chat-partner-avatar').src = fProf.avatar || DEFAULT_AVATAR;
document.getElementById('chat-partner-name').textContent = friendName;
document.getElementById('chat-partner-pronouns').textContent = 'Click to view profile';
document.getElementById('chat-message-input').value = '';
document.getElementById('chat-floating-bubble-input').value = '';
renderChatMessages();
showScreen('chat-screen');
setTimeout(function() {
initChatFloatingBubbles();
}, 50);
}
// --- CHAT FLOATING POPPABLE BUBBLES ---
function addChatFloatingBubble() {
if (!activeChatPartner) return;
const input = document.getElementById('chat-floating-bubble-input');
const text = input.value.trim();
if (!text) return;
const bubblesDB = getChatBubblesDB();
const key = getChatThreadKey(currentUser, activeChatPartner);
if (!bubblesDB[key]) bubblesDB[key] = [];
bubblesDB[key].push({
id: Date.now() + Math.floor(Math.random() * 1000),
text: text,
author: currentUser
});
setChatBubblesDB(bubblesDB);
input.value = '';
initChatFloatingBubbles();
}
function popChatFloatingBubble(bubbleId) {
if (!activeChatPartner) return;
const bubblesDB = getChatBubblesDB();
const key = getChatThreadKey(currentUser, activeChatPartner);
if (!bubblesDB[key]) return;
bubblesDB[key] = bubblesDB[key].filter(function(b) { return b.id !== bubbleId; });
setChatBubblesDB(bubblesDB);
initChatFloatingBubbles();
}
function stopChatBubbleAnimation() {
if (chatBubbleAnimId) {
cancelAnimationFrame(chatBubbleAnimId);
chatBubbleAnimId = null;
}
}
function initChatFloatingBubbles() {
stopChatBubbleAnimation();
const layer = document.getElementById('chat-bubbles-layer');
const container = document.getElementById('chat-box-container');
if (!layer || !container || !activeChatPartner) return;
layer.innerHTML = '';
chatBubblesPhysics = [];
const bubblesDB = getChatBubblesDB();
const key = getChatThreadKey(currentUser, activeChatPartner);
const list = bubblesDB[key] || [];
if (!list.length) return;
const boxW = container.clientWidth || 500;
const boxH = container.clientHeight || 500;
const size = 96;
list.forEach(function(item) {
const el = document.createElement('div');
el.className = 'chat-pop-bubble';
el.title = 'Click to pop!';
el.innerHTML = '' + escapeHtml(item.text) + '💥 pop';
el.onclick = function(e) {
e.stopPropagation();
popChatFloatingBubble(item.id);
};
layer.appendChild(el);
chatBubblesPhysics.push({
el: el,
x: Math.random() * Math.max(10, boxW - size),
y: Math.random() * Math.max(10, boxH - size),
vx: (Math.random() > 0.5 ? 1 : -1) * (Math.random() * 1.1 + 0.7),
vy: (Math.random() > 0.5 ? 1 : -1) * (Math.random() * 1.1 + 0.7),
size: size
});
});
function animateChatBubbles() {
const w = container.clientWidth || 500;
const h = container.clientHeight || 500;
for (let i = 0; i < chatBubblesPhysics.length; i++) {
const b = chatBubblesPhysics[i];
b.x += b.vx;
b.y += b.vy;
if (b.x <= 0) { b.x = 0; b.vx *= -1; }
if (b.x + b.size >= w) { b.x = Math.max(0, w - b.size); b.vx *= -1; }
if (b.y <= 0) { b.y = 0; b.vy *= -1; }
if (b.y + b.size >= h) { b.y = Math.max(0, h - b.size); b.vy *= -1; }
b.el.style.transform = 'translate(' + b.x + 'px, ' + b.y + 'px)';
}
chatBubbleAnimId = requestAnimationFrame(animateChatBubbles);
}
animateChatBubbles();
}
// --- CHAT MESSAGES & MEDIA ---
function triggerChatMediaPicker() {
const fileInput = document.getElementById('chat-media-input');
if (fileInput) {
fileInput.value = '';
fileInput.click();
}
}
function pushMessageToThread(msgObj) {
if (!activeChatPartner) return;
const chatsDB = getChatsDB();
const key = getChatThreadKey(currentUser, activeChatPartner);
if (!chatsDB[key]) chatsDB[key] = [];
const now = new Date();
msgObj.sender = currentUser;
msgObj.time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
chatsDB[key].push(msgObj);
setChatsDB(chatsDB);
renderChatMessages();
}
function sendChatMessage() {
const input = document.getElementById('chat-message-input');
const text = input.value.trim();
if (!text) return;
pushMessageToThread({ type: 'text', text: text });
input.value = '';
}
function sendChatMedia(event) {
const file = event.target.files[0];
if (!file || !activeChatPartner) return;
const isVideo = file.type.startsWith('video/');
const reader = new FileReader();
reader.onload = function(e) {
pushMessageToThread({
type: isVideo ? 'video' : 'image',
mediaUrl: e.target.result
});
event.target.value = '';
};
reader.readAsDataURL(file);
}
// --- VOICE RECORDING IN CHAT ---
function stopVoiceRecordingIfActive() {
if (isRecording && mediaRecorder) {
try { mediaRecorder.stop(); } catch (e) {}
}
isRecording = false;
const micBtn = document.getElementById('chat-mic-btn');
if (micBtn) {
micBtn.classList.remove('recording');
micBtn.textContent = '🎤';
}
}
function toggleVoiceRecording() {
if (!activeChatPartner) return;
const micBtn = document.getElementById('chat-mic-btn');
if (isRecording && mediaRecorder) {
mediaRecorder.stop();
isRecording = false;
micBtn.classList.remove('recording');
micBtn.textContent = '🎤';
return;
}
if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
alert('Microphone recording is not supported in this browser.');
return;
}
navigator.mediaDevices.getUserMedia({ audio: true })
.then(function(stream) {
audioChunks = [];
mediaRecorder = new MediaRecorder(stream);
mediaRecorder.ondataavailable = function(e) {
if (e.data && e.data.size > 0) {
audioChunks.push(e.data);
}
};
mediaRecorder.onstop = function() {
stream.getTracks().forEach(function(track) { track.stop(); });
const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
const reader = new FileReader();
reader.onload = function(ev) {
pushMessageToThread({
type: 'audio',
mediaUrl: ev.target.result
});
};
reader.readAsDataURL(audioBlob);
};
mediaRecorder.start();
isRecording = true;
micBtn.classList.add('recording');
micBtn.textContent = '⏹️';
})
.catch(function() {
alert('Microphone permission denied or unavailable.');
});
}
function renderChatMessages() {
if (!activeChatPartner) return;
const area = document.getElementById('chat-messages-area');
const chatsDB = getChatsDB();
const key = getChatThreadKey(currentUser, activeChatPartner);
const messages = chatsDB[key] || [];
if (!messages.length) {
area.innerHTML = 'No messages yet. Say hello to ' + escapeHtml(activeChatPartner) + '!';
return;
}
area.innerHTML = '';
messages.forEach(function(m) {
const isMe = m.sender === currentUser;
const bubble = document.createElement('div');
bubble.className = 'chat-bubble ' + (isMe ? 'me' : 'them');
const msgType = m.type || 'text';
if (msgType === 'text') {
const msgText = document.createElement('div');
msgText.textContent = m.text;
bubble.appendChild(msgText);
} else {
const mediaWrap = document.createElement('div');
mediaWrap.className = 'chat-media-content';
if (msgType === 'image') {
const img = document.createElement('img');
img.src = m.mediaUrl;
mediaWrap.appendChild(img);
} else if (msgType === 'video') {
const vid = document.createElement('video');
vid.src = m.mediaUrl;
vid.controls = true;
mediaWrap.appendChild(vid);
} else if (msgType === 'audio') {
const aud = document.createElement('audio');
aud.src = m.mediaUrl;
aud.controls = true;
mediaWrap.appendChild(aud);
}
bubble.appendChild(mediaWrap);
}
const meta = document.createElement('span');
meta.className = 'chat-time';
meta.textContent = m.sender + ' • ' + m.time;
bubble.appendChild(meta);
area.appendChild(bubble);
});
area.scrollTop = area.scrollHeight;
}
// --- THOUGHTS ---
function formatDateKey(dateObj) {
const y = dateObj.getFullYear();
const m = String(dateObj.getMonth() + 1).padStart(2, '0');
const d = String(dateObj.getDate()).padStart(2, '0');
return y + '-' + m + '-' + d;
}
function addThought() {
const input = document.getElementById('thought-input');
const text = input.value.trim();
if (!text) return;
const now = new Date();
userData.thoughts.unshift({
id: Date.now(),
text: text,
dateKey: formatDateKey(now),
fullDate: now.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
});
input.value = '';
saveUserData();
renderThoughts();
}
function deleteThought(id) {
userData.thoughts = userData.thoughts.filter(function(t) { return t.id !== id; });
saveUserData();
renderThoughts();
if (selectedCalDateStr) showThoughtsForDay(selectedCalDateStr);
}
function renderThoughts() {
const list = document.getElementById('thoughts-list');
if (!userData.thoughts.length) {
list.innerHTML = 'No thoughts recorded yet...';
return;
}
list.innerHTML = '';
userData.thoughts.forEach(function(t) {
const div = document.createElement('div');
div.className = 'thought-item';
div.innerHTML =
'' +
'' + escapeHtml(t.text) + '' +
'' + t.fullDate + '' +
'' +
'✕';
list.appendChild(div);
});
}
// --- CALENDAR ---
function changeMonth(delta) {
calDate.setMonth(calDate.getMonth() + delta);
renderCalendar();
}
function renderCalendar() {
const year = calDate.getFullYear();
const month = calDate.getMonth();
const monthNames = [
'January', 'February', 'March', 'April', 'May', 'June',
'July', 'August', 'September', 'October', 'November', 'December'
];
document.getElementById('calendar-month-year').textContent = monthNames[month] + ' ' + year;
const grid = document.getElementById('calendar-grid');
grid.innerHTML = '';
const firstDay = new Date(year, month, 1).getDay();
const startOffset = firstDay === 0 ? 6 : firstDay - 1;
const daysInMonth = new Date(year, month + 1, 0).getDate();
const todayKey = formatDateKey(new Date());
for (let i = 0; i < startOffset; i++) {
grid.appendChild(document.createElement('div'));
}
for (let d = 1; d <= daysInMonth; d++) {
const dateKey = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
const cell = document.createElement('div');
cell.className = 'cal-day';
cell.textContent = d;
if (dateKey === todayKey) cell.classList.add('today');
if (dateKey === selectedCalDateStr) cell.classList.add('selected');
if (userData.thoughts.some(function(t) { return t.dateKey === dateKey; })) {
cell.classList.add('has-thought');
}
cell.onclick = function() {
selectedCalDateStr = dateKey;
renderCalendar();
showThoughtsForDay(dateKey);
};
grid.appendChild(cell);
}
}
function showThoughtsForDay(dateKey) {
document.getElementById('selected-date-title').textContent = 'Thoughts on ' + dateKey + ':';
const container = document.getElementById('day-thoughts-list');
const matching = userData.thoughts.filter(function(t) { return t.dateKey === dateKey; });
if (!matching.length) {
container.innerHTML = 'No thoughts on this day.';
return;
}
container.innerHTML = matching.map(function(t) {
return (
'' +
'' +
'' + escapeHtml(t.text) + '' +
'' + t.fullDate + '' +
'' +
'✕' +
''
);
}).join('');
}
// --- GOALS & ISLANDS ---
function createIsland() {
const input = document.getElementById('island-name-input');
const name = input.value.trim();
if (!name) return;
userData.islands.push({
id: Date.now(),
name: name,
goals: []
});
input.value = '';
saveUserData();
renderIslands();
}
function renderIslands() {
const grid = document.getElementById('islands-grid');
if (!grid) return;
if (!userData.islands.length) {
grid.innerHTML = 'Create your first goal island above!';
return;
}
grid.innerHTML = '';
userData.islands.forEach(function(isl) {
const card = document.createElement('div');
card.className = 'island-card';
card.innerHTML =
'🏝️ ' + escapeHtml(isl.name) + '' +
'' + isl.goals.length + ' bubbles';
card.onclick = function() { enterIsland(isl.id); };
grid.appendChild(card);
});
}
function searchAllGoals() {
const query = document.getElementById('global-goal-search').value.trim().toLowerCase();
const resultsBox = document.getElementById('search-results');
if (!query) {
resultsBox.innerHTML = '';
return;
}
const matches = [];
userData.islands.forEach(function(isl) {
isl.goals.forEach(function(g) {
if (g.name.toLowerCase().indexOf(query) !== -1) {
matches.push({ island: isl, goal: g });
}
});
});
if (!matches.length) {
resultsBox.innerHTML = 'No matching goals found';
return;
}
resultsBox.innerHTML = matches.map(function(m) {
return (
'' +
'🫧 ' + escapeHtml(m.goal.name) + '' +
'Island: ' + escapeHtml(m.island.name) + '' +
''
);
}).join('');
}
function openGoalFromSearch(islandId, goalId) {
enterIsland(islandId);
openBubbleModal(goalId);
}
// --- ISLAND ARENA & BOUNCING BUBBLES ---
function enterIsland(islandId) {
activeIslandId = islandId;
const island = userData.islands.find(function(i) { return i.id === islandId; });
if (!island) return;
document.getElementById('current-island-title').textContent = '🏝️ ' + island.name;
showScreen('island-detail-screen');
setTimeout(function() {
initBouncingBubbles(island);
}, 50);
}
function addGoalBubble() {
const input = document.getElementById('bubble-goal-input');
const name = input.value.trim();
if (!name) return;
const island = userData.islands.find(function(i) { return i.id === activeIslandId; });
if (!island) return;
island.goals.push({
id: Date.now(),
name: name,
createdAt: Date.now()
});
input.value = '';
saveUserData();
initBouncingBubbles(island);
}
function initBouncingBubbles(island) {
stopBubbleAnimation();
const arena = document.getElementById('island-arena');
arena.innerHTML = '';
bubblesPhysics = [];
const arenaW = arena.clientWidth || window.innerWidth;
const arenaH = arena.clientHeight || (window.innerHeight - 80);
const size = 115;
island.goals.forEach(function(goal) {
const el = document.createElement('div');
el.className = 'goal-bubble';
el.textContent = goal.name;
el.onclick = function() { openBubbleModal(goal.id); };
arena.appendChild(el);
bubblesPhysics.push({
el: el,
x: Math.random() * Math.max(10, arenaW - size),
y: Math.random() * Math.max(10, arenaH - size),
vx: (Math.random() > 0.5 ? 1 : -1) * (Math.random() * 1.2 + 0.8),
vy: (Math.random() > 0.5 ? 1 : -1) * (Math.random() * 1.2 + 0.8),
size: size
});
});
function animate() {
const w = arena.clientWidth || window.innerWidth;
const h = arena.clientHeight || (window.innerHeight - 80);
for (let i = 0; i < bubblesPhysics.length; i++) {
const b = bubblesPhysics[i];
b.x += b.vx;
b.y += b.vy;
if (b.x <= 0) { b.x = 0; b.vx *= -1; }
if (b.x + b.size >= w) { b.x = Math.max(0, w - b.size); b.vx *= -1; }
if (b.y <= 0) { b.y = 0; b.vy *= -1; }
if (b.y + b.size >= h) { b.y = Math.max(0, h - b.size); b.vy *= -1; }
b.el.style.transform = 'translate(' + b.x + 'px, ' + b.y + 'px)';
}
animationFrameId = requestAnimationFrame(animate);
}
if (bubblesPhysics.length > 0) animate();
}
// --- BUBBLE MODAL & AGE CALCULATION ---
function calculateGoalAge(createdAt) {
let diff = Math.max(0, Date.now() - createdAt);
const minuteMs = 60 * 1000;
const hourMs = 60 * minuteMs;
const dayMs = 24 * hourMs;
const monthMs = 30.4375 * dayMs;
const yearMs = 365.25 * dayMs;
const years = Math.floor(diff / yearMs); diff %= yearMs;
const months = Math.floor(diff / monthMs); diff %= monthMs;
const days = Math.floor(diff / dayMs); diff %= dayMs;
const hours = Math.floor(diff / hourMs); diff %= hourMs;
const minutes = Math.floor(diff / minuteMs);
return years + ' years, ' + months + ' months, ' + days + ' days, ' + hours + ' hours, ' + minutes + ' minutes';
}
function openBubbleModal(goalId) {
activeGoalId = goalId;
const island = userData.islands.find(function(i) { return i.id === activeIslandId; });
if (!island) return;
const goal = island.goals.find(function(g) { return g.id === goalId; });
if (!goal) return;
document.getElementById('modal-goal-title').textContent = goal.name;
document.getElementById('modal-goal-date').textContent = new Date(goal.createdAt).toLocaleString('en-GB');
document.getElementById('modal-goal-age').textContent = calculateGoalAge(goal.createdAt);
document.getElementById('bubble-modal').classList.add('active');
}
function closeBubbleModal() {
document.getElementById('bubble-modal').classList.remove('active');
activeGoalId = null;
}
function completeCurrentGoal() {
const island = userData.islands.find(function(i) { return i.id === activeIslandId; });
if (!island) return;
const goalIndex = island.goals.findIndex(function(g) { return g.id === activeGoalId; });
if (goalIndex === -1) return;
const completedGoal = island.goals.splice(goalIndex, 1)[0];
userData.achievements.unshift({
id: Date.now(),
goalName: completedGoal.name,
completedAt: new Date().toLocaleDateString('en-GB')
});
saveUserData();
closeBubbleModal();
initBouncingBubbles(island);
}
function deleteCurrentGoal() {
const island = userData.islands.find(function(i) { return i.id === activeIslandId; });
if (!island) return;
island.goals = island.goals.filter(function(g) { return g.id !== activeGoalId; });
saveUserData();
closeBubbleModal();
initBouncingBubbles(island);
}
// --- ACHIEVEMENTS ---
function renderAchievements() {
const list = document.getElementById('achievements-list');
if (!list) return;
if (!userData.achievements.length) {
list.innerHTML = 'No fulfilled goals yet. Pop a bubble when you achieve it!';
return;
}
list.innerHTML = userData.achievements.map(function(a) {
return (
'' +
'🌟' +
'' +
'Goal fulfilled: ' + escapeHtml(a.goalName) + '' +
'Completed on ' + a.completedAt + '' +
'' +
''
);
}).join('');
}
// --- SAFE HTML ESCAPE ---
function escapeHtml(str) {
const div = document.createElement('div');
div.textContent = String(str);
return div.innerHTML;
}
// --- INITIALIZE ---
initStars();