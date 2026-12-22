"use client";

export function InfoTip({ text }: { text: string }) {
  return (
    <span
      className="info-tip"
      tabIndex={0}
      role="note"
      aria-label={text}
      onClick={(e) => e.stopPropagation()}
    >
      ?
      <span className="info-tip-popup" role="tooltip">
        {text}
      </span>
    </span>
  );
}
