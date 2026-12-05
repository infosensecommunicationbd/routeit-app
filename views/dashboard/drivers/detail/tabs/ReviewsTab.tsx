import React from 'react';
import { useNavigate } from 'react-router-dom';
import { normalizeOrderNumber } from '../../../../../services/orders';
import RatingsPanel, { type RatingsPanelItem } from '../../../../../components/common/RatingsPanel';
import type { DriverReviewsResponse } from '../../../../../services/drivers';

interface ReviewsTabProps {
  data: DriverReviewsResponse | null;
  isLoading: boolean;
  driverName: string;
}

/**
 * Reviews customers have left FOR this driver's deliveries. Presentation is the
 * shared {@link RatingsPanel} (identical to the customer detail Ratings tab);
 * this tab keeps its own data fetching + empty copy and maps each review — the
 * row navigates to the underlying order.
 */
const ReviewsTab: React.FC<ReviewsTabProps> = ({ data, isLoading, driverName }) => {
  const navigate = useNavigate();

  if (isLoading) return <p className="text-[12px] text-gray-400 italic">Loading reviews…</p>;

  const summary = data?.summary;
  const reviews = data?.reviews ?? [];

  const items: RatingsPanelItem[] = reviews.map((r) => ({
    key: `review-${r.id}`,
    rating: r.rating,
    comment: r.comment,
    tags: r.tags,
    createdAt: r.created_at,
    orderNumber: r.order_number ? normalizeOrderNumber(r.order_number) : null,
    personLabel: r.customer_name || 'Customer',
    onOpen: () => navigate(`/dashboard/orders/${r.order_id}`),
  }));

  return (
    <RatingsPanel
      average={summary?.average ?? 0}
      total={summary?.total ?? 0}
      distribution={summary?.distribution ?? {}}
      items={items}
      emptyTitle="No reviews yet"
      emptySubtitle={`Reviews customers leave for ${driverName}'s deliveries show up here.`}
    />
  );
};

export default ReviewsTab;
