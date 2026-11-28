/** The main site sections and their colour ("tone", see .tone-* in globals.css). */
export type Tone = "arrival" | "documents" | "benefits" | "ukraine" | "places";

export const SECTIONS: { href: string; label: string; tone: Tone }[] = [
  { href: "/guides", label: "After Arrival", tone: "arrival" },
  { href: "/documents", label: "Documents", tone: "documents" },
  { href: "/benefits", label: "Benefits", tone: "benefits" },
  { href: "/ukraine", label: "For Ukrainians", tone: "ukraine" },
  { href: "/places", label: "Useful Places", tone: "places" },
];
