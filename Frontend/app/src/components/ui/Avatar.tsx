type AvatarProps = {
  initials: string;
  color: string;
  size?: "sm" | "md" | "lg";
};

export function Avatar({ initials, color, size = "md" }: AvatarProps) {
  return (
    <span className={`avatar avatar-${size}`} style={{ background: color }}>
      {initials}
    </span>
  );
}
