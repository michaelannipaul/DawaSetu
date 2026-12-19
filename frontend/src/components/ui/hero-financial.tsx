'use client';

import React from 'react';
import { TimelineAnimation } from '@/components/ui/hero-financial-utils/timeline-animation';

interface HeroFinancialProps {
  children?: React.ReactNode;
  isNight?: boolean;
}

/**
 * Soft frosted sky-blue & mint light-beam background adapted from HeroFinancial
 * for DawaSetu's mobile-friendly Patient Portal.
 */
export const HeroFinancial: React.FC<HeroFinancialProps> = ({ children, isNight = false }) => {
  const timelineRef = React.useRef<HTMLDivElement>(null);

  return (
    <div
      ref={timelineRef}
      className={`relative flex min-h-screen flex-col overflow-x-hidden transition-colors duration-300 ${
        isNight
          ? 'bg-slate-950 text-slate-100'
          : 'bg-[#f7f9fc] text-[#1e293b]'
      }`}
    >
      {/* Subtle architectural backdrop + blurred diagonal light beams */}
      {!isNight && (
        <>
          <div
            className="pointer-events-none fixed inset-0 z-0 bg-[url('https://cdn.21st.dev/assets/mirror/f2/f2f40d6a9618bd458d2e195ccde0198a210e9700f51eb0e97976fcd984259b26.jpg')] bg-cover bg-center opacity-35"
            aria-hidden="true"
          />

          <svg
            width="358"
            height="483"
            viewBox="0 0 358 483"
            className="pointer-events-none fixed top-0 left-0 z-0 opacity-90"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <g filter="url(#filter0_f_0_1)">
              <rect
                x="-86.9961"
                y="-33.114"
                width="72"
                height="541"
                rx="36"
                transform="rotate(-30.8182 -86.9961 -33.114)"
                fill="url(#paint0_linear_0_1)"
              />
            </g>
            <g filter="url(#filter1_f_0_1)">
              <rect
                x="-17"
                y="-135.113"
                width="50.0937"
                height="541"
                rx="25.0469"
                transform="rotate(-30.8182 -17 -135.113)"
                fill="url(#paint1_linear_0_1)"
              />
            </g>
            <defs>
              <filter
                id="filter0_f_0_1"
                x="-137.641"
                y="-120.646"
                width="440.285"
                height="602.787"
                filterUnits="userSpaceOnUse"
                colorInterpolationFilters="sRGB"
              >
                <feFlood floodOpacity="0" result="BackgroundImageFix" />
                <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
                <feGaussianBlur stdDeviation="32" result="effect1_foregroundBlur_0_1" />
              </filter>
              <filter
                id="filter1_f_0_1"
                x="-71.707"
                y="-215.486"
                width="429.598"
                height="599.69"
                filterUnits="userSpaceOnUse"
                colorInterpolationFilters="sRGB"
              >
                <feFlood floodOpacity="0" result="BackgroundImageFix" />
                <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
                <feGaussianBlur stdDeviation="32" result="effect1_foregroundBlur_0_1" />
              </filter>
              <linearGradient
                id="paint0_linear_0_1"
                x1="-50.9961"
                y1="-33.114"
                x2="-50.9961"
                y2="507.886"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#91bbfb" />
                <stop offset="1" stopColor="#E6F1FF" />
              </linearGradient>
              <linearGradient
                id="paint1_linear_0_1"
                x1="8.04686"
                y1="-135.113"
                x2="8.04686"
                y2="405.887"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#8dbafd" />
                <stop offset="1" stopColor="#c1d9f8" />
              </linearGradient>
            </defs>
          </svg>

          <TimelineAnimation
            timelineRef={timelineRef}
            animationNum={1}
            className="pointer-events-none fixed top-0 left-0 z-0 h-[520px] w-full bg-linear-to-b from-blue-50/90 via-sky-50/60 to-transparent"
          />
        </>
      )}

      {/* Foreground Patient Portal Content */}
      <div className="relative z-10 flex flex-1 flex-col">{children}</div>
    </div>
  );
};

export default HeroFinancial;
