// Spatial Archive — 3D Interactive Gallery，作者 Sumit（sumit011）
// https://codepen.io/editor/sumit011/pen/01a29228-1a9b-70be-8445-b584d459a5c4
// 使用者從 CodePen 複製貼上，2026-12-22 存檔。

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { createRoot } from "react-dom/client";
import * as THREE from "three";
import { AnimatePresence, motion } from "framer-motion";

const EASE_OUT_EXPO = [0.22, 1, 0.56, 1];
const CLOSE_DURATION_MS = 460;

const LAYOUTS = [
  { id: "orb", label: "Orb" },
  { id: "helix", label: "Helix" },
  { id: "grid", label: "Grid" }
];

const THEME_TOKENS = {
  light: {
    bgHex: 0xfafafa,
    bgRgb: [250 / 255, 250 / 255, 250 / 255],
    placeholderRgb: [236 / 255, 236 / 255, 238 / 255]
  },
  dark: {
    bgHex: 0x09090b,
    bgRgb: [9 / 255, 9 / 255, 11 / 255],
    placeholderRgb: [28 / 255, 28 / 255, 32 / 255]
  }
};

const DEFAULT_ITEMS = [
  {
    id: "p1",
    title: "Quiet Corridor",
    category: "Architecture",
    year: "2025",
    location: "Tokyo",
    thumb:
      "https://images.pexels.com/photos/31097480/pexels-photo-31097480.jpeg?auto=compress&cs=tinysrgb&w=720&h=900&fit=crop",
    full: "https://images.pexels.com/photos/31097480/pexels-photo-31097480.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1500&fit=crop"
  },
  {
    id: "p2",
    title: "Earthen Vessels",
    category: "Objects",
    year: "2025",
    location: "Kyoto",
    thumb:
      "https://images.pexels.com/photos/28867382/pexels-photo-28867382.jpeg?auto=compress&cs=tinysrgb&w=720&h=900&fit=crop",
    full: "https://images.pexels.com/photos/28867382/pexels-photo-28867382.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1500&fit=crop"
  },
  {
    id: "p3",
    title: "Birch Clearing",
    category: "Places",
    year: "2024",
    location: "Dalarna",
    thumb:
      "https://images.pexels.com/photos/10849919/pexels-photo-10849919.jpeg?auto=compress&cs=tinysrgb&w=720&h=900&fit=crop",
    full: "https://images.pexels.com/photos/10849919/pexels-photo-10849919.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1500&fit=crop"
  },
  {
    id: "p4",
    title: "Coastal Drift",
    category: "Atmosphere",
    year: "2025",
    location: "Faroe Islands",
    thumb:
      "https://images.pexels.com/photos/29538442/pexels-photo-29538442.jpeg?auto=compress&cs=tinysrgb&w=720&h=900&fit=crop",
    full: "https://images.pexels.com/photos/29538442/pexels-photo-29538442.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1500&fit=crop"
  },
  {
    id: "p5",
    title: "Ochre Wall",
    category: "Portrait",
    year: "2024",
    location: "Lisbon",
    thumb:
      "https://images.pexels.com/photos/15672675/pexels-photo-15672675.jpeg?auto=compress&cs=tinysrgb&w=720&h=900&fit=crop",
    full: "https://images.pexels.com/photos/15672675/pexels-photo-15672675.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1500&fit=crop"
  },
  {
    id: "p6",
    title: "Evening Crossing",
    category: "Aerial",
    year: "2025",
    location: "Rotterdam",
    thumb:
      "https://images.pexels.com/photos/20655920/pexels-photo-20655920.jpeg?auto=compress&cs=tinysrgb&w=720&h=900&fit=crop",
    full: "https://images.pexels.com/photos/20655920/pexels-photo-20655920.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1500&fit=crop"
  },
  {
    id: "p7",
    title: "Carved Spire",
    category: "Architecture",
    year: "2024",
    location: "Barcelona",
    thumb:
      "https://images.pexels.com/photos/14948888/pexels-photo-14948888.jpeg?auto=compress&cs=tinysrgb&w=720&h=900&fit=crop",
    full: "https://images.pexels.com/photos/14948888/pexels-photo-14948888.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1500&fit=crop"
  },
  {
    id: "p8",
    title: "Golden Vapor",
    category: "Atmosphere",
    year: "2023",
    location: "Alps",
    thumb:
      "https://images.pexels.com/photos/1136456/pexels-photo-1136456.jpeg?auto=compress&cs=tinysrgb&w=720&h=900&fit=crop",
    full: "https://images.pexels.com/photos/1136456/pexels-photo-1136456.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1500&fit=crop"
  },
  {
    id: "p9",
    title: "White Ridge",
    category: "Landscape",
    year: "2023",
    location: "Dolomites",
    thumb:
      "https://images.pexels.com/photos/691668/pexels-photo-691668.jpeg?auto=compress&cs=tinysrgb&w=720&h=900&fit=crop",
    full: "https://images.pexels.com/photos/691668/pexels-photo-691668.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1500&fit=crop"
  },
  {
    id: "p10",
    title: "Dune Contour",
    category: "Landscape",
    year: "2024",
    location: "Namib",
    thumb:
      "https://images.pexels.com/photos/1001435/pexels-photo-1001435.jpeg?auto=compress&cs=tinysrgb&w=720&h=900&fit=crop",
    full: "https://images.pexels.com/photos/1001435/pexels-photo-1001435.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1500&fit=crop"
  },
  {
    id: "p11",
    title: "Polar Dusk",
    category: "Atmosphere",
    year: "2024",
    location: "Tromsø",
    thumb:
      "https://images.pexels.com/photos/3408744/pexels-photo-3408744.jpeg?auto=compress&cs=tinysrgb&w=720&h=900&fit=crop",
    full: "https://images.pexels.com/photos/3408744/pexels-photo-3408744.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1500&fit=crop"
  },
  {
    id: "p12",
    title: "Basalt Basin",
    category: "Landscape",
    year: "2023",
    location: "Banff",
    thumb:
      "https://images.pexels.com/photos/2662116/pexels-photo-2662116.jpeg?auto=compress&cs=tinysrgb&w=720&h=900&fit=crop",
    full: "https://images.pexels.com/photos/2662116/pexels-photo-2662116.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1500&fit=crop"
  },
  {
    id: "p13",
    title: "Cedar Haze",
    category: "Nature",
    year: "2023",
    location: "Hokkaido",
    thumb:
      "https://images.pexels.com/photos/167699/pexels-photo-167699.jpeg?auto=compress&cs=tinysrgb&w=720&h=900&fit=crop",
    full: "https://images.pexels.com/photos/167699/pexels-photo-167699.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1500&fit=crop"
  },
  {
    id: "p14",
    title: "Blue Pigment",
    category: "Material",
    year: "2024",
    location: "Studio",
    thumb:
      "https://images.pexels.com/photos/1103970/pexels-photo-1103970.jpeg?auto=compress&cs=tinysrgb&w=720&h=900&fit=crop",
    full: "https://images.pexels.com/photos/1103970/pexels-photo-1103970.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1500&fit=crop"
  },
  {
    id: "p15",
    title: "Raw Linen",
    category: "Material",
    year: "2025",
    location: "Antwerp",
    thumb:
      "https://images.pexels.com/photos/12863738/pexels-photo-12863738.jpeg?auto=compress&cs=tinysrgb&w=720&h=900&fit=crop",
    full: "https://images.pexels.com/photos/12863738/pexels-photo-12863738.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1500&fit=crop"
  }
];

const DEFAULT_CONFIG = {
  itemCount: 45,
  aspectRatio: 4 / 5,
  planeWidth: 0.82,
  orbRadius: 5.2,
  minItemSize: 0.9,
  maxItemSize: 1.16,
  helixRadius: 5.8,
  helixHeight: 11.2,
  helixTurns: 2.55,
  gridCols: 9,
  gridColGap: 1.24,
  gridRowGap: 1.54,
  gridBaseScale: 1.08,
  gridMinZoom: 0.65,
  gridMaxZoom: 2.4,
  cameraDistanceOrb: 19.0,
  cameraDistanceHelix: 16.4,
  cameraDistanceGrid: 13.6,
  orbDragSensitivity: 0.0054,
  helixDragSensitivity: 0.0062,
  momentumFriction: 0.935,
  parallaxStrength: 0.48,
  parallaxEase: 0.075,
  morphDurationMs: 820
};

// Custom depth-of-field + anti-aliased rounded-corner shader
const CARD_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CARD_FRAGMENT_SHADER = `
  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform vec2 uUvScale;
  uniform vec2 uUvOffset;
  uniform float uBlur;
  uniform float uOpacity;
  uniform float uRadius;
  uniform float uAspect;
  uniform vec3 uPlaceholderColor;
  uniform vec3 uDepthTint;
  uniform float uDepthMix;
  uniform float uHover;

  varying vec2 vUv;

  vec3 sampleClamped(vec2 uv, vec2 minUv, vec2 maxUv) {
    return texture2D(uMap, clamp(uv, minUv, maxUv)).rgb;
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    vec2 b = vec2(uAspect, 1.0) * 0.5 - vec2(uRadius);
    vec2 q = abs(p) - b;
    float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;

    float aa = max(fwidth(dist), 0.0022);
    float edgeAlpha = 1.0 - smoothstep(-aa, aa, dist);
    if (edgeAlpha < 0.005) discard;

    vec3 color = uPlaceholderColor;

    if (uHasMap > 0.5) {
      vec2 baseUv = vUv * uUvScale + uUvOffset;

      if (uBlur > 0.0005) {
        vec2 minUv = uUvOffset + vec2(0.002);
        vec2 maxUv = uUvOffset + uUvScale - vec2(0.002);
        vec2 stepSize = vec2(uBlur, uBlur * uAspect) * uUvScale;

        // 13-tap disc blur for smooth optical depth on back-of-sphere cards
        vec3 acc = sampleClamped(baseUv, minUv, maxUv) * 0.20;

        acc += sampleClamped(baseUv + vec2( 0.42,  0.42) * stepSize, minUv, maxUv) * 0.10;
        acc += sampleClamped(baseUv + vec2(-0.42,  0.42) * stepSize, minUv, maxUv) * 0.10;
        acc += sampleClamped(baseUv + vec2( 0.42, -0.42) * stepSize, minUv, maxUv) * 0.10;
        acc += sampleClamped(baseUv + vec2(-0.42, -0.42) * stepSize, minUv, maxUv) * 0.10;

        acc += sampleClamped(baseUv + vec2( 1.00,  0.00) * stepSize, minUv, maxUv) * 0.05;
        acc += sampleClamped(baseUv + vec2(-1.00,  0.00) * stepSize, minUv, maxUv) * 0.05;
        acc += sampleClamped(baseUv + vec2( 0.00,  1.00) * stepSize, minUv, maxUv) * 0.05;
        acc += sampleClamped(baseUv + vec2( 0.00, -1.00) * stepSize, minUv, maxUv) * 0.05;
        acc += sampleClamped(baseUv + vec2( 0.71,  0.71) * stepSize, minUv, maxUv) * 0.05;
        acc += sampleClamped(baseUv + vec2(-0.71,  0.71) * stepSize, minUv, maxUv) * 0.05;
        acc += sampleClamped(baseUv + vec2( 0.71, -0.71) * stepSize, minUv, maxUv) * 0.05;
        acc += sampleClamped(baseUv + vec2(-0.71, -0.71) * stepSize, minUv, maxUv) * 0.05;

        color = acc;
      } else {
        color = texture2D(uMap, baseUv).rgb;
      }

      // Subtle atmospheric perspective on distant cards
      color = mix(color, uDepthTint, uDepthMix);
      // Gentle crisp highlight on hover
      color = mix(color, min(color * 1.045 + 0.015, vec3(1.0)), uHover);
    }

    float finalAlpha = edgeAlpha * uOpacity;
    if (finalAlpha < 0.004) discard;
    gl_FragColor = vec4(color, finalAlpha);
  }
`;

function easeOutQuint(t) {
  return 1 - Math.pow(1 - t, 5);
}

function getModalTargetRect(vw, vh) {
  const padY = vh < 680 ? 64 : 88;
  const padX = vw < 640 ? 24 : 56;
  const maxH = Math.min(vh - padY * 2, 760);
  const maxW = Math.min(vw - padX * 2, 608);

  let h = maxH;
  let w = h * (4 / 5);
  if (w > maxW) {
    w = maxW;
    h = w * (5 / 4);
  }

  return {
    x: (vw - w) / 2,
    y: (vh - h) / 2 - 14,
    w,
    h
  };
}

function LayoutIcon({ id }) {
  if (id === "orb") {
    return (
      <svg
        width="13"
        height="13"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      >
        <circle cx="8" cy="8" r="5.5" />
        <ellipse cx="8" cy="8" rx="2.5" ry="5.5" />
        <path d="M2.5 8h11" />
      </svg>
    );
  }
  if (id === "helix") {
    return (
      <svg
        width="13"
        height="13"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      >
        <path d="M4.5 2.5c0 2.8 7 2.8 7 5.5s-7 2.7-7 5.5" />
        <path d="M11.5 2.5c0 2.8-7 2.8-7 5.5s7 2.7 7 5.5" opacity="0.45" />
      </svg>
    );
  }
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    >
      <rect x="2.2" y="2.2" width="4.4" height="4.4" rx="0.8" />
      <rect x="9.4" y="2.2" width="4.4" height="4.4" rx="0.8" />
      <rect x="2.2" y="9.4" width="4.4" height="4.4" rx="0.8" />
      <rect x="9.4" y="9.4" width="4.4" height="4.4" rx="0.8" />
    </svg>
  );
}

function ThemeIcon({ isDark }) {
  if (isDark) {
    return (
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2" />
        <path d="M12 20v2" />
        <path d="m4.93 4.93 1.41 1.41" />
        <path d="m17.66 17.66 1.41 1.41" />
        <path d="M2 12h2" />
        <path d="M20 12h2" />
        <path d="m6.34 17.66-1.41 1.41" />
        <path d="m19.07 4.93-1.41 1.41" />
      </svg>
    );
  }
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

function FullscreenModal({
  modal,
  item,
  viewport,
  isDark,
  onClose,
  onCloseFinished
}) {
  const [highResReady, setHighResReady] = useState(false);

  useEffect(() => {
    setHighResReady(false);
    if (!item) return;
    let cancelled = false;
    const img = new Image();
    img.src = item.full;
    img.onload = () => {
      if (!cancelled) setHighResReady(true);
    };
    return () => {
      cancelled = true;
    };
  }, [item]);

  if (!modal || !item) return null;

  const isClosing = modal.status === "closing";
  const targetRect = getModalTargetRect(viewport.w, viewport.h);
  const fromRect = modal.fromRect;
  const toRect = modal.toRect || fromRect;

  return (
    <div
      className="fixed inset-0 z-50"
      style={{ pointerEvents: isClosing ? "none" : "auto" }}
      onClick={() => {
        if (!isClosing) onClose();
      }}
    >
      {/* Blurred full-scene backdrop — click anywhere outside image to close */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: isClosing ? 0 : 1 }}
        transition={{
          duration: isClosing ? 0.36 : 0.44,
          ease: EASE_OUT_EXPO
        }}
        className={`absolute inset-0 backdrop-blur-2xl ${
          isDark ? "bg-zinc-950/65" : "bg-white/60"
        }`}
      />

      {/* FLIP-animated image container: exact projected card rect <-> fullscreen frame */}
      <motion.div
        key={`modal-card-${modal.slot}`}
        initial={{
          left: fromRect.x,
          top: fromRect.y,
          width: fromRect.w,
          height: fromRect.h,
          borderRadius: 10,
          opacity: 1
        }}
        animate={
          isClosing
            ? {
                left: toRect.x,
                top: toRect.y,
                width: toRect.w,
                height: toRect.h,
                borderRadius: 8,
                opacity: [1, 1, 0]
              }
            : {
                left: targetRect.x,
                top: targetRect.y,
                width: targetRect.w,
                height: targetRect.h,
                borderRadius: 14,
                opacity: 1
              }
        }
        transition={
          isClosing
            ? {
                left: {
                  duration: CLOSE_DURATION_MS / 1000,
                  ease: EASE_OUT_EXPO
                },
                top: {
                  duration: CLOSE_DURATION_MS / 1000,
                  ease: EASE_OUT_EXPO
                },
                width: {
                  duration: CLOSE_DURATION_MS / 1000,
                  ease: EASE_OUT_EXPO
                },
                height: {
                  duration: CLOSE_DURATION_MS / 1000,
                  ease: EASE_OUT_EXPO
                },
                borderRadius: {
                  duration: CLOSE_DURATION_MS / 1000,
                  ease: EASE_OUT_EXPO
                },
                opacity: {
                  duration: CLOSE_DURATION_MS / 1000,
                  times: [0, 0.76, 1],
                  ease: "linear"
                }
              }
            : {
                duration: 0.54,
                ease: EASE_OUT_EXPO
              }
        }
        onAnimationComplete={() => {
          if (isClosing) {
            onCloseFinished();
          }
        }}
        onClick={(e) => e.stopPropagation()}
        className={`fixed overflow-hidden will-change-transform ${
          isDark
            ? "shadow-[0_32px_90px_rgba(0,0,0,0.68)] ring-1 ring-white/10"
            : "shadow-[0_32px_90px_rgba(0,0,0,0.16)] ring-1 ring-black/8"
        }`}
      >
        <img
          src={item.thumb}
          alt={item.title}
          draggable="false"
          className="absolute inset-0 h-full w-full object-cover select-none"
        />
        <img
          src={item.full}
          alt=""
          aria-hidden="true"
          draggable="false"
          className={`absolute inset-0 h-full w-full object-cover select-none transition-opacity duration-500 ${
            highResReady ? "opacity-100" : "opacity-0"
          }`}
        />
      </motion.div>

      {/* Minimal editorial caption beneath the fullscreen image */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: isClosing ? 0 : 1, y: isClosing ? 6 : 0 }}
        transition={{
          duration: isClosing ? 0.16 : 0.42,
          delay: isClosing ? 0 : 0.16,
          ease: EASE_OUT_EXPO
        }}
        style={{
          left: targetRect.x,
          top: targetRect.y + targetRect.h + 16,
          width: targetRect.w
        }}
        onClick={(e) => e.stopPropagation()}
        className="fixed flex items-baseline justify-between gap-4 px-0.5 pointer-events-none"
      >
        <div className="flex items-baseline gap-2.5 min-w-0">
          <span
            className={`font-geist-mono text-[11px] tabular-nums ${
              isDark ? "text-zinc-500" : "text-neutral-400"
            }`}
          >
            {String(modal.itemIndex + 1).padStart(2, "0")}
          </span>
          <span
            className={`text-[13px] font-medium tracking-[-0.015em] truncate ${
              isDark ? "text-zinc-100" : "text-neutral-900"
            }`}
          >
            {item.title}
          </span>
        </div>
        <span
          className={`font-geist-mono text-[11px] shrink-0 ${
            isDark ? "text-zinc-400" : "text-neutral-500"
          }`}
        >
          {item.location} · {item.year}
        </span>
      </motion.div>
    </div>
  );
}

function ImageOrbGallery({
  items = DEFAULT_ITEMS,
  config: customConfig,
  className = ""
}) {
  const containerRef = useRef(null);
  const canvasWrapRef = useRef(null);
  const sceneApiRef = useRef(null);

  const [layout, setLayout] = useState("orb");
  const [isDark, setIsDark] = useState(false);
  const [autoDrift, setAutoDrift] = useState(true);
  const [isDraggingUI, setIsDraggingUI] = useState(false);
  const [gridZoomPct, setGridZoomPct] = useState(100);
  const [hovered, setHovered] = useState(null); // { slot, itemIndex, x, y }
  const [modal, setModal] = useState(null); // { slot, itemIndex, fromRect, toRect?, status }
  const [viewport, setViewport] = useState({
    w: typeof window !== "undefined" ? window.innerWidth : 1280,
    h: typeof window !== "undefined" ? window.innerHeight : 800
  });

  const layoutRef = useRef(layout);
  const isDarkRef = useRef(isDark);
  const autoDriftRef = useRef(autoDrift);
  const modalRef = useRef(modal);
  const modalCloseStartRef = useRef(0);

  useEffect(() => {
    layoutRef.current = layout;
    if (sceneApiRef.current) {
      sceneApiRef.current.triggerMorph(layout);
    }
  }, [layout]);

  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    autoDriftRef.current = autoDrift;
  }, [autoDrift]);

  useEffect(() => {
    modalRef.current = modal;
  }, [modal]);

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const config = useMemo(
    () => ({ ...DEFAULT_CONFIG, ...customConfig }),
    [customConfig]
  );

  const closeModal = useCallback(() => {
    const curr = modalRef.current;
    if (!curr || curr.status === "closing") return;

    const api = sceneApiRef.current;
    const liveRect = api ? api.projectMeshRect(curr.slot) : curr.fromRect;

    modalCloseStartRef.current = performance.now();
    setModal({
      ...curr,
      toRect: liveRect,
      status: "closing"
    });
  }, []);

  const handleCloseFinished = useCallback(() => {
    setModal(null);
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (modalRef.current) {
        if (e.key === "Escape") {
          e.preventDefault();
          closeModal();
        }
        return;
      }

      if (e.key === "1") setLayout("orb");
      if (e.key === "2") setLayout("helix");
      if (e.key === "3") setLayout("grid");
      if (layoutRef.current === "grid" && sceneApiRef.current) {
        if (e.key === "=" || e.key === "+") {
          e.preventDefault();
          sceneApiRef.current.stepGridZoom(0.25);
        } else if (e.key === "-" || e.key === "_") {
          e.preventDefault();
          sceneApiRef.current.stepGridZoom(-0.25);
        } else if (e.key === "0") {
          e.preventDefault();
          sceneApiRef.current.resetGridZoom();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeModal]);

  useEffect(() => {
    const container = containerRef.current;
    const canvasWrap = canvasWrapRef.current;
    if (!container || !canvasWrap || !items.length) return;

    const getSize = () => ({
      width: container.clientWidth || window.innerWidth,
      height: container.clientHeight || window.innerHeight
    });

    let { width: viewW, height: viewH } = getSize();

    const initialTheme = isDarkRef.current
      ? THEME_TOKENS.dark
      : THEME_TOKENS.light;

    const scene = new THREE.Scene();
    const currentBgColor = new THREE.Color(initialTheme.bgHex);
    const targetBgColor = new THREE.Color(initialTheme.bgHex);
    scene.background = currentBgColor.clone();

    const currentTintVec = new THREE.Vector3(...initialTheme.bgRgb);
    const targetTintVec = new THREE.Vector3(...initialTheme.bgRgb);
    const currentPlaceholderVec = new THREE.Vector3(
      ...initialTheme.placeholderRgb
    );
    const targetPlaceholderVec = new THREE.Vector3(
      ...initialTheme.placeholderRgb
    );

    const camera = new THREE.PerspectiveCamera(42, viewW / viewH, 0.1, 140);
    camera.position.set(0, 0, config.cameraDistanceOrb);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance"
    });
    renderer.setSize(viewW, viewH);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = "block w-full h-full touch-none";
    canvasWrap.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

    // 1x1 neutral fallback texture so sampler2D is always bound cleanly
    const dummyTexture = new THREE.DataTexture(
      new Uint8Array([230, 230, 232, 255]),
      1,
      1,
      THREE.RGBAFormat
    );
    dummyTexture.needsUpdate = true;

    const planeW = config.planeWidth;
    const planeH = planeW / config.aspectRatio;
    const itemGeometry = new THREE.PlaneGeometry(planeW, planeH);

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const count = config.itemCount;
    const rows = Math.ceil(count / config.gridCols);

    const meshes = [];
    const materials = [];
    const materialsByImage = Array.from({ length: items.length }, () => []);

    const orbLocalCoords = [];
    const orbLocalQuats = [];
    const helixBaseData = [];
    const gridBaseCoords = [];

    const morphStartPos = [];
    const morphStartQuat = [];
    const morphStartScale = [];

    const orientHelper = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const imageIndex = i % items.length;
      const mat = new THREE.ShaderMaterial({
        vertexShader: CARD_VERTEX_SHADER,
        fragmentShader: CARD_FRAGMENT_SHADER,
        side: THREE.DoubleSide,
        transparent: true,
        depthTest: true,
        depthWrite: true,
        uniforms: {
          uMap: { value: dummyTexture },
          uHasMap: { value: 0.0 },
          uUvScale: { value: new THREE.Vector2(1, 1) },
          uUvOffset: { value: new THREE.Vector2(0, 0) },
          uBlur: { value: 0.0 },
          uOpacity: { value: 1.0 },
          uRadius: { value: 0.032 },
          uAspect: { value: config.aspectRatio },
          uPlaceholderColor: { value: currentPlaceholderVec.clone() },
          uDepthTint: { value: currentTintVec.clone() },
          uDepthMix: { value: 0.0 },
          uHover: { value: 0.0 }
        }
      });
      materials.push(mat);
      materialsByImage[imageIndex].push(mat);

      const mesh = new THREE.Mesh(itemGeometry, mat);
      // Deterministic subtle variation in orb card sizes
      const sizeSeed = Math.sin(i * 12.9898) * 43758.5453;
      const frac = sizeSeed - Math.floor(sizeSeed);
      const orbSize = THREE.MathUtils.lerp(
        config.minItemSize,
        config.maxItemSize,
        frac
      );

      mesh.userData = {
        slot: i,
        itemIndex: imageIndex,
        orbSize,
        hoverAmount: 0,
        morphDelay: (i % 9) * 0.014
      };

      // Orb: Fibonacci golden-angle sphere with cards tangent to shell
      const h = count > 1 ? 1 - (i / (count - 1)) * 2 : 0;
      const ringR = Math.sqrt(Math.max(0, 1 - h * h));
      const goldenTheta = goldenAngle * i;
      const pos = new THREE.Vector3(
        Math.cos(goldenTheta) * ringR * config.orbRadius,
        h * config.orbRadius,
        Math.sin(goldenTheta) * ringR * config.orbRadius
      );
      orbLocalCoords.push(pos);

      orientHelper.position.copy(pos);
      orientHelper.up.set(0, 1, 0);
      if (Math.abs(h) > 0.985) {
        orientHelper.up.set(0, 0, 1);
      }
      orientHelper.lookAt(pos.clone().multiplyScalar(2));
      orbLocalQuats.push(orientHelper.quaternion.clone());

      // Helix: vertical spiral
      const t = count > 1 ? i / (count - 1) : 0;
      helixBaseData.push({
        angle: t * Math.PI * 2 * config.helixTurns,
        y: (0.5 - t) * config.helixHeight
      });

      // Grid: architectural matrix (col, row centered around 0)
      const col = i % config.gridCols;
      const row = Math.floor(i / config.gridCols);
      gridBaseCoords.push({
        cx: col - (config.gridCols - 1) / 2,
        cy: (rows - 1) / 2 - row
      });

      // Initialize directly in Orb layout
      mesh.position.copy(pos);
      mesh.quaternion.copy(orbLocalQuats[i]);
      mesh.scale.setScalar(orbSize);

      morphStartPos.push(pos.clone());
      morphStartQuat.push(orbLocalQuats[i].clone());
      morphStartScale.push(orbSize);

      meshes.push(mesh);
      scene.add(mesh);
    }

    // Load textures once and share across repeated cards
    let disposed = false;
    const textureLoader = new THREE.TextureLoader();
    textureLoader.setCrossOrigin("anonymous");
    const textures = [];

    items.forEach((item, index) => {
      textureLoader.load(item.thumb, (texture) => {
        if (disposed) {
          texture.dispose();
          return;
        }
        const imgW = texture.image?.naturalWidth || texture.image?.width || 4;
        const imgH = texture.image?.naturalHeight || texture.image?.height || 5;
        const imageAspect = imgW / imgH;

        let scaleX = 1;
        let scaleY = 1;
        if (imageAspect > config.aspectRatio) {
          scaleX = config.aspectRatio / imageAspect;
        } else {
          scaleY = imageAspect / config.aspectRatio;
        }
        const offsetX = (1 - scaleX) / 2;
        const offsetY = (1 - scaleY) / 2;

        // Keep raw sRGB values for our custom ShaderMaterial (no double gamma)
        texture.colorSpace = THREE.NoColorSpace;
        texture.anisotropy = maxAnisotropy;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = true;
        texture.needsUpdate = true;

        textures.push(texture);

        materialsByImage[index].forEach((mat) => {
          mat.uniforms.uMap.value = texture;
          mat.uniforms.uHasMap.value = 1.0;
          mat.uniforms.uUvScale.value.set(scaleX, scaleY);
          mat.uniforms.uUvOffset.value.set(offsetX, offsetY);
        });
      });
    });

    // Rigid layout state
    const UP_AXIS = new THREE.Vector3(0, 1, 0);
    const RIGHT_AXIS = new THREE.Vector3(1, 0, 0);
    const IDENTITY_QUAT = new THREE.Quaternion();

    const orbQuat = new THREE.Quaternion();
    let orbVelX = 0;
    let orbVelY = 0;

    let helixAngle = 0;
    let helixOffsetY = 0;
    let helixVelAngle = 0;
    let helixVelY = 0;

    // Grid pan + zoom state (strictly uniform across all cards -> zero overlap)
    const gridPan = { x: 0, y: 0 };
    const gridVel = { x: 0, y: 0 };
    let gridZoom = 1.0;
    let targetGridZoom = 1.0;
    let lastReportedZoomPct = 100;

    let morphActive = false;
    let morphStartTime = 0;

    let isDragging = false;
    let pointerDownPos = { x: 0, y: 0 };
    let prevPointerPos = { x: 0, y: 0 };
    let totalDragDist = 0;
    let hoveredSlot = -1;

    const pointerNdc = new THREE.Vector2(99, 99);
    const parallaxTarget = { x: 0, y: 0 };
    const parallaxCurrent = { x: 0, y: 0 };
    const raycaster = new THREE.Raycaster();

    // Reusable scratch objects (zero per-frame GC churn)
    const tmpRotY = new THREE.Quaternion();
    const tmpRotX = new THREE.Quaternion();
    const tmpTargetPos = new THREE.Vector3();
    const tmpTargetQuat = new THREE.Quaternion();
    const tmpHelixHelper = new THREE.Object3D();
    const tmpProjCenter = new THREE.Vector3();
    const tmpProjTop = new THREE.Vector3();
    const tmpProjBottom = new THREE.Vector3();
    const tmpProjLeft = new THREE.Vector3();
    const tmpProjRight = new THREE.Vector3();

    const getWorldUnitsPerPxAtGrid = () => {
      const visibleH =
        2 *
        Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) *
        camera.position.z;
      return visibleH / Math.max(viewH, 1);
    };

    const getGridLayoutMetrics = (zoom) => {
      // Scale images proportionally with zoom while keeping clean non-overlapping gutters
      const cardScale = config.gridBaseScale * zoom;
      const gapTighten = 1 - 0.055 * Math.max(0, zoom - 1);
      const colGap = config.gridColGap * zoom * gapTighten;
      const rowGap = config.gridRowGap * zoom * gapTighten;
      return { cardScale, colGap, rowGap };
    };

    const clampGridPan = (zoom) => {
      const { colGap, rowGap, cardScale } = getGridLayoutMetrics(zoom);
      const halfGridW =
        ((config.gridCols - 1) / 2) * colGap + (planeW * cardScale) / 2;
      const halfGridH = ((rows - 1) / 2) * rowGap + (planeH * cardScale) / 2;

      const visibleH =
        2 *
        Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) *
        config.cameraDistanceGrid;
      const visibleW = visibleH * (viewW / Math.max(viewH, 1));

      const maxPanX = Math.max(1.2, halfGridW - visibleW * 0.34);
      const maxPanY = Math.max(1.0, halfGridH - visibleH * 0.34);

      gridPan.x = THREE.MathUtils.clamp(gridPan.x, -maxPanX, maxPanX);
      gridPan.y = THREE.MathUtils.clamp(gridPan.y, -maxPanY, maxPanY);
    };

    const projectMeshRect = (slot) => {
      const mesh = meshes[slot];
      if (!mesh)
        return { x: viewW / 2 - 80, y: viewH / 2 - 100, w: 160, h: 200 };

      mesh.updateWorldMatrix(true, false);
      camera.updateMatrixWorld();

      const hw = planeW / 2;
      const hh = planeH / 2;

      const toScreen = (localVec, out) => {
        out.copy(localVec).applyMatrix4(mesh.matrixWorld).project(camera);
        out.x = (out.x * 0.5 + 0.5) * viewW;
        out.y = (-out.y * 0.5 + 0.5) * viewH;
        return out;
      };

      toScreen(tmpProjCenter.set(0, 0, 0), tmpProjCenter);
      toScreen(tmpProjTop.set(0, hh, 0), tmpProjTop);
      toScreen(tmpProjBottom.set(0, -hh, 0), tmpProjBottom);
      toScreen(tmpProjLeft.set(-hw, 0, 0), tmpProjLeft);
      toScreen(tmpProjRight.set(hw, 0, 0), tmpProjRight);

      const rawW = Math.hypot(
        tmpProjRight.x - tmpProjLeft.x,
        tmpProjRight.y - tmpProjLeft.y
      );
      const rawH = Math.hypot(
        tmpProjTop.x - tmpProjBottom.x,
        tmpProjTop.y - tmpProjBottom.y
      );

      const w = Math.max(rawW, 32);
      const h = Math.max(rawH, 40);

      return {
        x: tmpProjCenter.x - w / 2,
        y: tmpProjCenter.y - h / 2,
        w,
        h
      };
    };

    const triggerMorph = () => {
      for (let i = 0; i < count; i++) {
        morphStartPos[i].copy(meshes[i].position);
        morphStartQuat[i].copy(meshes[i].quaternion);
        morphStartScale[i] = meshes[i].scale.x;
      }
      morphStartTime = performance.now();
      morphActive = true;

      // Calm velocities when switching modes
      orbVelX *= 0.3;
      orbVelY *= 0.3;
      helixVelAngle *= 0.3;
      helixVelY *= 0.3;
      gridVel.x = 0;
      gridVel.y = 0;
    };

    const setGridZoom = (
      nextZoom,
      anchorClientX = null,
      anchorClientY = null
    ) => {
      const clamped = THREE.MathUtils.clamp(
        nextZoom,
        config.gridMinZoom,
        config.gridMaxZoom
      );
      if (
        anchorClientX !== null &&
        anchorClientY !== null &&
        Math.abs(clamped - targetGridZoom) > 0.0001
      ) {
        const rect = renderer.domElement.getBoundingClientRect();
        const normX = (anchorClientX - rect.left) / rect.width - 0.5;
        const normY = 0.5 - (anchorClientY - rect.top) / rect.height;
        const visibleH =
          2 *
          Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) *
          config.cameraDistanceGrid;
        const visibleW = visibleH * (viewW / Math.max(viewH, 1));
        const cursorWorldX = normX * visibleW;
        const cursorWorldY = normY * visibleH;

        const ratio = clamped / targetGridZoom;
        gridPan.x = cursorWorldX - (cursorWorldX - gridPan.x) * ratio;
        gridPan.y = cursorWorldY - (cursorWorldY - gridPan.y) * ratio;
        clampGridPan(clamped);
      }
      targetGridZoom = clamped;
    };

    sceneApiRef.current = {
      projectMeshRect,
      triggerMorph,
      stepGridZoom: (delta) => setGridZoom(targetGridZoom + delta),
      resetGridZoom: () => {
        targetGridZoom = 1.0;
        gridPan.x = 0;
        gridPan.y = 0;
        gridVel.x = 0;
        gridVel.y = 0;
      }
    };

    const updateHovered = (clientX, clientY) => {
      if (isDragging || modalRef.current) {
        if (hoveredSlot !== -1) {
          hoveredSlot = -1;
          setHovered(null);
        }
        return;
      }

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(meshes, false);

      if (hits.length > 0) {
        const hitMesh = hits[0].object;
        const slot = hitMesh.userData.slot;
        hoveredSlot = slot;
        setHovered({
          slot,
          itemIndex: hitMesh.userData.itemIndex,
          x: clientX,
          y: clientY
        });
      } else if (hoveredSlot !== -1) {
        hoveredSlot = -1;
        setHovered(null);
      }
    };

    const onPointerDown = (e) => {
      if (modalRef.current) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;

      isDragging = true;
      setIsDraggingUI(true);
      pointerDownPos = { x: e.clientX, y: e.clientY };
      prevPointerPos = { x: e.clientX, y: e.clientY };
      totalDragDist = 0;

      // Halt coasting momentum on grab
      orbVelX = 0;
      orbVelY = 0;
      helixVelAngle = 0;
      helixVelY = 0;
      gridVel.x = 0;
      gridVel.y = 0;

      if (hoveredSlot !== -1) {
        hoveredSlot = -1;
        setHovered(null);
      }

      renderer.domElement.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      parallaxTarget.x = nx * config.parallaxStrength;
      parallaxTarget.y = ny * config.parallaxStrength;

      if (!isDragging) {
        updateHovered(e.clientX, e.clientY);
        return;
      }

      const dx = e.clientX - prevPointerPos.x;
      const dy = e.clientY - prevPointerPos.y;
      prevPointerPos = { x: e.clientX, y: e.clientY };
      totalDragDist += Math.hypot(dx, dy);

      const mode = layoutRef.current;

      if (mode === "orb") {
        // Apply rigid incremental world-space quaternion rotation directly -> zero squish
        const ry = dx * config.orbDragSensitivity;
        const rx = dy * config.orbDragSensitivity;
        tmpRotY.setFromAxisAngle(UP_AXIS, ry);
        tmpRotX.setFromAxisAngle(RIGHT_AXIS, rx);
        orbQuat.premultiply(tmpRotY).premultiply(tmpRotX).normalize();

        orbVelY = THREE.MathUtils.lerp(orbVelY, ry, 0.55);
        orbVelX = THREE.MathUtils.lerp(orbVelX, rx, 0.55);
      } else if (mode === "helix") {
        const dAngle = dx * config.helixDragSensitivity;
        const dY = -dy * 0.014;
        helixAngle += dAngle;
        helixOffsetY = THREE.MathUtils.clamp(helixOffsetY + dY, -4.5, 4.5);
        helixVelAngle = THREE.MathUtils.lerp(helixVelAngle, dAngle, 0.55);
        helixVelY = THREE.MathUtils.lerp(helixVelY, dY, 0.55);
      } else if (mode === "grid") {
        // Exact 1:1 cursor-locked world translation -> zero overlap at any speed
        const unitsPerPx = getWorldUnitsPerPxAtGrid();
        const moveX = dx * unitsPerPx;
        const moveY = -dy * unitsPerPx;
        gridPan.x += moveX;
        gridPan.y += moveY;
        clampGridPan(gridZoom);

        gridVel.x = THREE.MathUtils.lerp(gridVel.x, moveX, 0.45);
        gridVel.y = THREE.MathUtils.lerp(gridVel.y, moveY, 0.45);
      }
    };

    const onPointerUp = (e) => {
      if (!isDragging) return;
      isDragging = false;
      setIsDraggingUI(false);
      renderer.domElement.releasePointerCapture?.(e.pointerId);

      // Click detection -> open seamless fullscreen modal
      if (totalDragDist < 6 && !modalRef.current) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(meshes, false);

        if (hits.length > 0) {
          const hitMesh = hits[0].object;
          const slot = hitMesh.userData.slot;
          const fromRect = projectMeshRect(slot);

          // Pause momentum cleanly on select
          orbVelX = 0;
          orbVelY = 0;
          helixVelAngle = 0;
          helixVelY = 0;
          gridVel.x = 0;
          gridVel.y = 0;

          hoveredSlot = -1;
          setHovered(null);
          setModal({
            slot,
            itemIndex: hitMesh.userData.itemIndex,
            fromRect,
            status: "open"
          });
        }
      }
    };

    const onPointerLeave = () => {
      if (!isDragging && hoveredSlot !== -1) {
        hoveredSlot = -1;
        setHovered(null);
      }
    };

    const onWheel = (e) => {
      if (modalRef.current) return;
      e.preventDefault();

      const mode = layoutRef.current;
      if (mode === "grid") {
        // Smooth proportional zoom toward pointer
        const zoomFactor = Math.exp(-e.deltaY * 0.0014);
        setGridZoom(targetGridZoom * zoomFactor, e.clientX, e.clientY);
      } else if (mode === "orb") {
        const ry = -e.deltaX * 0.0018 - e.deltaY * 0.0012;
        tmpRotY.setFromAxisAngle(UP_AXIS, ry);
        orbQuat.premultiply(tmpRotY).normalize();
        orbVelY = ry * 0.45;
      } else if (mode === "helix") {
        helixAngle -= e.deltaY * 0.0022;
        helixOffsetY = THREE.MathUtils.clamp(
          helixOffsetY + e.deltaY * 0.003,
          -4.5,
          4.5
        );
      }
    };

    const onDoubleClick = (e) => {
      if (modalRef.current || layoutRef.current !== "grid") return;
      const next = targetGridZoom > 1.35 ? 1.0 : 1.85;
      setGridZoom(next, e.clientX, e.clientY);
    };

    const domEl = renderer.domElement;
    domEl.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    domEl.addEventListener("pointerleave", onPointerLeave);
    domEl.addEventListener("wheel", onWheel, { passive: false });
    domEl.addEventListener("dblclick", onDoubleClick);

    const handleResize = () => {
      const next = getSize();
      viewW = next.width;
      viewH = next.height;
      camera.aspect = viewW / Math.max(viewH, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(viewW, viewH);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    let rafId = 0;

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);

      const mode = layoutRef.current;
      const modalState = modalRef.current;
      const themeTarget = isDarkRef.current
        ? THEME_TOKENS.dark
        : THEME_TOKENS.light;

      // Smoothly transition WebGL background & shader palette on Dark Mode toggle
      targetBgColor.setHex(themeTarget.bgHex);
      currentBgColor.lerp(targetBgColor, 0.12);
      scene.background.copy(currentBgColor);

      targetTintVec.set(...themeTarget.bgRgb);
      currentTintVec.lerp(targetTintVec, 0.12);

      targetPlaceholderVec.set(...themeTarget.placeholderRgb);
      currentPlaceholderVec.lerp(targetPlaceholderVec, 0.12);

      // Smooth camera distance + gentle parallax (disabled in grid so pan stays crisp)
      const targetCamZ =
        mode === "orb"
          ? config.cameraDistanceOrb
          : mode === "helix"
            ? config.cameraDistanceHelix
            : config.cameraDistanceGrid;

      const parallaxScale = mode === "grid" || modalState ? 0 : 1;
      parallaxCurrent.x +=
        (parallaxTarget.x * parallaxScale - parallaxCurrent.x) *
        config.parallaxEase;
      parallaxCurrent.y +=
        (parallaxTarget.y * parallaxScale - parallaxCurrent.y) *
        config.parallaxEase;

      camera.position.x = parallaxCurrent.x;
      camera.position.y = parallaxCurrent.y;
      camera.position.z += (targetCamZ - camera.position.z) * 0.09;
      camera.lookAt(0, 0, 0);

      // Update rigid motion / momentum when not dragging and modal is closed
      if (!isDragging && !modalState) {
        if (mode === "orb") {
          if (Math.abs(orbVelY) > 0.00004 || Math.abs(orbVelX) > 0.00004) {
            tmpRotY.setFromAxisAngle(UP_AXIS, orbVelY);
            tmpRotX.setFromAxisAngle(RIGHT_AXIS, orbVelX);
            orbQuat.premultiply(tmpRotY).premultiply(tmpRotX).normalize();
            orbVelY *= config.momentumFriction;
            orbVelX *= config.momentumFriction;
          } else if (autoDriftRef.current) {
            tmpRotY.setFromAxisAngle(UP_AXIS, 0.0014);
            orbQuat.premultiply(tmpRotY).normalize();
          }
        } else if (mode === "helix") {
          if (
            Math.abs(helixVelAngle) > 0.00005 ||
            Math.abs(helixVelY) > 0.00005
          ) {
            helixAngle += helixVelAngle;
            helixOffsetY = THREE.MathUtils.clamp(
              helixOffsetY + helixVelY,
              -4.5,
              4.5
            );
            helixVelAngle *= config.momentumFriction;
            helixVelY *= config.momentumFriction;
          } else if (autoDriftRef.current) {
            helixAngle += 0.0022;
          }
        } else if (mode === "grid") {
          if (Math.abs(gridVel.x) > 0.0002 || Math.abs(gridVel.y) > 0.0002) {
            gridPan.x += gridVel.x;
            gridPan.y += gridVel.y;
            clampGridPan(gridZoom);
            gridVel.x *= 0.9;
            gridVel.y *= 0.9;
          }
        }
      }

      // Smooth grid zoom interpolation
      if (Math.abs(targetGridZoom - gridZoom) > 0.0004) {
        gridZoom += (targetGridZoom - gridZoom) * 0.16;
        clampGridPan(gridZoom);
        const pct = Math.round(gridZoom * 100);
        if (pct !== lastReportedZoomPct) {
          lastReportedZoomPct = pct;
          setGridZoomPct(pct);
        }
      }

      const gridMetrics = getGridLayoutMetrics(gridZoom);

      let morphGlobalT = 1;
      if (morphActive) {
        morphGlobalT = (now - morphStartTime) / config.morphDurationMs;
        if (morphGlobalT >= 1.15) {
          morphActive = false;
          morphGlobalT = 1;
        }
      }

      // Update every mesh
      for (let i = 0; i < count; i++) {
        const mesh = meshes[i];
        const mat = materials[i];
        const data = mesh.userData;

        let targetScale = 1;

        if (mode === "orb") {
          // Strict rigid transform on the sphere surface
          tmpTargetPos.copy(orbLocalCoords[i]).applyQuaternion(orbQuat);
          tmpTargetQuat.copy(orbQuat).multiply(orbLocalQuats[i]);
          targetScale = data.orbSize;
        } else if (mode === "helix") {
          const hData = helixBaseData[i];
          const a = hData.angle + helixAngle;
          const hx = Math.cos(a) * config.helixRadius;
          const hz = Math.sin(a) * config.helixRadius;
          const hy = hData.y + helixOffsetY;
          tmpTargetPos.set(hx, hy, hz);

          tmpHelixHelper.position.copy(tmpTargetPos);
          tmpHelixHelper.up.set(0, 1, 0);
          tmpHelixHelper.lookAt(hx * 2, hy, hz * 2);
          tmpTargetQuat.copy(tmpHelixHelper.quaternion);
          targetScale = 1.04;
        } else {
          // Strict uniform grid coordinates -> zero overlap when dragging fast
          const g = gridBaseCoords[i];
          tmpTargetPos.set(
            g.cx * gridMetrics.colGap + gridPan.x,
            g.cy * gridMetrics.rowGap + gridPan.y,
            0
          );
          tmpTargetQuat.copy(IDENTITY_QUAT);
          targetScale = gridMetrics.cardScale;
        }

        // Hover micro-interaction (only when not dragging/modal)
        const isHovered =
          hoveredSlot === i && !isDragging && !modalState && !morphActive;
        data.hoverAmount += ((isHovered ? 1 : 0) - data.hoverAmount) * 0.16;

        const hoverScaleMult =
          1 + data.hoverAmount * (mode === "grid" ? 0.045 : 0.075);

        if (morphActive) {
          const localT = THREE.MathUtils.clamp(
            (morphGlobalT - data.morphDelay) / (1 - data.morphDelay),
            0,
            1
          );
          const eased = easeOutQuint(localT);
          mesh.position.lerpVectors(morphStartPos[i], tmpTargetPos, eased);
          mesh.quaternion.slerpQuaternions(
            morphStartQuat[i],
            tmpTargetQuat,
            eased
          );
          const s = THREE.MathUtils.lerp(
            morphStartScale[i],
            targetScale * hoverScaleMult,
            eased
          );
          mesh.scale.setScalar(s);
        } else {
          // Rigid 1:1 assignment (no chord-cutting squish, no grid lag overlap)
          mesh.position.copy(tmpTargetPos);
          mesh.quaternion.copy(tmpTargetQuat);
          mesh.scale.setScalar(targetScale * hoverScaleMult);
        }

        // Depth-of-field blur & 0.75 opacity for back-of-sphere / back-of-helix cards
        let targetBlur = 0;
        let targetOpacity = 1;
        let targetDepthMix = 0;

        if (mode === "orb") {
          const nz = mesh.position.z / config.orbRadius; // +1 front, -1 back
          const backFactor = THREE.MathUtils.smoothstep(-nz, -0.12, 0.82);
          targetOpacity = THREE.MathUtils.lerp(1.0, 0.75, backFactor);
          targetBlur = backFactor * 0.022;
          targetDepthMix = backFactor * 0.09;
        } else if (mode === "helix") {
          const nz = mesh.position.z / config.helixRadius;
          const backFactor = THREE.MathUtils.smoothstep(-nz, -0.05, 0.88);
          targetOpacity = THREE.MathUtils.lerp(1.0, 0.75, backFactor);
          targetBlur = backFactor * 0.018;
          targetDepthMix = backFactor * 0.08;
        }

        // Seamless modal handoff for the active card (zero pop/jump on close)
        let modalVisibility = 1;
        if (modalState && modalState.slot === i) {
          if (modalState.status === "open") {
            modalVisibility = 0;
          } else if (modalState.status === "closing") {
            const elapsed = performance.now() - modalCloseStartRef.current;
            const p = THREE.MathUtils.clamp(elapsed / CLOSE_DURATION_MS, 0, 1);
            // Crossfade 3D card smoothly back in during final 28% as modal lands
            modalVisibility = THREE.MathUtils.smoothstep(p, 0.72, 0.96);
          }
        }

        const finalOpacity = targetOpacity * modalVisibility;

        mat.uniforms.uBlur.value = targetBlur;
        mat.uniforms.uOpacity.value = finalOpacity;
        mat.uniforms.uDepthMix.value = targetDepthMix;
        mat.uniforms.uHover.value = data.hoverAmount;
        mat.uniforms.uDepthTint.value.copy(currentTintVec);
        mat.uniforms.uPlaceholderColor.value.copy(currentPlaceholderVec);

        // Accurate back-to-front draw order so translucent back cards blend cleanly
        const camDist = mesh.position.distanceTo(camera.position);
        mesh.renderOrder =
          Math.round((200 - camDist) * 100) + (isHovered ? 50 : 0);
        mat.depthWrite = finalOpacity > 0.985;
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      domEl.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      domEl.removeEventListener("pointerleave", onPointerLeave);
      domEl.removeEventListener("wheel", onWheel);
      domEl.removeEventListener("dblclick", onDoubleClick);

      itemGeometry.dispose();
      dummyTexture.dispose();
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
      if (domEl.parentNode === canvasWrap) {
        canvasWrap.removeChild(domEl);
      }
      sceneApiRef.current = null;
    };
  }, [items, config]);

  const hoveredItem = hovered ? items[hovered.itemIndex] : null;
  const modalItem = modal ? items[modal.itemIndex] : null;

  const surfaceGlass = isDark
    ? "bg-zinc-900/75 border-white/10 text-zinc-200 shadow-[0_8px_30px_rgba(0,0,0,0.45)]"
    : "bg-white/75 border-black/8 text-neutral-800 shadow-[0_8px_30px_rgba(0,0,0,0.06)]";

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden transition-colors duration-500 ${
        isDark ? "bg-[#09090b] text-zinc-100" : "bg-[#fafafa] text-neutral-900"
      } ${className}`}
    >
      {/* 3D WebGL Canvas */}
      <div
        ref={canvasWrapRef}
        className={`absolute inset-0 ${
          isDraggingUI
            ? "cursor-grabbing"
            : hovered
              ? "cursor-pointer"
              : "cursor-grab"
        }`}
      />

      {/* Minimal Top Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between px-6 py-5 sm:px-8">
        <div className="pointer-events-auto flex items-center gap-3">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isDark ? "bg-zinc-200" : "bg-neutral-900"
            }`}
          />
          <span className="text-[13px] font-medium tracking-[-0.02em]">
            Spatial Archive
          </span>
          <span
            className={`font-geist-mono text-[11px] tabular-nums ${
              isDark ? "text-zinc-500" : "text-neutral-400"
            }`}
          >
            {String(items.length).padStart(2, "0")}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {layout !== "grid" && (
            <button
              type="button"
              onClick={() => setAutoDrift((v) => !v)}
              className={`h-8 rounded-full border px-3 text-[11.5px] font-medium tracking-[-0.01em] backdrop-blur-xl transition-all duration-200 cursor-pointer flex items-center gap-1.5 ${surfaceGlass} ${
                isDark ? "hover:bg-zinc-800/85" : "hover:bg-white/95"
              }`}
              title="Toggle gentle orbit drift"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full transition-colors ${
                  autoDrift
                    ? isDark
                      ? "bg-emerald-400"
                      : "bg-emerald-500"
                    : isDark
                      ? "bg-zinc-600"
                      : "bg-neutral-300"
                }`}
              />
              <span>Drift</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className={`h-8 w-8 rounded-full border backdrop-blur-xl transition-all duration-200 cursor-pointer flex items-center justify-center ${surfaceGlass} ${
              isDark ? "hover:bg-zinc-800/85" : "hover:bg-white/95"
            }`}
          >
            <ThemeIcon isDark={isDark} />
          </button>
        </div>
      </header>

      {/* Subtle Cursor-Following Hover Pill */}
      <AnimatePresence>
        {hoveredItem && !isDraggingUI && !modal && (
          <motion.div
            key={hovered.slot}
            initial={{ opacity: 0, scale: 0.94, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
            style={{
              left: Math.min(hovered.x + 16, viewport.w - 220),
              top: Math.max(hovered.y - 36, 16)
            }}
            className={`pointer-events-none fixed z-30 flex items-center gap-2 rounded-full border px-3 py-1.5 backdrop-blur-xl ${surfaceGlass}`}
          >
            <span
              className={`font-geist-mono text-[10px] tabular-nums ${
                isDark ? "text-zinc-500" : "text-neutral-400"
              }`}
            >
              {String(hovered.itemIndex + 1).padStart(2, "0")}
            </span>
            <span className="text-[12px] font-medium tracking-[-0.015em] whitespace-nowrap">
              {hoveredItem.title}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Floating Dock (Layout Switcher + Grid Zoom Controls) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-20 flex flex-col items-center gap-2.5 px-4">
        <div className="pointer-events-auto flex items-center gap-2">
          {/* Segmented Layout Switcher */}
          <div
            className={`flex items-center gap-0.5 rounded-full border p-1 backdrop-blur-xl ${surfaceGlass}`}
          >
            {LAYOUTS.map((l) => {
              const active = layout === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLayout(l.id)}
                  className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium tracking-[-0.01em] transition-colors duration-200 cursor-pointer ${
                    active
                      ? isDark
                        ? "text-zinc-950"
                        : "text-white"
                      : isDark
                        ? "text-zinc-400 hover:text-zinc-200"
                        : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="active-layout-pill"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 34
                      }}
                      className={`absolute inset-0 rounded-full ${
                        isDark ? "bg-zinc-100" : "bg-neutral-900"
                      }`}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <LayoutIcon id={l.id} />
                    <span>{l.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Grid Zoom Controls (only visible in Grid layout) */}
          <AnimatePresence>
            {layout === "grid" && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9, width: 0 }}
                animate={{ opacity: 1, scale: 1, width: "auto" }}
                exit={{ opacity: 0, scale: 0.9, width: 0 }}
                transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                className="overflow-hidden"
              >
                <div
                  className={`flex items-center rounded-full border p-1 backdrop-blur-xl ${surfaceGlass}`}
                >
                  <button
                    type="button"
                    aria-label="Zoom out"
                    onClick={() => sceneApiRef.current?.stepGridZoom(-0.25)}
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-[14px] transition-colors cursor-pointer ${
                      isDark
                        ? "text-zinc-300 hover:bg-white/10"
                        : "text-neutral-600 hover:bg-black/6"
                    }`}
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() => sceneApiRef.current?.resetGridZoom()}
                    title="Reset zoom"
                    className={`font-geist-mono min-w-[46px] px-1 text-center text-[11px] tabular-nums transition-colors cursor-pointer ${
                      isDark
                        ? "text-zinc-300 hover:text-white"
                        : "text-neutral-600 hover:text-black"
                    }`}
                  >
                    {gridZoomPct}%
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    onClick={() => sceneApiRef.current?.stepGridZoom(0.25)}
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-[14px] transition-colors cursor-pointer ${
                      isDark
                        ? "text-zinc-300 hover:bg-white/10"
                        : "text-neutral-600 hover:bg-black/6"
                    }`}
                  >
                    +
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Minimal contextual hint */}
        <p
          className={`font-geist-mono text-[10px] tracking-[0.04em] uppercase ${
            isDark ? "text-zinc-600" : "text-neutral-400"
          }`}
        >
          {layout === "grid"
            ? "Drag to pan · Scroll or double-click to zoom · Click to inspect"
            : "Drag to explore · Click any frame to inspect"}
        </p>
      </div>

      {/* Seamless Fullscreen Blurred-Backdrop Modal (no X button, click outside to close) */}
      <FullscreenModal
        modal={modal}
        item={modalItem}
        viewport={viewport}
        isDark={isDark}
        onClose={closeModal}
        onCloseFinished={handleCloseFinished}
      />
    </div>
  );
}

createRoot(document.getElementById("root")).render(<ImageOrbGallery />);
