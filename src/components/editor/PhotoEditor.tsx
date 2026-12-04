"use client";

import React, { useState, useCallback, useRef } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { Upload, Trash2, Crop, Check, X, UserCircle2 } from "lucide-react";
import { isTwoColumnLayout, type DesignSpec } from "@/lib/schemas/design";

interface PhotoEditorProps {
  design: DesignSpec;
  photoDataUrl: string | null;
  onChangeDesign: (next: DesignSpec) => void;
  onChangePhoto: (dataUrl: string | null) => void;
}

/**
 * Generates an alpha-masked PNG data URL matching the selected photo shape
 * so Microsoft Word (.docx) renders circular or rounded-square headshots accurately.
 */
export async function renderShapedPhotoForWord(
  imageSrc: string,
  shape: DesignSpec["photo"]["shape"],
  borderColor?: string | null
): Promise<string> {
  if (shape === "square" && !borderColor) return imageSrc;
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = imageSrc;
  });

  const size = 360;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return imageSrc;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  if (shape === "circle") {
    ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
  } else if (shape === "rounded") {
    const r = 46;
    const inset = 4;
    const w = size - inset * 2;
    ctx.moveTo(inset + r, inset);
    ctx.lineTo(inset + w - r, inset);
    ctx.quadraticCurveTo(inset + w, inset, inset + w, inset + r);
    ctx.lineTo(inset + w, inset + w - r);
    ctx.quadraticCurveTo(inset + w, inset + w, inset + w - r, inset + w);
    ctx.lineTo(inset + r, inset + w);
    ctx.quadraticCurveTo(inset, inset + w, inset, inset + w - r);
    ctx.lineTo(inset, inset + r);
    ctx.quadraticCurveTo(inset, inset, inset + r, inset);
  } else {
    ctx.rect(4, 4, size - 8, size - 8);
  }
  ctx.closePath();
  ctx.clip();

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, size, size);
  ctx.restore();

  if (borderColor) {
    ctx.beginPath();
    if (shape === "circle") {
      ctx.arc(size / 2, size / 2, size / 2 - 5, 0, Math.PI * 2);
    } else if (shape === "rounded") {
      const r = 46;
      const inset = 5;
      const w = size - inset * 2;
      ctx.moveTo(inset + r, inset);
      ctx.lineTo(inset + w - r, inset);
      ctx.quadraticCurveTo(inset + w, inset, inset + w, inset + r);
      ctx.lineTo(inset + w, inset + w - r);
      ctx.quadraticCurveTo(inset + w, inset + w, inset + w - r, inset + w);
      ctx.lineTo(inset + r, inset + w);
      ctx.quadraticCurveTo(inset, inset + w, inset, inset + w - r);
      ctx.lineTo(inset, inset + r);
      ctx.quadraticCurveTo(inset, inset, inset + r, inset);
    } else {
      ctx.rect(5, 5, size - 10, size - 10);
    }
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 8;
    ctx.stroke();
  }

  return canvas.toDataURL("image/png");
}

async function getCroppedDataUrl(imageSrc: string, pixelCrop: Area): Promise<string> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = imageSrc;
  });

  const canvas = document.createElement("canvas");
  const outputSize = 400;
  canvas.width = outputSize;
  canvas.height = outputSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    outputSize,
    outputSize
  );

  return canvas.toDataURL("image/jpeg", 0.92);
}

const labelCls = "block text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5";

export function PhotoEditor({
  design,
  photoDataUrl,
  onChangeDesign,
  onChangePhoto,
}: PhotoEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [rawImageSrc, setRawImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [applying, setApplying] = useState(false);

  const isTwoCol = isTwoColumnLayout(design.layout) && design.layout !== "banner-two-column-left";

  const onCropComplete = useCallback((_: Area, croppedPixels: Area) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  const handleFileSelect = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setRawImageSrc(reader.result);
        setCrop({ x: 0, y: 0 });
        setZoom(1);
      }
    };
    reader.readAsDataURL(file);
  };

  const applyCrop = async () => {
    if (!rawImageSrc || !croppedAreaPixels) return;
    setApplying(true);
    try {
      const dataUrl = await getCroppedDataUrl(rawImageSrc, croppedAreaPixels);
      onChangePhoto(dataUrl);
      onChangeDesign({
        ...design,
        photo: { ...design.photo, enabled: true },
      });
      setRawImageSrc(null);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Profile Photo</div>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Upload, crop, and style a headshot. Shape mask is preserved in both PDF &amp; Word.
            </p>
          </div>
          {photoDataUrl && (
            <label className="flex items-center gap-1.5 text-xs text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={design.photo.enabled}
                onChange={(e) =>
                  onChangeDesign({
                    ...design,
                    photo: { ...design.photo, enabled: e.target.checked },
                  })
                }
                className="accent-zinc-900"
              />
              Show
            </label>
          )}
        </div>

        <div className="flex items-center gap-4">
          <div
            className="w-20 h-20 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center overflow-hidden shrink-0"
            style={{
              borderRadius:
                design.photo.shape === "circle"
                  ? "9999px"
                  : design.photo.shape === "rounded"
                  ? "12px"
                  : "4px",
            }}
          >
            {photoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoDataUrl} alt="Profile preview" className="w-full h-full object-cover" />
            ) : (
              <UserCircle2 className="w-9 h-9 text-zinc-300" />
            )}
          </div>

          <div className="flex-1 space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                handleFileSelect(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-1.5 rounded-md bg-zinc-900 dark:bg-zinc-100 px-3 py-2 text-xs font-medium text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              {photoDataUrl ? "Replace Photo" : "Upload Photo"}
            </button>
            {photoDataUrl && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRawImageSrc(photoDataUrl)}
                  className="flex-1 flex items-center justify-center gap-1 rounded-md border border-zinc-200 py-1.5 text-xs text-zinc-700 hover:bg-zinc-50"
                >
                  <Crop className="w-3.5 h-3.5" /> Re-crop
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangePhoto(null);
                    onChangeDesign({
                      ...design,
                      photo: { ...design.photo, enabled: false },
                    });
                  }}
                  className="flex items-center justify-center gap-1 rounded-md border border-zinc-200 px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50"
                  title="Remove photo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Photo Styling Options */}
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3.5">
        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Photo Styling</div>

        <div>
          <label className={labelCls}>Shape</label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["circle", "Circle"],
                ["rounded", "Rounded"],
                ["square", "Square"],
              ] as const
            ).map(([shape, label]) => (
              <button
                key={shape}
                type="button"
                onClick={() =>
                  onChangeDesign({
                    ...design,
                    photo: { ...design.photo, shape },
                  })
                }
                className={`rounded-md border py-1.5 text-xs font-medium transition-colors ${
                  design.photo.shape === shape
                    ? "border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                    : "border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className={labelCls}>Placement</label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["header-left", "Header Left"],
                ["header-right", "Header Right"],
                ...(isTwoCol ? ([["sidebar-top", "Sidebar Top"]] as const) : []),
              ] as const
            ).map(([placement, label]) => (
              <button
                key={placement}
                type="button"
                onClick={() =>
                  onChangeDesign({
                    ...design,
                    photo: { ...design.photo, placement },
                  })
                }
                className={`rounded-md border py-1.5 text-xs font-medium transition-colors ${
                  design.photo.placement === placement
                    ? "border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                    : "border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex justify-between">
            <label className={labelCls}>Size</label>
            <span className="text-[11px] text-zinc-500">{design.photo.sizePx}px</span>
          </div>
          <input
            type="range"
            min={56}
            max={116}
            step={2}
            value={design.photo.sizePx}
            onChange={(e) =>
              onChangeDesign({
                ...design,
                photo: { ...design.photo, sizePx: Number(e.target.value) },
              })
            }
            className="w-full accent-zinc-900"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={design.photo.border}
            onChange={(e) =>
              onChangeDesign({
                ...design,
                photo: { ...design.photo, border: e.target.checked },
              })
            }
            className="accent-zinc-900"
          />
          Accent ring border around photo
        </label>
      </div>

      {/* Interactive Crop Modal */}
      {rawImageSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-zinc-900 shadow-2xl overflow-hidden border border-zinc-200 dark:border-zinc-700">
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-100 dark:border-zinc-800">
              <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Crop Profile Photo
              </span>
              <button
                type="button"
                onClick={() => setRawImageSrc(null)}
                className="text-zinc-400 hover:text-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="relative h-72 bg-zinc-950">
              <Cropper
                image={rawImageSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape={design.photo.shape === "circle" ? "round" : "rect"}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
              />
            </div>
            <div className="p-4 space-y-3">
              <div className="flex items-center gap-3">
                <span className="text-xs text-zinc-500">Zoom</span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="flex-1 accent-zinc-900"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRawImageSrc(null)}
                  className="rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={applying}
                  onClick={applyCrop}
                  className="flex items-center gap-1.5 rounded-md bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  {applying ? "Applying..." : "Apply Photo"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
