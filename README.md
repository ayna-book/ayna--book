AYNA BOOK
Project Structure, Module Map & README
Project: AYNA BOOK
Tagline: My World. My Story.
Platform: Responsive Web App / PWA
Theme: Black + 24K Gold
Backend: Firebase Authentication, Cloud Firestore, Cloud Storage, Cloud Functions
Status: Project architecture and integration plan. A folder or module listed below is a planned location unless its source file has been added and tested.
1. Project Goals
AYNA BOOK is planned as a modular social platform with:
Account registration, login, logout and profile management
Home feed, posts, reactions, comments and sharing
Friends, requests, followers and member discovery
Stories, photos, videos and media management
Private messaging and notifications
Video browsing and playlists
AI assistant integration through a secure backend
Accessibility, voice navigation and responsive mobile layout
PWA installation and offline shell support
Firebase-based data and authentication
2. Complete Recommended Folder Structure
AYNA-BOOK/
│
├── README.md
├── LICENSE
├── .gitignore
├── .env.example
├── package.json
├── package-lock.json
├── vite.config.js
├── firebase.json
├── firestore.indexes.json
├── firestore.rules
├── storage.rules
├── database.rules.json
│
├── index.html
├── manifest.webmanifest
├── service-worker.js
│
├── public/
│   ├── favicon.ico
│   ├── robots.txt
│   ├── icons/
│   │   ├── ayna-book-192.png
│   │   ├── ayna-book-512.png
│   │   └── maskable-512.png
│   ├── images/
│   │   ├── logo/
│   │   ├── avatars/
│   │   └── backgrounds/
│   └── fonts/
│
├── src/
│   ├── app.js
│   ├── main.js
│   ├── config/
│   │   ├── firebase.js
│   │   ├── app-config.js
│   │   └── feature-flags.js
│   │
│   ├── styles/
│   │   ├── main.css
│   │   ├── reset.css
│   │   ├── variables.css
│   │   ├── gold-theme.css
│   │   ├── layout.css
│   │   ├── components.css
│   │   ├── responsive.css
│   │   ├── accessibility.css
│   │   └── animations.css
│   │
│   ├── router/
│   │   ├── router.js
│   │   ├── routes.js
│   │   └── route-guard.js
│   │
│   ├── auth/
│   │   ├── auth-service.js
│   │   ├── register.js
│   │   ├── login.js
│   │   ├── logout.js
│   │   ├── password-reset.js
│   │   ├── email-verification.js
│   │   └── auth-state.js
│   │
│   ├── pages/
│   │   ├── home/
│   │   │   ├── home-page.js
│   │   │   └── feed-view.js
│   │   ├── member/
│   │   │   ├── member-page.js
│   │   │   └── profile-edit.js
│   │   ├── friends/
│   │   │   └── friends-page.js
│   │   ├── messages/
│   │   │   └── messages-page.js
│   │   ├── video/
│   │   │   └── video-page.js
│   │   ├── ai-assistant/
│   │   │   └── ai-page.js
│   │   ├── notifications/
│   │   │   └── notifications-page.js
│   │   └── settings/
│   │       └── settings-page.js
│   │
│   ├── components/
│   │   ├── header.js
│   │   ├── navigation.js
│   │   ├── sidebar.js
│   │   ├── bottom-nav.js
│   │   ├── modal.js
│   │   ├── dialog.js
│   │   ├── toast.js
│   │   ├── loader.js
│   │   ├── avatar.js
│   │   ├── post-card.js
│   │   └── media-viewer.js
│   │
│   ├── engines/
│   │   ├── media-engine.js
│   │   ├── like-engine.js
│   │   ├── comment-engine.js
│   │   ├── friend-engine.js
│   │   ├── story-engine.js
│   │   ├── share-engine.js
│   │   └── notification-engine.js
│   │
│   ├── features/
│   │   ├── posts/
│   │   │   ├── post-service.js
│   │   │   ├── post-create.js
│   │   │   ├── post-edit.js
│   │   │   └── post-delete.js
│   │   ├── chat/
│   │   │   ├── chat-service.js
│   │   │   ├── conversation-list.js
│   │   │   └── message-composer.js
│   │   ├── search/
│   │   │   └── search-service.js
│   │   ├── video/
│   │   │   ├── video-player.js
│   │   │   └── playlist-manager.js
│   │   ├── gestures/
│   │   │   └── gesture-navigation.js
│   │   └── upload/
│   │       └── upload-manager.js
│   │
│   ├── accessibility/
│   │   ├── screen-reader.js
│   │   ├── voice-navigation.js
│   │   ├── font-control.js
│   │   ├── contrast-control.js
│   │   ├── keyboard-navigation.js
│   │   └── eye-protection.js
│   │
│   ├── ai/
│   │   ├── ai-client.js
│   │   ├── ai-config.js
│   │   └── prompt-builder.js
│   │
│   ├── services/
│   │   ├── firestore-service.js
│   │   ├── storage-service.js
│   │   ├── analytics-service.js
│   │   └── notification-service.js
│   │
│   └── utils/
│       ├── dom.js
│       ├── validators.js
│       ├── formatters.js
│       ├── dates.js
│       ├── error-handler.js
│       ├── logger.js
│       └── constants.js
│
├── functions/
│   ├── package.json
│   ├── index.js
│   └── src/
│       ├── ai-service.js
│       ├── notification-functions.js
│       ├── moderation.js
│       └── validators.js
│
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   └── fixtures/
│
├── docs/
│   ├── INSTALLATION-BN.md
│   ├── FIREBASE-SETUP-BN.md
│   ├── FIRESTORE-SCHEMA.md
│   ├── MODULE-GUIDE-BN.md
│   ├── SECURITY-BN.md
│   ├── TEST-PLAN-BN.md
│   └── CHANGELOG.md
│
└── scripts/
    ├── validate-config.js
    ├── check-module-imports.js
    └── build-check.js
3. Eight Main App Areas
No.
Area
Main responsibilities
1
Home
Feed, create post, reactions, comments, share
2
Member
Registration, login, profile, account settings
3
Friends
Search members, friend requests, connections
4
Messages
Private conversations and message history
5
Video
Video feed, player, playlists
6
AI Assistant
AI chat through a protected backend
7
Notifications
Friend, message and post alerts
8
Settings
Privacy, security, theme, accessibility
4. Seven Social Engines
Engine
Responsibility
Suggested data
Media
Upload and display images/videos
media
Like
Add/remove reactions
likes
Comment
Create, edit and delete comments
comments
Friend
Requests and connections
friendRequests, friends
Story
Time-limited stories
stories
Share
Share posts and track references
shares
Notification
In-app alerts
notifications
These are module boundaries. Each engine must be connected to the app, Firebase rules and UI before it can be considered operational.
5. Firebase Data Model (proposed)
Firestore
├── users/{uid}
├── posts/{postId}
│   └── comments/{commentId}
├── likes/{likeId}
├── friendRequests/{requestId}
├── friendships/{friendshipId}
├── conversations/{conversationId}
│   └── messages/{messageId}
├── stories/{storyId}
├── shares/{shareId}
└── notifications/{notificationId}

Firebase Storage
├── avatars/{uid}/
├── post-media/{uid}/
├── story-media/{uid}/
└── chat-media/{conversationId}/
This is a proposed schema, not a claim that these collections already exist. Keep private messages and user data protected with tested Security Rules.
6. Installation and Run
Install Node.js LTS.
Open the project folder in a terminal.
Run npm install.
Copy .env.example to .env and enter the public Firebase Web App configuration values.
Enable Email/Password in Firebase Authentication.
Create Firestore and Storage, then deploy reviewed Security Rules.
Run npm run dev for local development.
Run npm run build before deployment.
Example package.json scripts:
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "firebase": "^13.5.1"
  },
  "devDependencies": {
    "vite": "^6.0.0"
  }
}
Use versions compatible with the installed Node.js environment and verify them before production deployment.
7. Firebase Configuration
src/config/firebase.js should initialize Firebase exactly once and export the app, Auth, Firestore and Storage instances.
Never place Firebase Admin credentials, service-account JSON, private keys, or AI provider secret keys in browser JavaScript. Browser Firebase Web App configuration is not an Admin secret, but API restrictions and Firebase Security Rules are still required.
Example .env.example:
VITE_FIREBASE_API_KEY=replace_with_web_api_key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=replace_with_sender_id
VITE_FIREBASE_APP_ID=replace_with_app_id
8. Design and Interaction Standards
Main palette: near-black background, 24K gold accents, readable white text.
Icon buttons: target size 40 × 40 px or larger.
Touch targets: keep comfortable spacing on mobile.
Responsive layout: phone, tablet and desktop.
Navigation: visible navigation plus optional swipe gestures.
Accessibility: keyboard support, visible focus, screen-reader labels, contrast and adjustable text.
Confirm destructive actions such as deleting a post or account.
Show loading, empty, success and error states for every network action.
9. Security Checklist
[ ]
Enable only required Firebase Authentication providers.
[ ]
Add the real deployment domain to Authorized domains.
[ ]
Use Firestore Rules that validate ownership and field types.
[ ]
Use Storage Rules that validate authentication, ownership, file size and content type.
[ ]
Never trust a user ID supplied by the browser without checking request.auth.uid.
[ ]
Keep AI provider keys on a trusted server/Cloud Function.
[ ]
Add rate limits and abuse protection for public actions.
[ ]
Test rules with the Firebase Emulator Suite before production.
[ ]
Do not publish private user data or message contents in public collections.
10. Testing Checklist
[ ]
Registration with valid and invalid inputs
[ ]
Login, logout and auth-state restoration
[ ]
Password reset and email verification
[ ]
Unauthorized users cannot create or delete another user's posts
[ ]
Feed ordering and empty state
[ ]
Upload validation and media permissions
[ ]
Friend request lifecycle
[ ]
Private chat access boundaries
[ ]
Notification delivery and read state
[ ]
Mobile responsive layout
[ ]
Keyboard and screen-reader navigation
[ ]
Offline and network-failure handling
[ ]
Production build and deployment smoke test
11. Existing AYNA-Related Library Items Found
The following are file names found in the user's Library by AYNA-related name matching. This is a name-based inventory, not a source-code audit. ZIP archives may contain additional internal files; inspect/extract each archive before merging it into the project. Keep originals as backups until duplicates and versions are reconciled.
Project archives and code packages
ayna-book-complete-code.zip
ayna-book-firebase-starter.zip
AYNA-BOOK-functional-starter.zip
ayna-book-index-and-style-complete.zip
ayna-book-social-features-starter.zip
AYNA-BOOK-README-AUDIT.zip
ayna-humanity-core-engine-0.1.0.zip
ayna-social-engines-1-to-7.zip
AYNA_APP_MVP.zip
AYNA_BOOK_Android_Web_Starter.zip
AYNA_BOOK_corrected_files.zip
AYNA_BOOK_Flutter_Foundation.zip
AYNA_BOOK_Full_Phone_App_V1.zip
AYNA_BOOK_Phone_Web_V1.zip
AYNA_BOOK_Global_Social_Media_Prototype.zip
AYNA_BOOK_Starter_MVP.zip
AYNA_BOOK_Starter_Prototype.zip
AYNA_BOOK_Strong_Netlify_Starter.zip
AYNA_BOOK_V1_1.zip
AYNA_BOOK_V1_Prototype.zip
AYNA_BOOK_starter_files.zip
AYNA_BOOK_GitHub_Icons.zip
AYNA_BOOK_Borderless_Logo.zip
AYNA_BOOK_Official_Logo.zip
AYNA_BOOK_Rounded_90_Degree_Logo.zip
AYNA_BOOK_icons_final.zip
AYNA_BOOK_icons_named.zip
HTML, JavaScript, CSS, rules and audit documents
ayna-book-index-starter.html
ayna-book-world-tv-index.html
core-engine.js
ayna-ui-patch.css
ayna-ui-patch(1).css
firebase-realtime-database-rules-snippet.json
AYNA-BOOK-static-audit.txt
AYNA-BOOK-static-audit(1).txt
README-AYNA-BOOK-AUDIT.md
SETUP-AND-FIREBASE-RULES.txt
ayna-book-backup.json
AYNA_BOOK_Project_File_Inventory_and_Design.pdf
Icons and images
ayna-book-192.png
ayna-book-512.png
ayna-book-icon-192.png
ayna-book-profile-photo-500kb.jpg
AYNA BOOK Beach Sunset Feed.png
AYNA BOOK Global Dashboard.png
AYNA BOOK Gold Dashboard UI.png
Ayna Book Gold Logo.png
AYNA BOOK Navy Gold App Interface.png
AYNA BOOK Navy Gold App Interface(1).png
AYNA BOOK Navy Gold Dashboard.png
AYNA BOOK Navy Gold Dashboard(1).png
Ayna Book Navy-Gold Dashboard.png
Ayna Book Navy-Gold Social Dashboard.png
AYNA BOOK Neon Social App Showcase.png
AYNA Book Social Dashboard.png
AYNA BOOK Social Media Dashboard.png
AYNA Social App Promotional Showcase.png
AYNA Social App Showcase.png
AYNA Social Mirror Brand Identity Board.png
Ayna Book Golden Star Emblem.png
Glossy Ayna Book Emblem.png
Navy and Gold Ayna Book Dashboard.png
Neon AYNA BOOK Brand Introduction Poster.png
Vivid Blue and Gold Ayna Book Emblem.png
Inventory note: The Library name search returned the items listed above. Names alone cannot establish whether files are current, duplicate, complete, or integrated. Verify archive contents and source versions before choosing a canonical copy.
12. Recommended Integration Order
Reconcile existing HTML, CSS, JavaScript and ZIP archive versions.
Choose one canonical index.html and one application entry point.
Configure Firebase once and verify registration/login.
Add profile and home feed.
Integrate post, media, like and comment modules.
Integrate friends and stories.
Integrate private messages and notifications.
Add video and playlists.
Add AI through a protected backend.
Add accessibility, PWA, tests and production security review.
13. Definition of Done
A module is complete only when:
Its source file exists in the stated path.
It is imported by the app/router.
Its UI controls are connected to real actions.
Firebase rules permit only intended access.
Success, empty, loading and failure states work.
Tests pass on desktop and mobile.
No placeholder configuration or secret remains.
README maintenance rule: Update this file whenever a source file is added, renamed, removed, or integrated. Mark each module as PLANNED, IMPLEMENTED, or TESTED; do not mark it tested without an actual test result.