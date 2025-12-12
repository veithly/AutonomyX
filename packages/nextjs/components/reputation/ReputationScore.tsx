"use client";

import React from "react";

interface ReputationScoreProps {
  score?: number; // Average score (1-5), undefined if no ratings
  count?: number; // Total number of ratings
  size?: "sm" | "md" | "lg";
  showCount?: boolean;
  className?: string;
}

const StarIcon: React.FC<{ filled: boolean; half?: boolean; size: number }> = ({ filled, half, size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    {half ? (
      <>
        <defs>
          <linearGradient id="halfGradient">
            <stop offset="50%" stopColor="#FFD700" />
            <stop offset="50%" stopColor="#D1D5DB" />
          </linearGradient>
        </defs>
        <path
          d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"
          fill="url(#halfGradient)"
          stroke="#B8860B"
          strokeWidth="1"
        />
      </>
    ) : (
      <path
        d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"
        fill={filled ? "#FFD700" : "#D1D5DB"}
        stroke={filled ? "#B8860B" : "#9CA3AF"}
        strokeWidth="1"
      />
    )}
  </svg>
);

const renderStars = (score: number, starSize: number) => {
  const stars = [];
  const fullStars = Math.floor(score);
  const hasHalfStar = score % 1 >= 0.25 && score % 1 < 0.75;
  const roundUp = score % 1 >= 0.75;

  for (let i = 0; i < 5; i++) {
    if (i < fullStars || (i === fullStars && roundUp)) {
      stars.push(<StarIcon key={i} filled={true} size={starSize} />);
    } else if (i === fullStars && hasHalfStar) {
      stars.push(<StarIcon key={i} filled={false} half={true} size={starSize} />);
    } else {
      stars.push(<StarIcon key={i} filled={false} size={starSize} />);
    }
  }
  return stars;
};

export const ReputationScore: React.FC<ReputationScoreProps> = ({
  score,
  count = 0,
  size = "md",
  showCount = true,
  className = "",
}) => {
  const sizeConfig = {
    sm: { starSize: 14, fontSize: "text-xs", gap: "gap-0.5" },
    md: { starSize: 18, fontSize: "text-sm", gap: "gap-1" },
    lg: { starSize: 24, fontSize: "text-base", gap: "gap-1" },
  };

  const config = sizeConfig[size];

  if (score === undefined || count === 0) {
    return (
      <div className={`flex items-center ${config.gap} ${className}`}>
        <div className="flex">{renderStars(0, config.starSize)}</div>
        <span className={`${config.fontSize} text-gray-400 font-mono`}>No ratings yet</span>
      </div>
    );
  }

  return (
    <div className={`flex items-center ${config.gap} ${className}`}>
      <div className="flex">{renderStars(score, config.starSize)}</div>
      {size === "lg" ? (
        <span className={`${config.fontSize} font-mono font-bold`}>
          {score.toFixed(1)}/5
          {showCount && <span className="font-normal text-gray-500 ml-1">({count} reviews)</span>}
        </span>
      ) : (
        showCount && <span className={`${config.fontSize} text-gray-500 font-mono`}>({count})</span>
      )}
    </div>
  );
};

export default ReputationScore;
