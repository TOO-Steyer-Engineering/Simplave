import type { CSSProperties } from "react";

type FlagProps = {
  className?: string;
  style?: CSSProperties;
  title?: string;
};

const baseRect = { width: 24, height: 16 } as const;

function StripeFlag({
  colors,
  orientation = "horizontal",
  className,
  style,
  title,
}: {
  colors: string[];
  orientation?: "horizontal" | "vertical";
  className?: string;
  style?: CSSProperties;
  title?: string;
}) {
  const { width, height } = baseRect;
  const stripeCount = colors.length;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className={className}
      style={style}
      role="img"
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}
      <rect width={width} height={height} fill="#ffffff" />
      {orientation === "horizontal"
        ? colors.map((color, index) => (
            <rect
              key={index}
              x={0}
              y={(index * height) / stripeCount}
              width={width}
              height={height / stripeCount}
              fill={color}
            />
          ))
        : colors.map((color, index) => (
            <rect
              key={index}
              x={(index * width) / stripeCount}
              y={0}
              width={width / stripeCount}
              height={height}
              fill={color}
            />
          ))}
      <rect
        width={width}
        height={height}
        fill="none"
        stroke="rgba(15,23,42,0.18)"
        strokeWidth={0.6}
      />
    </svg>
  );
}

function UnionJack(props: FlagProps) {
  const { width, height } = baseRect;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className={props.className}
      style={props.style}
      role="img"
      aria-label={props.title}
    >
      {props.title ? <title>{props.title}</title> : null}
      <rect width={width} height={height} fill="#012169" />
      <path d={`M0 0 L${width} ${height} M${width} 0 L0 ${height}`} stroke="#ffffff" strokeWidth={3} />
      <path d={`M0 0 L${width} ${height} M${width} 0 L0 ${height}`} stroke="#C8102E" strokeWidth={1.5} />
      <path d={`M${width / 2} 0 V${height} M0 ${height / 2} H${width}`} stroke="#ffffff" strokeWidth={4} />
      <path d={`M${width / 2} 0 V${height} M0 ${height / 2} H${width}`} stroke="#C8102E" strokeWidth={2} />
      <rect width={width} height={height} fill="none" stroke="rgba(15,23,42,0.18)" strokeWidth={0.6} />
    </svg>
  );
}

export function FlagIcon({ lang, ...rest }: FlagProps & { lang: string }) {
  switch (lang) {
    case "de":
      return <StripeFlag {...rest} colors={["#000000", "#DD0000", "#FFCE00"]} />;
    case "en":
      return <UnionJack {...rest} />;
    case "fr":
      return <StripeFlag {...rest} colors={["#002395", "#FFFFFF", "#ED2939"]} orientation="vertical" />;
    case "es":
      return <StripeFlag {...rest} colors={["#AA151B", "#F1BF00", "#AA151B"]} />;
    case "it":
      return <StripeFlag {...rest} colors={["#008C45", "#F4F5F0", "#CD212A"]} orientation="vertical" />;
    case "nl":
      return <StripeFlag {...rest} colors={["#AE1C28", "#FFFFFF", "#21468B"]} />;
    case "pl":
      return <StripeFlag {...rest} colors={["#FFFFFF", "#DC143C"]} />;
    case "ru":
      return <StripeFlag {...rest} colors={["#FFFFFF", "#0033A0", "#DA291C"]} />;
    default:
      return <StripeFlag {...rest} colors={["#94a3b8", "#475569"]} />;
  }
}

export const FLAG_LOCALES = ["de", "en", "es", "fr", "it", "nl", "pl", "ru"] as const;
export type FlagLocale = (typeof FLAG_LOCALES)[number];
