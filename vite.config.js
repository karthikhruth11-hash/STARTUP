import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { handleApiRequest } from './server/apiHandler.js'
import { attachRecruitmentWebRtcSignaling } from './server/webrtcSignalingServer.js'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    base: process.env.VITE_BASE_PATH || env.VITE_BASE_PATH || '/',
    plugins: [
      react(),
      {
        name: 'kavron-sqlite-api-plugin',
        configureServer(server) {
          if (server.httpServer) {
            attachRecruitmentWebRtcSignaling(server.httpServer);
          }
          server.middlewares.use(async (req, res, next) => {
            try {
              const handled = await handleApiRequest(req, res, { ...process.env, ...env });
              if (!handled) return next();
            } catch (err) {
              next(err);
            }
          });
        },
        configurePreviewServer(server) {
          server.middlewares.use(async (req, res, next) => {
            try {
              const handled = await handleApiRequest(req, res, { ...process.env, ...env });
              if (!handled) return next();
            } catch (err) {
              next(err);
            }
          });
        }
      },
      {
        name: 'telephony-carrier-call-dispatcher-plugin',
        configureServer(server) {
          // Outbound Cellular SIM Call Dispatcher
          server.middlewares.use('/api/telephony/dispatch-call', async (req, res, next) => {
            if (req.method !== 'POST') return next();

            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', async () => {
              try {
                const data = JSON.parse(body || '{}');
                const customerPhone = (data.customerPhone || '').trim();
                const customerName = (data.customerName || 'Valued Customer').trim();
                const provider = (data.provider || env.VITE_TELEPHONY_PROVIDER || 'retell').toLowerCase();
                const preferredLanguage = data.preferredLanguage || 'te';

                const retellKey = (data.retellApiKey || env.VITE_RETELL_API_KEY || process.env.RETELL_API_KEY || '').trim();
                const retellAgentId = (data.retellAgentId || env.VITE_RETELL_AGENT_ID || process.env.RETELL_AGENT_ID || '').trim();
                const vapiApiKey = (data.vapiApiKey || env.VITE_VAPI_API_KEY || process.env.VAPI_API_KEY || '').trim();
                const vapiAssistantId = (data.vapiAssistantId || env.VITE_VAPI_ASSISTANT_ID || process.env.VAPI_ASSISTANT_ID || '').trim();
                const blandApiKey = (data.blandApiKey || env.VITE_BLAND_API_KEY || process.env.BLAND_API_KEY || '').trim();
                const callerId = (data.callerId || env.VITE_TELEPHONY_CALLER_ID || '+919177164536').trim();

                const cleanPhone = customerPhone.replace(/[^0-9+]/g, '');
                const formattedPhone = cleanPhone.startsWith('+') ? cleanPhone : `+91${cleanPhone.slice(-10)}`;

                console.log('\n================================================================');
                console.log('📞 [KAVRON • TELEPHONY GATEWAY] REAL CELLULAR PHONE CALL DISPATCH');
                console.log(`📱 Destination SIM:    ${formattedPhone}`);
                console.log(`👤 Customer Name:      ${customerName}`);
                console.log(`🌐 Preferred Language: ${preferredLanguage.toUpperCase()}`);
                console.log(`🏢 Caller ID Number:   ${callerId}`);
                console.log(`⚡ Voice AI Engine:    ${provider.toUpperCase()}`);
                console.log('================================================================\n');

                let callDispatched = false;
                let providerCallId = null;
                let errorMessage = null;

                // 1. PRIMARY: Retell AI (retellai.com)
                if (provider === 'retell') {
                  if (!retellKey) {
                    errorMessage = 'Retell API Key not configured in .env or Admin Gateway';
                  } else {
                    const normalizedCallerId = callerId.startsWith('+') ? callerId : `+${callerId.replace(/[^0-9]/g, '')}`;
                    const retellResp = await fetch('https://api.retellai.com/v2/create-phone-call', {
                      method: 'POST',
                      headers: {
                        'Authorization': `Bearer ${retellKey}`,
                        'Content-Type': 'application/json'
                      },
                      body: JSON.stringify({
                        from_number: normalizedCallerId,
                        to_number: formattedPhone,
                        override_agent_id: retellAgentId || undefined,
                        retell_llm_dynamic_variables: {
                          customer_name: customerName,
                          business_name: 'KAVRON',
                          support_phone: '+91 91771 64536'
                        }
                      })
                    });
                    const retellJson = await retellResp.json();
                    if (retellResp.ok && retellJson.call_id) {
                      callDispatched = true;
                      providerCallId = retellJson.call_id;
                      console.log(`✓ [RETELL AI] Cellular call successfully ringing ${formattedPhone}! Call ID: ${providerCallId}`);
                    } else {
                      if (retellResp.status === 404 || retellJson.message === 'Not Found') {
                        errorMessage = `Caller ID (${normalizedCallerId}) is not yet registered in your Retell AI account. Please add/buy this number in Retell Dashboard (retellai.com -> Phone Numbers) to make direct cellular SIM calls.`;
                      } else if (retellResp.status === 402 || retellJson.message?.includes('card on file')) {
                        errorMessage = 'Retell account requires a card on file or active telephony balance to place carrier cellular calls.';
                      } else {
                        errorMessage = retellJson.message || retellJson.error || 'Retell API returned error';
                      }
                      console.warn('⚠️ [RETELL API Notice]', errorMessage);
                    }
                  }
                }

                // 2. Vapi.ai (vapi.ai)
                else if (provider === 'vapi') {
                  if (!vapiApiKey) {
                    errorMessage = 'Vapi API Key not configured';
                  } else {
                    const vapiResp = await fetch('https://api.vapi.ai/call/phone', {
                      method: 'POST',
                      headers: {
                        'Authorization': `Bearer ${vapiApiKey}`,
                        'Content-Type': 'application/json'
                      },
                      body: JSON.stringify({
                        phoneNumberId: callerId,
                        assistantId: vapiAssistantId,
                        customer: { number: formattedPhone, name: customerName },
                        assistantOverrides: { variableValues: { customer_name: customerName } }
                      })
                    });
                    const vapiJson = await vapiResp.json();
                    if (vapiResp.ok && (vapiJson.id || vapiJson.callId)) {
                      callDispatched = true;
                      providerCallId = vapiJson.id || vapiJson.callId;
                    } else {
                      errorMessage = vapiJson.message || 'Vapi API error';
                    }
                  }
                }

                // 3. Bland AI (bland.ai)
                else if (provider === 'bland') {
                  if (!blandApiKey) {
                    errorMessage = 'Bland AI API Key not configured';
                  } else {
                    const blandResp = await fetch('https://api.bland.ai/v1/calls', {
                      method: 'POST',
                      headers: {
                        'authorization': blandApiKey,
                        'Content-Type': 'application/json'
                      },
                      body: JSON.stringify({
                        phone_number: formattedPhone,
                        from: callerId,
                        task: `You are an AI staff member calling from KAVRON (Beyond Limits) founded by Karthik C. The customer's name is ${customerName}. Greet them politely by name, ask them if they prefer Telugu, Hindi, or English, and explain KAVRON services in that language.`,
                        voice: 'maya',
                        language: preferredLanguage
                      })
                    });
                    const blandJson = await blandResp.json();
                    if (blandResp.ok && (blandJson.call_id || blandJson.status === 'success')) {
                      callDispatched = true;
                      providerCallId = blandJson.call_id;
                    } else {
                      errorMessage = blandJson.message || 'Bland AI error';
                    }
                  }
                }

                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: callDispatched,
                  provider,
                  providerCallId,
                  customerPhone: formattedPhone,
                  error: errorMessage,
                  timestamp: Date.now()
                }));
              } catch (err) {
                console.error('❌ [TELEPHONY DISPATCH ERROR]', err);
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, error: err.message }));
              }
            });
          });

          // Web Call Token Dispatcher (Instant Online Voice Agent Session)
          server.middlewares.use('/api/telephony/create-web-call', async (req, res, next) => {
            if (req.method !== 'POST') return next();

            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', async () => {
              try {
                const data = JSON.parse(body || '{}');
                const retellKey = (data.retellApiKey || env.VITE_RETELL_API_KEY || process.env.RETELL_API_KEY || '').trim();
                const retellAgentId = (data.retellAgentId || env.VITE_RETELL_AGENT_ID || process.env.RETELL_AGENT_ID || 'agent_79c0b07e6daf6885f5c982d41b').trim();
                const customerName = (data.customerName || 'Valued Client').trim();

                if (!retellKey) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ success: false, error: 'Retell API Key not configured' }));
                }

                const resp = await fetch('https://api.retellai.com/v2/create-web-call', {
                  method: 'POST',
                  headers: {
                    'Authorization': `Bearer ${retellKey}`,
                    'Content-Type': 'application/json'
                  },
                  body: JSON.stringify({
                    agent_id: retellAgentId,
                    retell_llm_dynamic_variables: {
                      customer_name: customerName,
                      business_name: 'KAVRON',
                      support_phone: '+91 91771 64536'
                    }
                  })
                });

                const json = await resp.json();
                res.setHeader('Content-Type', 'application/json');
                if (resp.ok && json.access_token) {
                  res.end(JSON.stringify({
                    success: true,
                    callId: json.call_id,
                    accessToken: json.access_token,
                    agentId: json.agent_id
                  }));
                } else {
                  res.statusCode = resp.status;
                  res.end(JSON.stringify({ success: false, error: json.message || 'Failed to create web call' }));
                }
              } catch (e) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, error: e.message }));
              }
            });
          });

          // Webhook receiver for call completion & transcripts
          server.middlewares.use('/api/telephony/webhook', async (req, res, next) => {
            if (req.method !== 'POST') return next();
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', () => {
              try {
                const event = JSON.parse(body || '{}');
                console.log('📥 [TELEPHONY WEBHOOK RECEIVED]', event.event || event.call_id || 'call_update');
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ received: true }));
              } catch (e) {
                res.end(JSON.stringify({ received: false }));
              }
            });
          });
        }
      }
    ]
  };
});


