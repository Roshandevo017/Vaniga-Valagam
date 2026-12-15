import { Badge } from "./Badge";

export function SectionHeading({
  eyebrow,
  eyebrowTone = "brand",
  title,
  description,
  align = "center",
  headingId,
}) {
  const alignment =
    align === "center" ? "mx-auto text-center items-center" : "text-left items-start";

  return (
    <div className={`flex max-w-2xl flex-col gap-3 ${alignment}`}>
      {eyebrow ? <Badge tone={eyebrowTone}>{eyebrow}</Badge> : null}
      <h2
        id={headingId}
        className="text-[clamp(34px,3.6vw,52px)] font-medium tracking-(--heading-tracking) text-ink text-balance leading-[.95]"
      >
        {title}
      </h2>
      <p className="text-base tracking-(--copy-tracking) leading-relaxed text-ink-muted sm:text-[17px]">
        {description}
      </p>
    </div>
  );
}
