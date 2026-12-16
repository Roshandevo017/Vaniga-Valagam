import { Badge } from "./Badge";

export function SectionHeading({
  eyebrow,
  eyebrowTone = "emerald",
  title,
  description,
  align = "center",
  headingId,
}) {
  const alignment =
    align === "center" ? "mx-auto text-center items-center" : "text-left items-start";

  return (
    <div className={`flex max-w-3xl flex-col gap-3.5 ${alignment}`}>
      {eyebrow ? <Badge tone={eyebrowTone}>{eyebrow}</Badge> : null}
      <h2
        id={headingId}
        className="font-display text-3xl font-bold tracking-[-0.03em] text-ink text-balance sm:text-4xl lg:text-[2.85rem] lg:leading-[1.08]"
      >
        {title}
      </h2>
      {description ? (
        <p className="max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
          {description}
        </p>
      ) : null}
    </div>
  );
}
