interface PreVisitResult {
  summary: string;
  urgencyLevel: string | null;
  chiefComplaint: string | null;
  suggestedQuestions: string[];
}

interface PostVisitResult {
  summary: string;
  medicationSchedule: string | null;
  followUpSteps: string | null;
}

function fallbackPreVisit(): PreVisitResult {
  return {
    summary: "Summary temporarily unavailable",
    urgencyLevel: null,
    chiefComplaint: null,
    suggestedQuestions: [],
  };
}

function fallbackPostVisit(): PostVisitResult {
  return {
    summary: "Summary temporarily unavailable",
    medicationSchedule: null,
    followUpSteps: null,
  };
}

export async function generatePreVisitSummary(symptoms: string): Promise<PreVisitResult> {
  try {
    const baseUrl = process.env.REPLIT_AI_OPENAI_BASE_URL ?? "https://api.openai.com/v1";
    const apiKey = process.env.OPENAI_API_KEY ?? "replit";

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content:
              'You are a medical AI assistant. Analyze symptoms and return ONLY a JSON object with: urgencyLevel (one of "Low", "Medium", or "High"), chiefComplaint (string), suggestedQuestions (array of exactly 3 question strings the doctor should ask).',
          },
          {
            role: "user",
            content: `Analyse these symptoms and return urgency level (Low / Medium / High), chief complaint, and three suggested questions for the doctor. Symptoms: ${symptoms}`,
          },
        ],
        response_format: { type: "json_object" },
        max_tokens: 400,
      }),
    });

    if (!response.ok) return fallbackPreVisit();

    const data = (await response.json()) as {
      choices: Array<{ message: { content: string } }>;
    };
    const raw = JSON.parse(data.choices[0].message.content) as {
      urgencyLevel?: string;
      chiefComplaint?: string;
      suggestedQuestions?: string[];
    };

    return {
      summary: `Urgency: ${raw.urgencyLevel ?? "Unknown"}. Chief complaint: ${raw.chiefComplaint ?? symptoms}.`,
      urgencyLevel: raw.urgencyLevel ?? null,
      chiefComplaint: raw.chiefComplaint ?? null,
      suggestedQuestions: Array.isArray(raw.suggestedQuestions) ? raw.suggestedQuestions : [],
    };
  } catch {
    return fallbackPreVisit();
  }
}

export async function generatePostVisitSummary(clinicalNotes: string): Promise<PostVisitResult> {
  try {
    const baseUrl = process.env.REPLIT_AI_OPENAI_BASE_URL ?? "https://api.openai.com/v1";
    const apiKey = process.env.OPENAI_API_KEY ?? "replit";

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content:
              "You are a medical AI assistant. Convert clinical notes into a patient-friendly summary. Return ONLY a JSON object with: summary (patient-friendly explanation string), medicationSchedule (string with medication instructions or null), followUpSteps (string with next steps or null).",
          },
          {
            role: "user",
            content: `Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps: ${clinicalNotes}`,
          },
        ],
        response_format: { type: "json_object" },
        max_tokens: 500,
      }),
    });

    if (!response.ok) return fallbackPostVisit();

    const data = (await response.json()) as {
      choices: Array<{ message: { content: string } }>;
    };
    const raw = JSON.parse(data.choices[0].message.content) as {
      summary?: string;
      medicationSchedule?: string;
      followUpSteps?: string;
    };

    return {
      summary: raw.summary ?? "Summary temporarily unavailable",
      medicationSchedule: raw.medicationSchedule ?? null,
      followUpSteps: raw.followUpSteps ?? null,
    };
  } catch {
    return fallbackPostVisit();
  }
}
