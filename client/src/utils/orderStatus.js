// Shared order status labels & CSS badge classes (used by US-21 and later order screens).
export const ORDER_STATUS_OPTIONS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "accepted", label: "Accepted" },
  { value: "out_for_delivery", label: "Out for Delivery" },
  { value: "delivered", label: "Delivered" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
];

export function getOrderStatusLabel(status) {
  const match = ORDER_STATUS_OPTIONS.find((opt) => opt.value === status);
  return match ? match.label : status;
}

export function getOrderStatusClass(status) {
  switch (status) {
    case "pending":
      return "order-status-pending";
    case "accepted":
      return "order-status-accepted";
    case "out_for_delivery":
      return "order-status-out";
    case "delivered":
      return "order-status-delivered";
    case "rejected":
      return "order-status-rejected";
    case "cancelled":
      return "order-status-cancelled";
    default:
      return "";
  }
}
