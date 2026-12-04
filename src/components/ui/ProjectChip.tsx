export default function ProjectChip({ color, size = 12 }: { color: string; size?: number }) {
  return <span aria-hidden className="inline-block shrink-0 rounded-[3px]" style={{ width: size, height: size, background: color }} />;
}
