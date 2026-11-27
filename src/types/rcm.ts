export type EhrSource = "Epic" | "athenahealth" | "Kareo" | "AdvancedMD";

export type ClaimStatus =
  | "Pre-Submission Flag"
  | "Payer Denial"
  | "Prior Auth Pending"
  | "Ready for Clearinghouse";

export type NavView = "triage" | "prior-auth" | "client-health";

export interface AiRiskInsight {
  riskHeadline: string;
  denialProbability: number;
  explanation: string;
  suggestedCptCodes: string[];
  suggestedIcd10Codes: string[];
  fixSummary: string;
  payerPolicyRef: string;
  appealSteps: string[];
  correctiveActions?: string[];
  appealDraft?: string;
  denialCodeInput?: string;
  source: "predictive-engine" | "gemini-ai";
  analyzedAt?: string;
}

export interface ClaimRecord {
  id: string;
  ehrSource: EhrSource;
  clinic: string;
  providerName: string;
  providerNpi: string;
  specialty: "Cardiology" | "Internal Medicine" | "Orthopedics" | "DME";
  patientName: string;
  patientDob: string;
  dateOfService: string;
  payer: "UnitedHealthcare" | "Medicare Part B" | "Aetna" | "BlueCross BlueShield" | "Cigna";
  payerPlan: string;
  cptCodes: string[];
  icd10Codes: string[];
  amount: number;
  slaSecondsRemaining: number;
  status: ClaimStatus;
  encounterSummary: string;
  payerRuleNote: string;
  aiInsight: AiRiskInsight;
  isFixed?: boolean;
  isNewIncoming?: boolean;
  syncedAt?: string;
}

export type PriorAuthStage =
  | "Clinical Review"
  | "Payer Submission"
  | "Peer-to-Peer Ready"
  | "Approved";

export type ComplianceProgram = "WISER" | "NSA GFE";

export interface PriorAuthCard {
  id: string;
  program: ComplianceProgram;
  patientName: string;
  clinic: string;
  ehrSource: EhrSource;
  payer: string;
  procedureName: string;
  cptCode: string;
  estimatedValue: number;
  stage: PriorAuthStage;
  turnaroundHoursLeft: number;
  turnaroundLabel: string;
  isUrgent: boolean;
  assignedSpecialist: string;
  clinicalNote: string;
}

export interface ClinicAccount {
  id: string;
  name: string;
  location: string;
  specialty: string;
  ehrSource: EhrSource;
  monthlyClaimsVolume: number;
  slaCompliancePct: number;
  cleanClaimPct: number;
  ar0to30: number;
  ar31to60: number;
  ar61to90: number;
  ar90Plus: number;
  accountLead: string;
}

export interface ToastItem {
  id: string;
  title: string;
  subtitle?: string;
  variant: "success" | "info" | "warning" | "error";
}
