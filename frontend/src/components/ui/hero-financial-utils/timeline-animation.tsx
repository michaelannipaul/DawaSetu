'use client';

import React from 'react';
import { motion } from 'motion/react';

interface TimelineAnimationProps {
  children?: React.ReactNode;
  animationNum?: number;
  timelineRef?: React.RefObject<HTMLDivElement | null>;
  className?: string;
  as?: 'div' | 'h1' | 'p' | 'button' | 'span' | 'section';
}

export const TimelineAnimation: React.FC<TimelineAnimationProps> = ({
  children,
  animationNum = 1,
  className = '',
  as = 'div',
}) => {
  const MotionTag = motion[as] as React.ElementType;

  return (
    <MotionTag
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.48,
        delay: Math.min(animationNum * 0.08, 0.5),
        ease: [0.16, 1, 0.3, 1],
      }}
      className={className}
    >
      {children}
    </MotionTag>
  );
};
