import { DotGothic16 } from "next/font/google";

/** Dot-matrix face for the LCD, close to the fx-991ES PLUS pixel font. */
export const lcdFont = DotGothic16({ subsets: ["latin"], weight: "400", variable: "--f-lcd", display: "swap" });
