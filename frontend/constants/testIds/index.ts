// constants/testIds/ — central registry of testID values used by the
// end-to-end testing agent (qabot) to locate and interact with UI elements.
// UI without testIDs cannot be automatically verified.
//
// Structure: each feature lives in its own file (wallet.ts, boxes.ts, …) and
// is re-exported here, so consumers do a single import:
//   import { WALLET, BOXES, STREAMS } from "@/constants/testIds";
//   <Pressable testID={WALLET.connectInjected} … />
//   <Pressable testID={BOXES.card(deposit.id)} … />
//
// Convention: values are kebab-case `<feature>-<element>`. Parameterised IDs
// (per-item) are exposed as functions returning the same kebab-case shape.

export * from "./wallet";
export * from "./boxes";
export * from "./streams";
