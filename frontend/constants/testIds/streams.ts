// Chronos "Flux" testIDs — create, list, claim.
export const STREAMS = {
  tab: "tab-chronos",
  openCreate: "open-create-stream",
  createModal: "create-stream-modal",
  amountInput: "stream-amount-input",
  create: "create-stream-button",
  claim: (id: number) => `claim-${id}`,
} as const;
