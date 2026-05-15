import { UTMParams } from './utm-tracker';

const SUBMIT_ENDPOINT = '/api/submit-form';
const APPS_SCRIPT_FALLBACK_URL = 'https://script.google.com/macros/s/AKfycbyxQUW8uO_zLxphyCAwK7m4ew4aExanEKYU1ytqk5Ekah5i845b5KMRb6gEgKW9byXK/exec';
const CAMPAIGN_ID = '2026-caslu-captura-v2';

export interface FormSubmissionData {
  name: string;
  email: string;
  phone: string;
  source: string;
}

type SubmitPayload = {
  nome: string;
  email: string;
  telefone: string;
  source: string;
  campaign: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term: string;
};

const buildPayload = (formData: FormSubmissionData, utms: UTMParams): SubmitPayload => ({
  nome: formData.name,
  email: formData.email,
  telefone: formData.phone,
  source: formData.source,
  campaign: CAMPAIGN_ID,
  utm_source: utms.utm_source || '',
  utm_medium: utms.utm_medium || '',
  utm_campaign: utms.utm_campaign || '',
  utm_content: utms.utm_content || '',
  utm_term: utms.utm_term || '',
});

const tryPrimary = async (payload: SubmitPayload): Promise<boolean> => {
  try {
    const response = await fetch(SUBMIT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) return false;
    try {
      const result = await response.json();
      return result.success === true;
    } catch {
      return true;
    }
  } catch {
    return false;
  }
};

// Fire-and-forget para o Apps Script V2 via JSON + no-cors.
// Com mode: 'no-cors', o browser força Content-Type para text/plain
// (o que o Apps Script V2 aceita sem preflight). Resposta fica opaque
// mas o lead é gravado normalmente na planilha.
const tryFallback = async (payload: SubmitPayload): Promise<boolean> => {
  try {
    await fetch(APPS_SCRIPT_FALLBACK_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        timestamp: new Date().toISOString(),
      }),
    });
    return true;
  } catch (error) {
    console.error('[fallback] Erro ao enviar para Apps Script:', error);
    return false;
  }
};

export const submitToGoogleAppsScript = async (
  formData: FormSubmissionData,
  utms: UTMParams = {}
): Promise<boolean> => {
  const payload = buildPayload(formData, utms);

  const primaryOk = await tryPrimary(payload);
  if (primaryOk) return true;

  console.warn('[submit] Primary failed, trying fallback to Apps Script directly');
  return tryFallback(payload);
};

export const getCampaignId = (): string => CAMPAIGN_ID;
