import React, { useEffect, useMemo, useRef, useState } from "react";
import "./ayna-book.css";

const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "👏"];

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const ALLOWED_AUDIO_TYPES = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/ogg", "audio/mp4"];
const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm", "video/ogg", "video/quicktime"];

function detectMediaType(file) {
  if (!file) return "text";
  if (ALLOWED_IMAGE_TYPES.includes(file.type)) return "image";
  if (ALLOWED_AUDIO_TYPES.includes(file.type)) return "audio";
  if (ALLOWED_VIDEO_TYPES.includes(file.type)) return "video";
  return "invalid";
}

function isSafeMediaUrl(url) {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (trimmed.startsWith("<") || trimmed.includes("IHDR") || trimmed.includes("<svg")) {
    return false;
  }
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("/")
  );
}

const INITIAL_POSTS = [
  {
    id: "p-1",
    authorId: "u-1",
    authorName: "আয়না বুক অফিশিয়াল",
    authorAvatar: "/default-avatar.png",
    timeAgo: "৫ মিনিট আগে",
    text: "ছবি, অডিও, ভিডিও ও লেখা—সবই এখন এক কার্ডে। ডান কোণের উপরে ⋯ মেনু থেকে এডিট বা ডিলেট করুন।",
    mediaType: "text",
    mediaUrl: "",
    likeCount: 12,
    isLiked: false,
    userReaction: null,
    commentCount: 2,
    comments: [
      { id: "c-1", author: "রাফি", text: "লেআউটটা এখন অনেক পরিষ্কার।" },
      { id: "c-2", author: "মিতা", text: "⋯ মেনু দারুণ কাজ করছে।" },
    ],
    isEdited: false,
    url: "#post-p-1",
  },
];

export function PostCard({
  post,
  currentUserId,
  onEdit,
  onDelete,
  onLike,
  onReact,
  onComment,
  onShare,
  onReport,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [reactOpen, setReactOpen] = useState(false);
  const [commentOpen, setCommentOpen] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState(post.text || "");
  const [toast, setToast] = useState("");

  const menuRef = useRef(null);
  const isOwner = Boolean(currentUserId && post.authorId === currentUserId);

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const showNotice = (msg) => {
    setToast(msg);
    window.clearTimeout(showNotice._t);
    showNotice._t = window.setTimeout(() => setToast(""), 2200);
  };

  const handleSaveEdit = () => {
    const trimmed = draftText.trim();
    if (!trimmed && !post.mediaUrl) {
      showNotice("লেখা বা মিডিয়া খালি রাখা যাবে না।");
      return;
    }
    onEdit?.(post.id, trimmed);
    setIsEditing(false);
    setMenuOpen(false);
    showNotice("পোস্ট সংশোধন করা হয়েছে।");
  };

  const handleDelete = () => {
    setMenuOpen(false);
    if (window.confirm("এই পোস্টটি কি সত্যিই ডিলেট করতে চান?")) {
      onDelete?.(post.id);
    }
  };

  const handleCommentSubmit = (e) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;
    onComment?.(post.id, trimmed);
    setCommentText("");
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#post-${post.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: post.authorName, text: post.text, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      }
      showNotice("লিংক কপি/শেয়ার করা হয়েছে।");
    } catch {
      showNotice("শেয়ার বাতিল করা হয়েছে।");
    }
    onShare?.(post.id);
  };

  const safeUrl = isSafeMediaUrl(post.mediaUrl) ? post.mediaUrl : "";

  return (
    <article className="ayna-card" id={`post-${post.id}`}>
      <header className="ayna-card-header">
        <div className="ayna-author">
          <img
            src={isSafeMediaUrl(post.authorAvatar) ? post.authorAvatar : "/default-avatar.png"}
            alt={post.authorName}
            className="ayna-avatar"
            onError={(e) => {
              e.currentTarget.src = "/default-avatar.png";
            }}
          />
          <div>
            <div className="ayna-author-name">{post.authorName}</div>
            <div className="ayna-meta">
              {post.timeAgo}
              {post.isEdited ? " • সম্পাদিত" : ""}
              {post.mediaType !== "text" ? ` • ${post.mediaType.toUpperCase()}` : ""}
            </div>
          </div>
        </div>

        <div className="ayna-menu-wrap" ref={menuRef}>
          <button
            type="button"
            className="ayna-dots-btn"
            aria-label="পোস্ট সেটিংস"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            ⋯
          </button>

          {menuOpen && (
            <div className="ayna-menu" role="menu">
              {isOwner ? (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDraftText(post.text || "");
                      setIsEditing(true);
                      setMenuOpen(false);
                    }}
                  >
                    এডিট / সংশোধন
                  </button>
                  <button type="button" role="menuitem" className="danger" onClick={handleDelete}>
                    ডিলেট
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onReport?.(post.id);
                    showNotice("রিপোর্ট পাঠানো হয়েছে।");
                  }}
                >
                  রিপোর্ট করুন
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  handleShare();
                }}
              >
                লিংক কপি
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="ayna-card-body">
        {isEditing ? (
          <div className="ayna-edit-box">
            <textarea
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              rows={3}
              placeholder="লেখা সংশোধন করুন..."
            />
            <div className="ayna-edit-actions">
              <button type="button" className="ayna-gold-btn" onClick={handleSaveEdit}>
                সংরক্ষণ করুন
              </button>
              <button
                type="button"
                className="ayna-ghost-btn"
                onClick={() => setIsEditing(false)}
              >
                বাতিল
              </button>
            </div>
          </div>
        ) : (
          post.text && <p className="ayna-text">{post.text}</p>
        )}

        {post.mediaType === "image" && safeUrl && (
          <div className="ayna-media-box">
            <img src={safeUrl} alt={post.text || "পোস্টের ছবি"} loading="lazy" />
          </div>
        )}

        {post.mediaType === "video" && safeUrl && (
          <div className="ayna-media-box">
            <video src={safeUrl} controls preload="metadata" />
          </div>
        )}

        {post.mediaType === "audio" && safeUrl && (
          <div className="ayna-audio-box">
            <audio src={safeUrl} controls preload="metadata" />
          </div>
        )}

        {post.mediaType !== "text" && !safeUrl && (
          <div className="ayna-media-error">
            মিডিয়া ফাইলটি সঠিকভাবে লোড হয়নি (raw কোড বা অকার্যকর URL ব্লক করা হয়েছে)।
          </div>
        )}
      </div>

      <div className="ayna-counts">
        <span>
          {post.userReaction ? `${post.userReaction} ` : ""}
          {post.likeCount ?? 0} লাইক
        </span>
        <span>{(post.comments?.length ?? post.commentCount ?? 0)} কমেন্ট</span>
      </div>

      {reactOpen && (
        <div className="ayna-react-bar" role="toolbar" aria-label="রিঅ্যাক্ট">
          {REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className={post.userReaction === emoji ? "active" : ""}
              onClick={() => {
                onReact?.(post.id, post.userReaction === emoji ? null : emoji);
                setReactOpen(false);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      <footer className="ayna-actions">
        <button
          type="button"
          className={post.isLiked ? "active" : ""}
          onClick={() => onLike?.(post.id)}
        >
          👍 লাইক
        </button>
        <button type="button" onClick={() => setCommentOpen((v) => !v)}>
          💬 কমেন্ট
        </button>
        <button
          type="button"
          className={post.userReaction ? "active" : ""}
          onClick={() => setReactOpen((v) => !v)}
        >
          {post.userReaction ? `${post.userReaction} রিঅ্যাক্ট` : "😊 রিঅ্যাক্ট"}
        </button>
        <button type="button" onClick={handleShare}>
          ↗ শেয়ার
        </button>
      </footer>

      {commentOpen && (
        <div className="ayna-comments-wrap">
          <form className="ayna-comment-form" onSubmit={handleCommentSubmit}>
            <input
              type="text"
              placeholder="কমেন্ট লিখুন..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
            />
            <button type="submit" className="ayna-gold-btn">
              পাঠান
            </button>
          </form>

          {post.comments?.length > 0 && (
            <ul className="ayna-comment-list">
              {post.comments.map((c) => (
                <li key={c.id}>
                  <strong>{c.author}:</strong> {c.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {toast && <div className="ayna-toast">{toast}</div>}
    </article>
  );
}

export default function AynaBookMediaPage({ currentUserId = "u-1", currentUserName = "আপনি" }) {
  const [posts, setPosts] = useState(INITIAL_POSTS);
  const [titleOrText, setTitleOrText] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewType, setPreviewType] = useState("text");
  const [errorMsg, setErrorMsg] = useState("");
  const [filterType, setFilterType] = useState("all");
  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setErrorMsg("");

    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }

    if (!file) {
      setSelectedFile(null);
      setPreviewUrl("");
      setPreviewType("text");
      return;
    }

    const kind = detectMediaType(file);
    if (kind === "invalid") {
      setSelectedFile(null);
      setPreviewUrl("");
      setPreviewType("text");
      setErrorMsg("শুধু JPG, PNG, WEBP, MP3, WAV, MP4 বা WEBM ফাইল অনুমোদিত। SVG/কোড ফাইল নয়।");
      return;
    }

    const maxBytes = kind === "video" ? 50 * 1024 * 1024 : 15 * 1024 * 1024;
    if (file.size > maxBytes) {
      setSelectedFile(null);
      setPreviewUrl("");
      setPreviewType("text");
      setErrorMsg(`ফাইল সাইজ অনেক বড় (সর্বোচ্চ ${kind === "video" ? "50MB" : "15MB"})।`);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewType(kind);
    setPreviewUrl(objectUrl);
  };

  const handlePublish = (e) => {
    e.preventDefault();
    const cleanText = titleOrText.trim();

    if (!cleanText && !selectedFile) {
      setErrorMsg("লেখা দিন অথবা একটি ছবি/অডিও/ভিডিও ফাইল যুক্ত করুন।");
      return;
    }

    const newPost = {
      id: `p-${Date.now()}`,
      authorId: currentUserId,
      authorName: currentUserName,
      authorAvatar: "/default-avatar.png",
      timeAgo: "এইমাত্র",
      text: cleanText,
      mediaType: selectedFile ? previewType : "text",
      mediaUrl: selectedFile ? previewUrl : "",
      likeCount: 0,
      isLiked: false,
      userReaction: null,
      commentCount: 0,
      comments: [],
      isEdited: false,
    };

    setPosts((prev) => [newPost, ...prev]);
    setTitleOrText("");
    setSelectedFile(null);
    setPreviewUrl("");
    setPreviewType("text");
    setErrorMsg("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleEditPost = (postId, nextText) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, text: nextText, isEdited: true } : p))
    );
  };

  const handleDeletePost = (postId) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  const handleLikePost = (postId) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const nextLiked = !p.isLiked;
        return {
          ...p,
          isLiked: nextLiked,
          likeCount: nextLiked ? (p.likeCount ?? 0) + 1 : Math.max(0, (p.likeCount ?? 0) - 1),
        };
      })
    );
  };

  const handleReactPost = (postId, emoji) => {
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, userReaction: emoji } : p)));
  };

  const handleCommentPost = (postId, text) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const nextComments = [
          ...(p.comments || []),
          { id: `c-${Date.now()}`, author: currentUserName, text },
        ];
        return { ...p, comments: nextComments, commentCount: nextComments.length };
      })
    );
  };

  const filteredPosts = useMemo(() => {
    if (filterType === "all") return posts;
    return posts.filter((p) => p.mediaType === filterType);
  }, [posts, filterType]);

  return (
    <div className="ayna-page">
      <header className="ayna-topbar">
        <div className="ayna-brand-wrap">
          <span className="ayna-hamburger">≡</span>
          <h1 className="ayna-brand">AYNA BOOK</h1>
        </div>
        <div className="ayna-status-pills">
          <span className="pill-online">ONLINE</span>
          <span className="pill-count">{posts.length}</span>
        </div>
      </header>

      <form className="ayna-composer" onSubmit={handlePublish}>
        <textarea
          className="ayna-input"
          rows={3}
          placeholder="লেখা, শিরোনাম বা ক্যাপশন লিখুন..."
          value={titleOrText}
          onChange={(e) => setTitleOrText(e.target.value)}
        />

        <div className="ayna-file-row">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,audio/*,video/*"
            onChange={handleFileChange}
          />
          {selectedFile && (
            <button
              type="button"
              className="ayna-ghost-btn"
              onClick={() => {
                if (fileInputRef.current) fileInputRef.current.value = "";
                handleFileChange({ target: { files: [] } });
              }}
            >
              ফাইল বাদ দিন
            </button>
          )}
        </div>

        {previewUrl && previewType === "image" && (
          <div className="ayna-preview-box">
            <img src={previewUrl} alt="প্রিভিউ" />
          </div>
        )}
        {previewUrl && previewType === "video" && (
          <div className="ayna-preview-box">
            <video src={previewUrl} controls />
          </div>
        )}
        {previewUrl && previewType === "audio" && (
          <div className="ayna-preview-box">
            <audio src={previewUrl} controls />
          </div>
        )}

        {errorMsg && <div className="ayna-error">{errorMsg}</div>}

        <button type="submit" className="ayna-gold-btn ayna-submit-btn">
          ১ পাতায় পোস্ট করুন
        </button>
      </form>

      <div className="ayna-filter-bar" role="tablist" aria-label="মিডিয়া ফিল্টার">
        {[
          { key: "all", label: "সব" },
          { key: "text", label: "লেখা" },
          { key: "image", label: "ছবি" },
          { key: "audio", label: "অডিও" },
          { key: "video", label: "ভিডিও" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={filterType === tab.key ? "active" : ""}
            onClick={() => setFilterType(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <main className="ayna-feed">
        {filteredPosts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            currentUserId={currentUserId}
            onEdit={handleEditPost}
            onDelete={handleDeletePost}
            onLike={handleLikePost}
            onReact={handleReactPost}
            onComment={handleCommentPost}
          />
        ))}
      </main>
    </div>
  );
}