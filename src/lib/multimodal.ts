export const MEDIA_LIMITS = {
  imageBytes: 5 * 1024 * 1024,
  audioBytes: 10 * 1024 * 1024,
  videoBytes: 16 * 1024 * 1024,
  documentBytes: 10 * 1024 * 1024,
  videoSeconds: 60,
} as const;

export type IncomingMediaKind = "audio" | "image" | "video";

export const MEDIA_ACCEPT = {
  image: "image/png,image/jpeg,image/webp",
  audio: "audio/ogg,audio/mpeg,audio/mp4,audio/wav,audio/webm,audio/aac",
  video: "video/mp4,video/quicktime",
  document: "application/pdf,image/png,image/jpeg,image/webp",
} as const;
