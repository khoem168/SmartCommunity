import {
  FaBriefcase,
  FaBug,
  FaCode,
  FaDatabase,
  FaDocker,
  FaFigma,
  FaGitAlt,
  FaNodeJs,
  FaPython,
  FaReact,
  FaServer,
  FaShieldAlt,
} from "react-icons/fa";
import { SiTailwindcss, SiTypescript } from "react-icons/si";
import {
  IoCloudOutline,
  IoLayersOutline,
  IoPhonePortraitOutline,
  IoSparklesOutline,
  IoTerminalOutline,
} from "react-icons/io5";

const COURSE_ARTWORK_PROFILES = {
  react: {
    brand: "React.js",
    tag: "Frontend",
    stack: "Components · Hooks · REST API",
    accent: "#38bdf8",
    accentSoft: "rgba(56, 189, 248, 0.28)",
    secondaryGlow: "rgba(99, 102, 241, 0.26)",
    base: "linear-gradient(145deg, #0b1224 0%, #0f1b38 52%, #0a1428 100%)",
    Icon: FaReact,
  },
  nextjs: {
    brand: "Next.js 14",
    tag: "Full-Stack",
    stack: "App Router · RSC · Server Actions",
    accent: "#a5b4fc",
    accentSoft: "rgba(129, 140, 248, 0.28)",
    secondaryGlow: "rgba(56, 189, 248, 0.2)",
    base: "linear-gradient(145deg, #090d1a 0%, #161b33 55%, #0c1222 100%)",
    Icon: IoLayersOutline,
  },
  typescript: {
    brand: "TypeScript",
    tag: "Frontend",
    stack: "Type Safety · Generics · Zod",
    accent: "#60a5fa",
    accentSoft: "rgba(59, 130, 246, 0.3)",
    secondaryGlow: "rgba(79, 70, 229, 0.25)",
    base: "linear-gradient(145deg, #0b132b 0%, #11224d 54%, #0d1736 100%)",
    Icon: SiTypescript,
  },
  tailwind: {
    brand: "Tailwind CSS",
    tag: "Frontend UI",
    stack: "Responsive Grid · Dark Mode · UI",
    accent: "#22d3ee",
    accentSoft: "rgba(34, 211, 238, 0.28)",
    secondaryGlow: "rgba(59, 130, 246, 0.22)",
    base: "linear-gradient(145deg, #071926 0%, #0d2a3d 52%, #0a1729 100%)",
    Icon: SiTailwindcss,
  },
  node: {
    brand: "Node.js & API",
    tag: "Backend",
    stack: "Express · JWT Auth · MySQL",
    accent: "#34d399",
    accentSoft: "rgba(16, 185, 129, 0.28)",
    secondaryGlow: "rgba(6, 182, 212, 0.2)",
    base: "linear-gradient(145deg, #071a16 0%, #0d2b24 52%, #091620 100%)",
    Icon: FaNodeJs,
  },
  nestjs: {
    brand: "NestJS",
    tag: "Architecture",
    stack: "Microservices · DI · Prisma ORM",
    accent: "#fb7185",
    accentSoft: "rgba(244, 63, 94, 0.28)",
    secondaryGlow: "rgba(139, 92, 246, 0.22)",
    base: "linear-gradient(145deg, #1b0b18 0%, #2b1024 52%, #131126 100%)",
    Icon: FaServer,
  },
  sql: {
    brand: "SQL & MySQL",
    tag: "Database",
    stack: "Schema · JOINs · Indexing",
    accent: "#38bdf8",
    accentSoft: "rgba(14, 165, 233, 0.28)",
    secondaryGlow: "rgba(99, 102, 241, 0.24)",
    base: "linear-gradient(145deg, #0a1428 0%, #122347 52%, #0d162d 100%)",
    Icon: FaDatabase,
  },
  figma: {
    brand: "Figma UI/UX",
    tag: "Product Design",
    stack: "User Flow · Wireframe · Prototype",
    accent: "#c084fc",
    accentSoft: "rgba(168, 85, 247, 0.3)",
    secondaryGlow: "rgba(236, 72, 153, 0.24)",
    base: "linear-gradient(145deg, #160c28 0%, #241342 52%, #14122b 100%)",
    Icon: FaFigma,
  },
  designSystem: {
    brand: "Design Systems",
    tag: "Advanced Figma",
    stack: "Tokens · Auto Layout · Variants",
    accent: "#e879f9",
    accentSoft: "rgba(217, 70, 239, 0.28)",
    secondaryGlow: "rgba(99, 102, 241, 0.24)",
    base: "linear-gradient(145deg, #1b0d2e 0%, #2a1447 52%, #12152e 100%)",
    Icon: FaFigma,
  },
  python: {
    brand: "Python Data",
    tag: "Data Science",
    stack: "Pandas · Analytics · Automation",
    accent: "#facc15",
    accentSoft: "rgba(250, 204, 21, 0.24)",
    secondaryGlow: "rgba(59, 130, 246, 0.28)",
    base: "linear-gradient(145deg, #0c162c 0%, #162547 52%, #141c33 100%)",
    Icon: FaPython,
  },
  ml: {
    brand: "Machine Learning",
    tag: "AI & Data",
    stack: "Scikit-Learn · Models · Prediction",
    accent: "#a78bfa",
    accentSoft: "rgba(139, 92, 246, 0.3)",
    secondaryGlow: "rgba(56, 189, 248, 0.24)",
    base: "linear-gradient(145deg, #110d29 0%, #1d1647 52%, #0e1830 100%)",
    Icon: IoSparklesOutline,
  },
  ai: {
    brand: "Generative AI",
    tag: "LLM & Prompts",
    stack: "Prompt Engineering · APIs · Agents",
    accent: "#c4b5fd",
    accentSoft: "rgba(167, 139, 250, 0.32)",
    secondaryGlow: "rgba(236, 72, 153, 0.22)",
    base: "linear-gradient(145deg, #140c2b 0%, #25154a 52%, #10162c 100%)",
    Icon: IoSparklesOutline,
  },
  docker: {
    brand: "Docker & CI/CD",
    tag: "DevOps",
    stack: "Containers · Compose · Pipelines",
    accent: "#38bdf8",
    accentSoft: "rgba(14, 165, 233, 0.3)",
    secondaryGlow: "rgba(37, 99, 235, 0.26)",
    base: "linear-gradient(145deg, #07172a 0%, #0d2b4c 52%, #091830 100%)",
    Icon: FaDocker,
  },
  aws: {
    brand: "AWS Cloud",
    tag: "Cloud Infra",
    stack: "S3 · CloudFront · EC2 · Serverless",
    accent: "#fb923c",
    accentSoft: "rgba(251, 146, 60, 0.28)",
    secondaryGlow: "rgba(59, 130, 246, 0.22)",
    base: "linear-gradient(145deg, #19120c 0%, #271b14 52%, #0f172a 100%)",
    Icon: IoCloudOutline,
  },
  flutter: {
    brand: "Flutter & Dart",
    tag: "Mobile Apps",
    stack: "iOS & Android · Material · State",
    accent: "#38bdf8",
    accentSoft: "rgba(56, 189, 248, 0.3)",
    secondaryGlow: "rgba(14, 165, 233, 0.24)",
    base: "linear-gradient(145deg, #08182e 0%, #0e2d54 52%, #0a1930 100%)",
    Icon: IoPhonePortraitOutline,
  },
  reactNative: {
    brand: "React Native",
    tag: "Mobile Expo",
    stack: "Native UI · Navigation · Release",
    accent: "#22d3ee",
    accentSoft: "rgba(34, 211, 238, 0.28)",
    secondaryGlow: "rgba(99, 102, 241, 0.26)",
    base: "linear-gradient(145deg, #091629 0%, #142548 52%, #0c1429 100%)",
    Icon: FaReact,
  },
  security: {
    brand: "Cybersecurity",
    tag: "Defense",
    stack: "Network · Linux · Threat Analysis",
    accent: "#2dd4bf",
    accentSoft: "rgba(20, 184, 166, 0.3)",
    secondaryGlow: "rgba(59, 130, 246, 0.22)",
    base: "linear-gradient(145deg, #061a1c 0%, #0b2d32 52%, #091624 100%)",
    Icon: FaShieldAlt,
  },
  pentest: {
    brand: "Web Pentest",
    tag: "OWASP Top 10",
    stack: "AppSec · Auditing · Hardening",
    accent: "#f87171",
    accentSoft: "rgba(239, 68, 68, 0.26)",
    secondaryGlow: "rgba(249, 115, 22, 0.2)",
    base: "linear-gradient(145deg, #1b0c12 0%, #2a121c 52%, #111626 100%)",
    Icon: FaBug,
  },
  git: {
    brand: "Git & GitHub",
    tag: "Workflow",
    stack: "Branching · Pull Requests · Team",
    accent: "#fb923c",
    accentSoft: "rgba(249, 115, 22, 0.28)",
    secondaryGlow: "rgba(244, 63, 94, 0.2)",
    base: "linear-gradient(145deg, #1a1110 0%, #2a1a18 52%, #111525 100%)",
    Icon: FaGitAlt,
  },
  career: {
    brand: "Tech Interview",
    tag: "Career Prep",
    stack: "DSA · System Design · Portfolio",
    accent: "#818cf8",
    accentSoft: "rgba(99, 102, 241, 0.3)",
    secondaryGlow: "rgba(16, 185, 129, 0.2)",
    base: "linear-gradient(145deg, #0f1229 0%, #1b2048 52%, #0c172a 100%)",
    Icon: FaBriefcase,
  },
  default: {
    brand: "Tech Academy",
    tag: "Course",
    stack: "Practical Projects · PDF Guide",
    accent: "#60a5fa",
    accentSoft: "rgba(59, 130, 246, 0.28)",
    secondaryGlow: "rgba(99, 102, 241, 0.24)",
    base: "linear-gradient(145deg, #0b1224 0%, #142240 52%, #0c1428 100%)",
    Icon: FaCode,
  },
};

export function resolveCourseArtworkKey(course = {}) {
  const text = `${course.slug || ""} ${course.titleEn || ""} ${course.title || ""} ${course.category || ""}`.toLowerCase();
  if (text.includes("next.js") || text.includes("nextjs")) return "nextjs";
  if (text.includes("typescript")) return "typescript";
  if (text.includes("tailwind")) return "tailwind";
  if (text.includes("react-native") || text.includes("react native") || text.includes("expo")) return "reactNative";
  if (text.includes("flutter") || text.includes("dart")) return "flutter";
  if (text.includes("nestjs")) return "nestjs";
  if (text.includes("node") || text.includes("express")) return "node";
  if (text.includes("sql") || text.includes("database") || text.includes("mysql")) return "sql";
  if (text.includes("design-system") || text.includes("design system") || text.includes("auto layout")) return "designSystem";
  if (text.includes("figma") || text.includes("ux") || text.includes("ui/ux")) return "figma";
  if (text.includes("machine-learning") || text.includes("machine learning") || text.includes("scikit")) return "ml";
  if (text.includes("prompt") || text.includes("generative") || text.includes("llm") || text.includes("copilot")) return "ai";
  if (text.includes("python") || text.includes("pandas")) return "python";
  if (text.includes("docker") || text.includes("container")) return "docker";
  if (text.includes("aws") || text.includes("serverless") || text.includes("cloud")) return "aws";
  if (text.includes("penetration") || text.includes("pentest") || text.includes("owasp")) return "pentest";
  if (text.includes("cyber") || text.includes("security") || text.includes("network defense")) return "security";
  if (text.includes("git") || text.includes("github")) return "git";
  if (text.includes("interview") || text.includes("career")) return "career";
  if (text.includes("react")) return "react";
  return "default";
}

export default function CourseArtworkBanner({ course = {} }) {
  const key = resolveCourseArtworkKey(course);
  const theme = COURSE_ARTWORK_PROFILES[key] || COURSE_ARTWORK_PROFILES.default;
  const Icon = theme.Icon || IoTerminalOutline;

  return (
    <div
      className="ckl-artwork-banner ckl-studio-cover"
      style={{
        background: theme.base,
        position: "relative",
        aspectRatio: "16 / 9",
        width: "100%",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "14px 16px",
        userSelect: "none",
      }}
      aria-hidden="true"
    >
      {/* Subtle architectural SaaS grid */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
          maskImage: "radial-gradient(ellipse 85% 85% at 50% 45%, #000 45%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 85% 85% at 50% 45%, #000 45%, transparent 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Luminous Stripe/Linear dual-corner mesh glow */}
      <div
        style={{
          position: "absolute",
          top: "-38%",
          right: "-16%",
          width: "68%",
          height: "110%",
          borderRadius: "50%",
          background: `radial-gradient(circle, ${theme.accentSoft} 0%, transparent 68%)`,
          filter: "blur(18px)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: "-45%",
          left: "-12%",
          width: "60%",
          height: "95%",
          borderRadius: "50%",
          background: `radial-gradient(circle, ${theme.secondaryGlow} 0%, transparent 70%)`,
          filter: "blur(20px)",
          pointerEvents: "none",
        }}
      />

      {/* Top chrome row: subtle domain pill + window dots */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
        }}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "3px 9px",
            borderRadius: "999px",
            background: "rgba(255, 255, 255, 0.08)",
            border: "1px solid rgba(255, 255, 255, 0.14)",
            color: "rgba(248, 250, 252, 0.88)",
            fontSize: "0.68rem",
            fontWeight: 600,
            letterSpacing: "0.03em",
            textTransform: "uppercase",
            backdropFilter: "blur(8px)",
          }}
        >
          <span
            style={{
              width: "6px",
              height: "6px",
              borderRadius: "50%",
              background: theme.accent,
              boxShadow: `0 0 8px ${theme.accent}`,
            }}
          />
          {theme.tag}
        </span>

        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            opacity: 0.45,
          }}
        >
          <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#ffffff" }} />
          <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#ffffff" }} />
          <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#ffffff" }} />
        </span>
      </div>

      {/* Center studio lockup: frosted tech icon squircle + crisp brand & stack */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          display: "flex",
          alignItems: "center",
          gap: "14px",
          marginBlock: "auto",
          paddingLeft: "2px",
        }}
      >
        <div
          className="ckl-studio-emblem"
          style={{
            width: "54px",
            height: "54px",
            borderRadius: "15px",
            background: "rgba(15, 23, 42, 0.72)",
            border: "1px solid rgba(255, 255, 255, 0.18)",
            boxShadow: `0 10px 24px -6px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.18), 0 0 22px -6px ${theme.accentSoft}`,
            color: theme.accent,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "1.7rem",
            flexShrink: 0,
            transition: "transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <Icon />
        </div>

        <div style={{ minWidth: 0 }}>
          <div
            style={{
              color: "#ffffff",
              fontSize: "1.22rem",
              fontWeight: 800,
              letterSpacing: "-0.025em",
              lineHeight: 1.18,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {theme.brand}
          </div>
          <div
            style={{
              marginTop: "4px",
              color: "rgba(203, 213, 225, 0.8)",
              fontSize: "0.72rem",
              fontWeight: 500,
              letterSpacing: "0.01em",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {theme.stack}
          </div>
        </div>
      </div>

      {/* Subtle bottom tech bar */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          paddingTop: "8px",
          borderTop: "1px solid rgba(255, 255, 255, 0.08)",
          fontSize: "0.68rem",
          fontWeight: 600,
          color: "rgba(148, 163, 184, 0.85)",
          letterSpacing: "0.02em",
        }}
      >
        <span>Smart Community Academy</span>
        <span style={{ color: theme.accent }}>HD Video · Free PDF</span>
      </div>
    </div>
  );
}
