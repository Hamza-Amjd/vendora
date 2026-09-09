"use client";

import { useEffect, useState } from "react";

type Slide = {
  id: number;
  title: string;
  subtitle: string;
  widgetTitle: string;
  widgetMetric: string;
  widgetBadge: string;
  progress: number;
};

const slides: Slide[] = [
  {
    id: 1,
    title: "Make your commerce easier and organized with Vendora",
    subtitle: "Real-time orders, catalog control, and inventory sync in one unified hub.",
    widgetTitle: "Store Orders",
    widgetMetric: "148 Today",
    widgetBadge: "Live Sync",
    progress: 94,
  },
  {
    id: 2,
    title: "Track sales, inventory & wholesale with effortless zen",
    subtitle: "Instant analytics, order fulfillment, and multi-channel commerce clarity.",
    widgetTitle: "Sales Velocity",
    widgetMetric: "+32.4% this week",
    widgetBadge: "Trending",
    progress: 88,
  },
  {
    id: 3,
    title: "Smart automation built for fast-moving modern merchants",
    subtitle: "Automate checkout, restock alerts, and customer insights without hassle.",
    widgetTitle: "Catalog Synced",
    widgetMetric: "1,250 Products",
    widgetBadge: "Automated",
    progress: 100,
  },
];

export default function LoginIllustration() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const interval = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [isPaused]);

  const current = slides[activeSlide];

  // Circular progress calculations for the widget
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (current.progress / 100) * circumference;

  return (
    <div
      className="relative flex h-full min-h-[580px] w-full flex-col items-center justify-between overflow-hidden rounded-[2.5rem] border border-[#e2efe4] bg-[#edf6ee] p-6 sm:p-10 transition-colors duration-500 select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Subtle ambient light gradient */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/40 via-transparent to-emerald-50/20" />

      {/* Top Floating decorative elements */}
      <div className="relative z-10 w-full flex-1 flex flex-col items-center justify-center">
        {/* Main Illustration Area with Vector Art */}
        <div className="relative w-full max-w-[440px] aspect-[1/0.95] flex items-center justify-center">
          {/* Zen loops overhead (Doodle thought swirl) */}
          <svg
            className="absolute -top-3 w-48 sm:w-60 h-28 sm:h-36 pointer-events-none transition-transform duration-700 hover:scale-105"
            viewBox="0 0 240 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Playful cloud-like curly spring line */}
            <path
              d="M 30 95 C 20 65, 45 35, 75 42 C 85 20, 115 15, 135 32 C 150 18, 185 22, 195 48 C 220 52, 230 80, 210 100 C 190 115, 170 95, 150 105"
              stroke="#68bf83"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="4 2"
              className="opacity-70 animate-pulse"
            />
            <path
              d="M 45 90 C 35 60, 60 40, 85 46 C 98 25, 122 22, 140 38 C 158 24, 190 28, 198 52 C 218 56, 222 82, 205 98 C 185 110, 162 90, 145 100 C 130 110, 100 102, 90 92"
              stroke="#5cae76"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Subtle floating loop knot */}
            <circle cx="120" cy="50" r="12" stroke="#5cae76" strokeWidth="2" strokeDasharray="3 3" fill="none" opacity="0.6" />
          </svg>

          {/* Top-Left Floating Avatar Badge: Smiling Boy */}
          <div className="absolute -left-1 sm:left-2 top-4 sm:top-6 z-20 transition-all duration-300 hover:scale-110 hover:-rotate-6 cursor-pointer">
            <div className="relative h-14 w-14 sm:h-16 sm:w-16 rounded-full border-2 border-slate-900 bg-[#c9e8cd] p-0.5 shadow-md flex items-center justify-center">
              <svg viewBox="0 0 80 80" className="w-full h-full" fill="none">
                {/* Spiky cool hair */}
                <path
                  d="M 38 14 C 45 14, 52 20, 52 28 C 54 26, 56 22, 53 17 C 49 10, 42 10, 38 14 Z"
                  fill="#18181b"
                  stroke="#18181b"
                  strokeWidth="2"
                />
                <path
                  d="M 40 12 L 44 26 L 36 28 L 34 16 Z"
                  fill="#18181b"
                />
                {/* Head */}
                <circle cx="40" cy="38" r="18" fill="#fef08a" stroke="#18181b" strokeWidth="2.5" />
                {/* Big happy eyes */}
                <circle cx="34" cy="36" r="2.2" fill="#18181b" />
                <circle cx="46" cy="36" r="2.2" fill="#18181b" />
                <path d="M 32 32 Q 35 30 37 32" stroke="#18181b" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M 43 32 Q 45 30 48 32" stroke="#18181b" strokeWidth="1.5" strokeLinecap="round" />
                {/* Cheerful wide smile */}
                <path d="M 34 42 Q 40 48 46 42" stroke="#18181b" strokeWidth="2" strokeLinecap="round" fill="#fff" />
                {/* Shirt collar */}
                <path d="M 30 56 Q 40 50 50 56 L 52 68 L 28 68 Z" fill="#ffffff" stroke="#18181b" strokeWidth="2.5" />
                <path d="M 40 52 L 40 68" stroke="#18181b" strokeWidth="2" />
              </svg>
            </div>
          </div>

          {/* Right Floating Avatar Badge: Cheerful / Amazed Girl */}
          <div className="absolute -right-1 sm:right-2 top-24 sm:top-28 z-20 transition-all duration-300 hover:scale-110 hover:rotate-6 cursor-pointer">
            <div className="relative h-12 w-12 sm:h-14 sm:w-14 rounded-full border-2 border-slate-900 bg-white p-0.5 shadow-md flex items-center justify-center">
              <svg viewBox="0 0 70 70" className="w-full h-full" fill="none">
                {/* Dark stylish bob hair */}
                <path
                  d="M 22 36 C 20 22, 28 14, 38 14 C 48 14, 56 22, 54 36 C 56 46, 50 50, 48 46 C 46 36, 48 24, 38 24 C 28 24, 30 36, 28 46 C 26 50, 20 46, 22 36 Z"
                  fill="#18181b"
                  stroke="#18181b"
                  strokeWidth="2"
                />
                {/* Face */}
                <circle cx="38" cy="34" r="14" fill="#fed7aa" stroke="#18181b" strokeWidth="2.2" />
                {/* Hair bangs */}
                <path d="M 26 28 Q 36 32 48 26" fill="#18181b" stroke="#18181b" strokeWidth="1.5" />
                {/* Eyes - joyful/amazed */}
                <circle cx="33" cy="34" r="2" fill="#18181b" />
                <circle cx="43" cy="34" r="2" fill="#18181b" />
                {/* Open mouth */}
                <ellipse cx="38" cy="40" rx="2.5" ry="3.5" fill="#18181b" />
                {/* Blushing cheeks */}
                <circle cx="30" cy="37" r="2" fill="#fca5a5" opacity="0.6" />
                <circle cx="46" cy="37" r="2" fill="#fca5a5" opacity="0.6" />
                {/* Striped collar */}
                <path d="M 30 48 L 46 48 L 48 60 L 28 60 Z" fill="#18181b" stroke="#18181b" strokeWidth="2" />
              </svg>
            </div>
          </div>

          {/* Central Zen Meditating Character (Doodle Style) */}
          <svg
            className="w-full h-full max-h-[340px] drop-shadow-sm select-none"
            viewBox="0 0 460 400"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <filter id="soft-shadow" x="-10%" y="-10%" width="120%" height="120%">
                <feDropShadow dx="0" dy="4" stdDeviation="6" floodOpacity="0.08" />
              </filter>
            </defs>

            {/* Subtle floor shadow doodle */}
            <ellipse cx="230" cy="365" rx="140" ry="14" fill="#000" opacity="0.06" />

            {/* Character Legs in Lotus / Cross-legged pose */}
            <g id="legs" stroke="#18181b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              {/* Left leg folded */}
              <path
                d="M 175 255 C 130 258, 85 285, 115 320 C 135 342, 210 338, 255 305"
                fill="#ffffff"
              />
              {/* Right leg folded over */}
              <path
                d="M 285 255 C 330 258, 375 285, 345 320 C 325 342, 250 338, 205 305"
                fill="#ffffff"
              />
              {/* Pants fold details */}
              <path d="M 160 295 Q 200 315 220 312" fill="none" strokeWidth="2.5" />
              <path d="M 300 295 Q 260 315 240 312" fill="none" strokeWidth="2.5" />
            </g>

            {/* Bare Feet Peeking Out */}
            <g id="feet" stroke="#18181b" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="#fbeee4">
              {/* Left foot */}
              <path d="M 185 305 C 175 315, 180 345, 192 342 C 200 340, 208 325, 202 312 Z" />
              <path d="M 183 336 Q 186 342 190 341" fill="none" strokeWidth="2" />
              {/* Right foot */}
              <path d="M 275 305 C 285 315, 280 345, 268 342 C 260 340, 252 325, 258 312 Z" />
              <path d="M 277 336 Q 274 342 270 341" fill="none" strokeWidth="2" />
            </g>

            {/* Character Body / Torso (Green Sweater) */}
            <g id="torso">
              {/* Sweater outline and fill */}
              <path
                d="M 195 185 C 185 205, 180 250, 185 270 C 210 274, 250 274, 275 270 C 280 250, 275 205, 265 185 Z"
                fill="#7dd395"
                stroke="#18181b"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Hand-drawn white heart doodle on chest */}
              <path
                d="M 230 220 C 230 212, 220 205, 212 212 C 202 222, 212 236, 230 250 C 248 236, 258 222, 248 212 C 240 205, 230 212, 230 220 Z"
                fill="none"
                stroke="#ffffff"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Arms raised in Zen mudra / curved resting */}
              {/* Left arm */}
              <path
                d="M 190 195 C 160 215, 140 255, 155 278 C 168 288, 192 275, 198 255"
                fill="#7dd395"
                stroke="#18181b"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Right arm */}
              <path
                d="M 270 195 C 300 215, 320 255, 305 278 C 292 288, 268 275, 262 255"
                fill="#7dd395"
                stroke="#18181b"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Hand-drawn Zen Mudra Hands (Gently poised) */}
              {/* Left hand */}
              <g stroke="#18181b" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="#fbeee4">
                <path d="M 148 245 C 144 235, 140 226, 145 220 C 149 216, 156 222, 154 232 C 158 226, 165 228, 162 238 C 165 235, 172 240, 168 248 C 164 256, 154 260, 148 245 Z" />
              </g>
              {/* Right hand */}
              <g stroke="#18181b" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="#fbeee4">
                <path d="M 312 245 C 316 235, 320 226, 315 220 C 311 216, 304 222, 306 232 C 302 226, 295 228, 298 238 C 295 235, 288 240, 292 248 C 296 256, 306 260, 312 245 Z" />
              </g>
            </g>

            {/* Neck & Head */}
            <g id="head">
              {/* Neck */}
              <path d="M 223 175 L 223 190 Q 230 193 237 190 L 237 175 Z" fill="#fbeee4" stroke="#18181b" strokeWidth="2.8" />

              {/* Back Hair */}
              <path
                d="M 205 150 C 190 170, 185 205, 205 222 C 215 210, 215 190, 215 170 Z"
                fill="#18181b"
              />
              <path
                d="M 255 150 C 270 170, 275 205, 255 222 C 245 210, 245 190, 245 170 Z"
                fill="#18181b"
              />

              {/* Face */}
              <path
                d="M 210 145 C 210 125, 250 125, 250 145 C 250 168, 230 180, 230 180 C 230 180, 210 168, 210 145 Z"
                fill="#fbeee4"
                stroke="#18181b"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />

              {/* Cute Hair with Bob & Parting */}
              <path
                d="M 205 142 C 205 110, 255 110, 255 142 C 255 150, 250 146, 242 138 C 235 130, 222 135, 218 144 C 212 148, 205 146, 205 142 Z"
                fill="#18181b"
                stroke="#18181b"
                strokeWidth="2.5"
              />

              {/* Peaceful Eyes (gentle resting curved arcs) */}
              <path d="M 218 152 Q 223 156 227 152" stroke="#18181b" strokeWidth="2.2" strokeLinecap="round" fill="none" />
              <path d="M 233 152 Q 237 156 242 152" stroke="#18181b" strokeWidth="2.2" strokeLinecap="round" fill="none" />

              {/* Subtle nose tick */}
              <path d="M 230 156 L 229 160 L 232 161" stroke="#18181b" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />

              {/* Gentle serene smile */}
              <path d="M 226 166 Q 230 170 234 166" stroke="#18181b" strokeWidth="2" strokeLinecap="round" fill="none" />

              {/* Cute blush cheeks */}
              <circle cx="217" cy="158" r="2.5" fill="#fca5a5" opacity="0.6" />
              <circle cx="243" cy="158" r="2.5" fill="#fca5a5" opacity="0.6" />
            </g>

            {/* Hand-drawn commerce doodle accents floating around */}
            {/* Sparkle Star 1 */}
            <g transform="translate(100, 110) scale(0.9)" stroke="#18181b" strokeWidth="2" fill="#fff">
              <path d="M 10 0 Q 10 10 20 10 Q 10 10 10 20 Q 10 10 0 10 Q 10 10 10 0 Z" />
            </g>
            {/* Sparkle Star 2 */}
            <g transform="translate(350, 170) scale(0.8)" stroke="#5cae76" strokeWidth="2.2" fill="#c9e8cd">
              <path d="M 10 0 Q 10 10 20 10 Q 10 10 10 20 Q 10 10 10 0 Z" />
            </g>
            {/* Sparkle Star 3 */}
            <g transform="translate(320, 90) scale(0.65)" stroke="#18181b" strokeWidth="2.4" fill="#fff">
              <path d="M 10 0 Q 10 10 20 10 Q 10 10 10 20 Q 10 10 10 0 Z" />
            </g>

            {/* Little Shopping Bag Doodle */}
            <g transform="translate(75, 190) rotate(-12)" stroke="#18181b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="#fff">
              <rect x="0" y="8" width="22" height="24" rx="4" />
              <path d="M 5 8 C 5 2, 17 2, 17 8" fill="none" />
              <path d="M 11 15 L 11 21" />
              <path d="M 8 18 L 14 18" />
            </g>
          </svg>

          {/* Floating Live Commerce Card (like Canva Design card in reference, but for Vendora!) */}
          <div className="absolute left-2 sm:left-4 -bottom-3 sm:bottom-0 z-30 w-52 sm:w-60 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 sm:p-4 shadow-xl backdrop-blur-md transition-all duration-500 hover:-translate-y-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold text-slate-900 tracking-tight truncate">
                  {current.widgetTitle}
                </div>
                <div className="text-xs text-slate-500 font-medium">
                  {current.widgetMetric}
                </div>
              </div>

              {/* Mini Circular Progress Indicator */}
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
                <svg className="h-11 w-11 -rotate-90" viewBox="0 0 44 44">
                  <circle
                    cx="22"
                    cy="22"
                    r={radius}
                    className="text-slate-100"
                    strokeWidth="4"
                    stroke="currentColor"
                    fill="transparent"
                  />
                  <circle
                    cx="22"
                    cy="22"
                    r={radius}
                    className="text-emerald-500 transition-all duration-700 ease-out"
                    strokeWidth="4"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="transparent"
                  />
                </svg>
                <span className="absolute text-[11px] font-bold text-slate-800">
                  {current.progress}%
                </span>
              </div>
            </div>

            {/* Pill Tag Badge */}
            <div className="mt-2.5 flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
                {current.widgetBadge}
              </span>
              <span className="text-[10px] text-slate-400 font-medium">Vendora Cloud</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Carousel / Dots and Headline */}
      <div className="relative z-20 mt-6 sm:mt-8 w-full max-w-md text-center">
        {/* Slide Indicator Dots */}
        <div className="mb-4 flex items-center justify-center gap-2">
          {slides.map((slide, idx) => {
            const isActive = idx === activeSlide;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveSlide(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className={`transition-all duration-300 ${
                  isActive
                    ? "h-2 w-6 rounded-full bg-slate-900"
                    : "h-2 w-2 rounded-full bg-slate-300/80 hover:bg-slate-400"
                }`}
              />
            );
          })}
        </div>

        {/* Dynamic Headings */}
        <div className="min-h-[72px] flex flex-col items-center justify-center">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 leading-snug">
            {current.title}
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-600 max-w-sm mx-auto">
            {current.subtitle}
          </p>
        </div>
      </div>
    </div>
  );
}
