"use client";

import { useTranslation } from "@/components/providers/LanguageProvider";
import { useState } from "react";
import Image from "next/image";
import electronics from "./electronics.jpg";
import pharmacy from "./pharmacy.jpg";
import fashion from "./fashion.jpg";
import grocery from "./grocery.jpg";
import furniture from "./furniture.jpg";
import retail from "./retail.jpg";
import s from "./landing.module.css";

const photos = {
  Electronics: [electronics, "Smartphone beside a laptop on a white desk"],
  Pharmacy: [pharmacy, "Pharmacy aisles lined with boxes of medicine"],
  Fashion: [fashion, "Folded jeans and shirts arranged on store displays"],
  Grocery: [grocery, "Fresh vegetables sorted into supermarket produce bins"],
  Furniture: [furniture, "Grey sofa with teal cushions and a wooden coffee table"],
  Retail: [retail, "Clothing racks and wall displays in a boutique"],
};

const examples = [
  ["Electronics", "Check which branch has the phone a customer wants before you start the bill.", "Mobile & electronics"],
  ["Pharmacy", "Compare stock on hand with reorder levels when preparing a supplier order.", "Pharmacy"],
  ["Fashion", "Look up a garment by SKU and check stock at another location.", "Fashion & clothing"],
  ["Grocery", "Scan items at the counter and record payment on the same bill.", "Grocery & supermarkets"],
  ["Furniture", "Look up a customer’s earlier purchases when they return for a matching piece.", "Furniture"],
  ["Retail", "Review sales by branch and compare them with the stock still on hand.", "General retail"],
];

export function RetailCarousel() {
  const { t: ui } = useTranslation();
  const [index, setIndex] = useState(0);
  const [name, text, category] = examples[index];
  const [photo, alt] = photos[name];
  const move = delta => setIndex(i => (i + delta + examples.length) % examples.length);
  return (
    <section id="business-solutions" className={s.wrap + " " + s.block} aria-label="Retail examples">
      <small>{ui("landing.public.types")}</small>
      <h2>How shops use Vaniga Valagam</h2>
      <div className={s.story}>
        <div className={s.poster}>
          <Image key={name} src={photo} alt={alt} fill placeholder="blur"
            sizes="(max-width: 700px) 94vw, (max-width: 1310px) 47vw, 588px" />
        </div>
        <div>
          <div aria-live="polite" aria-atomic="true">
            <div key={index} className={s.example}>{text}</div>
            <p>{category} · {index + 1} / {examples.length}</p>
          </div>
          <button onClick={() => move(-1)} aria-label="Previous example">←</button>{" "}
          <button onClick={() => move(1)} aria-label="Next example">→</button>
        </div>
      </div>
    </section>
  );
}
