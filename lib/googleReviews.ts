/**
 * Google Business reviews via the Places API (New). Server-side only.
 * --------------------------------------------------------------------------
 * Set GOOGLE_PLACES_API_KEY and GOOGLE_PLACE_ID (see .env.example). If either
 * is missing, or Google can't be reached, this returns null and the site just
 * shows the Airtasker reviews. The API returns the overall rating, the total
 * review count and at most 5 reviews; the result is cached for a few hours so
 * the page stays static and the API is only hit a handful of times a day.
 */

import type { Testimonial } from "@/data/site";

export type GoogleReviews = {
  rating: number;
  count: number;
  url: string;
  reviews: Testimonial[];
};

export type ReviewSummary = {
  total: number;
  /** Safe to say "five-star": Google's overall rating is still 5.0. */
  allFiveStar: boolean;
  googleCount: number;
  googleUrl: string;
};

const REVALIDATE_SECONDS = 6 * 60 * 60;

type PlacesReview = {
  rating?: number;
  text?: { text?: string };
  originalText?: { text?: string };
  relativePublishTimeDescription?: string;
  authorAttribution?: { displayName?: string };
};

export async function getGoogleReviews(): Promise<GoogleReviews | null> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  const placeId = process.env.GOOGLE_PLACE_ID;
  if (!key || !placeId) return null;

  try {
    const res = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(
        placeId
      )}?languageCode=en`,
      {
        headers: {
          "X-Goog-Api-Key": key,
          "X-Goog-FieldMask": "rating,userRatingCount,googleMapsUri,reviews",
        },
        next: { revalidate: REVALIDATE_SECONDS },
      }
    );
    if (!res.ok) {
      console.error("[reviews] Places API failed:", res.status);
      return null;
    }
    const json = (await res.json()) as {
      rating?: number;
      userRatingCount?: number;
      googleMapsUri?: string;
      reviews?: PlacesReview[];
    };
    if (!json.userRatingCount) return null;

    // Only five-star reviews with written text are displayed. The overall
    // rating and count above still reflect every review on Google.
    const reviews: Testimonial[] = (json.reviews ?? [])
      .filter((r) => r.rating === 5 && (r.text?.text || r.originalText?.text))
      .map((r) => ({
        quote: (r.text?.text || r.originalText?.text || "").trim(),
        name: r.authorAttribution?.displayName || "Google reviewer",
        service: "Google review",
        timeAgo: r.relativePublishTimeDescription || "",
        rating: 5,
        source: "Google" as const,
      }));

    return {
      rating: json.rating ?? 0,
      count: json.userRatingCount,
      url: json.googleMapsUri || "",
      reviews,
    };
  } catch (err) {
    console.error("[reviews] Places API error:", err);
    return null;
  }
}

export function summarise(
  airtaskerCount: number,
  google: GoogleReviews | null
): ReviewSummary {
  return {
    total: airtaskerCount + (google?.count ?? 0),
    allFiveStar: !google || google.rating === 5,
    googleCount: google?.count ?? 0,
    googleUrl: google?.url ?? "",
  };
}
