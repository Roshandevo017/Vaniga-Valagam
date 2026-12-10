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
    <div className={`flex max-w-2xl flex-col gap-3.5 ${alignment}`}>
      {eyebrow ? <Badge tone={eyebrowTone}>{eyebrow}</Badge> : null}
      <h2
        id={headingId}
        className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl lg:text-[2.625rem] lg:leading-[1.15]"
      >
        {title}
      </h2>
      <p className="text-base leading-relaxed text-ink-muted sm:text-lg">
        {description}
      </p>
    </div>
  );
}
