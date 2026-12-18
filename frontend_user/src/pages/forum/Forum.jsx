import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  IoAddCircleOutline,
  IoChatbubbleEllipsesOutline,
  IoCheckmarkDoneCircleOutline,
  IoCheckmarkOutline,
  IoEyeOutline,
  IoHeartOutline,
  IoHeart,
  IoHelpBuoyOutline,
  IoMailOutline,
  IoSearchOutline,
  IoSparklesOutline,
  IoShareSocialOutline,
  IoBookmarkOutline,
  IoBookmark,
  IoSend,
  IoFlameOutline,
  IoCodeSlashOutline,
  IoBulbOutline,
  IoRocketOutline,
} from "react-icons/io5";
import { useGlobleContext } from "../../context/GlobleContext";
import { useLanguage } from "../../context/LanguageContext";
import AntigravityField from "../../components/ui/AntigravityField";
import UserAvatar from "../../components/ui/UserAvatar";
import { SkeletonGrid } from "../../components/ui/LoadingStates";
import {
  createForumPostRequest,
  fetchForumCategories,
  fetchForumPosts,
  fetchForumPost,
  toggleForumPostLikeRequest,
  toggleForumPostSaveRequest,
  createForumAnswerRequest,
} from "../../services/forumService";
import "./Forum.css";

const initialForm = {
  title: "",
  body: "",
  categoryId: "",
  postType: "discussion",
};

const formatDate = (value, isKm = false) => {
  if (!value) return "";
  return new Intl.DateTimeFormat(isKm ? "km-KH" : "en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
};

const translateCategoryName = (name, isKm) => {
  if (!isKm || !name) return name;
  const map = {
    "Career": "អាជីព & ការងារ",
    "Career Growth": "ការអភិវឌ្ឍអាជីព",
    "Design": "ការរចនា UX/UI",
    "Design Critique": "ការរចនា UX/UI",
    "Internship": "ឱកាសកម្មសិក្សា",
    "Internships": "ឱកាសកម្មសិក្សា",
    "Programming": "ការសរសេរកូដ",
    "Programming Help": "ជំនួយការសរសេរកូដ",
    "Skill Exchange": "ការផ្លាស់ប្តូរជំនាញ",
    "Study Groups": "ក្រុមសិក្សារួមគ្នា",
    "General Discussion": "ការពិភាក្សាទូទៅ",
  };
  return map[name] || name;
};

const translateRoleBadge = (role, isKm) => {
  const r = String(role || "student").toLowerCase();
  if (r === "mentor") return isKm ? "អ្នកណែនាំជំនាញ (Mentor)" : "Verified Mentor";
  if (r === "recruiter") return isKm ? "អ្នកជ្រើសរើសបុគ្គលិក (HR)" : "Tech Recruiter";
  if (r === "admin") return isKm ? "អ្នកគ្រប់គ្រងសហគមន៍" : "Community Admin";
  return isKm ? "សមាជិកសហគមន៍ / និស្សិត" : "Community Member";
};

const Forum = () => {
  const { user } = useGlobleContext();
  const { language } = useLanguage();
  const isKm = language === "km";
  const reduceMotion = useReducedMotion();
  const navigate = useNavigate();
  const toastTimerRef = useRef(null);

  const [categories, setCategories] = useState([]);
  const [posts, setPosts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [postType, setPostType] = useState("");
  const [sort, setSort] = useState("popular");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(initialForm);
  const [showComposer, setShowComposer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Social Interactive States (Likes, Saved Bookmarks, Expanded Text, Inline Comments)
  const [likedMap, setLikedMap] = useState({});
  const [savedPosts, setSavedPosts] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("sc_saved_forum_posts") || "[]");
    } catch {
      return [];
    }
  });
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [expandedBodies, setExpandedBodies] = useState({});
  const [openCommentsMap, setOpenCommentsMap] = useState({});
  const [postDetailsMap, setPostDetailsMap] = useState({});
  const [commentInputs, setCommentInputs] = useState({});
  const [commentSubmitting, setCommentSubmitting] = useState({});
  const [commentErrors, setCommentErrors] = useState({});
  const [copiedPostId, setCopiedPostId] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (text, type = "success") => {
    setToast({ text, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  const profilePathFor = (authorId) => {
    if (!authorId) return "/forum";
    return user && Number(user.id) === Number(authorId)
      ? "/profile"
      : `/discover/${authorId}`;
  };

  const loadForum = async (filters = {}) => {
    setLoading(true);
    setError("");
    try {
      const [categoryData, postData] = await Promise.all([
        fetchForumCategories(),
        fetchForumPosts({
          category: filters.category ?? selectedCategory,
          type: filters.type ?? postType,
          search: filters.search ?? search,
          sort: filters.sort ?? sort,
        }),
      ]);
      const categoryList = Array.isArray(categoryData)
        ? categoryData
        : categoryData?.categories || [];
      const rawPosts = Array.isArray(postData)
        ? postData
        : postData?.posts || [];
      const postList = rawPosts.map((p) => {
        const likeCount = Number(p.likeCount ?? p.likesCount ?? 0);
        const answerCount = Number(p.answerCount ?? p.answersCount ?? 0);
        const commentCount = Number(p.commentCount ?? p.commentsCount ?? 0);
        const isSolved = Boolean(p.hasAcceptedAnswer ?? p.isSolved ?? false);
        const author = p.author || {
          id: p.authorId,
          fullName: p.authorName || "Community Member",
          avatarUrl: p.authorAvatar || "",
          role: p.authorRole || "student",
        };
        return {
          ...p,
          author,
          likesCount: likeCount,
          likeCount,
          answersCount: answerCount,
          answerCount,
          commentsCount: commentCount,
          commentCount,
          isSolved,
          hasAcceptedAnswer: isSolved,
        };
      });
      setCategories(categoryList);
      setPosts(postList);
      setLikedMap((prev) => {
        const next = { ...prev };
        postList.forEach((p) => {
          if (typeof p.liked === "boolean") next[p.id] = p.liked;
        });
        return next;
      });
      if (user) {
        const serverSavedIds = postList
          .filter((p) => Boolean(p.saved))
          .map((p) => p.id);
        if (serverSavedIds.length > 0 || postList.some((p) => typeof p.saved === "boolean")) {
          setSavedPosts((prev) => {
            const loadedIds = new Set(postList.map((p) => p.id));
            const keptOutside = prev.filter((id) => !loadedIds.has(id));
            const merged = [...new Set([...keptOutside, ...serverSavedIds])];
            try {
              localStorage.setItem("sc_saved_forum_posts", JSON.stringify(merged));
            } catch {
              // Ignore storage errors
            }
            return merged;
          });
        }
      }
      setForm((current) => ({
        ...current,
        categoryId: current.categoryId || categoryList[0]?.id || "",
      }));
    } catch (err) {
      setError(
        err.message ||
          (isKm
            ? "មិនអាចទាញយកការពិភាក្សាក្នុងសហគមន៍បានទេ។"
            : "Unable to load community discussions.")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.resolve().then(loadForum).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory, postType, search, sort, user?.id]);

  const displayedPosts = useMemo(() => {
    if (!showSavedOnly) return posts;
    return posts.filter((p) => savedPosts.includes(p.id));
  }, [posts, showSavedOnly, savedPosts]);

  const trendingPosts = useMemo(() => {
    return [...posts]
      .sort(
        (a, b) =>
          (b.likesCount || 0) * 2 +
          (b.answersCount || 0) * 3 +
          (b.viewsCount || 0) -
          ((a.likesCount || 0) * 2 +
            (a.answersCount || 0) * 3 +
            (a.viewsCount || 0))
      )
      .slice(0, 4);
  }, [posts]);

  const handleSearch = (event) => {
    event.preventDefault();
    setSearch(searchInput.trim());
  };

  const handleCreatePost = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      const createdRes = await createForumPostRequest(form);
      const rawCreated = createdRes?.post || createdRes;
      if (rawCreated?.id && rawCreated?.title) {
        const normalized = {
          ...rawCreated,
          author: rawCreated.author || {
            id: rawCreated.authorId || user?.id,
            fullName: rawCreated.authorName || user?.fullName || "Community Member",
            avatarUrl: rawCreated.authorAvatar || user?.avatarUrl || "",
            role: rawCreated.authorRole || user?.role || "student",
          },
          likesCount: Number(rawCreated.likeCount ?? rawCreated.likesCount ?? 0),
          answersCount: Number(rawCreated.answerCount ?? rawCreated.answersCount ?? 0),
          commentsCount: Number(rawCreated.commentCount ?? rawCreated.commentsCount ?? 0),
          isSolved: Boolean(rawCreated.hasAcceptedAnswer ?? rawCreated.isSolved ?? false),
        };
        setPosts((current) => [normalized, ...current]);
      } else {
        await loadForum();
      }
      setForm((current) => ({
        ...initialForm,
        categoryId: current.categoryId || categories[0]?.id || "",
      }));
      setShowComposer(false);
      setMessage(
        isKm
          ? "បានបង្ហោះចែករំលែកទៅកាន់បណ្តាញសង្គមសហគមន៍ដោយជោគជ័យ!"
          : "Your post is now live in the community feed!"
      );
      setTimeout(() => setMessage(""), 4000);
    } catch (err) {
      setError(
        err.message ||
          (isKm ? "មិនអាចបង្កើតការបង្ហោះបានទេ។" : "Unable to publish post.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Toggle Like on Post in Feed
  const handleToggleLike = async (post) => {
    if (!user) {
      showToast(
        isKm
          ? "សូមចូលគណនីជាមុនសិន ដើម្បីចុចចូលចិត្ត (Like)។"
          : "Please sign in to like community posts.",
        "error"
      );
      navigate("/login?redirect=%2Fforum");
      return;
    }

    const currentlyLiked = Boolean(likedMap[post.id]);
    const prevLikes = Number(post.likesCount ?? post.likeCount ?? 0);
    const optimisticLikes = Math.max(0, prevLikes + (currentlyLiked ? -1 : 1));

    setLikedMap((prev) => ({ ...prev, [post.id]: !currentlyLiked }));
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, likesCount: optimisticLikes, likeCount: optimisticLikes }
          : p
      )
    );

    try {
      const res = await toggleForumPostLikeRequest(post.id);
      const serverLikes =
        typeof res?.likeCount === "number"
          ? res.likeCount
          : typeof res?.likesCount === "number"
            ? res.likesCount
            : optimisticLikes;
      const serverLiked =
        typeof res?.liked === "boolean" ? res.liked : !currentlyLiked;
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? { ...p, likesCount: serverLikes, likeCount: serverLikes, liked: serverLiked }
            : p
        )
      );
      setLikedMap((prev) => ({ ...prev, [post.id]: serverLiked }));
    } catch (err) {
      // Revert optimistic update on failure and surface clear feedback
      setLikedMap((prev) => ({ ...prev, [post.id]: currentlyLiked }));
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? { ...p, likesCount: prevLikes, likeCount: prevLikes }
            : p
        )
      );
      showToast(
        err.message || (isKm ? "មិនអាចចុចចូលចិត្តបានទេ។" : "Unable to update like."),
        "error"
      );
    }
  };

  // Toggle Save / Bookmark Post (Synced with TiDB when logged in + localStorage)
  const handleToggleSave = async (postId) => {
    const currentlySaved = savedPosts.includes(postId);
    const optimisticNext = currentlySaved
      ? savedPosts.filter((id) => id !== postId)
      : [...savedPosts, postId];

    setSavedPosts(optimisticNext);
    try {
      localStorage.setItem("sc_saved_forum_posts", JSON.stringify(optimisticNext));
    } catch {
      // Ignore storage errors
    }

    if (user) {
      try {
        const res = await toggleForumPostSaveRequest(postId);
        const isNowSaved =
          typeof res?.saved === "boolean" ? res.saved : !currentlySaved;
        setSavedPosts((prev) => {
          const synced = isNowSaved
            ? [...new Set([...prev, postId])]
            : prev.filter((id) => id !== postId);
          try {
            localStorage.setItem("sc_saved_forum_posts", JSON.stringify(synced));
          } catch {
            // Ignore storage errors
          }
          return synced;
        });
        showToast(
          isNowSaved
            ? isKm
              ? "🔖 បានរក្សាទុកការបង្ហោះនេះក្នុងបញ្ជីរបស់អ្នក!"
              : "🔖 Post saved to your bookmarks!"
            : isKm
              ? "បានដកចេញពីបញ្ជីរក្សាទុក។"
              : "Removed from saved posts."
        );
      } catch (err) {
        setSavedPosts(savedPosts);
        showToast(
          err.message || (isKm ? "មិនអាចរក្សាទុកបានទេ។" : "Unable to save post."),
          "error"
        );
      }
    } else {
      showToast(
        !currentlySaved
          ? isKm
            ? "🔖 បានរក្សាទុកលើឧបករណ៍នេះ! ចូលគណនីដើម្បីរក្សាទុកជាអចិន្ត្រៃយ៍។"
            : "🔖 Saved on this device! Sign in to sync across devices."
          : isKm
            ? "បានដកចេញពីបញ្ជីរក្សាទុក។"
            : "Removed from saved posts."
      );
    }
  };

  // Share Post Link (Native Share API -> Clipboard API -> ExecCommand Fallback)
  const handleSharePost = async (post) => {
    const postId = typeof post === "object" ? post.id : post;
    const title = typeof post === "object" ? post.title : "Smart Community";
    const url = `${window.location.origin}/forum/${postId}`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title,
          text: isKm
            ? `ពិនិត្យមើលការពិភាក្សានេះនៅលើ Smart Community៖ ${title}`
            : `Check out this discussion on Smart Community: ${title}`,
          url,
        });
        showToast(isKm ? "បានចែករំលែកតំណភ្ជាប់រួចរាល់!" : "Post shared successfully!");
        return;
      } catch (shareErr) {
        if (shareErr?.name === "AbortError") return;
      }
    }

    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied) {
      try {
        const helper = document.createElement("textarea");
        helper.value = url;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        copied = document.execCommand("copy");
        document.body.removeChild(helper);
      } catch {
        copied = false;
      }
    }

    setCopiedPostId(postId);
    setTimeout(() => {
      setCopiedPostId((current) => (current === postId ? null : current));
    }, 2400);

    showToast(
      copied
        ? isKm
          ? "🔗 បានចម្លងតំណភ្ជាប់ Post សម្រាប់ចែករំលែកបន្ត!"
          : "🔗 Post link copied to clipboard!"
        : url
    );
  };

  const handleMessageAuthor = (authorId) => {
    if (!authorId) return;
    if (!user) {
      navigate(`/login?redirect=${encodeURIComponent(`/messages?userId=${authorId}`)}`);
      return;
    }
    navigate(`/messages?userId=${authorId}`);
  };

  // Open Inline Comment / Answer Drawer
  const handleToggleCommentDrawer = async (postId) => {
    const isOpen = Boolean(openCommentsMap[postId]);
    setOpenCommentsMap((prev) => ({ ...prev, [postId]: !isOpen }));
    setCommentErrors((prev) => ({ ...prev, [postId]: "" }));

    if (!isOpen) {
      try {
        const detail = await fetchForumPost(postId);
        setPostDetailsMap((prev) => ({ ...prev, [postId]: detail }));
      } catch {
        // Keep existing cached detail if any
      }
    }
  };

  // Submit Inline Comment / Answer
  const handleInlineCommentSubmit = async (e, postId) => {
    e.preventDefault();
    const text = (commentInputs[postId] || "").trim();
    if (text.length < 2) {
      setCommentErrors((prev) => ({
        ...prev,
        [postId]: isKm
          ? "សូមសរសេរមតិយោបល់យ៉ាងតិច ២ តួអក្សរ។"
          : "Please enter at least 2 characters.",
      }));
      return;
    }

    if (!user) {
      const msg = isKm
        ? "សូមចូលគណនីជាមុនសិន ដើម្បីបញ្ចេញមតិយោបល់។"
        : "Please sign in to post a comment.";
      setCommentErrors((prev) => ({ ...prev, [postId]: msg }));
      showToast(msg, "error");
      navigate("/login?redirect=%2Fforum");
      return;
    }

    setCommentSubmitting((prev) => ({ ...prev, [postId]: true }));
    setCommentErrors((prev) => ({ ...prev, [postId]: "" }));
    try {
      await createForumAnswerRequest(postId, text);
      const updatedDetail = await fetchForumPost(postId);
      setPostDetailsMap((prev) => ({ ...prev, [postId]: updatedDetail }));
      setCommentInputs((prev) => ({ ...prev, [postId]: "" }));
      const nextAnsCount = updatedDetail?.answers?.length;
      const nextComCount = updatedDetail?.comments?.length;
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                answersCount:
                  typeof nextAnsCount === "number"
                    ? nextAnsCount
                    : (p.answersCount || 0) + 1,
                commentsCount:
                  typeof nextComCount === "number"
                    ? nextComCount
                    : p.commentsCount || 0,
              }
            : p
        )
      );
      showToast(
        isKm ? "💬 បានបញ្ចេញមតិយោបល់រួចរាល់!" : "💬 Comment published!"
      );
    } catch (err) {
      const errMsg =
        err.message ||
        (isKm ? "មិនអាចបញ្ចេញមតិបានទេ។" : "Unable to post comment.");
      setCommentErrors((prev) => ({ ...prev, [postId]: errMsg }));
      showToast(errMsg, "error");
    } finally {
      setCommentSubmitting((prev) => ({ ...prev, [postId]: false }));
    }
  };

  const openQuickComposer = (type) => {
    setForm((prev) => ({ ...prev, postType: type }));
    setShowComposer(true);
  };

  return (
    <main className="forum-page social-community-page">
      {/* 1. CLEAN COMPACT COMMUNITY HEADER + QUICK TOPIC FILTER BAR */}
      <section className="social-community-top-banner">
        <AntigravityField variant="subtle" />
        <div className="container">
          <div className="social-top-header-row">
            <div>
              <span className="forum-eyebrow">
                <IoSparklesOutline />
                {isKm
                  ? "សហគមន៍ចែករំលែកចំណេះដឹង • សំណួរ-ចម្លើយ"
                  : "Community Knowledge Hub • Q&A"}
              </span>
              <h1 className="social-main-title">
                {isKm
                  ? "សហគមន៍ Smart Community"
                  : "Smart Community Forum"}
              </h1>
              <p className="social-main-sub">
                {isKm
                  ? "សួរសំណួរកូដ ចែករំលែកបទពិសោធន៍ និងពិភាក្សាជាមួយសិស្ស-និស្សិត និងអ្នកណែនាំក្នុងកន្លែងតែមួយ។"
                  : "Ask coding questions, share insights, and connect with peers and mentors in one clean space."}
              </p>
            </div>

            <div className="social-hero-cta">
              <button
                type="button"
                className="btn primary social-new-post-btn"
                onClick={() => {
                  if (!user) {
                    window.location.href = "/login?redirect=%2Fforum";
                    return;
                  }
                  setShowComposer(true);
                  document
                    .getElementById("forum-composer-anchor")
                    ?.scrollIntoView({ behavior: "smooth", block: "center" });
                }}
              >
                <IoAddCircleOutline />
                <span>{isKm ? "បង្កើតការបង្ហោះថ្មី" : "New Post"}</span>
              </button>
            </div>
          </div>

          {/* Clean single-row Topic Channel Rail (Replaces noisy KPIs & giant gradient reel cards) */}
          <div className="forum-topic-rail" role="tablist" aria-label={isKm ? "ប្រធានបទសហគមន៍" : "Community topics"}>
            <button
              type="button"
              className={`forum-topic-pill ${!selectedCategory && !showSavedOnly ? "active" : ""}`}
              onClick={() => {
                setSelectedCategory("");
                setShowSavedOnly(false);
              }}
            >
              {!selectedCategory && !showSavedOnly && (
                <motion.span
                  layoutId="forum-topic-pill"
                  className="sc-gliding-pill-bg"
                  aria-hidden="true"
                  transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 32 }}
                />
              )}
              <span># {isKm ? "ទាំងអស់" : "All Topics"}</span>
            </button>
            {categories.map((category) => {
              const isCatActive = selectedCategory === category.slug && !showSavedOnly;
              return (
                <button
                  key={category.id}
                  type="button"
                  className={`forum-topic-pill ${isCatActive ? "active" : ""}`}
                  onClick={() => {
                    setSelectedCategory(category.slug);
                    setShowSavedOnly(false);
                  }}
                >
                  {isCatActive && (
                    <motion.span
                      layoutId="forum-topic-pill"
                      className="sc-gliding-pill-bg"
                      aria-hidden="true"
                      transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span
                    className="channel-dot"
                    style={{ background: isCatActive ? "#ffffff" : (category.color || "#2563eb") }}
                  />
                  <span>{translateCategoryName(category.name, isKm)}</span>
                </button>
              );
            })}
            <button
              type="button"
              className={`forum-topic-pill ${showSavedOnly ? "active" : ""}`}
              onClick={() => setShowSavedOnly((prev) => !prev)}
            >
              {showSavedOnly && (
                <motion.span
                  layoutId="forum-topic-pill"
                  className="sc-gliding-pill-bg"
                  aria-hidden="true"
                  transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 32 }}
                />
              )}
              <IoBookmarkOutline />
              <span>
                {isKm
                  ? `បានរក្សាទុក (${savedPosts.length})`
                  : `Saved (${savedPosts.length})`}
              </span>
            </button>
            {search && (
              <button
                type="button"
                className="reels-reset-btn"
                onClick={() => {
                  setSearch("");
                  setSearchInput("");
                }}
              >
                {isKm ? "សម្អាតការស្វែងរក ✕" : "Clear search ✕"}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. FOCUSED TWO-COLUMN COMMUNITY LAYOUT */}
      <section className="container social-two-col-layout">
        {/* MAIN COLUMN: INLINE COMPOSER + INTERACTIVE SOCIAL FEED */}
        <div className="social-center-feed" id="forum-composer-anchor">
          {error && <div className="forum-alert error">{error}</div>}
          {message && <div className="forum-alert success">{message}</div>}

          {/* FACEBOOK / LINKEDIN STYLE INLINE COMPOSER TRIGGER & FORM */}
          <div className="social-composer-box glass">
            <div className="composer-top-trigger">
              <UserAvatar
                user={user || { fullName: "Guest User" }}
                size={44}
              />
              <button
                type="button"
                className="composer-fake-input"
                onClick={() => {
                  if (!user) {
                    window.location.href = "/login";
                    return;
                  }
                  setShowComposer((prev) => !prev);
                }}
              >
                {isKm
                  ? "ចែករំលែកចំណេះដឹង សំណួរកូដ ឬស្នាដៃរបស់អ្នកទៅកាន់សហគមន៍..."
                  : "Share a coding tip, ask a question, or showcase your project..."}
              </button>
            </div>

            <div className="composer-action-pills">
              <button
                type="button"
                className="composer-pill-btn"
                onClick={() =>
                  user
                    ? openQuickComposer("discussion")
                    : (window.location.href = "/login")
                }
              >
                <IoBulbOutline style={{ color: "#10b981" }} />
                <span>
                  {isKm ? "ចែករំលែកចំណេះដឹង" : "Share Insight"}
                </span>
              </button>
              <button
                type="button"
                className="composer-pill-btn"
                onClick={() =>
                  user
                    ? openQuickComposer("question")
                    : (window.location.href = "/login")
                }
              >
                <IoCodeSlashOutline style={{ color: "#2563eb" }} />
                <span>{isKm ? "សួរសំណួរកូដ (Q&A)" : "Ask Code Q&A"}</span>
              </button>
              <button
                type="button"
                className="composer-pill-btn"
                onClick={() =>
                  user
                    ? openQuickComposer("discussion")
                    : (window.location.href = "/login")
                }
              >
                <IoRocketOutline style={{ color: "#4f46e5" }} />
                <span>{isKm ? "បង្ហាញគម្រោងស្នាដៃ" : "Showcase Project"}</span>
              </button>
            </div>

            {showComposer && user && (
              <form
                className="social-expanded-form"
                onSubmit={handleCreatePost}
              >
                <div className="forum-form-row">
                  <label>
                    {isKm ? "ប្រភេទការបង្ហោះ" : "Post Type"}
                    <select
                      value={form.postType}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          postType: event.target.value,
                        }))
                      }
                    >
                      <option value="discussion">
                        {isKm
                          ? "💡 ចែករំលែកចំណេះដឹង / ការពិភាក្សា"
                          : "💡 Tech Insight / Discussion"}
                      </option>
                      <option value="question">
                        {isKm
                          ? "❓ សំណួរកូដត្រូវការចម្លើយ"
                          : "❓ Question needing answers"}
                      </option>
                    </select>
                  </label>

                  <label>
                    {isKm ? "ប្រធានបទ (Channel)" : "Topic Channel"}
                    <select
                      value={form.categoryId}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          categoryId: event.target.value,
                        }))
                      }
                      required
                    >
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {translateCategoryName(category.name, isKm)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label>
                  {isKm ? "ចំណងជើងការបង្ហោះ" : "Headline / Title"}
                  <input
                    value={form.title}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        title: event.target.value,
                      }))
                    }
                    placeholder={
                      isKm
                        ? "ឧ. គន្លឹះរៀបចំ Database ឱ្យលឿន ឬ សួរពីបញ្ហា React Hook..."
                        : "e.g. How I optimized PostgreSQL queries or React state question..."
                    }
                    minLength={8}
                    maxLength={180}
                    required
                  />
                </label>

                <label>
                  {isKm ? "ខ្លឹមសារលម្អិត" : "Post Content"}
                  <textarea
                    rows={4}
                    value={form.body}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        body: event.target.value,
                      }))
                    }
                    placeholder={
                      isKm
                        ? "សរសេរចំណេះដឹង កូដ ឬសំណួររបស់អ្នកឱ្យបានច្បាស់លាស់..."
                        : "Write your insight, code snippet, or question..."
                    }
                    minLength={20}
                    required
                  />
                </label>

                <div className="composer-submit-row">
                  <button
                    type="button"
                    className="btn outline"
                    onClick={() => setShowComposer(false)}
                  >
                    {isKm ? "បោះបង់" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    className="btn primary"
                    disabled={submitting}
                  >
                    <IoSend />{" "}
                    {submitting
                      ? isKm
                        ? "កំពុងបង្ហោះ..."
                        : "Posting..."
                      : isKm
                        ? "បង្ហោះទៅកាន់សហគមន៍"
                        : "Publish Post"}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* SEARCH & FEED FILTER TABS */}
          <div className="social-feed-controls glass">
            <form className="social-search-bar" onSubmit={handleSearch}>
              <IoSearchOutline />
              <input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={
                  isKm
                    ? "ស្វែងរកប្រធានបទ, React, UI/UX, CV..."
                    : "Search posts, React, UI/UX, CV..."
                }
              />
              <button type="submit">
                {isKm ? "ស្វែងរក" : "Search"}
              </button>
            </form>

            <div className="social-filter-pills">
              {[
                {
                  id: "popular",
                  active: sort === "popular" && !postType,
                  Icon: IoFlameOutline,
                  label: isKm ? "ពេញនិយម" : "Trending",
                  onClick: () => {
                    setSort("popular");
                    setPostType("");
                    setShowSavedOnly(false);
                  },
                },
                {
                  id: "latest",
                  active: sort === "latest" && !postType,
                  Icon: IoSparklesOutline,
                  label: isKm ? "ថ្មីៗបំផុត" : "Latest",
                  onClick: () => {
                    setSort("latest");
                    setPostType("");
                    setShowSavedOnly(false);
                  },
                },
                {
                  id: "question",
                  active: postType === "question",
                  Icon: IoHelpBuoyOutline,
                  label: isKm ? "សំណួរកូដ" : "Questions",
                  onClick: () => {
                    setPostType(postType === "question" ? "" : "question");
                    setShowSavedOnly(false);
                  },
                },
                {
                  id: "unanswered",
                  active: sort === "unanswered" && !postType,
                  Icon: IoChatbubbleEllipsesOutline,
                  label: isKm ? "រង់ចាំចម្លើយ" : "Unanswered",
                  onClick: () => {
                    setSort("unanswered");
                    setPostType("");
                    setShowSavedOnly(false);
                  },
                },
              ].map((pill) => {
                const PillIcon = pill.Icon;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    className={`feed-tab-pill ${pill.active ? "active" : ""}`}
                    onClick={pill.onClick}
                  >
                    {pill.active && (
                      <motion.span
                        layoutId="forum-sort-pill"
                        className="sc-gliding-pill-bg"
                        aria-hidden="true"
                        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 32 }}
                      />
                    )}
                    <PillIcon />
                    <span>{pill.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SOCIAL FEED STREAM */}
          <div className="social-posts-stream">
            {loading ? (
              <SkeletonGrid
                variant="community"
                count={3}
                className="forum-skeleton-stack"
                label={
                  isKm
                    ? "កំពុងទាញយកបណ្តាញសង្គមសហគមន៍..."
                    : "Loading community social feed..."
                }
              />
            ) : displayedPosts.length ? (
              displayedPosts.map((post) => {
                const isLiked = Boolean(likedMap[post.id]);
                const isSaved = savedPosts.includes(post.id);
                const isExpanded = Boolean(expandedBodies[post.id]);
                const isCommentsOpen = Boolean(openCommentsMap[post.id]);
                const detail = postDetailsMap[post.id];
                const combinedReplies = [
                  ...(detail?.answers || []).map((a) => ({
                    ...a,
                    _replyKey: `ans-${a.id}`,
                  })),
                  ...(detail?.comments || []).map((c) => ({
                    ...c,
                    _replyKey: `com-${c.id}`,
                  })),
                ].sort(
                  (a, b) =>
                    new Date(a.createdAt || 0).getTime() -
                    new Date(b.createdAt || 0).getTime()
                );
                const authorId = post.author?.id || post.authorId;
                const authorHref = profilePathFor(authorId);
                const isOwnPost = Boolean(user && Number(user.id) === Number(authorId));
                const isCopied = copiedPostId === post.id;
                const bodyText = String(post.body || "");
                const isLongBody = bodyText.length > 260;

                return (
                  <article className="social-post-card glass" key={post.id}>
                    {/* 1. Author Header */}
                    <div className="social-post-header">
                      <div className="social-author-info">
                        <Link
                          to={authorHref}
                          className="social-author-avatar-link"
                          title={
                            isKm
                              ? `មើលប្រវត្តិរូប ${post.author?.fullName || ""}`
                              : `View ${post.author?.fullName || "member"}'s profile`
                          }
                        >
                          <UserAvatar
                            user={
                              post.author || {
                                fullName: "Community Member",
                              }
                            }
                            size={44}
                          />
                        </Link>
                        <div>
                          <div className="author-name-line">
                            <Link to={authorHref} className="social-author-link">
                              <strong>
                                {post.author?.fullName || "Community Member"}
                              </strong>
                            </Link>
                            <span
                              className={`forum-type ${
                                post.postType || "discussion"
                              }`}
                            >
                              {post.postType === "question" ? (
                                <>
                                  <IoHelpBuoyOutline />{" "}
                                  {isKm ? "សំណួរ" : "Question"}
                                </>
                              ) : (
                                <>
                                  <IoBulbOutline />{" "}
                                  {isKm ? "ចំណេះដឹង" : "Insight"}
                                </>
                              )}
                            </span>
                            {post.isSolved && (
                              <span className="social-solved-badge">
                                <IoCheckmarkDoneCircleOutline />{" "}
                                {isKm ? "ដោះស្រាយរួច" : "Solved"}
                              </span>
                            )}
                          </div>
                          <div className="author-sub-line">
                            {(() => {
                              const authorDisplay = post.author?.fullName || "Community Member";
                              const roleDisplay = translateRoleBadge(post.author?.role, isKm);
                              const showRole =
                                roleDisplay &&
                                roleDisplay.toLowerCase() !== authorDisplay.toLowerCase();
                              return (
                                <>
                                  {showRole && (
                                    <>
                                      <span>{roleDisplay}</span>
                                      <span>•</span>
                                    </>
                                  )}
                                  <span>{formatDate(post.createdAt, isKm)}</span>
                                </>
                              );
                            })()}
                          </div>
                        </div>
                      </div>

                      <div className="social-post-header-right">
                        {!isOwnPost && authorId && (
                          <button
                            type="button"
                            className="social-msg-author-btn"
                            onClick={() => handleMessageAuthor(authorId)}
                            title={
                              isKm
                                ? `ផ្ញើសារទៅ ${post.author?.fullName || ""}`
                                : `Message ${post.author?.fullName || "author"}`
                            }
                          >
                            <IoMailOutline />
                            <span>{isKm ? "ផ្ញើសារ" : "Message"}</span>
                          </button>
                        )}
                        {post.category && (
                          <span
                            className="forum-category-pill"
                            style={{
                              "--category-color":
                                post.category.color || "#315ca8",
                            }}
                          >
                            #{" "}
                            {translateCategoryName(post.category.name, isKm)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 2. Post Content Body */}
                    <div className="social-post-body">
                      <Link
                        to={`/forum/${post.id}`}
                        className="social-post-title-link"
                      >
                        <h2>{post.title}</h2>
                      </Link>
                      <p className="social-post-text">
                        {isLongBody && !isExpanded
                          ? `${bodyText.slice(0, 260)}...`
                          : bodyText}
                      </p>
                      {isLongBody && (
                        <button
                          type="button"
                          className="social-read-more-btn"
                          onClick={() =>
                            setExpandedBodies((prev) => ({
                              ...prev,
                              [post.id]: !isExpanded,
                            }))
                          }
                        >
                          {isExpanded
                            ? isKm
                              ? "បង្រួមវិញ"
                              : "Show less"
                            : isKm
                              ? "អានបន្ថែម..."
                              : "Read more..."}
                        </button>
                      )}
                    </div>

                    {/* 3. Engagement Stats Strip */}
                    <div className="social-stats-strip">
                      <span className="social-stat-inline">
                        <IoHeart style={{ color: "#ef4444" }} /> {post.likesCount || 0}{" "}
                        {isKm ? "ចូលចិត្ត" : "Likes"}
                      </span>
                      <div className="stats-right-group">
                        <button
                          type="button"
                          className="stats-link-btn"
                          onClick={() => handleToggleCommentDrawer(post.id)}
                        >
                          <IoChatbubbleEllipsesOutline />{" "}
                          {(post.answersCount || 0) + (post.commentsCount || 0)}{" "}
                          {isKm ? "មតិយោបល់ & ចម្លើយ" : "Comments & Answers"}
                        </button>
                        <span className="social-stat-inline">
                          <IoEyeOutline /> {post.viewsCount || 0}{" "}
                          {isKm ? "បានមើល" : "Views"}
                        </span>
                      </div>
                    </div>

                    {/* 4. Interactive Social Action Bar */}
                    <div className="social-action-bar">
                      <button
                        type="button"
                        className={`social-action-btn ${
                          isLiked ? "liked" : ""
                        }`}
                        onClick={() => handleToggleLike(post)}
                      >
                        {isLiked ? <IoHeart /> : <IoHeartOutline />}
                        <span>{isKm ? "ចូលចិត្ត" : "Like"}</span>
                      </button>

                      <button
                        type="button"
                        className={`social-action-btn ${
                          isCommentsOpen ? "active" : ""
                        }`}
                        onClick={() => handleToggleCommentDrawer(post.id)}
                      >
                        <IoChatbubbleEllipsesOutline />
                        <span>{isKm ? "មតិយោបល់" : "Comment"}</span>
                      </button>

                      <button
                        type="button"
                        className={`social-action-btn ${isCopied ? "copied" : ""}`}
                        onClick={() => handleSharePost(post)}
                      >
                        {isCopied ? <IoCheckmarkOutline /> : <IoShareSocialOutline />}
                        <span>
                          {isCopied
                            ? isKm
                              ? "បានចម្លង!"
                              : "Copied!"
                            : isKm
                              ? "ចែករំលែក"
                              : "Share"}
                        </span>
                      </button>

                      <button
                        type="button"
                        className={`social-action-btn ${
                          isSaved ? "saved" : ""
                        }`}
                        onClick={() => handleToggleSave(post.id)}
                      >
                        {isSaved ? <IoBookmark /> : <IoBookmarkOutline />}
                        <span>
                          {isSaved
                            ? isKm
                              ? "បានរក្សាទុក"
                              : "Saved"
                            : isKm
                              ? "រក្សាទុក"
                              : "Save"}
                        </span>
                      </button>
                    </div>

                    {/* 5. Expandable Inline Comments & Answers Drawer */}
                    {isCommentsOpen && (
                      <div className="social-inline-comments-drawer">
                        <form
                          className="inline-comment-form"
                          onSubmit={(e) => handleInlineCommentSubmit(e, post.id)}
                        >
                          <UserAvatar
                            user={user || { fullName: "Guest" }}
                            size={34}
                          />
                          <input
                            type="text"
                            value={commentInputs[post.id] || ""}
                            onChange={(e) =>
                              setCommentInputs((prev) => ({
                                ...prev,
                                [post.id]: e.target.value,
                              }))
                            }
                            placeholder={
                              isKm
                                ? "សរសេរមតិយោបល់ ឬចម្លើយជួយមិត្តរួមសហគមន៍..."
                                : "Write a helpful comment or answer..."
                            }
                          />
                          <button
                            type="submit"
                            disabled={commentSubmitting[post.id]}
                            aria-label={isKm ? "ផ្ញើមតិយោបល់" : "Send comment"}
                          >
                            <IoSend />
                          </button>
                        </form>
                        {commentErrors[post.id] && (
                          <div className="inline-comment-error" role="alert">
                            {commentErrors[post.id]}
                          </div>
                        )}

                        {combinedReplies.length > 0 ? (
                          <div className="inline-answers-list">
                            {combinedReplies.slice(-5).map((ans) => {
                              const ansAuthorName =
                                ans.authorName || ans.author?.fullName || "Member";
                              const ansAuthorAvatar =
                                ans.authorAvatar || ans.author?.avatarUrl || "";
                              const ansAuthorId = ans.authorId || ans.author?.id;
                              const ansHref = profilePathFor(ansAuthorId);
                              return (
                                <div key={ans._replyKey} className="inline-answer-item">
                                  <Link to={ansHref} className="social-author-avatar-link">
                                    <UserAvatar
                                      user={{
                                        fullName: ansAuthorName,
                                        avatarUrl: ansAuthorAvatar,
                                      }}
                                      size={32}
                                    />
                                  </Link>
                                  <div className="inline-answer-bubble">
                                    <div className="inline-ans-top">
                                      <Link to={ansHref} className="social-author-link">
                                        <strong>{ansAuthorName}</strong>
                                      </Link>
                                      {ans.isAccepted && (
                                        <span className="ans-accepted-pill">
                                          ✓ {isKm ? "ចម្លើយត្រឹមត្រូវ" : "Accepted"}
                                        </span>
                                      )}
                                    </div>
                                    <p>{ans.body}</p>
                                  </div>
                                </div>
                              );
                            })}
                            <Link
                              to={`/forum/${post.id}`}
                              className="view-full-thread-link"
                            >
                              {isKm
                                ? `មើលការពិភាក្សាពេញលេញទាំងអស់ (${combinedReplies.length}) →`
                                : `View full discussion thread (${combinedReplies.length}) →`}
                            </Link>
                          </div>
                        ) : (
                          <div className="inline-empty-comments">
                            <span>
                              {isKm
                                ? "មិនទាន់មានមតិយោបល់នៅឡើយទេ។ ក្លាយជាអ្នកឆ្លើយដំបូងគេ!"
                                : "No comments yet. Be the first to share your thoughts!"}
                            </span>
                            <Link
                              to={`/forum/${post.id}`}
                              className="view-full-thread-link"
                            >
                              {isKm ? "បើកទំព័រលម្អិត →" : "Open full post →"}
                            </Link>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })
            ) : (
              <div className="forum-empty">
                <IoHelpBuoyOutline className="forum-empty-icon" />
                <h2>
                  {isKm ? "មិនមានការបង្ហោះត្រូវនឹងការស្វែងរកទេ" : "No matching posts found"}
                </h2>
                <p>
                  {isKm
                    ? "សូមសាកល្បងប្តូរពាក្យស្វែងរក ឬបង្កើតការបង្ហោះថ្មីទៅកាន់សហគមន៍។"
                    : "Try clearing your filter or publish a new post."}
                </p>
                <button
                  type="button"
                  className="btn outline"
                  onClick={() => {
                    setSelectedCategory("");
                    setPostType("");
                    setSearch("");
                    setSearchInput("");
                    setShowSavedOnly(false);
                  }}
                >
                  {isKm ? "បង្ហាញការបង្ហោះទាំងអស់" : "Reset All Filters"}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT SIDEBAR: CLEAN TRENDING & JOIN PROMPT */}
        <aside className="social-right-sidebar">
          {!user && (
            <div className="social-sidebar-card glass">
              <div className="mini-guest-box">
                <h3>
                  {isKm ? "ចូលរួមសហគមន៍ដោយឥតគិតថ្លៃ" : "Join Smart Community Free"}
                </h3>
                <p>
                  {isKm
                    ? "បង្កើតគណនី ដើម្បីសួរសំណួរកូដ បញ្ចេញមតិ និងរក្សាទុកអត្ថបទសំខាន់ៗ។"
                    : "Create a free account to ask coding questions, reply to peers, and save threads."}
                </p>
                <div className="mini-guest-btns">
                  <Link to="/register?redirect=%2Fforum" className="btn primary btn-full">
                    {isKm ? "បង្កើតគណនីឥតគិតថ្លៃ" : "Create Free Account"}
                  </Link>
                  <Link to="/login?redirect=%2Fforum" className="btn outline btn-full">
                    {isKm ? "ចូលគណនី" : "Sign In"}
                  </Link>
                </div>
              </div>
            </div>
          )}

          <div className="social-sidebar-card trending-card glass">
            <h3 className="sidebar-box-title">
              <IoFlameOutline style={{ color: "#f97316" }} />{" "}
              {isKm ? "ប្រធានបទកំពុងពេញនិយម" : "Trending Discussions"}
            </h3>
            <div className="trending-list">
              {trendingPosts.map((tp, idx) => (
                <Link
                  to={`/forum/${tp.id}`}
                  key={tp.id}
                  className="trending-item-link"
                >
                  <span className="trend-rank">0{idx + 1}</span>
                  <div>
                    <strong>{tp.title}</strong>
                    <small className="trending-meta-inline">
                      <span>
                        <IoHeart style={{ color: "#ef4444", verticalAlign: "-2px" }} />{" "}
                        {tp.likesCount || 0}
                      </span>
                      <span>•</span>
                      <span>
                        <IoChatbubbleEllipsesOutline style={{ verticalAlign: "-2px" }} />{" "}
                        {tp.answersCount || 0} {isKm ? "ចម្លើយ" : "replies"}
                      </span>
                    </small>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </section>
      {toast && (
        <div
          className={`forum-floating-toast ${toast.type}`}
          role="status"
          aria-live="polite"
        >
          {toast.text}
        </div>
      )}
    </main>
  );
};

export default Forum;
