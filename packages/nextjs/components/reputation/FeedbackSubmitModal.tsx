"use client";

import React, { useState } from "react";
import { PixelModal } from "../ui/PixelModal";
import { PixelButton, PixelField } from "../ui/pixel";

interface FeedbackSubmitModalProps {
  isOpen: boolean;
  onClose: () => void;
  agentId: string;
  agentName?: string;
  onSubmit: (score: number, comment: string) => Promise<void>;
}

const StarButton: React.FC<{
  selected: boolean;
  hovered: boolean;
  onClick: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}> = ({ selected, hovered, onClick, onMouseEnter, onMouseLeave }) => (
  <button
    type="button"
    onClick={onClick}
    onMouseEnter={onMouseEnter}
    onMouseLeave={onMouseLeave}
    className="p-1 transition-transform hover:scale-110 focus:outline-none"
  >
    <svg width={32} height={32} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"
        fill={selected || hovered ? "#FFD700" : "#D1D5DB"}
        stroke={selected || hovered ? "#B8860B" : "#9CA3AF"}
        strokeWidth="1"
      />
    </svg>
  </button>
);

export const FeedbackSubmitModal: React.FC<FeedbackSubmitModalProps> = ({
  isOpen,
  onClose,
  agentName = "this agent",
  onSubmit,
}) => {
  const [score, setScore] = useState<number>(0);
  const [hoveredStar, setHoveredStar] = useState<number>(0);
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (score === 0) {
      setError("Please select a rating");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await onSubmit(score, comment);
      // Reset form
      setScore(0);
      setComment("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit feedback");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      setScore(0);
      setComment("");
      setError(null);
      onClose();
    }
  };

  const ratingLabels = ["", "Poor", "Fair", "Good", "Very Good", "Excellent"];

  return (
    <PixelModal isOpen={isOpen} onClose={handleClose} title="Leave Feedback">
      <div className="flex flex-col gap-4">
        <p className="text-sm">
          How was your experience with <strong>{agentName}</strong>?
        </p>

        {/* Star Rating */}
        <PixelField label="Rating" required>
          <div className="flex flex-col items-center gap-2">
            <div className="flex">
              {[1, 2, 3, 4, 5].map(i => (
                <StarButton
                  key={i}
                  selected={i <= score}
                  hovered={hoveredStar > 0 && i <= hoveredStar}
                  onClick={() => setScore(i)}
                  onMouseEnter={() => setHoveredStar(i)}
                  onMouseLeave={() => setHoveredStar(0)}
                />
              ))}
            </div>
            <span className="text-sm font-mono text-gray-600">
              {hoveredStar > 0 ? ratingLabels[hoveredStar] : score > 0 ? ratingLabels[score] : "Select a rating"}
            </span>
          </div>
        </PixelField>

        {/* Comment */}
        <PixelField label="Comment" hint="Optional, max 500 characters">
          <textarea
            value={comment}
            onChange={e => setComment(e.target.value.slice(0, 500))}
            placeholder="Share your experience..."
            className="pixel-input min-h-[100px] resize-none"
            disabled={isSubmitting}
          />
          <div className="text-xs text-right text-gray-400">{comment.length}/500</div>
        </PixelField>

        {/* Error */}
        {error && (
          <div className="p-2 bg-red-50 border-2 border-red-200 text-red-600 text-sm font-mono">{error}</div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3 mt-2">
          <PixelButton variant="secondary" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </PixelButton>
          <PixelButton variant="primary" onClick={handleSubmit} disabled={isSubmitting || score === 0}>
            {isSubmitting ? "Submitting..." : "Submit Feedback"}
          </PixelButton>
        </div>
      </div>
    </PixelModal>
  );
};

export default FeedbackSubmitModal;
