// Cerbère "Coffres" testIDs — create, list, open, batch.
export const BOXES = {
  tab: "tab-cerbere",
  openCreate: "open-create-modal",
  createModal: "create-box-modal",
  amountInput: "amount-input",
  labelInput: "label-input",
  duration: (days: number) => `duration-${days}`,
  // Date précise (calendrier) dans la création — bascule + champ date.
  dateMode: "date-mode-toggle",
  dateInput: "date-input",
  targetInput: "target-input",
  seal: "seal-button",
  card: (id: number) => `box-${id}`,
  // Objectif (tirelire qui grossit) — carte regroupée + ses actions.
  objectifCard: (key: string) => `objectif-${key}`,
  objectifAdd: "objectif-add",
  objectifOpen: "objectif-open",
  unlockContinue: "unlock-continue",
  withdrawAll: "withdraw-all",
} as const;
