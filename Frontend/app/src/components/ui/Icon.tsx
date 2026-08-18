type IconProps = {
  name: string;
  fill?: boolean;
  size?: number;
  className?: string;
};

export function Icon({ name, fill, size, className }: IconProps) {
  const cls = [fill ? "ph-fill" : "ph", name, className].filter(Boolean).join(" ");
  return <i className={cls} style={size ? { fontSize: size } : undefined} />;
}
