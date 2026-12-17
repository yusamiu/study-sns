"use client";

import { X } from "lucide-react";

export default function ImageViewer({
  imageUrl,
  onClose,
}: {
  imageUrl: string;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] bg-black flex items-center justify-center"
      onClick={onClose}
    >
      <button
        onClick={onClose}
        aria-label="画像表示を閉じる"
        className="absolute top-4 right-4 z-10 flex h-11 w-11 items-center justify-center text-white"
      >
        <X size={28} />
      </button>
      <div
        className="w-full h-full overflow-auto flex items-center justify-center"
        style={{ touchAction: "pinch-zoom" }}
      >
        <img
          src={imageUrl}
          alt=""
          className="max-w-none"
          style={{ minWidth: "100%", minHeight: "100%", objectFit: "contain" }}
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    </div>
  );
}