/**
 * ============================================================================
 * KAVRON • ADVANCED AI VOICE AGENT & MULTILINGUAL CALLING SYSTEM SERVICE
 * ============================================================================
 * 
 * Features:
 * 1. Outbound First-Registration Onboarding Call (Strict One-Time Only)
 * 2. Dedicated Inbound Support Helpline (+91 91771 64536)
 * 3. Trilingual Voice Engine: Telugu (తెలుగు), Hindi (हिन्दी), English
 * 4. Dual-Tone Multi-Frequency (DTMF) Synthesizer & Audio Ringer via Web Audio API
 * 5. Web Speech SpeechRecognition (STT) & SpeechSynthesis (TTS) with fallbacks
 * 6. Permanent Persistent Call Logs & Complete Transcript Archive in localStorage
 * 7. Real-time Event Dispatching for Seamless Admin & UI Integration
 */

import { BUSINESS_CONFIG } from '../config/businessConfig';
import { SERVICES_DATA } from '../data/servicesData';

export const VOICE_LOGS_STORAGE_KEY = 'kavron_voice_call_logs_v1';
export const VOICE_SETTINGS_STORAGE_KEY = 'kavron_voice_settings_v1';

// Supported Calling Languages & DTMF Codes
export const SUPPORTED_LANGUAGES = {
  1: {
    code: 'te',
    locale: 'te-IN',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    voiceNamePrefixes: ['Telugu', 'te-IN', 'te']
  },
  2: {
    code: 'hi',
    locale: 'hi-IN',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    voiceNamePrefixes: ['Hindi', 'hi-IN', 'hi']
  },
  3: {
    code: 'en',
    locale: 'en-US',
    name: 'English',
    nativeName: 'English',
    voiceNamePrefixes: ['Google US English', 'en-US', 'en-IN', 'en-GB']
  }
};

/**
 * Verified Knowledge Base for KAVRON Voice Agent
 * Localized in English, Telugu, and Hindi
 */
export const MULTILINGUAL_SCRIPTS = {
  // Initial DTMF Menu
  dtmfMenu: {
    en: "Welcome! Thank you for choosing KAVRON. I am your AI voice assistant. Please select your preferred language. For Telugu, press 1. For Hindi, press 2. For English, press 3.",
    te: "నమస్కారం! కావ్రోన్‌కు స్వాగతం. నేను మీ ఏఐ వాయిస్ అసిస్టెంట్‌ని. దయచేసి మీ భాషను ఎంచుకోండి. తెలుగు కోసం 1 నొక్కండి. హిందీ కోసం 2 నొక్కండి. ఇంగ్లీష్ కోసం 3 నొక్కండి.",
    hi: "नमस्ते! कावराॅन में आपका स्वागत है। मैं आपका एआई वॉयस असिस्टेंट हूँ। कृपया अपनी पसंदीदा भाषा चुनें। तेलुगु के लिए 1 दबाएं। हिन्दी के लिए 2 दबाएं। अंग्रेज़ी के लिए 3 दबाएं।"
  },

  // Personalized Welcome Greetings
  welcomeGreeting: {
    en: (name) => `Hello ${name || 'there'}! Welcome to KAVRON. Thank you for registering with us. I am your dedicated AI voice assistant. I am calling to introduce our company, explain our core web and AI engineering services, and answer any questions you may have. You can talk to me directly at any time.`,
    te: (name) => `నమస్కారం ${name || 'గారు'}! కావ్రోన్‌కు హార్దిక స్వాగతం. మాతో రిజిస్టర్ చేసుకున్నందుకు ధన్యవాదాలు. నేను మీ కావ్రోన్ ఏఐ వాయిస్ అసిస్టెంట్‌ని. మా కంపెనీ, మా వెబ్‌సైట్ మరియు ఏఐ సర్వీసుల గురించి వివరించడానికి నేను కాల్ చేశాను. మీరు నాతో నేరుగా మాట్లాడవచ్చు.`,
    hi: (name) => `नमस्ते ${name || 'जी'}! कावराॅन में आपका हार्दिक स्वागत है। हमारे साथ रजिस्टर करने के लिए धन्यवाद। मैं आपका कावराॅन एआई वॉयस असिस्टेंट हूँ। मैं आपको हमारी कंपनी और एआई सेवाओं के बारे में बताने के लिए कॉल कर रहा हूँ। आप मुझसे सीधे कोई भी सवाल पूछ सकते हैं।`
  },

  // Business Overview
  businessIntro: {
    en: "KAVRON is an elite software engineering and AI architecture firm founded by Karthik C. We specialize in bespoke website development, full-stack web applications, mobile apps for Android and iOS, cybersecurity audits, and enterprise cognitive AI architectures like SAGW AI. Everything we build is 100% one-time project delivery with zero recurring monthly subscription locks.",
    te: "కావ్రోన్ అనేది కార్తీక్ సి. గారు స్థాపించిన ప్రముఖ సాఫ్ట్‌వేర్ మరియు ఏఐ ఆర్కిటెక్చర్ సంస్థ. మేము కస్టమ్ వెబ్‌సైట్ డెవలప్‌మెంట్, ఫుల్-స్టాక్ వెబ్ యాప్స్, మొబైల్ అప్లికేషన్లు, సైబర్ సెక్యూరిటీ మరియు SAGW AI లాంటి ఆధునిక ఏఐ సిస్టమ్స్‌ను నిర్మిస్తాము. మా వద్ద ఎలాంటి నెలవారీ సబ్‌స్క్రిప్షన్స్ ఉండవు, పూర్తి కోడ్ మీకే చెందుతుంది.",
    hi: "कावराॅन कार्तिक सी. द्वारा स्थापित एक प्रमुख सॉफ्टवेयर और एआई आर्किटेक्चर कंपनी है। हम कस्टम वेबसाइट डेवलपमेंट, फुल-स्टैक वेब ऐप्लिकेशन्स, मोबाइल ऐप्स, साइबर सुरक्षा ऑडिट और SAGW AI जैसी कॉग्निटिव एआई तकनीक तैयार करते हैं। हमारा कोई मासिक सब्सक्रिप्शन नहीं है, आपको 100% सोर्स कोड मिलता है।"
  },

  // Services Explanations
  servicesOverview: {
    en: "We offer six core services: First, Custom Website Development starting from ₹4,999. Second, Full-Stack Web Applications with React and Python or Node backends from ₹19,999. Third, Mobile Application Development for Android and iOS from ₹24,999. Fourth, App and Website Modifications from ₹3,999. Fifth, Cybersecurity Audits and Firewalls from ₹7,999. And sixth, Advanced AI Solutions and custom RAG engines from ₹14,999.",
    te: "మా వద్ద ఆరు ముఖ్యమైన సర్వీసులు ఉన్నాయి: 1. కస్టమ్ వెబ్‌సైట్ డెవలప్‌మెంట్ - ₹4,999 నుండి. 2. ఫుల్-స్టాక్ వెబ్ అప్లికేషన్లు - ₹19,999 నుండి. 3. ఆండ్రాయిడ్ మరియు ఐఓఎస్ మొబైల్ యాప్స్ - ₹24,999 నుండి. 4. యాప్ మరియు వెబ్‌సైట్ మోడిఫికేషన్స్ - ₹3,999 నుండి. 5. సైబర్ సెక్యూరిటీ మరియు ఫైర్‌వాల్ ఆడిట్స్ - ₹7,999 నుండి. 6. అధునాతన ఏఐ సొల్యూషన్స్ మరియు SAGW AI ఇంటిగ్రేషన్స్ - ₹14,999 నుండి.",
    hi: "हम छह मुख्य सेवाएं प्रदान करते हैं: पहला, कस्टम वेबसाइट डेवलपमेंट ₹4,999 से। दूसरा, फुल-स्टैक वेब ऐप्लिकेशन्स ₹19,999 से। तीसरा, एंड्रॉइड और आईओएस मोबाइल ऐप्स ₹24,999 से। चौथा, मौजूदा ऐप और वेबसाइट सुधार ₹3,999 से। पांचवां, साइबर सुरक्षा और फायरवॉल ऑडिट ₹7,999 से। और छठा, एडवांस्ड एआई सॉल्यूशन्स और चैटबॉट्स ₹14,999 से।"
  },

  // Pricing & Payment Policy
  pricingPolicy: {
    en: "At KAVRON, our pricing is fully transparent with zero hidden fees and NO mandatory 10% entry deposit. You can unlock initial project consultation chat for just ₹1 (or ₹100 for advanced architecture consultancy), then agree on configurable payment milestones after quotation review. You own 100% of the intellectual property and source code.",
    te: "కావ్రోన్‌లో ధరలు అత్యంత పారదర్శకంగా ఉంటాయి. ప్రాజెక్ట్ ప్రారంభించడానికి తప్పనిసరి 10% అడ్వాన్స్ అవసరం లేదు — కేవలం ₹1 తో ప్రాజెక్ట్ చాట్ ప్రారంభించవచ్చు (లేదా ₹100 అడ్వాన్స్‌డ్ కన్సల్టెన్సీ). మిగిలిన మైల్‌స్టోన్స్ కొటేషన్ అప్రూవల్ తర్వాత నిర్ణయించబడతాయి. సోర్స్ కోడ్ మొత్తం మీకే 100% లభిస్తుంది.",
    hi: "कावरॉन में हमारी कीमतें पूरी तरह पारदर्शी हैं और कोई अनिवार्य 10% एंट्री एडवांस नहीं है। आप केवल ₹1 में प्रोजेक्ट चैट अनलॉक कर सकते हैं (या ₹100 एडवांस कंसल्टेंसी), और कोटेशन अनुमोदन के बाद माइलस्टोन पेमेंट तय होते हैं। आपको 100% सोर्स कोड का स्वामित्व मिलता है।"
  },

  // Founder & SAGW AI Info
  founderInfo: {
    en: "Our founder, Karthik C., is a Lead AI Architect and Cybersecurity Specialist holding a B.Tech in Artificial Intelligence. He is also the creator of SAGW AI, a proprietary cognitive workspace. Karthik personally reviews and architects every platform to ensure enterprise security and sub-second performance.",
    te: "మా ఫౌండర్ కార్తీక్ సి. గారు ఆర్టిఫిషియల్ ఇంటెలిజెన్స్‌లో బి.టెక్ పూర్తి చేసిన లీడ్ ఏఐ ఆర్కిటెక్ట్ మరియు సైబర్ సెక్యూరిటీ నిపుణుడు. ఆయన స్వయంగా రూపొందించిన SAGW AI ఎంతో ప్రాచుర్యం పొందింది. ప్రతి ప్రాజెక్ట్‌ను ఆయనే స్వయంగా పర్యవేక్షిస్తారు.",
    hi: "हमारे संस्थापक कार्तिक सी. एक लीड एआई आर्किटेक्ट और साइबर सुरक्षा विशेषज्ञ हैं जिन्होंने एआई में बी.टेक किया है। उन्होंने प्रसिद्ध SAGW AI प्लेटफॉर्म भी बनाया है। वे हर प्रोजेक्ट की व्यक्तिगत निगरानी करते हैं ताकि उच्चतम गुणवत्ता और सुरक्षा सुनिश्चित हो सके।"
  },

  // Support Helpline Details
  supportHelpline: {
    en: `You can reach our dedicated business support helpline anytime at +91 91771 64536, or email us at karthikhruth@gmail.com. We also offer direct WhatsApp assistance on the same number.`,
    te: `మీకు ఏవైనా సందేహాలు ఉంటే మా డెడికేటెడ్ బిజినెస్ సపోర్ట్ హెల్ప్‌లైన్ నంబర్ +91 91771 64536 కు కాల్ చేయవచ్చు, లేదా karthikhruth@gmail.com కు ఈమెయిల్ చేయవచ్చు. వాట్సాప్ సదుపాయం కూడా అందుబాటులో ఉంది.`,
    hi: `भविष्य में किसी भी सहायता के लिए आप हमारे समर्पित बिजनेस हेल्पलाइन नंबर +91 91771 64536 पर कॉल कर सकते हैं, या karthikhruth@gmail.com पर ईमेल भेज सकते हैं। व्हाट्सएप भी उपलब्ध है।`
  },

  // Opt-Out Acknowledgment
  optOutAck: {
    en: "I understand completely. I have successfully recorded your opt-out preference. You will not receive any further automated phone calls from our system. If you ever need assistance, our support helpline remains open for you. Thank you, and have a wonderful day!",
    te: "ఖచ్చితంగా అర్థం చేసుకున్నాను. మీ ఆప్ట్-అవుట్ అభ్యర్థన నమోదు చేయబడింది. ఇకపై మా సిస్టమ్ నుండి మీకు ఎటువంటి ఆటోమేటిక్ ఫోన్ కాల్స్ రావు. భవిష్యత్తులో సహాయం అవసరమైతే మీరు మా హెల్ప్‌లైన్‌కు కాల్ చేయవచ్చు. ధన్యవాదాలు!",
    hi: "मैं पूरी तरह समझ गया। आपकी ऑप्ट-आउट प्राथमिकता दर्ज कर ली गई है। अब आपको हमारे सिस्टम से कोई ऑटोमेटेड कॉल नहीं आएगी। भविष्य में जरूरत पड़ने पर आप हमारी हेल्पलाइन पर कॉल कर सकते हैं। धन्यवाद!"
  },

  // Polite Closing
  closing: {
    en: "Thank you so much for your time today. Welcome once again to KAVRON, where we push beyond limits. Have a fantastic day ahead! Goodbye.",
    te: "మాతో మాట్లాడినందుకు చాలా ధన్యవాదాలు. కావ్రోన్‌కు మరొకసారి స్వాగతం పలుకుతున్నాము. మీ రోజు ఆహ్లాదకరంగా సాగాలని కోరుకుంటున్నాము. నమస్కారం!",
    hi: "आज हमसे बात करने के लिए बहुत-बहुत धन्यवाद। कावराॅन में आपका पुनः स्वागत है। आपका दिन शुभ और मंगलमय हो! अलविदा।"
  },

  // Fallback / Clarification
  fallback: {
    en: "I want to make sure I give you accurate information. You can ask me about our website development, mobile apps, pricing, SAGW AI, advance payment policy, or our founder Karthik.",
    te: "మీకు ఖచ్చితమైన సమాచారం ఇవ్వాలనుకుంటున్నాను. మీరు మా వెబ్‌సైట్ తయారీ, మొబైల్ యాప్స్, ధరలు, SAGW AI, అడ్వాన్స్ పాలసీ లేదా మా ఫౌండర్ కార్తీక్ గురించి అడగవచ్చు.",
    hi: "मैं आपको सटीक जानकारी देना चाहता हूँ। आप मुझसे हमारी वेबसाइट डेवलपमेंट, मोबाइल ऐप्स, कीमतों, SAGW AI, एडवांस पेमेंट पॉलिसी या हमारे फाउंडर कार्तिक के बारे में पूछ सकते हैं।"
  }
};

/**
 * Natural Language Q&A Matcher
 * Analyzes customer's spoken input in Telugu, Hindi, or English and generates the appropriate reply
 */
export function processCustomerVoiceQuery(queryText = '', language = 'en', userName = '') {
  const q = (queryText || '').toLowerCase().trim();
  const langKey = ['te', 'hi', 'en'].includes(language) ? language : 'en';

  // 1. Opt-out / Stop Calling Detection
  if (
    q.includes('stop') || 
    q.includes('opt out') || 
    q.includes('don\'t call') || 
    q.includes('dont call') || 
    q.includes('no calls') || 
    q.includes('వద్దు') || 
    q.includes('కాల్ చేయవద్దు') || 
    q.includes('కాల్స్ వద్దు') || 
    q.includes('बंद करो') || 
    q.includes('कॉल मत करो') || 
    q.includes('नहीं चाहिए')
  ) {
    return {
      action: 'opt_out',
      response: MULTILINGUAL_SCRIPTS.optOutAck[langKey],
      intent: 'Opt Out Requested'
    };
  }

  // 2. Goodbye / End Call
  if (
    q.includes('bye') || 
    q.includes('goodbye') || 
    q.includes('thank you') || 
    q.includes('thanks') || 
    q.includes('సరే') || 
    q.includes('బై') || 
    q.includes('ధన్యవాదాలు') || 
    q.includes('धन्यवाद') || 
    q.includes('बाय') || 
    q.includes('अलविदा')
  ) {
    return {
      action: 'end_call',
      response: MULTILINGUAL_SCRIPTS.closing[langKey],
      intent: 'Polite Termination'
    };
  }

  // 3. Price / Cost / Rates / Packages
  if (
    q.includes('price') || 
    q.includes('cost') || 
    q.includes('rate') || 
    q.includes('package') || 
    q.includes('advance') || 
    q.includes('fee') || 
    q.includes('charges') || 
    q.includes('ఖర్చు') || 
    q.includes('ధర') || 
    q.includes('ఎంత') || 
    q.includes('ఫీజు') || 
    q.includes('దామ్') || 
    q.includes('कीमत') || 
    q.includes('खर्च') || 
    q.includes('रेट')
  ) {
    return {
      action: 'speak',
      response: `${MULTILINGUAL_SCRIPTS.pricingPolicy[langKey]} ${MULTILINGUAL_SCRIPTS.servicesOverview[langKey]}`,
      intent: 'Pricing & Payment Policy'
    };
  }

  // 4. Services / What do you offer / What does your website do
  if (
    q.includes('service') || 
    q.includes('what do you do') || 
    q.includes('what does website do') || 
    q.includes('website do') || 
    q.includes('offer') || 
    q.includes('features') || 
    q.includes('సర్వీసులు') || 
    q.includes('ఏమి చేస్తారు') || 
    q.includes('వెబ్‌సైట్') || 
    q.includes('సర్వీస్') || 
    q.includes('सेवाएं') || 
    q.includes('क्या करते हो') || 
    q.includes('काम')
  ) {
    return {
      action: 'speak',
      response: MULTILINGUAL_SCRIPTS.servicesOverview[langKey],
      intent: 'Services Overview'
    };
  }

  // 5. Website Development Specific
  if (
    q.includes('website') || 
    q.includes('web development') || 
    q.includes('landing page') || 
    q.includes('store') || 
    q.includes('ecommerce') || 
    q.includes('వెబ్సైట్')
  ) {
    const webDesc = {
      en: "Our custom website development service creates high-converting business websites, portfolios, and e-commerce stores from scratch. Prices start at ₹4,999 ($59) with a 3 to 7 day delivery timeline. You receive 100% source code ownership with zero monthly subscriptions.",
      te: "మా కస్టమ్ వెబ్‌సైట్ డెవలప్‌మెంట్ ద్వారా బిజినెస్ వెబ్‌సైట్‌లు, ఈ-కామర్స్ స్టోర్‌లు మరియు పోర్ట్‌ఫోలియోలను తయారు చేస్తాము. ధరలు కేవలం ₹4,999 నుండి ప్రారంభమవుతాయి. డెలివరీ సమయం 3 నుండి 7 రోజులు.",
      hi: "हमारी कस्टम वेबसाइट डेवलपमेंट सेवा में बिजनेस वेबसाइट, ई-कॉमर्स स्टोर और पोर्टफोलियो शामिल हैं। कीमतें मात्र ₹4,999 से शुरू होती हैं और काम 3 से 7 दिनों में पूरा हो जाता है।"
    };
    return {
      action: 'speak',
      response: webDesc[langKey] || webDesc.en,
      intent: 'Website Development Inquiry'
    };
  }

  // 6. Mobile App Development Specific
  if (
    q.includes('app') || 
    q.includes('mobile') || 
    q.includes('android') || 
    q.includes('ios') || 
    q.includes('flutter') || 
    q.includes('యాప్') || 
    q.includes('మొబైల్') || 
    q.includes('ऐप')
  ) {
    const appDesc = {
      en: "We engineer native Android and cross-platform iOS mobile apps using Flutter and React Native. Includes offline database sync, smooth 60 FPS UI, and Google Play Store publishing. Packages start at ₹24,999 with 3 to 5 weeks delivery.",
      te: "మేము ఆండ్రాయిడ్ మరియు ఐఓఎస్ కొరకు ఫ్లట్టర్ మరియు రియాక్ట్ నేటివ్ ద్వారా హై-స్పీడ్ మొబైల్ యాప్స్ తయారు చేస్తాము. ప్లేస్టోర్ పబ్లిషింగ్ కూడా మేమే చేస్తాము. ప్యాకేజీలు ₹24,999 నుండి మొదలవుతాయి.",
      hi: "हम एंड्रॉइड और आईओएस दोनों के लिए फ्लटर और रिएक्ट नेटिव से तेज और सुरक्षित मोबाइल ऐप्स बनाते हैं। इसमें प्ले स्टोर पब्लिशिंग भी शामिल है। कीमतें ₹24,999 से शुरू होती हैं।"
    };
    return {
      action: 'speak',
      response: appDesc[langKey] || appDesc.en,
      intent: 'Mobile App Inquiry'
    };
  }

  // 7. AI Solutions & SAGW AI
  if (
    q.includes('ai') || 
    q.includes('artificial intelligence') || 
    q.includes('sagw') || 
    q.includes('chatbot') || 
    q.includes('rag') || 
    q.includes('gpt') || 
    q.includes('bot') || 
    q.includes('ఏఐ') || 
    q.includes('చాట్‌బాట్') || 
    q.includes('एआई')
  ) {
    const aiDesc = {
      en: "Our AI solutions incorporate proprietary cognitive architectures like SAGW AI (Safe AI Ground For Work). We build custom enterprise chatbots, document retrieval engines, and automated workflows starting from ₹14,999. All customer data remains 100% private and never used to train public models.",
      te: "మా ఏఐ సొల్యూషన్స్‌లో SAGW AI ఆర్కిటెక్చర్, కస్టమ్ బిజినెస్ చాట్‌బాట్‌లు మరియు ఆటోమేటెడ్ వర్క్‌ఫ్లోలు ఉంటాయి. ధరలు ₹14,999 నుండి మొదలవుతాయి. మీ వ్యాపార సమాచారం అత్యంత సురక్షితంగా ఉంటుంది.",
      hi: "हमारे एआई समाधानों में SAGW AI तकनीक, कस्टम बिजनेस चैटबॉट्स और डेटा ऑटोमेशन शामिल हैं। दरें ₹14,999 से शुरू हैं और आपका डेटा पूरी तरह निजी व सुरक्षित रहता है।"
    };
    return {
      action: 'speak',
      response: aiDesc[langKey] || aiDesc.en,
      intent: 'AI Solutions & SAGW AI Inquiry'
    };
  }

  // 8. Founder / Karthik Info
  if (
    q.includes('karthik') || 
    q.includes('founder') || 
    q.includes('who is') || 
    q.includes('owner') || 
    q.includes('boss') || 
    q.includes('కార్తీక్') || 
    q.includes('ఫౌండర్') || 
    q.includes('संस्थापक') || 
    q.includes('कार्तिक')
  ) {
    return {
      action: 'speak',
      response: MULTILINGUAL_SCRIPTS.founderInfo[langKey],
      intent: 'Founder & Architect Background'
    };
  }

  // 9. Support Number / Contact Info
  if (
    q.includes('phone') || 
    q.includes('number') || 
    q.includes('contact') || 
    q.includes('call back') || 
    q.includes('helpline') || 
    q.includes('నంబర్') || 
    q.includes('సంప్రదించు') || 
    q.includes('नंबर') || 
    q.includes('संपर्क')
  ) {
    return {
      action: 'speak',
      response: MULTILINGUAL_SCRIPTS.supportHelpline[langKey],
      intent: 'Contact & Dedicated Helpline Inquiry'
    };
  }

  // 10. Default / Fallback guidance
  return {
    action: 'speak',
    response: `${MULTILINGUAL_SCRIPTS.fallback[langKey]} ${MULTILINGUAL_SCRIPTS.supportHelpline[langKey]}`,
    intent: 'General Consultation & Fallback'
  };
}

/**
 * Web Audio API DTMF Synthesizer
 * Generates authentic dual-tone telephone dialpad frequencies and phone sounds
 */
class TelephonyAudioSynthesizer {
  constructor() {
    this.audioCtx = null;
    this.dtmfFrequencies = {
      '1': [697, 1209],
      '2': [697, 1336],
      '3': [697, 1477],
      '4': [770, 1209],
      '5': [770, 1336],
      '6': [770, 1477],
      '7': [852, 1209],
      '8': [852, 1336],
      '9': [852, 1477],
      '*': [941, 1209],
      '0': [941, 1336],
      '#': [941, 1477]
    };
  }

  getAudioContext() {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  // Play DTMF Touch Tone (1, 2, 3...)
  playDtmfTone(key, durationMs = 180) {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const freqs = this.dtmfFrequencies[String(key)];
      if (!freqs) return;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freqs[0], ctx.currentTime);
      osc2.frequency.setValueAtTime(freqs[1], ctx.currentTime);

      gainNode.gain.setValueAtTime(0.12, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (durationMs / 1000));

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + (durationMs / 1000));
      osc2.stop(ctx.currentTime + (durationMs / 1000));
    } catch (e) {
      console.warn('Audio tone synthesis skipped:', e);
    }
  }

  // Play Telephone Ringing Tone (Cadence: 1s ring, 2s silence)
  playRingbackTone(durationSeconds = 2.5) {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gainNode = ctx.createGain();

      // North American / Indian Standard Ringback Tone: 440Hz + 480Hz
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(440, ctx.currentTime);
      osc2.frequency.setValueAtTime(480, ctx.currentTime);

      gainNode.gain.setValueAtTime(0.08, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSeconds);

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + durationSeconds);
      osc2.stop(ctx.currentTime + durationSeconds);
    } catch (e) {
      console.warn('Ringback tone skipped:', e);
    }
  }

  // Play Call Connected Chime
  playConnectedChime() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + (idx * 0.08));
        gain.gain.setValueAtTime(0.09, ctx.currentTime + (idx * 0.08));
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (idx * 0.08) + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + (idx * 0.08));
        osc.stop(ctx.currentTime + (idx * 0.08) + 0.2);
      });
    } catch (e) {
      console.warn('Connected chime skipped:', e);
    }
  }

  // Play Call Disconnect / End Chime
  playDisconnectChime() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(425, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch (e) {
      console.warn('Disconnect chime skipped:', e);
    }
  }
}

export const telephonyAudio = new TelephonyAudioSynthesizer();

/**
 * Storage Helpers for Voice Logs & Transcripts
 */
export function getStoredVoiceCallLogs() {
  try {
    const raw = localStorage.getItem(VOICE_LOGS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Error reading voice call logs:', e);
    return [];
  }
}

export function saveVoiceCallLog(callRecord) {
  try {
    const logs = getStoredVoiceCallLogs();
    const existingIndex = logs.findIndex(l => l.id === callRecord.id);
    let updated;
    if (existingIndex >= 0) {
      logs[existingIndex] = callRecord;
      updated = [...logs];
    } else {
      updated = [callRecord, ...logs];
    }
    localStorage.setItem(VOICE_LOGS_STORAGE_KEY, JSON.stringify(updated));

    // Dispatch update event for live UI subscribers (e.g. AdminDashboard)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kavron_voice_call_update', { detail: { callRecord } }));
    }
    return updated;
  } catch (e) {
    console.error('Error saving voice call log:', e);
    return [];
  }
}

export function deleteVoiceCallLogById(callId) {
  try {
    const logs = getStoredVoiceCallLogs();
    const updated = logs.filter(l => l.id !== callId);
    localStorage.setItem(VOICE_LOGS_STORAGE_KEY, JSON.stringify(updated));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kavron_voice_call_update', { detail: { deletedId: callId } }));
    }
    return updated;
  } catch (e) {
    console.error('Error deleting voice call log:', e);
    return [];
  }
}

export function clearAllVoiceCallLogs() {
  try {
    localStorage.removeItem(VOICE_LOGS_STORAGE_KEY);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kavron_voice_call_update', { detail: { cleared: true } }));
    }
    return [];
  } catch (e) {
    console.error('Error clearing voice call logs:', e);
    return [];
  }
}

/**
 * Speech Recognition Wrapper
 */
export class VoiceRecognitionClient {
  constructor(onResult, onError) {
    this.recognition = null;
    this.isListening = false;
    this.onResult = onResult;
    this.onError = onError;
    this.currentLanguage = 'en-US';

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true;
      this.recognition.interimResults = false;
      this.recognition.maxAlternatives = 1;

      this.recognition.onresult = (event) => {
        const last = event.results.length - 1;
        const transcript = event.results[last][0].transcript;
        if (this.onResult && transcript) {
          this.onResult(transcript);
        }
      };

      this.recognition.onerror = (event) => {
        console.warn('SpeechRecognition error:', event.error);
        if (this.onError) this.onError(event.error);
      };

      this.recognition.onend = () => {
        if (this.isListening) {
          try {
            this.recognition.start();
          } catch (e) {
            // Already started or busy
          }
        }
      };
    }
  }

  isSupported() {
    return !!this.recognition;
  }

  start(locale = 'en-US') {
    if (!this.recognition) return false;
    this.currentLanguage = locale;
    this.recognition.lang = locale;
    this.isListening = true;
    try {
      this.recognition.start();
      return true;
    } catch (e) {
      console.warn('Could not start recognition:', e);
      return false;
    }
  }

  setLanguage(locale) {
    this.currentLanguage = locale;
    if (this.recognition) {
      this.recognition.lang = locale;
      if (this.isListening) {
        try {
          this.recognition.stop();
          setTimeout(() => {
            if (this.isListening) this.recognition.start();
          }, 150);
        } catch (e) {
          // ignore
        }
      }
    }
  }

  stop() {
    this.isListening = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (e) {
        // ignore
      }
    }
  }
}

/**
 * Text-to-Speech Engine with Voice Filtering for Telugu, Hindi, English
 */
export function speakMultilingualText(text, language = 'en', onEndCallback = null) {
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    if (onEndCallback) onEndCallback();
    return;
  }

  window.speechSynthesis.cancel(); // Stop ongoing speech

  const utterance = new SpeechSynthesisUtterance(text);
  const langConfig = Object.values(SUPPORTED_LANGUAGES).find(l => l.code === language) || SUPPORTED_LANGUAGES[3];
  
  utterance.lang = langConfig.locale;
  utterance.rate = 0.95; // Natural conversational cadence
  utterance.pitch = 1.0;

  // Attempt to select optimal native voice
  const voices = window.speechSynthesis.getVoices();
  const matchedVoice = voices.find(v => {
    return langConfig.voiceNamePrefixes.some(prefix => v.name.toLowerCase().includes(prefix.toLowerCase()) || v.lang.toLowerCase().includes(prefix.toLowerCase()));
  });

  if (matchedVoice) {
    utterance.voice = matchedVoice;
  }

  utterance.onend = () => {
    if (onEndCallback) onEndCallback();
  };

  utterance.onerror = (e) => {
    console.warn('SpeechSynthesis error:', e);
    if (onEndCallback) onEndCallback();
  };

  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}
