/** Menu order; two items at the same place: the oldest first. */
export const byPosition = (a, b) => a.position - b.position || new Date(a.createdAt) - new Date(b.createdAt);
