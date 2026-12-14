import { cn } from "cn";

/** 月亮與光帶。放在 relative 的容器裡當背景，純裝飾。 */
export function Aurora({ className, moonClass }: { className?: string; moonClass?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div
        className={cn("absolute top-20 right-12 size-22 rounded-full", moonClass)}
        style={{
          background: "radial-gradient(circle at 40% 40%, #fff8e6, #ffd9a8 60%, #f5a87a)",
          boxShadow: "0 0 80px 26px rgba(255,214,170,.4)",
        }}
      />
      <svg viewBox="0 0 460 200" preserveAspectRatio="none" className="absolute top-36 left-0 h-48 w-full">
        <path d="M-10 120 C 70 30, 150 190, 240 100 S 380 20, 470 90" fill="none" stroke="#ff8a5c" strokeWidth="2.5" opacity=".9" />
        <path d="M-10 138 C 80 50, 160 200, 250 116 S 380 40, 470 110" fill="none" stroke="#c08bff" strokeWidth="2" opacity=".8" />
        <path d="M-10 156 C 90 70, 170 210, 260 134 S 380 60, 470 132" fill="none" stroke="#e9d6ff" strokeWidth="1.2" opacity=".5" />
      </svg>
    </div>
  );
}
