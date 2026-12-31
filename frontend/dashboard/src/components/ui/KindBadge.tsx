import {
  FileText,
  Film,
  Image as ImageIcon,
  Link2,
  Music,
  Package,
} from "lucide-react";
import type { FileType } from "../../types";

export type BadgeKind = FileType | "link";

interface KindBadgeProps {
  kind: BadgeKind;
  size?: "sm" | "md" | "lg";
  label?: string;
}

const ICONS = {
  image: ImageIcon,
  video: Film,
  document: FileText,
  audio: Music,
  link: Link2,
  other: Package,
} as const;

const KIND_NAMES: Record<BadgeKind, string> = {
  image: "Photo",
  video: "Video",
  document: "Document",
  audio: "Audio",
  link: "Smart Link",
  other: "File",
};

export function KindBadge({ kind, size = "md", label }: KindBadgeProps) {
  const Icon = ICONS[kind];
  const iconSize = size === "sm" ? 12 : size === "lg" ? 18 : 14;
  return (
    <span
      className={`kind-badge${size !== "md" ? ` kind-badge--${size}` : ""}`}
      data-kind={kind}
      aria-label={label ?? KIND_NAMES[kind]}
    >
      <Icon size={iconSize} strokeWidth={2.1} aria-hidden="true" />
    </span>
  );
}

export function kindLabel(kind: BadgeKind): string {
  return KIND_NAMES[kind];
}
