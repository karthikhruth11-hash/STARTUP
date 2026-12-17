/**
 * ============================================================================
 * KAVRON • REAL-TIME CELLULAR TELEPHONY & SIM-CARD OUTBOUND CALLING GATEWAY
 * ============================================================================
 * 
 * Directly initiates physical cellular phone calls to customer SIM cards (GSM/PSTN)
 * upon first successful website registration, and routes incoming calls on the
 * dedicated business support telephone number (+91 91771 64536 / Toll-Free).
 * 
 * Supported Telephony Backends:
 * 1. Retell AI (https://retellai.com) - Sub-800ms human voice calling (Telugu, Hindi, English)
 * 2. Vapi.ai (https://vapi.ai) - Ultra-realistic conversational phone calling
 * 3. Bland AI (https://bland.ai) - Direct cellular phone agent calling
 * 4. Twilio Voice / Exotel API - Indian carrier PSTN trunking
 */

import { BUSINESS_CONFIG } from '../config/businessConfig';
import { saveVoiceCallLog } from './aiVoiceAgentService';

export const TELEPHONY_CONFIG_STORAGE_KEY = 'kavron_telephony_gateway_cfg_v1';

/**
 * Retrieve current Telephony Gateway configuration
 */
export function getTelephonyGatewayConfig() {
  try {
    const raw = localStorage.getItem(TELEPHONY_CONFIG_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      provider: parsed.provider || 'retell', // 'retell' | 'vapi' | 'bland' | 'twilio'
      retellApiKey: parsed.retellApiKey || import.meta.env.VITE_RETELL_API_KEY || '',
      retellAgentId: parsed.retellAgentId || import.meta.env.VITE_RETELL_AGENT_ID || '',
      vapiApiKey: parsed.vapiApiKey || import.meta.env.VITE_VAPI_API_KEY || '',
      vapiAssistantId: parsed.vapiAssistantId || import.meta.env.VITE_VAPI_ASSISTANT_ID || '',
      blandApiKey: parsed.blandApiKey || import.meta.env.VITE_BLAND_API_KEY || '',
      outboundCallerId: parsed.outboundCallerId || import.meta.env.VITE_TELEPHONY_CALLER_ID || BUSINESS_CONFIG.phone,
      twilioAccountSid: parsed.twilioAccountSid || import.meta.env.VITE_TWILIO_ACCOUNT_SID || '',
      twilioAuthToken: parsed.twilioAuthToken || import.meta.env.VITE_TWILIO_AUTH_TOKEN || '',
      webhookCallbackUrl: parsed.webhookCallbackUrl || import.meta.env.VITE_CALL_WEBHOOK_URL || ''
    };
  } catch (e) {
    return {
      provider: 'retell',
      retellApiKey: '',
      retellAgentId: '',
      vapiApiKey: '',
      vapiAssistantId: '',
      blandApiKey: '',
      outboundCallerId: BUSINESS_CONFIG.phone,
      twilioAccountSid: '',
      twilioAuthToken: '',
      webhookCallbackUrl: ''
    };
  }
}

/**
 * Save Telephony Gateway configuration
 */
export function saveTelephonyGatewayConfig(cfg) {
  try {
    localStorage.setItem(TELEPHONY_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * Initiate a REAL cellular phone call to the customer's physical mobile SIM card
 * 
 * @param {Object} params
 * @param {string} params.customerPhone - Customer's physical mobile phone number (+91...)
 * @param {string} params.customerName - Registered legal name
 * @param {string} params.customerId - Internal customer ID
 * @param {string} [params.preferredLanguage] - 'te' | 'hi' | 'en'
 */
export async function dispatchRealSimCardOutboundCall({
  customerPhone,
  customerName,
  customerId,
  preferredLanguage = 'te'
}) {
  if (!customerPhone) {
    return { success: false, error: 'No recipient mobile phone number provided.' };
  }

  const cfg = getTelephonyGatewayConfig();
  const cleanPhone = customerPhone.replace(/[^0-9+]/g, '');
  const callId = `real_call_${Date.now()}_${customerId || 'guest'}`;

  // Log initiation in database
  const pendingCallRecord = {
    id: callId,
    type: 'outbound_onboarding',
    destination: 'physical_sim_card',
    customerName,
    customerPhone: cleanPhone,
    customerId,
    initiatedAt: new Date().toISOString(),
    completedAt: null,
    durationSeconds: 0,
    language: preferredLanguage,
    status: 'calling_sim_card',
    provider: cfg.provider,
    transcript: [
      {
        sender: 'system',
        speakerName: 'PSTN Cellular Gateway',
        text: `[Outbound cellular call initiated to SIM card ${cleanPhone} via ${cfg.provider.toUpperCase()} telephony trunk]`,
        timestamp: new Date().toLocaleTimeString()
      }
    ]
  };

  saveVoiceCallLog(pendingCallRecord);

  // --------------------------------------------------------------------------
  // PRIMARY: Secure Server-Side Telephony Dispatcher (No CORS, Secure Gateway)
  // --------------------------------------------------------------------------
  try {
    const serverResp = await fetch('/api/telephony/dispatch-call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerPhone: cleanPhone,
        customerName,
        customerId,
        provider: cfg.provider,
        preferredLanguage,
        retellApiKey: cfg.retellApiKey,
        retellAgentId: cfg.retellAgentId,
        vapiApiKey: cfg.vapiApiKey,
        vapiAssistantId: cfg.vapiAssistantId,
        blandApiKey: cfg.blandApiKey,
        callerId: cfg.outboundCallerId
      })
    });

    if (serverResp.ok) {
      const serverData = await serverResp.json();
      if (serverData.success && serverData.providerCallId) {
        pendingCallRecord.providerCallId = serverData.providerCallId;
        pendingCallRecord.status = 'ringing_customer_mobile';
        saveVoiceCallLog(pendingCallRecord);
        return {
          success: true,
          provider: serverData.provider,
          callId: serverData.providerCallId,
          message: `Real cellular call ringing on customer SIM card (${cleanPhone}) via ${serverData.provider.toUpperCase()}!`
        };
      } else if (serverData.error) {
        console.warn('Telephony Gateway Notice:', serverData.error);
        pendingCallRecord.status = 'gateway_notice';
        pendingCallRecord.error = serverData.error;
        saveVoiceCallLog(pendingCallRecord);
        return {
          success: false,
          error: serverData.error,
          provider: serverData.provider
        };
      }
    }
  } catch (serverErr) {
    console.warn('Server middleware dispatch fallback:', serverErr.message);
  }

  // --------------------------------------------------------------------------
  // DIRECT FALLBACK: PROVIDER 1: RETELL AI (retellai.com)
  // --------------------------------------------------------------------------
  if (cfg.provider === 'retell' && cfg.retellApiKey) {
    try {
      const response = await fetch('https://api.retellai.com/v2/create-phone-call', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${cfg.retellApiKey.trim()}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from_number: cfg.outboundCallerId.replace(/[^0-9+]/g, ''),
          to_number: cleanPhone.startsWith('+') ? cleanPhone : `+91${cleanPhone.slice(-10)}`,
          override_agent_id: cfg.retellAgentId || undefined,
          retell_llm_dynamic_variables: {
            customer_name: customerName,
            business_name: BUSINESS_CONFIG.companyName,
            support_phone: BUSINESS_CONFIG.phone
          }
        })
      });

      const resData = await response.json();
      if (response.ok && resData.call_id) {
        pendingCallRecord.providerCallId = resData.call_id;
        pendingCallRecord.status = 'ringing_customer_mobile';
        saveVoiceCallLog(pendingCallRecord);
        return {
          success: true,
          provider: 'Retell AI',
          callId: resData.call_id,
          message: `Real cellular call ringing on customer SIM card (${cleanPhone})!`
        };
      } else {
        throw new Error(resData.message || resData.error || 'Failed to initiate Retell phone call');
      }
    } catch (err) {
      console.warn('Retell AI cellular call error:', err);
      pendingCallRecord.status = 'gateway_error';
      pendingCallRecord.error = err.message;
      saveVoiceCallLog(pendingCallRecord);
      return { success: false, error: err.message, provider: 'Retell AI' };
    }
  }

  // --------------------------------------------------------------------------
  // PROVIDER 2: VAPI.AI (vapi.ai)
  // --------------------------------------------------------------------------
  if (cfg.provider === 'vapi' && cfg.vapiApiKey) {
    try {
      const response = await fetch('https://api.vapi.ai/call/phone', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${cfg.vapiApiKey.trim()}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          phoneNumberId: cfg.outboundCallerId,
          assistantId: cfg.vapiAssistantId,
          customer: {
            number: cleanPhone.startsWith('+') ? cleanPhone : `+91${cleanPhone.slice(-10)}`,
            name: customerName
          },
          assistantOverrides: {
            variableValues: {
              customer_name: customerName
            }
          }
        })
      });

      const resData = await response.json();
      if (response.ok && (resData.id || resData.callId)) {
        pendingCallRecord.providerCallId = resData.id || resData.callId;
        pendingCallRecord.status = 'ringing_customer_mobile';
        saveVoiceCallLog(pendingCallRecord);
        return {
          success: true,
          provider: 'Vapi.ai',
          callId: resData.id || resData.callId,
          message: `Real cellular call ringing on customer SIM card (${cleanPhone})!`
        };
      } else {
        throw new Error(resData.message || 'Failed to initiate Vapi call');
      }
    } catch (err) {
      console.warn('Vapi.ai cellular call error:', err);
      pendingCallRecord.status = 'gateway_error';
      pendingCallRecord.error = err.message;
      saveVoiceCallLog(pendingCallRecord);
      return { success: false, error: err.message, provider: 'Vapi.ai' };
    }
  }

  // --------------------------------------------------------------------------
  // PROVIDER 3: BLAND AI (bland.ai)
  // --------------------------------------------------------------------------
  if (cfg.provider === 'bland' && cfg.blandApiKey) {
    try {
      const response = await fetch('https://api.bland.ai/v1/calls', {
        method: 'POST',
        headers: {
          'authorization': cfg.blandApiKey.trim(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          phone_number: cleanPhone.startsWith('+') ? cleanPhone : `+91${cleanPhone.slice(-10)}`,
          from: cfg.outboundCallerId,
          task: `You are an AI staff member calling from KAVRON (Beyond Limits) founded by Karthik C. The customer's name is ${customerName}. Greet them politely by name, ask them if they prefer Telugu, Hindi, or English, and answer questions about KAVRON website creation, mobile app development, SAGW AI, and our advance deposit policy. Speak completely naturally like a real human staff worker, not like a robot.`,
          voice: 'maya',
          language: preferredLanguage === 'te' ? 'te' : preferredLanguage === 'hi' ? 'hi' : 'en',
          record: true,
          reduce_latency: true
        })
      });

      const resData = await response.json();
      if (response.ok && (resData.call_id || resData.status === 'success')) {
        pendingCallRecord.providerCallId = resData.call_id;
        pendingCallRecord.status = 'ringing_customer_mobile';
        saveVoiceCallLog(pendingCallRecord);
        return {
          success: true,
          provider: 'Bland AI',
          callId: resData.call_id,
          message: `Real cellular call dispatched to customer SIM card (${cleanPhone})!`
        };
      } else {
        throw new Error(resData.message || 'Failed to initiate Bland AI call');
      }
    } catch (err) {
      console.warn('Bland AI cellular call error:', err);
      pendingCallRecord.status = 'gateway_error';
      pendingCallRecord.error = err.message;
      saveVoiceCallLog(pendingCallRecord);
      return { success: false, error: err.message, provider: 'Bland AI' };
    }
  }

  // --------------------------------------------------------------------------
  // FALLBACK / AWAITING CREDENTIALS
  // --------------------------------------------------------------------------
  pendingCallRecord.status = 'awaiting_telephony_key';
  pendingCallRecord.notes = `Customer registered with SIM number ${cleanPhone}. Real cellular call queued awaiting telephony provider API key in Admin Gateway settings.`;
  saveVoiceCallLog(pendingCallRecord);

  return {
    success: false,
    awaitingKey: true,
    cleanPhone,
    message: `Physical SIM call queued for ${cleanPhone}. Awaiting Telephony Provider API Key (Retell AI, Vapi, or Bland AI) to bridge the cellular carrier network.`
  };
}

/**
 * Initiate an active Retell AI Web Call session (direct browser connection to Retell AI agent)
 */
export async function createRetellWebCallSession({ customerName = 'Valued Client' } = {}) {
  const cfg = getTelephonyGatewayConfig();
  try {
    const resp = await fetch('/api/telephony/create-web-call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        retellApiKey: cfg.retellApiKey,
        retellAgentId: cfg.retellAgentId,
        customerName
      })
    });
    const data = await resp.json();
    return data;
  } catch (err) {
    return { success: false, error: err.message };
  }
}

