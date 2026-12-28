export const SHIRT_PATH = "M16 3 4 9 1 20l8 3 2-4v22h26V19l2 4 8-3-3-11-12-6c-2 4-14 4-16 0Z";

export function Shirt({ number, tone = "royal", className = "size-12" }: {
  number: number | null; tone?: "royal" | "keeper" | "bench" | "empty"; className?: string;
}) {
  const fill = { royal: "#2340c7", keeper: "#ffd131", bench: "#ffffff", empty: "none" }[tone];
  const text = tone === "royal" ? "#ffffff" : "#14213d";
  const stroke = tone === "empty" ? "#ffffff" : tone === "bench" ? "#14213d" : "#ffffff";
  return (
    <svg viewBox="0 0 48 44" className={className} aria-hidden="true">
      <path
        d={SHIRT_PATH}
        fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" strokeDasharray={tone === "empty" ? "4 3" : undefined}
      />
      <text x="24" y="33" textAnchor="middle" fontSize="20" fill={text} className="type-number">{number ?? ""}</text>
    </svg>
  );
}
