import type { Metadata } from "next";
import { ExternalLink, MapPin, Phone, Mail, Clock } from "lucide-react";
import { db } from "@/lib/db";
import { parseJson } from "@/lib/json";
import { Container, PageHeader, StatusBadge, formatDate } from "@/components/ui";

import { illustratedPlaces, photoLicenseUrls, placePhotos } from "./photos";

export const metadata: Metadata = { title: "Useful places in Klagenfurt & Carinthia" };

const CAT_LABEL: Record<string, string> = {
  UNIVERSITY: "University",
  MUNICIPAL: "Municipal offices",
  IMMIGRATION: "Immigration authorities",
  HEALTH_INSURANCE: "Health insurance",
  EMPLOYMENT: "Employment services",
  HEALTHCARE: "Healthcare",
  STUDENT_ORG: "Student organisations",
  SUPPORT: "Support organisations",
  TAX: "Tax office",
};

export default async function PlacesPage() {
  const places = await db.place.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] });
  const cats = [...new Set(places.map((p) => p.category))];
  return (
    <>
      <PageHeader
        tone="places"
        eyebrow="Useful places"
        title="Offices and services in Klagenfurt & Carinthia"
        lead="Contact details and opening hours are only shown when we found them on an official page — otherwise follow the website link."
      />
      <Container className="space-y-10 py-10">
        {cats.map((c) => (
          <section key={c} aria-labelledby={`pl-${c}`}>
            <h2 id={`pl-${c}`} className="text-2xl font-semibold">{CAT_LABEL[c] ?? c}</h2>
            <ul className="mt-4 grid gap-4 md:grid-cols-2">
              {places
                .filter((p) => p.category === c)
                .map((p) => {
                  const services = parseJson<string[]>(p.services, []);
                  const photo = placePhotos[p.slug];
                  const illustrated = illustratedPlaces.has(p.slug);
                  const image = photo?.file ?? (illustrated ? `illustration-${p.slug}.webp` : null);
                  return (
                    <li
                      key={p.slug}
                      id={p.slug}
                      className="scroll-mt-24 rounded-2xl border border-line bg-surface p-5"
                      style={image ? {
                        backgroundImage: `linear-gradient(90deg, var(--surface) 12%, color-mix(in srgb, var(--surface) 96%, transparent) 48%, color-mix(in srgb, var(--surface) 84%, transparent)), url("/places/${image}")`,
                        backgroundPosition: "center right",
                        backgroundSize: "cover",
                      } : undefined}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h3 className="font-sans text-base font-semibold">{p.name}</h3>
                        <StatusBadge status={p.verificationStatus} />
                      </div>
                      <dl className="mt-3 space-y-1.5 text-sm">
                        {p.address && <div className="flex gap-2"><MapPin size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden /><dd>{p.address}</dd></div>}
                        {p.phone && <div className="flex gap-2"><Phone size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden /><dd><a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} className="hover:underline">{p.phone}</a></dd></div>}
                        {p.email && <div className="flex gap-2"><Mail size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden /><dd className="break-all"><a href={`mailto:${p.email}`} className="hover:underline">{p.email}</a></dd></div>}
                        {p.openingHours && <div className="flex gap-2"><Clock size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden /><dd>{p.openingHours}</dd></div>}
                      </dl>
                      {services.length > 0 && (
                        <ul className="mt-3 flex flex-wrap gap-1.5">
                          {services.map((s) => <li key={s} className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs">{s}</li>)}
                        </ul>
                      )}
                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                        {p.website && (
                          <a href={p.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-legal hover:underline">
                            Website <ExternalLink size={12} aria-hidden />
                          </a>
                        )}
                        {p.sourceUrl && (
                          <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">Source</a>
                        )}
                        <span>Checked {formatDate(p.lastVerifiedAt)}</span>
                        {illustrated && <span>AI-generated illustration</span>}
                        {photo && (
                          <span>
                            {photo.subject ?? "Photo"}: <a href={`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(photo.source.replaceAll(" ", "_"))}`} target="_blank" rel="noopener noreferrer" className="hover:underline">{photo.author}</a>
                            {" · "}
                            <a href={photoLicenseUrls[photo.license]} target="_blank" rel="noopener noreferrer" className="hover:underline">{photo.license}</a>
                            {" · cropped"}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </Container>
    </>
  );
}
