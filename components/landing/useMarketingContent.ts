import { useEffect, useState } from 'react';
import {
  fetchPublicLegalDocument,
  fetchPublicPosts,
  fetchPublicPricing,
  type PublicOffer,
  type BlogPostSummary,
  type LegalDocumentRow,
  type PublicFeatureDefinition,
  type PublicPlan,
} from '../../services/marketingContent';

/**
 * Hooks that let a marketing page prefer published content and fall back to
 * whatever it already ships with.
 *
 * The fallback is the whole design. Every content table starts empty, so on
 * the day this deploys the public site must be byte-for-byte what it was
 * before. These hooks return `null` (meaning "use your built-in content")
 * until an admin actually publishes something, and they never throw — the
 * service layer already resolves failures to an empty result, because a
 * marketing page going blank over a failed API call would be a worse outcome
 * than slightly stale copy.
 *
 * `loading` is exposed for pages that want to avoid a flash of built-in
 * content before published content arrives. Pages where that flash does not
 * matter can ignore it.
 */

/** Published blog posts, or null to keep the built-in articles. */
export function usePublishedPosts(category?: string): {
  posts: BlogPostSummary[] | null;
  categories: string[];
  loading: boolean;
} {
  const [posts, setPosts] = useState<BlogPostSummary[] | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    fetchPublicPosts(category)
      .then((data) => {
        if (cancelled) return;
        // An empty list is not "no posts" — it is "nothing published yet",
        // which means keep the built-in ones.
        setPosts(data.posts.length > 0 ? data.posts : null);
        setCategories(data.categories);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [category]);

  return { posts, categories, loading };
}

/** The legal document currently in force, or null to keep the built-in page. */
export function usePublishedLegalDocument(slug: string): {
  document: LegalDocumentRow | null;
  loading: boolean;
} {
  const [document, setDocument] = useState<LegalDocumentRow | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    fetchPublicLegalDocument(slug)
      .then((data) => {
        if (!cancelled) setDocument(data.document);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  return { document, loading };
}

/**
 * Public pricing tiers from the plan catalogue, or null to keep the built-in
 * ones.
 *
 * This is what finally makes the pricing page and the console agree. Before
 * the plan catalogue there were three separate lists — the landing page sold
 * three tiers, the console assumed four with prices nothing charged, and the
 * API returned a free-form string.
 */
export function usePublishedPricing(): {
  plans: PublicPlan[] | null;
  catalog: PublicFeatureDefinition[] | null;
  /** Auto-applied campaigns a visitor would get by signing up today. */
  offers: PublicOffer[];
  loading: boolean;
} {
  const [plans, setPlans] = useState<PublicPlan[] | null>(null);
  const [catalog, setCatalog] = useState<PublicFeatureDefinition[] | null>(null);
  const [offers, setOffers] = useState<PublicOffer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    fetchPublicPricing()
      .then((data) => {
        if (cancelled) return;
        setPlans(data.plans.length > 0 ? data.plans : null);
        setCatalog(data.catalog && data.catalog.length > 0 ? data.catalog : null);
        setOffers(data.offers ?? []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { plans, catalog, offers, loading };
}
