export type RiskLevel = "green" | "amber" | "red";
export type VitalsType = "bp" | "sugar";
export type VitalsSource = "vision" | "manual";
export type CheckinSeverity = "low" | "moderate" | "high";
export type AgentName =
  | "VoiceAgent"
  | "VisionAgent"
  | "TriageAgent"
  | "EscalationAgent";

export interface MedicationItem {
  id: string;
  name: string;
  dosage: string;
  slot: "subah" | "dopahar" | "raat";
  time_label: string;
  purpose: string;
}

export interface Caregiver {
  id: string;
  auth_user_id: string | null;
  full_name: string;
  email: string;
  phone: string;
  preferred_lang: "en" | "ur" | "roman";
  created_at?: string;
}

export interface Patient {
  id: string;
  caregiver_id?: string | null;
  name: string;
  age: number;
  conditions: string[];
  medications_json: MedicationItem[];
  caregiver_name: string;
  caregiver_phone: string;
  pairing_code?: string | null;
  preferred_lang?: "en" | "ur" | "roman";
  voice_persona?: "Kore" | "Charon";
  target_systolic?: number;
  target_diastolic?: number;
  target_sugar_max?: number;
  allergies?: string[];
  doctor_name?: string | null;
  doctor_phone?: string | null;
  created_at?: string;
}

export interface MedicationLog {
  id: string;
  patient_id: string;
  med_id: string;
  med_name: string;
  slot: "subah" | "dopahar" | "raat";
  dose_date: string;
  taken: boolean;
  taken_at: string;
}

export interface SubscriptionRecord {
  id: string;
  caregiver_id: string;
  plan_code: "free" | "family" | "clinic";
  plan_name: string;
  price_pkr: number;
  billing_cycle: "monthly" | "annual";
  status: "trial" | "active" | "cancelled";
  started_at: string;
  renews_at: string;
}

export interface PaymentRecord {
  id: string;
  caregiver_id: string;
  subscription_id: string | null;
  amount_pkr: number;
  payment_method: "jazzcash" | "easypaisa" | "card" | "trial";
  account_masked: string;
  invoice_number: string;
  status: "paid" | "pending" | "failed";
  paid_at: string;
}

export interface VitalsLog {
  id: string;
  patient_id: string;
  type: VitalsType;
  systolic: number | null;
  diastolic: number | null;
  sugar_mg_dl: number | null;
  source: VitalsSource;
  image_url: string | null;
  created_at: string;
}

export interface CheckinLog {
  id: string;
  patient_id: string;
  transcript_urdu: string;
  transcript_roman?: string | null;
  transcript_en?: string | null;
  meds_taken: boolean;
  symptoms: string[];
  severity: CheckinSeverity;
  agent_reply_urdu: string;
  agent_reply_roman?: string | null;
  agent_reply_en?: string | null;
  created_at: string;
}

export interface AgentEvent {
  id: string;
  patient_id: string;
  agent_name: AgentName | string;
  action_summary: string;
  reasoning_json: Record<string, unknown>;
  created_at: string;
}

export interface AlertRecord {
  id: string;
  patient_id: string;
  risk_level: RiskLevel;
  reason: string;
  doctor_brief_md: string | null;
  is_resolved: boolean;
  is_emergency?: boolean;
  share_token?: string | null;
  created_at: string;
}
