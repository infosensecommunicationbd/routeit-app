/** Shape carried by the new-assignment toast - populated from a real
 *  DriverOrder once polling detects an unseen order. */
export interface AssignmentToastShape {
  orderId: number;
  jobId: string;
  customer: string;
  dropoff: string;
  amount: string;
}

export const SIDEBAR_COLLAPSED_KEY = 'routeit_driver_sidebar_collapsed';
