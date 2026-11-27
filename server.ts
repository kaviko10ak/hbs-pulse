import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import { buildMockAnalysis } from "./src/lib/mockAnalysis";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey === "your_api_key_here") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

interface AnalyzeClaimRequest {
  claim: {
    id: string;
    ehrSource: string;
    clinic: string;
    providerName: string;
    providerNpi: string;
    specialty: string;
    patientName: string;
    payer: string;
    payerPlan: string;
    cptCodes: string[];
    icd10Codes: string[];
    amount: number;
    status: string;
    encounterSummary: string;
    payerRuleNote: string;
  };
  customNotes: string;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.post("/api/claims/analyze", async (req, res) => {
    try {
      const body = req.body as AnalyzeClaimRequest;
      if (!body || !body.claim) {
        return res.status(400).json({ error: "Missing claim payload for analysis." });
      }

      const { claim, customNotes } = body;

      const ai = getGeminiClient();
      if (!ai) {
        // No API key configured: serve a deterministic demo analysis instead of failing.
        return res.json({
          analysis: buildMockAnalysis(claim, customNotes || ""),
          analyzedAt: new Date().toISOString(),
          mock: true,
        });
      }

      const sanitizedNotes = (customNotes || "").trim().slice(0, 2000);

      const prompt = [
        "You are a senior Certified Professional Coder (CPC) and US Healthcare Revenue Cycle Management (RCM) denial-remediation specialist supporting a multi-EHR billing command center.",
        "Analyze the following US medical claim along with the user's raw payer rejection code or custom denial note (for example, CARC/RARC codes like CO-16, CO-97, CO-50, CO-18, PR-204).",
        "",
        `Claim ID: ${claim.id}`,
        `EHR Source: ${claim.ehrSource}`,
        `Clinic / Specialty: ${claim.clinic} (${claim.specialty})`,
        `Provider: ${claim.providerName} (NPI: ${claim.providerNpi})`,
        `Patient: ${claim.patientName}`,
        `Payer & Plan: ${claim.payer} — ${claim.payerPlan}`,
        `Submitted CPT Codes: ${claim.cptCodes.join(", ")}`,
        `Submitted ICD-10 Codes: ${claim.icd10Codes.join(", ")}`,
        `Billed Amount: $${claim.amount.toFixed(2)}`,
        `Current Status: ${claim.status}`,
        `Clinical Encounter Summary: ${claim.encounterSummary}`,
        `Baseline Payer Rule Context: ${claim.payerRuleNote}`,
        `Custom Denial / Raw Payer Rejection Code Input: ${
          sanitizedNotes || "Perform a comprehensive NCCI, modifier, and medical necessity audit."
        }`,
        "",
        "Requirements:",
        "1. Interpret the exact CARC/RARC denial code or note provided (e.g., CO-16 = Claim/service lacks information or has submission/billing error; CO-97 = Payment adjusted because benefit for this service is included in another service/procedure).",
        "2. Return EXACTLY 2 structured, concrete corrective action bullets in correctiveActions (Bullet 1: exact coding/modifier/EDI field correction; Bullet 2: exact EHR documentation or clearinghouse resubmission step).",
        "3. Draft a concise, professional payer reconsideration / appeal letter paragraph in appealDraft referencing the Claim ID, Provider NPI, Payer, exact rejection code, CPT/ICD-10 codes, and clinical medical necessity.",
        "4. Return updated suggestedCptCodes and suggestedIcd10Codes ready for EDI 837P clearinghouse sync.",
      ].join("\n");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction:
            "You are an expert US medical coding and payer compliance auditor (CPC/CPMA). Respond strictly in the requested JSON schema with accurate CPT, HCPCS, ICD-10-CM, CARC/RARC, CMS NCCI, and commercial payer appeal guidance.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              riskHeadline: {
                type: Type.STRING,
                description:
                  "Concise 1-sentence headline identifying the CARC/RARC denial code or coding mismatch.",
              },
              denialProbability: {
                type: Type.INTEGER,
                description: "Estimated payer denial probability percentage (0-99) without fix.",
              },
              explanation: {
                type: Type.STRING,
                description:
                  "Concise 1-2 sentence clinical/payer rationale explaining the rejection code or edit.",
              },
              suggestedCptCodes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Corrected CPT/HCPCS codes with required modifiers (e.g., 99214-25).",
              },
              suggestedIcd10Codes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Corrected or refined ICD-10-CM diagnosis codes.",
              },
              fixSummary: {
                type: Type.STRING,
                description: "Short action label describing the coding fix (under 90 chars).",
              },
              payerPolicyRef: {
                type: Type.STRING,
                description: "Relevant CARC/RARC, CMS NCCI, LCD, or commercial payer policy reference.",
              },
              correctiveActions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  "Exactly 2 concrete, actionable corrective action bullets for the RCM specialist.",
              },
              appealDraft: {
                type: Type.STRING,
                description:
                  "Ready-to-submit concise payer appeal / reconsideration letter draft (3-5 sentences) citing Claim ID, NPI, rejection code, CPT/ICD-10, and clinical justification.",
              },
            },
            required: [
              "riskHeadline",
              "denialProbability",
              "explanation",
              "suggestedCptCodes",
              "suggestedIcd10Codes",
              "fixSummary",
              "payerPolicyRef",
              "correctiveActions",
              "appealDraft",
            ],
          },
        },
      });

      const rawText = (response.text ?? "").trim();
      if (!rawText) {
        return res.status(502).json({
          error: "The coding analysis engine returned an empty response. Please try again.",
        });
      }

      const parsed = JSON.parse(rawText);
      return res.json({
        analysis: parsed,
        analyzedAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      console.error("Claim analysis service error:", err);
      return res.status(500).json({
        error: "Unable to complete denial analysis right now. Please try again in a moment.",
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`HBS Pulse RCM Command Center running at http://localhost:${PORT}`);
  });
}

createServer();
