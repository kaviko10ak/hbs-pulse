// Deterministic, offline denial analysis used when no Gemini API key is configured
// or the /api route is unreachable (e.g. a static Netlify/Vercel deploy).
// Shared by server.ts and the client so the demo never crashes for visitors.

export interface MockClaimInput {
  id: string;
  providerNpi: string;
  payer: string;
  cptCodes: string[];
  icd10Codes: string[];
  encounterSummary?: string;
}

export interface MockAnalysis {
  riskHeadline: string;
  denialProbability: number;
  explanation: string;
  suggestedCptCodes: string[];
  suggestedIcd10Codes: string[];
  fixSummary: string;
  payerPolicyRef: string;
  correctiveActions: string[];
  appealDraft: string;
}

interface Rule {
  match: RegExp;
  headline: string;
  probability: number;
  explanation: string;
  fix: string;
  policy: string;
  actions: [string, string];
  addModifier?: string;
}

const RULES: Rule[] = [
  {
    match: /CO-?16|M\d{2,3}|N\d{2,3}|missing|lacks/i,
    headline: "CO-16: Claim lacks information or has a submission/billing error",
    probability: 82,
    explanation:
      "The payer rejected the claim for missing or invalid data elements. Correcting the flagged loop/segment in the 837P and resubmitting typically clears this edit.",
    fix: "Populate missing 837P data elements and resubmit as a corrected claim",
    policy: "CARC CO-16 with RARC remark (X12 835); payer companion guide",
    actions: [
      "Review the RARC remark on the 835, then populate the missing field (e.g. referring NPI in Loop 2310A or NDC in Loop 2410) and validate against the payer companion guide.",
      "Resubmit through the clearinghouse as a corrected claim (frequency code 7) referencing the original claim control number.",
    ],
  },
  {
    match: /CO-?97|bundl|NCCI|inclusive/i,
    headline: "CO-97: Service bundled into another procedure (NCCI edit)",
    probability: 76,
    explanation:
      "An NCCI procedure-to-procedure edit bundles this service into the primary procedure. A distinct-service modifier is supported only when documentation shows a separate session, site, or encounter.",
    fix: "Append modifier 59/XS to the secondary procedure when documentation supports it",
    policy: "CMS NCCI PTP edits; CARC CO-97",
    actions: [
      "Confirm the secondary service was distinct (separate site, session or incision) and append modifier XS (or 59) to that CPT line.",
      "Add a provider addendum in the EHR documenting the distinct anatomic site/session before resubmitting the corrected claim.",
    ],
    addModifier: "XS",
  },
  {
    match: /CO-?50|medical necessity|LCD|non-?covered/i,
    headline: "CO-50: Service not deemed medically necessary by the payer",
    probability: 71,
    explanation:
      "The submitted diagnosis codes do not satisfy the payer's coverage policy for this procedure. A more specific ICD-10-CM code supported by the record usually resolves the edit.",
    fix: "Refine ICD-10-CM specificity to match the LCD covered-diagnosis list",
    policy: "CARC CO-50; applicable LCD/NCD covered ICD-10 list",
    actions: [
      "Cross-check the primary ICD-10-CM against the LCD covered list and update it to the highest-specificity code supported by the encounter note.",
      "Attach the clinical note and prior conservative-treatment history to a reconsideration request via the payer portal.",
    ],
  },
  {
    match: /CO-?18|duplicate/i,
    headline: "CO-18: Exact duplicate claim or service",
    probability: 64,
    explanation:
      "The payer matched this claim to one already on file. Verify whether the original adjudicated; if the service was repeated, append modifier 76/77 with supporting documentation.",
    fix: "Verify original adjudication; append 76/77 only if service was repeated",
    policy: "CARC CO-18",
    actions: [
      "Check claim status on the original submission; if paid, void this claim instead of resubmitting.",
      "If the service was genuinely repeated, append modifier 76 (same provider) or 77 (different provider) and document times in the EHR.",
    ],
    addModifier: "76",
  },
  {
    match: /PR-?204|not covered under|benefit plan/i,
    headline: "PR-204: Service not covered under the patient's current benefit plan",
    probability: 68,
    explanation:
      "The patient's plan excludes this service, shifting liability to the patient. Confirm eligibility and whether a signed ABN/waiver is on file before billing the patient.",
    fix: "Verify eligibility and ABN on file; transfer balance to patient responsibility",
    policy: "CARC PR-204; patient benefit plan summary",
    actions: [
      "Run a 270/271 eligibility check to confirm the exclusion and whether a secondary payer applies.",
      "If a signed ABN/waiver exists, append modifier GA and move the balance to patient responsibility; otherwise appeal with plan documentation.",
    ],
    addModifier: "GA",
  },
];

const DEFAULT_RULE: Rule = {
  match: /.*/,
  headline: "Comprehensive NCCI, modifier and medical-necessity audit",
  probability: 38,
  explanation:
    "No specific rejection code was provided. The claim was screened against common NCCI bundling, modifier and diagnosis-specificity edits.",
  fix: "Validate modifiers and diagnosis pointers before clearinghouse submission",
  policy: "CMS NCCI edits; payer medical policy",
  actions: [
    "Confirm each CPT line has the correct diagnosis pointer and any required modifiers (25, 59/X{EPSU}, RT/LT).",
    "Run a clearinghouse pre-submission scrub and resolve any front-end edits before releasing the 837P.",
  ],
};

export function buildMockAnalysis(claim: MockClaimInput, notes: string): MockAnalysis {
  const input = (notes || "").trim();
  const rule = (input && RULES.find((r) => r.match.test(input))) || DEFAULT_RULE;
  const code = input ? input.split(/\s+/)[0].toUpperCase() : "audit findings";

  // Modifier goes on the last (secondary) line. XS only makes sense with 2+ lines.
  const last = claim.cptCodes.length - 1;
  const canModify =
    !!rule.addModifier && (rule.addModifier !== "XS" || claim.cptCodes.length > 1);
  const suggestedCptCodes = claim.cptCodes.map((cpt, i) =>
    canModify && i === last && !cpt.includes("-") ? `${cpt}-${rule.addModifier}` : cpt
  );

  return {
    riskHeadline: rule.headline,
    denialProbability: rule.probability,
    explanation: rule.explanation,
    suggestedCptCodes,
    suggestedIcd10Codes: [...claim.icd10Codes],
    fixSummary: rule.fix,
    payerPolicyRef: rule.policy,
    correctiveActions: [...rule.actions],
    appealDraft:
      `Re: Reconsideration request for Claim ${claim.id}, rendering provider NPI ${claim.providerNpi}. ` +
      `We respectfully request ${claim.payer} reconsider the ${code} determination on CPT ${suggestedCptCodes.join(", ")} ` +
      `with ICD-10-CM ${claim.icd10Codes.join(", ")}. ` +
      `The enclosed encounter documentation establishes the clinical medical necessity of the services rendered, and the claim has been corrected as noted. ` +
      `Please reprocess for payment under the applicable policy.`,
  };
}
