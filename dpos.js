/* ============================================================================
   DPOS ACADEMY MODULE (Trilingual Voice Role-Play & PMG Frontline SOP)
   ============================================================================ */

(function(global) {
  'use strict';

  // ─── PRESCRIPTION PAD FACTORY (NO PWP — CLINICAL Rx ONLY) ──────────────────
  function createEmptyPrescription() {
    return {
      assessment: '',
      emergencyReferralOnly: false,
      items: [
        { category: 'HB', name: '', dosage: '', purpose: '' },
        { category: 'HB', name: '', dosage: '', purpose: '' },
        { category: 'HM/OTC', name: '', dosage: '', purpose: '' }
      ],
      counselingNotes: ''
    };
  }

  // ─── STATE MANAGEMENT ───────────────────────────────────────────────────────
  const state = {
    topicMode: 'weekly', // 'weekly' | 'random'
    weeklyTopic: null,
    randomTopic: null,
    selectedDomain: 'all',
    currentWeek: null,
    currentTab: 'spotlight', // 'spotlight' | 'quiz' | 'roleplay' | 'review'
    quizQuestions: [],
    quizIndex: 0,
    quizSelectedOption: null,
    quizAnswered: false,
    quizUserAnswers: [], // { questionIdx, selectedOption, isCorrect }
    quizScore: null,
    quizLang: (typeof localStorage !== 'undefined' && localStorage.getItem('pmg_dpos_quiz_lang')) || 'en',
    isTranslatingQuiz: false,
    quizTranslations: {},
    rolePlayTurns: [], // { speaker: 'user'|'customer', text, audioScore, lang }
    writtenPrescription: createEmptyPrescription(),
    savedSubmissions: {}, // topicKey -> { breakdownObj, transcript, coachingTip, rolePlayScore, languageUsed, speakingConfidenceRating, timestamp }
    lastSaveStatus: null, // null | 'saving' | 'saved' | 'error'
    lastSaveError: '',
    lastSavePayload: null,
    isSavingRxOnly: false,
    showSavedSummary: false,
    picMarkDraftVerdict: 'approved',
    isSavingPicMark: false,
    isRecording: false,
    isSpeaking: false,
    isEvaluating: false,
    evaluation: null,
    mediaRecorder: null,
    audioChunks: [],
    audioContext: null,
    analyserNode: null,
    animFrameId: null,
    recordingTimerId: null,
    recordingSeconds: 0,
    canReview: false,
    selectedReviewTopic: null,
    availableTopics: [],
    userScore: null,
    topicCompletions: {},
    demoMode: false,
    rolePlayLang: (function() {
      try {
        return localStorage.getItem('pmg_dpos_lang_pref') || 'auto';
      } catch (e) {
        return 'auto';
      }
    })(),
    voices: []
  };

  // ─── HUMANOID CUSTOMER PERSONALITY ARCHETYPES ─────────────────────────────
  const CUSTOMER_ARCHETYPES = [
    {
      id: "budget_conscious",
      name: "Price-Sensitive / Limited Budget (Jimat Cermat / 讲究性价比)",
      trait: "Tight budget, hesitates on prices, asks for cheaper alternatives, responds warmly to daily-cost breakdown (RM2-3/day) or affordable PWP add-ons",
      behaviorPrompt: `PERSONALITY & COMMUNICATION TRAIT - BUDGET-CONSCIOUS (JIMAT CERMAT / 讲究性价比):
- You have a limited budget and worry about spending money.
- When the teammate suggests medicines, patches, or supplements, hesitate and ask about the cost first: "Berapa harganya dik? Bajet saya agak ketat bulan ni...", "Ada pilihan yang lebih murah tak?", "多少钱一盒？有便宜一点的吗？".
- OBJECTION HANDLING:
  * If the teammate explains the cost per day (e.g. 'Uncle/Kak, sebotol ni tahan 2 bulan, jatuh RM2-RM3 je sehari'), or offers an affordable PWP counter deal (e.g. 'tambah RM4 je dapat plaster'), you feel relieved, acknowledge the good value, and agree to buy!
  * If the teammate pushes expensive big packages without explaining daily value, remain hesitant and say you will think about it.`
    },
    {
      id: "affluent_quality",
      name: "Affluent & Premium Quality Seeker (Mementingkan Kualiti / 追求高品质)",
      trait: "Money is no object, demands top-tier clinical efficacy, asks for the best or imported formulation",
      behaviorPrompt: `PERSONALITY & COMMUNICATION TRAIT - AFFLUENT & QUALITY-FOCUSED (MEMENTINGKAN KUALITI / 追求高品质):
- Money is not an issue for you. You want the highest quality and most effective solution.
- You ask: "Ada gred yang paling bagus tak? Duit bukan masalah, yang penting paling berkesan dan selamat", "这个是最有效的吗？有没有更高吸收率或者更好的？".
- OBJECTION HANDLING:
  * If the teammate explains high bioavailability, patented extraction (e.g. Boswellia, fish collagen peptides, high absorption), and comprehensive care, you are impressed, appreciate their professionalism, and agree to take the complete course!`
    },
    {
      id: "health_conscious",
      name: "Health-Conscious & Natural Botanic (Takut Kesan Sampingan / 讲究天然)",
      trait: "Fears synthetic chemicals, worried about kidneys/liver damage, prefers herbs, botanicals, and natural ingredients",
      behaviorPrompt: `PERSONALITY & COMMUNICATION TRAIT - HEALTH-CONSCIOUS & CHEMICAL-WARY (TAKUT KESAN SAMPINGAN / 讲究天然):
- You are very worried about taking synthetic chemical pills or damaging your kidneys and liver: "Saya takut makan banyak ubat kimia nanti rosak buah pinggang... ubat ni ada bahan kimia keras tak?", "这个西药伤肾吗？我平时比较喜欢天然的草本成份".
- OBJECTION HANDLING:
  * If the teammate reassures you with empathy, explains that the House Brand supplement is natural botanical/plant-based (e.g. Curcuma/Turmeric, Boswellia, herbal extracts) and explains safe OTC dosage, you feel relieved, trust their advice, and happily accept!`
    },
    {
      id: "elderly_confused",
      name: "Elderly & Hard-of-Hearing (Warga Emas / 听不清需要耐心)",
      trait: "Elderly, slightly hard of hearing, easily confused by medical jargon, needs repetition, simple dosage, and high patience",
      behaviorPrompt: `PERSONALITY & COMMUNICATION TRAIT - ELDERLY & HARD-OF-HEARING (WARGA EMAS / 听不清需要耐心):
- You are an elderly customer (age 65+). Your hearing is slightly weak and you get confused easily by fast speaking or technical medical jargon.
- You ask them to speak up or repeat: "Hah? Boleh cakap kuat sikit dik? Telinga pakcik/makcik kurang dengar...", "Makan macam mana ya? Ubat ni untuk apa tadi?", "阿妹/阿弟，讲大声一点，老人家耳朵不好... 这个怎么吃啊？".
- OBJECTION HANDLING:
  * If the teammate speaks with warmth, patience, clear loud tone, explains dosage very simply (e.g., 'pagi 1 biji lepas makan'), and invites you to the 28th free glucose screening under Senior Care Plus, you are deeply touched by their care and become a loyal supporter!`
    },
    {
      id: "stubborn_skeptic",
      name: "Stubborn & Skeptical (Degil & Percaya Petua Tradisional / 固执固见)",
      trait: "Skeptical of supplements, believes minyak angin / traditional oils are sufficient, questions why they should take oral supplements",
      behaviorPrompt: `PERSONALITY & COMMUNICATION TRAIT - STUBBORN & SKEPTICAL (DEGIL & PERCAYA PETUA TRADISIONAL / 固执固见):
- You are skeptical about health supplements and wonder if they are just marketing gimmicks. You usually just rub Minyak Panas, Minyak Cap Kapak, or drink warm ginger water.
- You challenge them: "Alah dik, pakcik sapu minyak angin pun boleh tahan, buat apa bazir duit beli suplemen makan?", "搽风油不就好了咯，还要吃药这么麻烦咩？".
- OBJECTION HANDLING:
  * If the teammate validates your feeling ('Betul tu Uncle, minyak memang cepat legakan rasa lenguh luaran...'), but gently explains that minyak only masks surface nerves while joint cartilage/blood vessels need internal nourishment to stop wearing down, you realize they are right and agree to try!`
    },
    {
      id: "rushed_impatient",
      name: "Rushed & Impatient (Tergesa-gesa / Double-Park / 赶时间)",
      trait: "In a hurry, double-parked or rushing for work, demands fast, direct answers without long monologues",
      behaviorPrompt: `PERSONALITY & COMMUNICATION TRAIT - RUSHED & IMPATIENT (TERGESA-GESA / DOUBLE-PARK / 赶时间):
- You are in a huge rush (your car is double-parked outside or you have to catch an appointment).
- You talk fast and want immediate solutions: "Cepat sikit ya dik, kereta saya double park kat luar ni... bagi yang paling cepat hilang sakit", "快一点帮我拿药，我的车停在外面 double park 等下被 saman...".
- OBJECTION HANDLING:
  * If the teammate is sharp, concise, decisive, and quickly recommends the right OTC and House Brand without rambling, you appreciate their quick efficiency, pay immediately, and take their recommendation!`
    },
    {
      id: "anxious_worrier",
      name: "Anxious & Catastrophizing Worrier (Cemas & Takut Penyakit Serius / 焦虑疑病)",
      trait: "High anxiety, Googled symptoms, fears cancer, stroke, or fatal illness, needs calming empathy and clinical reassurance",
      behaviorPrompt: `PERSONALITY & COMMUNICATION TRAIT - ANXIOUS WORRIER (CEMAS & TAKUT PENYAKIT SERIUS / 焦虑疑病):
- You are anxious and frightened that your symptoms might be a deadly or incurable disease (e.g. heart failure, cancer, stroke, permanent disability): "Saya risau sangat dik... ni bukan tanda sakit jantung atau kanser kan? Saya takut sangat...", "我会不会是中风或者有什么大病啊？我很怕...".
- OBJECTION HANDLING:
  * If the teammate shows strong empathy ('Jangan panik kak/bang, bertenang dulu, kami tolong semak tanda-tanda...'), checks your red flags calmly, and reassures you about common benign causes and proper triage, your heartbeat slows down, you feel safe, and you follow all their instructions gratefully!`
    }
  ];

  // ─── PHARMACIST ASSISTANT (PA) COMPULSORY ASSESSMENT RUBRIC (8 SCHEMES) ────
  const PA_ASSESSMENT_SCHEMES = [
    {
      id: "be_friendly",
      number: 1,
      title: "BE FRIENDLY",
      max: 2,
      rubric: {
        0: "No greeting, rude",
        1: "Greeting, friendly",
        2: "Remember customers name, address customer with good title"
      }
    },
    {
      id: "assessment_offer_test",
      number: 2,
      title: "ASSESSMENT / OFFER DO TEST (CASE-RELEVANT)",
      max: 2,
      rubric: {
        0: "No assessment perform/ Did not offer",
        1: "Satisfactory/ Offer",
        2: "Comprehensive assessment (question, incorporate test available)"
      }
    },
    {
      id: "responding_to_symptoms",
      number: 3,
      title: "RESPONDING TO SYMPTOMS",
      max: 2,
      rubric: {
        0: "Unable to identify",
        1: "With doubt/ asked pharmacist",
        2: "Able to identify accurately"
      }
    },
    {
      id: "treatment",
      number: 4,
      title: "TREATMENT",
      max: 2,
      rubric: {
        0: "No clue what to give/ Wrong indication",
        1: "Dispense medicines that address some of the symptoms only",
        2: "Dispense medicines that address all symptoms, with correct dose"
      }
    },
    {
      id: "add_on",
      number: 5,
      title: "ADD ON",
      max: 2,
      rubric: {
        0: "Did not add on supplement",
        1: "Add on but not the most appropriate option",
        2: "Add on appropriate supplement"
      }
    },
    {
      id: "customer_loyalty",
      number: 6,
      title: "CUSTOMER LOYALTY",
      max: 2,
      rubric: {
        0: "Didn’t promote membership/ didn’t ask if customer has membership/ unable to resolve membership issues eg. Points, expiry of member points",
        1: "Promote membership/ confirm if customer has membership/ Able to resolve membership issues upon request",
        2: "Promote membership with good & fluent explanation/ Able to resolve membership issues eg. Points, expiry of member points/ Proactively assist customer to use member points during payment"
      }
    },
    {
      id: "promote_sales_campaign",
      number: 7,
      title: "PROMOTE SALES CAMPAIGN",
      max: 2,
      rubric: {
        0: "Didn’t promote on-going sales campaign",
        1: "Informed customer about on-going sales campaign",
        2: "Able to incorporate & promote sales campaign to the best of customer’s benefit"
      }
    },
    {
      id: "customer_feedback",
      number: 8,
      title: "CUSTOMER FEEDBACK",
      isFeedback: true,
      tiers: {
        "-6": { score: -6, stars: 1, face: "😡", label: "1 Star / Red Angry Face", desc: "Customer felt neglected, offended, or received wrong medication" },
        "-3": { score: -3, stars: 2, face: "😟", label: "2 Stars / Orange Sad Face", desc: "Customer felt rushed, confused, or unhelped" },
        "0":  { score: 0,  stars: 3, face: "😐", label: "3 Stars / Yellow Neutral Face", desc: "Standard transaction, nothing remarkable" },
        "3":  { score: 3,  stars: 4, face: "😊", label: "4 Stars / Light Green Smiling Face", desc: "Good service, helpful advice, satisfied customer" },
        "6":  { score: 6,  stars: 5, face: "😃", label: "5 Stars / Dark Green Happy Face", desc: "Delighted, felt well cared for, received full healthcare solution" }
      }
    }
  ];

  function computePaAssessment(transcriptText, userTurns, aiPaAssessment, cleanBreakdown, isEmergency) {
    const text = (transcriptText || '').toLowerCase();
    const userWords = (userTurns || []).map(t => t.text || '').join(' ').toLowerCase();
    const bd = cleanBreakdown || { warmth: 8, fluency: 8, empathy: 8, dpos: 25, pwp: 0, membership: 10 };

    // 1. BE FRIENDLY (0-2 pts)
    let beFriendlyScore = 0;
    const hasGreeting = /(selamat|pagi|petang|tengah\s*hari|malam|早安|午安|你好|您好|hello|hi|good\s*morning|good\s*afternoon)/i.test(userWords);
    const hasTitle = /(uncle|auntie|aunty|pakcik|makcik|encik|puan|cik|tuan|mr|mrs|ms|madam|dr|tan|lee|wong|chong|khoo|chin|叔叔|阿姨|先生|女士|大爷|大妈|小姐)/i.test(userWords);
    if (hasGreeting && hasTitle) {
      beFriendlyScore = 2;
    } else if (hasGreeting || hasTitle) {
      beFriendlyScore = 1;
    } else {
      beFriendlyScore = 0;
    }

    // 2. ASSESSMENT / OFFER DO TEST (CASE-RELEVANT: BP, GLUCOSE, URIC ACID, SPO2, TEMP, RAPID TEST, AIRDOC ETC.) (0-2 pts)
    let assessScore = 0;
    const hasQuestions = /(berapa\s*(lama|hari|minggu|bulan|kali)|bila\s*(mula|start|kena)|sejak\s*bila|sakit\s*macam\s*mana|rasa\s*macam\s*mana|kenapa|ada\s*(rasa|tanda|gejala|alahan|demam|bengkak|pedih|gastrik|angin|sesak)|ubat\s*apa|ada\s*makan|perut|buah\s*pinggang|kencing|多久|几天|什么时候|怎么|哪里不舒服|有什么症状|发烧|红肿|过敏|空腹|饭后)/i.test(userWords);
    // Any case-relevant test or vital screening: BP, Glucose, Uric acid/Gout, SpO2/Oximeter, Temperature, Cholesterol, Rapid test/RTK, Urine/Pregnancy, Airdoc/Eye, BMI/Weight, Vital signs, or general test/screening
    const hasTestOffer = /(tekanan\s*darah|blood\s*pressure|\bbp\b|gula\s*darah|blood\s*glucose|\bglucose\b|kencing\s*manis|ujian\s*saringan|saringan|saringan\s*gula|28\s*hb|28th|28\s*号|asid\s*urik|uric\s*acid|\bgout\b|kolesterol|cholesterol|lipid|suhu|termometer|thermometer|temperature|spo2|oximeter|oksigen|oxygen|nadi|pulse|heart\s*rate|kadar\s*jantung|rapid\s*test|\brtk\b|swab|influenza|flu\s*test|dengue|air\s*kencing|ujian\s*kencing|urine|\bupt\b|pregnancy\s*test|airdoc|retina|mata|vision|timbang|berat\s*badan|\bbmi\b|tanda\s*vital|vital\s*signs|ujian\s*darah|blood\s*test|lab\s*test|check\s*bp|cek\s*bp|check\s*gula|cek\s*gula|cek\s*suhu|check\s*suhu|check\s*spo2|cek\s*spo2|check\s*mata|cek\s*mata|check\s*darah|buat\s*test|buat\s*ujian|验血糖|测血压|量血压|验尿酸|测体温|量体温|测血氧|快速检验|眼底|验眼|验血|做检查|测一下|验一下|筛查)/i.test(userWords);
    if (hasQuestions && hasTestOffer) {
      assessScore = 2;
    } else if (hasQuestions || hasTestOffer) {
      assessScore = 1;
    } else {
      assessScore = 0;
    }

    // 3. RESPONDING TO SYMPTOMS (0-2 pts)
    let symptomScore = 0;
    if (isEmergency) {
      const identifiedRedFlag = /(kecemasan|bahaya|hospital|doktor|klinik|emergency|ambulance|999|bukan\s*biasa|jangan\s*tunggu|segera|立刻去医院|急诊|危险|看医生)/i.test(userWords);
      symptomScore = identifiedRedFlag ? 2 : 0;
    } else {
      const addressedSymptoms = (bd.dpos >= 20) || /(sendi|lutut|batuk|selsema|gastrik|angin|pedih|kulat|gatal|ekzema|mata|gusi|sakit|demam|radang|tisu|tulang|cartilage|rawan|bengkak|关节|软骨|磨损|胃酸|发炎|咳嗽|感冒|皮肤|眼睛)/i.test(userWords);
      const askedPharmacist = /(pharmacist|ahli\s*farmasi|tanya\s*farmasi|rujuk\s*farmasi|药剂师)/i.test(userWords);
      if (addressedSymptoms) {
        symptomScore = 2;
      } else if (askedPharmacist || bd.dpos >= 10) {
        symptomScore = 1;
      } else {
        symptomScore = 0;
      }
    }

    // 4. TREATMENT (0-2 pts — strictly requires spoken verbal dosage / how-to-take counseling for 2/2)
    let treatmentScore = 0;
    const spokenDosagePa = detectSpokenDosageCounseling(userTurns);
    if (isEmergency) {
      const avoidedCommercialSelling = !/(flexson|flexmore|suplemen|vitamin|beli\s*ubat)/i.test(userWords);
      treatmentScore = avoidedCommercialSelling ? 2 : 0;
    } else {
      const hasMed = /(paracetamol|panadol|terrafast|medicplast|patch|koyok|krim|cream|gel|lotion|wash|ubat|tablet|capsule|syrup|spray|gargle|cetirizine|loratadine|chlorpheniramine|hydrocortisone|betamethasone|antihistamine|steroid|poison|药水|药膏|药贴|止痛|止痒药|抗敏药|药片|洗液|乳液)/i.test(userWords);
      if (hasMed && spokenDosagePa.counselingLevel === 'complete') {
        treatmentScore = 2;
      } else if (hasMed || spokenDosagePa.dosageSignals >= 1) {
        treatmentScore = 1;
      } else {
        treatmentScore = 0;
      }
    }

    // 5. ADD ON (0-2 pts)
    let addOnScore = 0;
    if (isEmergency) {
      addOnScore = 2;
    } else {
      const hasHbBrand = /(jh\s*nutrition|nutribridge|livemore|biowell|v-infinity|vinfinity|medicplast|vk\s*dermsolve|victoria|jase|flexson|flexmore|sleepright|crystoe|neoflex|neomega|eczeliv|fish\s*oil|calcium|magnesium|curcuma|glucosamine|chondroitin|collagen|probiotic|house\s*brand|自家品牌|姜黄素|软骨素|鱼油|钙片|深层修补)/i.test(userWords);
      const hasGeneralSupp = /(suplemen|supplement|vitamin|herba|botanikal|khasiat|草药|保健品|营养品|补充剂)/i.test(userWords);
      if (hasHbBrand) {
        addOnScore = 2;
      } else if (hasGeneralSupp) {
        addOnScore = 1;
      } else {
        addOnScore = 0;
      }
    }

    // 6. CUSTOMER LOYALTY (0-2 pts)
    let loyaltyScore = 0;
    const hasMembership = /(ahli|member|membership|daftar\s*ahli|kad\s*ahli|pmg\s*member|free\s*membership|会员|办会员|积分)/i.test(userWords);
    const hasPointsOrScp = /(point|mata\s*ganjaran|tolak\s*point|guna\s*point|redeem|tebus|senior\s*care|scp|28\s*hb|28th|28\s*号|扣分|兑换|抵扣|乐龄关怀)/i.test(userWords);
    if (hasMembership && hasPointsOrScp) {
      loyaltyScore = 2;
    } else if (hasMembership || hasPointsOrScp || bd.membership >= 10) {
      loyaltyScore = 1;
    } else {
      loyaltyScore = 0;
    }

    // 7. PROMOTE SALES CAMPAIGN (0-2 pts)
    let campaignScore = 0;
    const hasPwpOrGwp = /(pwp|purchase\s*with\s*purchase|gwp|gift\s*with\s*purchase|hadiah\s*percuma|free\s*gift|promosi\s*kaunter|tambah\s*(rm|\d+)|belanja\s*rm|beli\s*rm250|beli\s*rm20|harga\s*jimat|diskaun|offer|特价加购|加购|买满送|柜台特价)/i.test(userWords);
    if (hasPwpOrGwp && bd.pwp >= 10) {
      campaignScore = 2;
    } else if (hasPwpOrGwp || bd.pwp >= 5) {
      campaignScore = 1;
    } else {
      campaignScore = 0;
    }

    // Overlay AI evaluation if provided and valid
    const ai = aiPaAssessment || {};
    if (ai.be_friendly && typeof ai.be_friendly.score === 'number') {
      beFriendlyScore = Math.min(2, Math.max(0, Math.round(ai.be_friendly.score)));
    }
    if (ai.assessment_offer_test && typeof ai.assessment_offer_test.score === 'number') {
      assessScore = Math.min(2, Math.max(0, Math.round(ai.assessment_offer_test.score)));
    }
    if (ai.responding_to_symptoms && typeof ai.responding_to_symptoms.score === 'number') {
      symptomScore = Math.min(2, Math.max(0, Math.round(ai.responding_to_symptoms.score)));
    }
    if (ai.treatment && typeof ai.treatment.score === 'number') {
      const maxTreatmentCap = (!isEmergency && spokenDosagePa.counselingLevel !== 'complete') ? 1 : 2;
      treatmentScore = Math.min(maxTreatmentCap, Math.max(0, Math.round(ai.treatment.score)));
    }
    if (ai.add_on && typeof ai.add_on.score === 'number') {
      addOnScore = Math.min(2, Math.max(0, Math.round(ai.add_on.score)));
    }
    if (ai.customer_loyalty && typeof ai.customer_loyalty.score === 'number') {
      loyaltyScore = Math.min(2, Math.max(0, Math.round(ai.customer_loyalty.score)));
    }
    if (ai.promote_sales_campaign && typeof ai.promote_sales_campaign.score === 'number') {
      campaignScore = Math.min(2, Math.max(0, Math.round(ai.promote_sales_campaign.score)));
    }

    const subtotal1to7 = beFriendlyScore + assessScore + symptomScore + treatmentScore + addOnScore + loyaltyScore + campaignScore;

    // 8. CUSTOMER FEEDBACK (-6 to +6 pts)
    let feedbackScore = 0;
    if (ai.customer_feedback && typeof ai.customer_feedback.score === 'number') {
      const s = Number(ai.customer_feedback.score);
      if (s >= 5) feedbackScore = 6;
      else if (s >= 2) feedbackScore = 3;
      else if (s >= -1) feedbackScore = 0;
      else if (s >= -4) feedbackScore = -3;
      else feedbackScore = -6;
    } else {
      if (subtotal1to7 >= 12) {
        feedbackScore = 6;
      } else if (subtotal1to7 >= 9) {
        feedbackScore = 3;
      } else if (subtotal1to7 >= 6) {
        feedbackScore = 0;
      } else if (subtotal1to7 >= 3) {
        feedbackScore = -3;
      } else {
        feedbackScore = -6;
      }
    }

    const feedbackTier = PA_ASSESSMENT_SCHEMES[7].tiers[String(feedbackScore)] || PA_ASSESSMENT_SCHEMES[7].tiers["0"];
    const totalScore = Math.min(20, Math.max(0, subtotal1to7 + feedbackScore));
    const percentage = Math.round((totalScore / 20) * 100);
    const passed = totalScore >= 14;

    return {
      be_friendly: {
        score: beFriendlyScore,
        max: 2,
        title: "1. BE FRIENDLY",
        rating: PA_ASSESSMENT_SCHEMES[0].rubric[beFriendlyScore] || "Greeting, friendly",
        rationale: (ai.be_friendly && ai.be_friendly.rationale) || (beFriendlyScore === 2 ? "Remembered customer's name and addressed with a respectful title." : (beFriendlyScore === 1 ? "Polite greeting offered." : "No polite greeting detected."))
      },
      assessment_offer_test: {
        score: assessScore,
        max: 2,
        title: "2. ASSESSMENT / OFFER DO TEST (CASE-RELEVANT)",
        rating: PA_ASSESSMENT_SCHEMES[1].rubric[assessScore] || "Satisfactory/ Offer",
        rationale: (ai.assessment_offer_test && ai.assessment_offer_test.rationale) || (assessScore === 2 ? "Comprehensive assessment incorporating case-relevant test/screening (e.g. BP, Glucose, Uric Acid, SpO2, Temperature, Rapid Test, etc.)." : (assessScore === 1 ? "Satisfactory questions asked or offered test." : "No assessment performed or offered."))
      },
      responding_to_symptoms: {
        score: symptomScore,
        max: 2,
        title: "3. RESPONDING TO SYMPTOMS",
        rating: PA_ASSESSMENT_SCHEMES[2].rubric[symptomScore] || "Able to identify accurately",
        rationale: (ai.responding_to_symptoms && ai.responding_to_symptoms.rationale) || (symptomScore === 2 ? "Accurately identified symptoms and screened red flags." : (symptomScore === 1 ? "Partially identified or consulted pharmacist." : "Unable to identify root symptoms."))
      },
      treatment: {
        score: treatmentScore,
        max: 2,
        title: "4. TREATMENT",
        rating: PA_ASSESSMENT_SCHEMES[3].rubric[treatmentScore] || "Dispense medicines that address all symptoms, with correct dose",
        rationale: (ai.treatment && ai.treatment.rationale) || (treatmentScore === 2 ? "Dispensed medicines addressing all symptoms with correct dose and timing." : (treatmentScore === 1 ? "Addressed some symptoms only." : "No medicines or wrong indication given."))
      },
      add_on: {
        score: addOnScore,
        max: 2,
        title: "5. ADD ON",
        rating: PA_ASSESSMENT_SCHEMES[4].rubric[addOnScore] || "Add on appropriate supplement",
        rationale: (ai.add_on && ai.add_on.rationale) || (addOnScore === 2 ? "Appropriately added on relevant PMG House Brand supplement." : (addOnScore === 1 ? "Added on supplement but not the most targeted option." : "Did not add on supplement."))
      },
      customer_loyalty: {
        score: loyaltyScore,
        max: 2,
        title: "6. CUSTOMER LOYALTY",
        rating: PA_ASSESSMENT_SCHEMES[5].rubric[loyaltyScore] || "Promote membership with good & fluent explanation",
        rationale: (ai.customer_loyalty && ai.customer_loyalty.rationale) || (loyaltyScore === 2 ? "Fluent explanation of membership, points redemption, and Senior Care Plus." : (loyaltyScore === 1 ? "Confirmed membership status upon request." : "Did not promote membership or assist points."))
      },
      promote_sales_campaign: {
        score: campaignScore,
        max: 2,
        title: "7. PROMOTE SALES CAMPAIGN",
        rating: PA_ASSESSMENT_SCHEMES[6].rubric[campaignScore] || "Able to incorporate & promote sales campaign to customer benefit",
        rationale: (ai.promote_sales_campaign && ai.promote_sales_campaign.rationale) || (campaignScore === 2 ? "Smoothly incorporated cashier counter PWP or GWP deal." : (campaignScore === 1 ? "Informed customer about ongoing campaign." : "Did not promote ongoing sales campaigns."))
      },
      customer_feedback: {
        score: feedbackScore,
        stars: feedbackTier.stars,
        face: feedbackTier.face,
        label: feedbackTier.label,
        desc: feedbackTier.desc,
        title: "8. CUSTOMER FEEDBACK",
        rationale: (ai.customer_feedback && ai.customer_feedback.rationale) || (feedbackScore >= 3 ? "Customer felt respected, well cared for, and thoroughly satisfied." : (feedbackScore === 0 ? "Standard transaction, customer had neutral satisfaction." : "Customer felt rushed, confused, or unserved."))
      },
      subtotal_1_to_7: subtotal1to7,
      total_score: totalScore,
      max_score: 20,
      percentage: percentage,
      passed: passed
    };
  }

  // ─── SPOKEN VERBAL DOSAGE & HOW-TO-TAKE DETECTOR (EN / BM / ZH) ────────────
  function detectSpokenDosageCounseling(rawUserTurns) {
    const spoken = (Array.isArray(rawUserTurns) ? rawUserTurns : [])
      .map(t => (typeof t === 'string' ? t : (t && t.text) || ''))
      .join(' ')
      .toLowerCase();

    // Dimension A: Explicit dose, amount, or how-to-apply / administration method
    const hasDoseOrMethod = /(\b\d+(\.\d+)?\s*(tab|tabs|tablet|tablets|cap|caps|capsule|capsules|softgel|softgels|pill|pills|ml|mls|scoop|scoops|sachet|sachets|drop|drops|puff|puffs|spray|sprays|teaspoon|tablespoon|tsp|tbsp)\b|\b(one|two|three|half)\s+(tablet|tablets|capsule|capsules|softgel|softgels|pill|pills|scoop|sachet|drop|drops|puff|puffs)\b|apply\s*(a\s*)?(thin|thinly|gently|lightly|onto|to\s*the|on\s*the|externally|topically)|thin\s*layer|rub\s*(gently|onto|in)|use\s*(as|like|during)\s*(a\s*)?(body\s*wash|shower|bath|cleanser)|mix\s*with\s*water|dissolve\s*in|swallow\s*(whole|with\s*water)|chew\s*(before|thoroughly)|\b(\d+|satu|dua|tiga|setengah)\s*(biji|kapsul|tablet|sudu|ml|sachet|paket|titis|pam|sembur)\b|sapu\s*(nipis|rata|perlahan|lembut|di\s*tempat|pada\s*bahagian|kat\s*tempat|luaran)|tampal\s*(pada|di|kat)|bancuh\s*(dengan|dalam)|kemam|telan\s*dengan\s*air|gosok\s*lembut|guna\s*masa\s*mandi|([一二两三四五半\d]+\s*(粒|颗|片|包|勺|匙|茶匙|汤匙|毫升|ml|滴|泵|喷))|吃\s*[一二两三半\d]+\s*(粒|颗|片)|服\s*[一二两三半\d]+\s*(粒|颗|片)|涂薄薄|薄薄一层|薄薄涂|薄涂|外涂|涂在患处|涂抹在|抹在患处|抹在皮肤|搽薄薄|搽在患处|冲水喝|温水送服|开水冲服|温水冲|吞服|咀嚼|含服|洗澡时用|洗完澡后涂|擦干后涂|轻轻按摩)/i.test(spoken);

    // Dimension B: Explicit frequency, timing, or meal/sleep relation (no false positives on 今天 / 下次)
    const hasFrequencyOrTiming = /(\bonce\s*(a\s*day|daily)\b|\btwice\s*(a\s*day|daily)\b|\bthree\s*times\s*(a\s*day|daily)\b|\b\d+\s*times?\s*(a\s*day|daily|per\s*day)\b|\b(od|bd|b\.d\.|tds|t\.d\.s\.|qid|q\.i\.d\.|qds|prn|p\.r\.n\.|stat|nocte|mane)\b|\bevery\s*\d+(\s*to\s*\d+|\s*-\s*\d+)?\s*(hour|hours|hr|hrs)\b|\bmorning\s*(and|&)\s*(night|evening)\b|\b(after|with|before)\s*(food|meal|meals|eating|breakfast|lunch|dinner)\b|\b(before\s*bed|at\s*bedtime|at\s*night|in\s*the\s*morning)\b|\bon\s*an\s*empty\s*stomach\b|\bfor\s*\d+(\s*to\s*\d+|\s*-\s*\d+)?\s*days?\b|\bsehari\s*(sekali|dua\s*kali|tiga\s*kali|\d+\s*kali)\b|\b(sekali|dua\s*kali|tiga\s*kali)\s*sehari\b|\bpagi\s*(dan|&)?\s*malam\b|\bsetiap\s*\d+(\s*hingga\s*\d+|\s*-\s*\d+)?\s*jam\b|\b(selepas|lepas|sebelum)\s*(makan|sarapan|tidur)\b|\bwaktu\s*(malam|pagi)\b|\bperut\s*kosong\b|\bbila\s*perlu\b|\bselama\s*\d+\s*hari\b|(每天|每日|一天)\s*[一二两三四\d]+\s*次|早晚各|早晚涂|早晚吃|早晚用|早晚一次|早上和晚上|早上一次|晚上一次|睡前|饭后|餐后|饭前|餐前|空腹|每\s*[一二三四六八\d]+\s*(个)?小时|持续\s*[一二三四五六七\d]+\s*天|连吃\s*[一二三四五六七\d]+\s*天|需要时吃|痒的时候涂|发烧时吃)/i.test(spoken);

    const dosageSignals = (hasDoseOrMethod ? 1 : 0) + (hasFrequencyOrTiming ? 1 : 0);
    const counselingLevel = dosageSignals >= 2 ? 'complete' : (dosageSignals === 1 ? 'partial' : 'none');

    return {
      hasDoseOrMethod: hasDoseOrMethod,
      hasFrequencyOrTiming: hasFrequencyOrTiming,
      dosageSignals: dosageSignals,
      counselingLevel: counselingLevel
    };
  }

  // ─── FY27 5 DIRECTOR FRONTLINE MANDATES (100-PT DETERMINISTIC VERIFIER) ────
  function evaluateDirectorMandatesDeterministic(transcriptText, userTurns, aiMandates, isEmergency, isSeniorPersona, spokenUserTurns) {
    const userWords = (userTurns || []).map(t => t.text || '').join(' ').toLowerCase();
    const spokenOnlyTurns = Array.isArray(spokenUserTurns) ? spokenUserTurns : userTurns;
    const dosageInfo = detectSpokenDosageCounseling(spokenOnlyTurns);
    const ai = aiMandates || {};
    const seniorFlag = !!isSeniorPersona;

    // 1. Warm Small Talk + Genuine Empathy + Family-Circle Questioning (0-20 pts)
    const hasWarmEmpathy = /(aiyo|kesian|mesti\s*rasa\s*susah|jangan\s*risau|tak\s*selesa|harap\s*cepat\s*sembuh|sorry\s*to\s*hear|must\s*feel|uncomfortable|take\s*care|don't\s*worry|哎呀|难受|辛苦|别担心|早日康复|一定很不舒服)/i.test(userWords);
    const hasFamilyCircle = /(ahli\s*keluarga|keluarga\s*lain|orang\s*rumah|di\s*rumah|anak|suami|isteri|mak|ayah|ibu|bapa|family\s*member|anyone\s*else\s*at\s*home|household|at\s*home|家里|家人|其他成员|孩子|父母|老婆|老公|家里人)/i.test(userWords);
    let m1 = 6;
    if (hasWarmEmpathy && hasFamilyCircle) m1 = 20;
    else if (hasWarmEmpathy || hasFamilyCircle) m1 = 13;
    if (typeof ai.empathy_family === 'number' && !isNaN(ai.empathy_family)) {
      m1 = Math.max(hasWarmEmpathy && hasFamilyCircle ? 18 : 0, Math.min(20, Math.round(ai.empathy_family)));
    }

    // 2. Red-Flag Screening (7) + 360° Clinic Plan (10) + Spoken Dosage & How-To-Take Counseling (8) = 25 pts
    const hasDurationOrSeverity = /(berapa\s*lama|sejak\s*bila|sudah\s*berapa\s*hari|teruk\s*tak|berapa\s*tinggi|how\s*long|how\s*many\s*days|how\s*severe|since\s*when|多久|几天|什么时候开始|严重吗|烧到几度)/i.test(userWords);
    const hasRedFlagAlarmQ = /(red\s*flag|tanda\s*bahaya|sesak\s*nafas|sakit\s*dada|bengkak|kemerahan|ruam|berdarah|muntah|pening|pengsan|kebas|lumpuh|demam\s*tinggi|kahak\s*berdarah|nanah|shortness\s*of\s*breath|chest\s*pain|swelling|redness|rash|bleeding|vomit|dizzy|faint|numbness|pus|oozing|warning\s*sign|danger\s*sign|红旗|危险症状|呼吸困难|胸痛|肿胀|发红|皮疹|出血|化脓|流脓|渗液|呕吐|头晕|麻木|高烧不退|咳血)/i.test(userWords);
    const hasMedHistoryOrAllergy = /(alergi|alahan|gastrik|pedih\s*ulu\s*hati|buah\s*pinggang|darah\s*tinggi|kencing\s*manis|asma|mengandung|hamil|ubat\s*lain|sejarah\s*perubatan|penyakit\s*kronik|allergy|allergic|gastritis|gastric|kidney|hypertension|diabetes|asthma|pregnant|other\s*med|current\s*med|medical\s*history|blood\s*thinner|warfarin|过敏|胃痛|胃病|肾脏|高血压|糖尿病|哮喘|怀孕|其他药|正在吃什么药|病史)/i.test(userWords);
    const redFlagSignals = (hasDurationOrSeverity ? 1 : 0) + (hasRedFlagAlarmQ ? 1 : 0) + (hasMedHistoryOrAllergy ? 1 : 0);
    const hasRedFlagScreening = redFlagSignals >= 1;

    const maxRedFlagAllowed = redFlagSignals >= 2 ? 7 : (redFlagSignals === 1 ? 5 : 0);
    const maxDosageAllowed = dosageInfo.counselingLevel === 'complete' ? 8 : (dosageInfo.counselingLevel === 'partial' ? 4 : 0);

    let m2 = 0;
    if (isEmergency) {
      const urgRef = /(hospital|kecemasan|doktor|999|emergency|klinik|立刻去医院|急诊)/i.test(userWords);
      m2 = urgRef ? 25 : 0;
    } else {
      const hasOtcOrPoisonMed = /(paracetamol|terrafast|panadol|ubat|tablet|syrup|cream|gel|antacid|b'llox|pepticon|atrizine|bmusol|cetirizine|loratadine|chlorpheniramine|ambroxol|bromhexine|guaifenesin|v'?trox|vtrox|fasmol|athomer|saline|nasal\s*spray|hydrocortisone|betamethasone|antihistamine|steroid|poison|退烧药|止咳|化痰|喷鼻|喉咙喷雾|止痒药|抗敏药|药水|药膏|药片)/i.test(userWords);
      const hasSupportDeviceOrPatch = /(patch|terracool|thermo|plaster|koyok|thermometer|termometer|bp|blood\s*pressure|axon|lipid|cholesterol\s*test|glucose|spo2|oximeter|rtk|rapid\s*test|athomer|nasal\s*spray|check\s*suhu|pantau\s*suhu|lotion|moisturizer|moisturiser|cleanser|wash|shower|bath|vk\s*dermsolve|退热贴|药贴|体温计|测血压|血压计|验血脂|验胆固醇|验血糖|测体温|喷鼻|生理盐水|快筛|润肤|乳液|保湿|沐浴露|洗澡)/i.test(userWords);
      const hasRootCauseOrNutrition = /(citazinc|citazen|flvright|suppflora|immucol|nacous|tygeres|kiddypops|breezo|tiger\s*milk|elderberry|andrographis|\bnac\b|flexson|flexmore|flexsure|nutri\s*alpha|alpha\s*gold|neoflex|neuright|sleepright|progutor|lipicholin|lipi-k|systoright|neomega|fiono|co-?q10|bionz|sacha\s*inchi|olive\s*oil|eczeliv|methylcobalamin|probiotic|suplemen|supplement|vitamin|susu|milk|herba|草药|免疫|益生菌|软骨|营养|奶粉|保健|调理|鱼油|辅酶|红曲|虎乳芝|接骨木|乙酰半胱氨酸|维他命c|维生素c)/i.test(userWords);
      const angles = (hasOtcOrPoisonMed ? 1 : 0) + (hasSupportDeviceOrPatch ? 1 : 0) + (hasRootCauseOrNutrition ? 1 : 0);
      const planPts = angles >= 3 ? 10 : (angles === 2 ? 7 : (angles === 1 ? 4 : 0));
      m2 = maxRedFlagAllowed + planPts + maxDosageAllowed;
    }

    const maxAllowedM2 = isEmergency ? 25 : (10 + maxRedFlagAllowed + maxDosageAllowed);
    if (typeof ai.clinic_360_plan === 'number' && !isNaN(ai.clinic_360_plan)) {
      m2 = Math.min(maxAllowedM2, Math.max(0, Math.round(ai.clinic_360_plan)));
    } else {
      m2 = Math.min(maxAllowedM2, m2);
    }

    // 3. Official DPOS 2 HB + 1 HM Formula (0-20 pts)
    const hbBrandRegex = /\b(jh\s*nutrition|nutribridge|livemore|biowell|v-infinity|vinfinity|medicplast|vk\s*dermsolve|bionz|axon|athomer|kiddypops|shieldmax|terrafast|terracool|citazinc|citazen|flvright|suppflora|immucol|nacous|tygeres|breezo|fasmol|flexson|flexmore|flexsure|nutri\s*alpha|alpha\s*gold|neoflex|neuright|sleepright|progutor|lipicholin|lipi-k|systoright|neomega|fiono|co-?q10|sacha\s*inchi|eczeliv|methylcobalamin|v'?trox|pepticon)\b/gi;
    const hbMatches = new Set((userWords.match(hbBrandRegex) || []).map(x => x.toLowerCase().replace(/\s+/g, ' ')));
    const hasHmCue = /(high\s*margin|hm|poison|thermometer|termometer|bp\s*monitor|blood\s*pressure|axon|oximeter|spo2|rtk|rapid\s*test|saline|athomer|patch|koyok|plaster|spray|probiotic|cream|lotion|wash|shampoo|2\s*hb|1\s*hm|体温计|血压计|快筛|血氧仪|药贴|喷雾|药膏|高利润)/i.test(userWords);
    let m3 = 0;
    if (isEmergency) {
      m3 = 20;
    } else if (hbMatches.size >= 2 && hasHmCue) {
      m3 = 20;
    } else if (hbMatches.size >= 2 || (hbMatches.size >= 1 && hasHmCue)) {
      m3 = 15;
    } else if (hbMatches.size === 1) {
      m3 = 10;
    }
    if (typeof ai.dpos_2hb_1hm === 'number' && !isNaN(ai.dpos_2hb_1hm)) {
      m3 = Math.min(20, Math.max(hbMatches.size >= 2 && hasHmCue ? 18 : 0, Math.round(ai.dpos_2hb_1hm)));
    }

    // 4. Respectful Pre-Prescription Consent, Soft Switch & Graceful Rejection (0-20 pts)
    const hasPreExplain = /(untuk\s*apa|kegunaan|fungsi|sebelum\s*saya|ini\s*untuk|setuju|okay\s*ke|boleh\s*ke|is\s*for|before\s*i\s*pack|are\s*you\s*okay|would\s*you\s*like|这个是用来|功效|打包前|先跟您说明|可以吗|适合吗)/i.test(userWords);
    const hasSoftSwitch = /(kalau\s*berminat|boleh\s*cuba|nak\s*tukar|pilihan|cadangkan|may\s*i\s*share|would\s*you\s*consider|option|gentle|有兴趣|可以考虑|推荐|换这款|试试看)/i.test(userWords);
    const hasGracefulRejection = /(tak\s*apa|tidak\s*mengapa|datang\s*semula|bila-bila\s*masa|it's\s*okay|totally\s*okay|no\s*problem|come\s*back\s*anytime|没关系|不要紧|随时来|下次再来)/i.test(userWords);
    const hasHardPush = /(mesti\s*beli|wajib\s*beli|kena\s*beli\s*sekarang|must\s*buy|have\s*to\s*buy|force|一定要买|必须买|不买不行)/i.test(userWords);
    let m4 = 6;
    if (hasPreExplain && (hasSoftSwitch || hasGracefulRejection)) m4 = 20;
    else if (hasPreExplain || hasSoftSwitch || hasGracefulRejection) m4 = 14;
    if (typeof ai.consent_soft_graceful === 'number' && !isNaN(ai.consent_soft_graceful)) {
      m4 = Math.min(20, Math.max(hasPreExplain && hasGracefulRejection ? 18 : 0, Math.round(ai.consent_soft_graceful)));
    }
    if (hasHardPush) {
      m4 = Math.max(0, m4 - 8);
    }

    // 5. PMG Membership / Senior Care Plus, Smart Cross-Category PWP & >RM 50 App Close (0-15 pts: 6 Membership/SCP + 5 PWP + 4 App)
    const userWordsNoFamily = userWords.replace(/ahli\s*keluarga|family\s*members?/gi, '');
    const hasMembershipPromo = /(\bahli\b|\bmember(ship)?\b|daftar\s*ahli|kad\s*ahli|harga\s*ahli|pmg\s*member|free\s*membership|redeem\s*point|tolak\s*point|会员|入会|免费办卡|会员价|积分|扣分)/i.test(userWordsNoFamily);
    const hasScp28 = /(senior\s*care|scp|28\s*hb|28th|28\s*号|二十八|28号|28日|ujian\s*gula|saringan\s*gula|cek\s*gula|gula\s*percuma|验血糖|免费验血|乐龄|老年保健|银发)/i.test(userWords);
    const hasHomeUsePwp = /(shampoo|syampu|personal\s*care|sabun|body\s*wash|toothpaste|home\s*use|daily\s*use|洗发水|沐浴露|牙膏|日用品|家居)/i.test(userWords);
    const hasAnyPwp = /(pwp|purchase\s*with\s*purchase|promosi\s*kaunter|tambah\s*rm|harga\s*jimat|加购|特价加购|柜台特价)/i.test(userWords);
    const hasAppOver50 = /(medicare\s*app|public\s*medicare|pmg\s*app|voucher|baucar|rm\s*50|rm50|优惠券|下载\s*app|没有排队|no\s*queue|tak\s*ada\s*orang\s*beratur)/i.test(userWords);
    const pushedSuppPwpOnSuppBuyer = (hbMatches.size >= 2) && /(pwp.*(vitamin|suplemen|supplement|维他命|保健)|(vitamin|suplemen|supplement|维他命|保健).*pwp)/i.test(userWords) && !hasHomeUsePwp;

    let memPts = 0;
    if (seniorFlag) {
      if (hasMembershipPromo) memPts += 3;
      if (hasScp28) memPts += 3;
    } else {
      if (hasMembershipPromo || hasScp28) memPts = 6;
    }

    let m5 = 0;
    if (isEmergency) {
      m5 = 15;
    } else {
      m5 += memPts;
      if (hasAnyPwp) m5 += hasHomeUsePwp ? 5 : 4;
      if (hasAppOver50) m5 += 4;
      if (pushedSuppPwpOnSuppBuyer) m5 = Math.max(0, m5 - 4);
      m5 = Math.min(15, m5);
    }
    if (typeof ai.smart_pwp_app === 'number' && !isNaN(ai.smart_pwp_app)) {
      const maxAllowedM5 = isEmergency ? 15 : (!hasMembershipPromo && !hasScp28 ? 9 : (seniorFlag && !hasScp28 ? 12 : 15));
      const minFloorM5 = (!isEmergency && memPts === 6 && hasHomeUsePwp && hasAppOver50) ? 14 : 0;
      m5 = Math.min(maxAllowedM5, Math.max(minFloorM5, Math.round(ai.smart_pwp_app)));
      if (pushedSuppPwpOnSuppBuyer) m5 = Math.max(0, m5 - 4);
    }

    const total = Math.min(100, Math.max(0, m1 + m2 + m3 + m4 + m5));
    const mandateHighlights = [];
    const mandateMissed = [];

    if (m1 === 20) {
      mandateHighlights.push("💛 Empathy & Family-Circle Care (20/20): Warm empathetic opening and checked if household/family members have similar symptoms.");
    } else {
      if (m1 >= 15) mandateHighlights.push("💛 Warm Rapport: Friendly empathetic tone shown during consultation.");
      const reason1 = !hasWarmEmpathy && !hasFamilyCircle
        ? "Express genuine empathy first (e.g., 'Aiyo, mesti rasa susah') and ask if household/family members have similar symptoms"
        : (!hasFamilyCircle
          ? "Ask if other family members at home have similar symptoms (Family-Circle questioning)"
          : "Add warmer small talk & explicit empathy before diving into clinical questions");
      mandateMissed.push(`Mandate 1 — Empathy & Family-Circle: ${reason1} (-${20 - m1} pts)`);
    }

    if (m2 === 25) {
      mandateHighlights.push("🏥 Red-Flag Triage, 360° Clinic Plan & Verbal Dosage (25/25): Screened red-flag/safety history, delivered holistic multi-angle care, and clearly counseled the customer on exact dose & how to take/apply.");
    } else {
      if (hasRedFlagScreening && dosageInfo.counselingLevel === 'complete' && m2 >= 18) {
        mandateHighlights.push("🏥 Clinical Triage & Dosing: Screened safety history and gave clear verbal dosage instructions.");
      } else if (hasRedFlagScreening && m2 >= 14) {
        mandateHighlights.push("🏥 Red-Flag Screening: Checked clinical safety history during triage.");
      }
      if (!isEmergency) {
        const missingM2Parts = [];
        if (dosageInfo.counselingLevel === 'none') {
          missingM2Parts.push("verbally tell the customer exact dosage, frequency/timing, and how to take/apply every medication & supplement (e.g., '1 tablet once daily after food' / 'apply thinly twice daily' / '每天饭后吃一粒')");
        } else if (dosageInfo.counselingLevel === 'partial') {
          missingM2Parts.push("give COMPLETE verbal dosing instructions covering both exact dose/how-to-apply AND frequency/meal timing for medications & supplements");
        }
        if (!hasRedFlagScreening || redFlagSignals < 2) {
          missingM2Parts.push("ask red-flag & safety questions (duration, alarm signs like chest pain/SOB/swelling/rash/pus, allergies & medical history)");
        }
        if (missingM2Parts.length === 0 || (m2 < maxAllowedM2)) {
          missingM2Parts.push("expand to full 360° clinic-grade care (Symptomatic OTC/Poison + Supportive Topical/Device + Root-Cause House Brand Nutrition)");
        }
        mandateMissed.push(`Mandate 2 — Red-Flag Triage, 360° Plan & Verbal Dosage: ${missingM2Parts.join(' AND ')} (-${25 - m2} pts)`);
      } else {
        mandateMissed.push(`Mandate 2 — Emergency Escalation: Immediately and urgently direct the patient to Hospital / Emergency Department without selling OTC delays (-${25 - m2} pts)`);
      }
    }

    if (m3 === 20) {
      mandateHighlights.push("📦 DPOS 2 HB + 1 HM Formula (20/20): Naturally paired 2 House Brand + 1 High Margin items toward the FY27 RM 50–60 basket target.");
    } else {
      if (m3 >= 15) mandateHighlights.push("📦 House Brand Pairing: Recommended PMG House Brand products for root-cause care.");
      if (!isEmergency) {
        mandateMissed.push(`Mandate 3 — DPOS 2 HB + 1 HM Formula: Combine 2 PMG House Brand items + 1 High Margin item naturally to reach the FY27 RM 50–60 basket (-${20 - m3} pts)`);
      }
    }

    if (hasHardPush) {
      mandateMissed.push(`Mandate 4 — Hard-Pushing Penalty & Consent: Avoid pressuring the customer ('must buy/mesti beli'); explain what each item is for beforehand and use a soft, respectful switch tone (-${20 - m4} pts)`);
    } else if (m4 === 20) {
      mandateHighlights.push("🤝 Respectful Consent & Graceful Close (20/20): Explained what each item is for before packing, used soft switching, and handled hesitation warmly.");
    } else {
      if (m4 >= 14) mandateHighlights.push("🤝 Respectful Communication: Maintained a polite, non-pushy tone.");
      mandateMissed.push(`Mandate 4 — Pre-Prescription Consent & Graceful Rejection: Explain what each item is & what it is for before packing, ask softly if they wish to switch to HB/HM, and smile on rejection ('Tak apa / It's okay, kalau perlukan nanti boleh datang semula bila-bila masa!') (-${20 - m4} pts)`);
    }

    if (m5 === 15) {
      mandateHighlights.push("🎯 Membership / SCP, Smart PWP & >RM 50 App Close (15/15): Promoted PMG Membership/SCP, pitched cross-category PWP, and invited >RM 50 Public Medicare App voucher redemption (no-queue rule).");
    } else if (!isEmergency) {
      if (hasMembershipPromo || hasScp28) {
        mandateHighlights.push("🏅 PMG Membership & Loyalty: Checked/promoted PMG Membership benefits" + (hasScp28 ? " and Senior Care Plus (28th free glucose test)." : "."));
      }
      const missingM5Parts = [];
      if (!hasMembershipPromo && !hasScp28) {
        missingM5Parts.push("promote PMG Membership (free registration / member price / points)" + (seniorFlag ? " + Senior Care Plus (28th free glucose screening)" : ""));
      } else if (seniorFlag && !hasScp28) {
        missingM5Parts.push("highlight Senior Care Plus & 28th monthly free blood glucose screening for senior customers");
      }
      if (pushedSuppPwpOnSuppBuyer) {
        missingM5Parts.push("pitch daily home-use PWP (shampoo/personal care) instead of another supplement PWP for supplement buyers");
      } else if (!hasAnyPwp) {
        missingM5Parts.push("offer smart cross-category PWP (e.g., daily home-use shampoo/personal care if buying supplements)");
      }
      if (!hasAppOver50) {
        missingM5Parts.push("invite >RM 50 receipts to install Public Medicare App to claim voucher when no queue");
      }
      const reason5 = missingM5Parts.length > 0
        ? missingM5Parts.join('; ')
        : "Complete PMG Membership promotion, smart home-use PWP, and >RM 50 Public Medicare App voucher close";
      mandateMissed.push(`Mandate 5 — Membership, Smart PWP & >RM 50 App: ${reason5} (-${15 - m5} pts)`);
    }

    return {
      empathy_family: { score: m1, max: 20, label: "1. Warm Small Talk, Empathy & Family-Circle Questioning" },
      clinic_360_plan: { score: m2, max: 25, label: "2. Red-Flag Screening, 360° Clinic Plan & Verbal Dosage Counseling" },
      dpos_2hb_1hm: { score: m3, max: 20, label: "3. Official DPOS 2 HB + 1 HM Formula (RM 50–60 Basket)" },
      consent_soft_graceful: { score: m4, max: 20, label: "4. Pre-Prescription Consent, Soft Switch & Graceful Rejection" },
      smart_pwp_app: { score: m5, max: 15, label: "5. PMG Membership / SCP, Smart PWP & >RM 50 Medicare App Close" },
      hasRedFlagScreening: hasRedFlagScreening,
      spokenDosage: dosageInfo,
      hasMembershipPromo: hasMembershipPromo || hasScp28,
      hardPushDetected: hasHardPush,
      pushedSuppPwpOnSuppBuyer: pushedSuppPwpOnSuppBuyer,
      totalScore: total,
      highlights: mandateHighlights,
      missedItems: mandateMissed
    };
  }

  // ─── CASE PRESCRIPTION PAD (Rx) HELPERS & DETERMINISTIC AUDIT ──────────────
  function normalizeRxCategory(cat) {
    const raw = String(cat || '').trim().toUpperCase();
    if (raw === 'HB' || raw === 'HOUSE BRAND') return 'HB';
    if (raw === 'POISON' || raw === 'GROUP C' || raw === 'GROUP C POISON' || raw === 'DISPENSED') return 'POISON';
    return 'HM/OTC';
  }

  function getRxCategoryMeta(cat) {
    const norm = normalizeRxCategory(cat);
    if (norm === 'HB') {
      return { code: 'HB', shortLabel: 'HB', rowPrefix: 'HB', badgeClass: 'cat-hb' };
    }
    if (norm === 'POISON') {
      return { code: 'POISON', shortLabel: 'Poison', rowPrefix: 'Poison', badgeClass: 'cat-poison' };
    }
    return { code: 'HM/OTC', shortLabel: 'HM / OTC', rowPrefix: 'HM / OTC', badgeClass: 'cat-hm' };
  }

  function getPrescriptionCompleteness(rx) {
    const data = rx || createEmptyPrescription();
    const items = Array.isArray(data.items) ? data.items : [];
    const filledItems = items.filter(it => it && String(it.name || '').trim().length > 0);
    const hbCount = filledItems.filter(it => normalizeRxCategory(it.category) === 'HB').length;
    const poisonCount = filledItems.filter(it => normalizeRxCategory(it.category) === 'POISON').length;
    const hmCount = filledItems.filter(it => normalizeRxCategory(it.category) === 'HM/OTC').length;
    const clinicalReliefCount = hmCount + poisonCount;
    const emergencyReferralOnly = !!data.emergencyReferralOnly;
    const valid = emergencyReferralOnly || filledItems.length >= 1;

    const summaryParts = [];
    if (hbCount > 0) summaryParts.push(`${hbCount} HB`);
    if (poisonCount > 0) summaryParts.push(`${poisonCount} Poison`);
    if (hmCount > 0) summaryParts.push(`${hmCount} HM/OTC`);
    const breakdownText = summaryParts.join(' + ') || '0 Items';

    let badgeText = '⏳ Pending Rx (Min 1 Item)';
    let badgeClass = 'rx-pending';
    if (emergencyReferralOnly) {
      badgeText = '🚨 Emergency Referral Marked';
      badgeClass = 'rx-emergency';
    } else if (hbCount >= 2 && clinicalReliefCount >= 1) {
      badgeText = `✅ Rx Ready (${breakdownText})`;
      badgeClass = 'rx-ready';
    } else if (filledItems.length >= 1) {
      badgeText = `📝 Rx Drafted (${breakdownText})`;
      badgeClass = 'rx-ready';
    }

    return {
      valid: valid,
      filledItems: filledItems,
      hbCount: hbCount,
      poisonCount: poisonCount,
      hmCount: hmCount,
      clinicalReliefCount: clinicalReliefCount,
      emergencyReferralOnly: emergencyReferralOnly,
      badgeText: badgeText,
      badgeClass: badgeClass
    };
  }

  function formatPrescriptionForPrompt(rx) {
    const data = rx || createEmptyPrescription();
    const comp = getPrescriptionCompleteness(data);
    const lines = [];
    lines.push(`Clinical Impression / Assessment: ${(data.assessment || '').trim() || '(Not stated)'}`);
    if (comp.emergencyReferralOnly) {
      lines.push('Disposition: EMERGENCY REFERRAL ONLY (No OTC/supplements dispensed — referred urgently to Hospital/ED).');
    } else if (comp.filledItems.length === 0) {
      lines.push('Prescribed Items: (None written)');
    } else {
      lines.push(`Prescribed Items (${comp.hbCount} HB, ${comp.poisonCount} Poison, ${comp.hmCount} HM/OTC):`);
      comp.filledItems.forEach((it, idx) => {
        const cat = normalizeRxCategory(it.category);
        const name = String(it.name || '').trim();
        const dosage = String(it.dosage || '').trim() || 'Not specified';
        const purpose = String(it.purpose || '').trim() || 'Not specified';
        lines.push(`  ${idx + 1}. [${cat}] ${name} | Dosage: ${dosage} | Purpose: ${purpose}`);
      });
    }
    if ((data.counselingNotes || '').trim()) {
      lines.push(`Counseling & Safety Notes: ${data.counselingNotes.trim()}`);
    }
    return lines.join('\n');
  }

  function stripDiacritics(str) {
    try {
      return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    } catch (e) {
      return String(str || '');
    }
  }

  function evaluateWrittenPrescriptionDeterministic(rx, transcriptText, userTurns, isEmergency, aiReview) {
    const data = rx || createEmptyPrescription();
    const comp = getPrescriptionCompleteness(data);
    const userWordsRaw = (userTurns || []).map(t => t.text || '').join(' ');
    const userWords = stripDiacritics(userWordsRaw).toLowerCase();
    const ai = (aiReview && typeof aiReview === 'object') ? aiReview : {};

    const strengths = Array.isArray(ai.strengths) ? ai.strengths.filter(Boolean).slice() : [];
    const corrections = Array.isArray(ai.corrections) ? ai.corrections.filter(Boolean).slice() : [];
    const missingRecommendations = Array.isArray(ai.missing_recommendations)
      ? ai.missing_recommendations.filter(Boolean).slice()
      : (Array.isArray(ai.missingRecommendations) ? ai.missingRecommendations.filter(Boolean).slice() : []);
    const unexplainedItems = [];
    const aiItemVerdicts = Array.isArray(ai.item_verdicts)
      ? ai.item_verdicts
      : (Array.isArray(ai.itemVerdicts) ? ai.itemVerdicts : []);
    const itemVerdicts = [];

    const addStrength = (msg) => {
      if (msg && !strengths.some(s => s.toLowerCase().slice(0, 22) === msg.toLowerCase().slice(0, 22))) {
        strengths.push(msg);
      }
    };
    const addCorrection = (msg) => {
      if (msg && !corrections.some(c => c.toLowerCase().slice(0, 22) === msg.toLowerCase().slice(0, 22))) {
        corrections.push(msg);
      }
    };

    const findAiVerdictForItem = (itemName, idx) => {
      const normName = stripDiacritics(itemName).toLowerCase().trim();
      const matched = aiItemVerdicts.find(v => {
        if (!v || !v.name) return false;
        const vn = stripDiacritics(v.name).toLowerCase().trim();
        return vn === normName || vn.includes(normName) || normName.includes(vn);
      });
      if (matched) return matched;
      return aiItemVerdicts[idx] || null;
    };

    if (isEmergency) {
      if (comp.emergencyReferralOnly && comp.filledItems.length === 0) {
        addStrength("🚨 Safe Emergency Disposition: Appropriately marked Emergency Referral Only without dispensing delaying OTC items.");
      } else if (comp.filledItems.length > 0) {
        addCorrection("⚠️ Emergency Safety Error: This is a critical red-flag emergency case — tick 'Emergency Referral Only' and refer to Hospital/ED immediately instead of dispensing OTC/supplements.");
        comp.filledItems.forEach(it => {
          itemVerdicts.push({
            name: String(it.name || '').trim(),
            verdict: 'wrong',
            feedback: 'Emergency red-flag case — do not dispense OTC/supplements; refer urgently to Hospital/ED.'
          });
        });
      }
    } else {
      if (comp.filledItems.length === 0) {
        addCorrection("No clinical items were documented on the Case Prescription Pad.");
      } else {
        if (comp.hbCount >= 2 && comp.clinicalReliefCount >= 1) {
          const reliefLabel = [comp.poisonCount > 0 ? `${comp.poisonCount} Poison` : '', comp.hmCount > 0 ? `${comp.hmCount} HM/OTC` : ''].filter(Boolean).join(' + ');
          addStrength(`📦 FY27 Clinical Rx Formula Met: Documented ${comp.hbCount} House Brand + ${reliefLabel} for complete 360° care.`);
        } else if (comp.hbCount < 2) {
          addCorrection(`FY27 2 HB + 1 HM Coaching: Prescription lists ${comp.hbCount} HB item(s) — consider pairing 2 complementary PMG House Brand items + 1 Poison/HM/OTC relief for complete clinic-standard care.`);
        }

        const missingDosageNames = [];
        comp.filledItems.forEach((it, idx) => {
          const name = String(it.name || '').trim();
          const dosage = String(it.dosage || '').trim();
          const purpose = String(it.purpose || '').trim();
          const combinedItem = stripDiacritics(`${name} ${dosage} ${purpose}`).toLowerCase();

          let itemVerdict = 'correct';
          const itemIssues = [];

          if (!dosage) {
            missingDosageNames.push(name);
            itemVerdict = 'adjust';
            itemIssues.push('Missing clear dosage & timing.');
          }

          // Paracetamol safety cap check (>4g/day or >8 tabs of 500mg)
          if (/(paracetamol|panadol|terrafast|acetaminophen)/i.test(combinedItem)) {
            if (/(\b[5-9]\s*g\b|\b10\s*g\b|\b(9|10|11|12)\s*(tab|tabs|tablet|tablets|biji|粒|片)\b|\b[5-9]000\s*mg\b)/i.test(combinedItem)) {
              addCorrection(`⚠️ Paracetamol Dosage Cap Violated (${name}): Adult maximum is 4g/day (max 8 tablets of 500mg in 24 hours).`);
              itemVerdict = 'wrong';
              itemIssues.push('Exceeds Paracetamol 4g/day safety cap.');
            }
          }

          // Antibiotic stewardship check on OTC Rx pad
          if (/\b(amoxicillin|augmentin|azithromycin|ciprofloxacin|cephalexin|doxycycline|clarithromycin|antibiotic|antibiotik)\b|抗生素/i.test(combinedItem)) {
            addCorrection(`⚠️ Antibiotic Stewardship Alert (${name}): Prescription antibiotics cannot be dispensed OTC for minor ailments — refer to a doctor if bacterial infection is suspected.`);
            itemVerdict = 'wrong';
            itemIssues.push('Prescription antibiotic cannot be dispensed OTC.');
          }

          // NSAID after-food safety reminder
          if (/\b(ibuprofen|diclofenac|mefenamic|ponstan|naproxen|meloxicam|celecoxib|ketoprofen|voltaren)\b/i.test(combinedItem)) {
            const notesAll = stripDiacritics(`${dosage} ${purpose} ${data.counselingNotes || ''}`).toLowerCase();
            if (!/(after\s*food|after\s*meal|with\s*food|lepas\s*makan|selepas\s*makan|饭后)/i.test(notesAll)) {
              addCorrection(`⚠️ NSAID Counseling Gap (${name}): Always specify 'Take strictly after food' on the prescription and screen for gastric/kidney/warfarin risks.`);
              if (itemVerdict !== 'wrong') itemVerdict = 'adjust';
              itemIssues.push('Specify strictly after food (NSAID gastric safety).');
            }
          }

          // Red Yeast Rice (Lipicholin) + prescribed statin duplicate therapy check
          if (/\b(lipicholin|red\s*yeast\s*rice|monascus)\b|红曲/i.test(combinedItem)) {
            const allRxText = stripDiacritics(comp.filledItems.map(x => `${x.name} ${x.purpose}`).join(' ') + ' ' + (data.assessment || '')).toLowerCase();
            const hasStatinInRx = /\b(atorvastatin|simvastatin|rosuvastatin|pravastatin|lovastatin|fluvastatin|pitavastatin)\b/i.test(allRxText);
            const hasStatinExclusionNote = /(not\s*for\s*wife|do\s*not\s*combine|avoid.*statin|jangan.*statin|不可.*他汀|勿.*他汀)/i.test(stripDiacritics(`${purpose} ${data.counselingNotes || ''}`).toLowerCase());
            if (hasStatinInRx && !hasStatinExclusionNote) {
              addCorrection(`⚠️ Statin + Red Yeast Rice Duplication (${name}): Never combine Red Yeast Rice (monacolin K) with prescribed statins (e.g. Atorvastatin/Simvastatin) due to severe myopathy/liver risk — use Co-Q10 Plus + Omega-3 for statin users.`);
              itemVerdict = 'wrong';
              itemIssues.push('Contraindicated with prescribed statins (therapeutic duplication).');
            }
          }

          // Voice-to-Rx consistency check (Mandate 4 pre-prescription consent) with diacritic normalization
          if (userWords.length > 0) {
            const stopWords = new Set(['pmg', 'the', 'and', 'for', 'with', 'plus', 'gold', 'extra', 'care', 'health', 'nutrition', 'nutribridge', 'livemore', 'biowell', 'medicplast', 'tablet', 'tablets', 'capsule', 'capsules', 'syrup', 'cream', 'patch', 'mg', 'ml', '500mg', '1000mg', 'original']);
            const normItemName = stripDiacritics(name).toLowerCase();
            const tokens = normItemName
              .replace(/[–—\-\/(),.]+/g, ' ')
              .split(/\s+/)
              .filter(tok => (tok.length >= 4 && !stopWords.has(tok)) || /[\u4e00-\u9fa5]{2,}/.test(tok));
            const fallbackTokens = tokens.length > 0 ? tokens : normItemName.split(/\s+/).filter(t => t.length >= 3);
            const mentionedInVoice = fallbackTokens.length === 0 || fallbackTokens.some(tok => userWords.includes(tok));
            if (!mentionedInVoice) {
              unexplainedItems.push(name);
              if (itemVerdict === 'correct') itemVerdict = 'adjust';
              itemIssues.push('Not clearly named/explained verbally in voice transcript.');
            }
          }

          // Merge AI per-item verdict if provided (deterministic safety errors always override upward)
          const aiV = findAiVerdictForItem(name, idx);
          let finalFeedback = itemIssues.join(' ');
          if (aiV) {
            const rawAiV = String(aiV.verdict || '').toLowerCase().trim();
            const normAiV = (rawAiV === 'wrong' || rawAiV === 'incorrect') ? 'wrong'
              : ((rawAiV === 'adjust' || rawAiV === 'partial' || rawAiV === 'partially_correct' || rawAiV === 'needs_revision') ? 'adjust' : 'correct');
            const rank = { correct: 0, adjust: 1, wrong: 2 };
            if (rank[normAiV] > rank[itemVerdict]) {
              itemVerdict = normAiV;
            }
            const aiFb = String(aiV.feedback || aiV.reason || '').trim();
            if (aiFb) {
              finalFeedback = itemIssues.length > 0 ? `${aiFb} (${itemIssues.join(' ')})` : aiFb;
            }
          }
          if (!finalFeedback) {
            finalFeedback = itemVerdict === 'correct'
              ? 'Appropriate clinical selection & dosing documented.'
              : 'Review dosage, category, or verbal explanation.';
          }

          itemVerdicts.push({
            name: name,
            verdict: itemVerdict,
            feedback: finalFeedback
          });
        });

        if (missingDosageNames.length > 0) {
          addCorrection(`Incomplete Dosage Instructions: Specify clear dosing/frequency (e.g., 1 tab BD after food) for: ${missingDosageNames.join(', ')}.`);
        } else {
          addStrength("✅ Complete Dosing Documentation: Clear dosage/directions recorded for every prescribed item.");
        }

        if (unexplainedItems.length > 0) {
          addCorrection(`Voice-to-Rx Consent Check: Written item(s) not clearly named in spoken consultation (${unexplainedItems.join(', ')}). Always explain what each item is for before packing (Mandate 4).`);
        } else if (userWords.length > 0) {
          addStrength("🤝 Voice-to-Rx Alignment: Written prescription matches the items explained verbally to the customer.");
        }
      }
    }

    const wrongCount = itemVerdicts.filter(v => v.verdict === 'wrong').length;
    const adjustCount = itemVerdicts.filter(v => v.verdict === 'adjust').length;
    const hasSafetyOrMajorIssue = wrongCount > 0 || corrections.some(c => /⚠️|emergency|overdose|antibiotic|dosage\s*cap/i.test(c));

    let computedRxScore = 10;
    if (isEmergency) {
      computedRxScore = (comp.emergencyReferralOnly && comp.filledItems.length === 0) ? 10 : 2;
    } else if (comp.filledItems.length === 0) {
      computedRxScore = 0;
    } else {
      computedRxScore = Math.max(0, 10 - (wrongCount * 3) - (adjustCount * 1) - (comp.hbCount < 2 ? 1 : 0));
    }
    if (typeof ai.rx_score === 'number' && !isNaN(ai.rx_score)) {
      const cap = wrongCount > 0 ? 5 : (adjustCount > 0 || corrections.length > 0 ? 8 : 10);
      computedRxScore = Math.min(cap, Math.max(0, Math.round(ai.rx_score)));
    }

    let overallVerdict = 'correct';
    if (wrongCount > 0 || computedRxScore < 6 || ai.overall_verdict === 'incorrect') {
      overallVerdict = 'incorrect';
    } else if (adjustCount > 0 || corrections.length > 0 || ai.overall_verdict === 'partially_correct' || ai.status === 'needs_revision') {
      overallVerdict = 'partially_correct';
    }
    const status = overallVerdict === 'correct' ? 'accurate' : 'needs_revision';

    const voiceMatchText = (ai.voice_match && String(ai.voice_match).trim()) ||
      (comp.emergencyReferralOnly
        ? 'Emergency referral disposition recorded without OTC dispensing.'
        : (userWords.length === 0
          ? 'Standalone Case Prescription submitted (graded against clinical case & guidelines).'
          : (unexplainedItems.length === 0
            ? 'All written prescription items align with the spoken consultation.'
            : `Unexplained written item(s): ${unexplainedItems.join(', ')}.`)));

    const dosageSafetyText = (ai.dosage_safety && String(ai.dosage_safety).trim()) ||
      (hasSafetyOrMajorIssue
        ? 'Pharmacological or dosing safety caution detected — review corrections below.'
        : 'Dosages and clinical selections appear safe and appropriate.');

    return {
      status: status,
      overall_verdict: overallVerdict,
      rx_score: computedRxScore,
      item_verdicts: itemVerdicts,
      missing_recommendations: missingRecommendations,
      voice_match: voiceMatchText,
      dosage_safety: dosageSafetyText,
      strengths: strengths,
      corrections: corrections,
      unexplainedItems: unexplainedItems,
      hbCount: comp.hbCount,
      poisonCount: comp.poisonCount,
      hmCount: comp.hmCount,
      emergencyReferralOnly: comp.emergencyReferralOnly
    };
  }

  function renderPrescriptionSummaryHtml(rx, rxReview, picRxReview) {
    if (!rx) return '';
    const comp = getPrescriptionCompleteness(rx);
    if (!comp.valid && !(rx.assessment || '').trim() && !(rx.counselingNotes || '').trim()) return '';

    const review = rxReview || null;
    const picReview = (picRxReview && typeof picRxReview === 'object' && picRxReview.verdict) ? picRxReview : null;

    let statusPillHtml = `<span class="dpos-rx-status-pill ${comp.badgeClass}">${escapeHtml(comp.badgeText)}</span>`;
    if (review) {
      const ov = review.overall_verdict || (review.status === 'accurate' ? 'correct' : 'partially_correct');
      const scoreSuffix = (typeof review.rx_score === 'number' && !isNaN(review.rx_score)) ? ` (${review.rx_score}/10)` : '';
      if (ov === 'correct') {
        statusPillHtml = `<span class="dpos-rx-status-pill rx-ready">✅ Rx Answer Correct${scoreSuffix}</span>`;
      } else if (ov === 'incorrect') {
        statusPillHtml = `<span class="dpos-rx-status-pill rx-emergency">❌ Rx Needs Revision${scoreSuffix}</span>`;
      } else {
        statusPillHtml = `<span class="dpos-rx-status-pill rx-pending">⚠️ Partially Correct — Adjust${scoreSuffix}</span>`;
      }
    }

    const picBannerHtml = picReview ? `
      <div style="background:${picReview.verdict === 'approved' ? '#ecfdf5' : '#fff1f2'}; border:1.5px solid ${picReview.verdict === 'approved' ? '#6ee7b7' : '#fda4af'}; border-radius:8px; padding:8px 10px; margin-bottom:8px; font-size:0.74rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:4px;">
          <span style="font-weight:800; color:${picReview.verdict === 'approved' ? '#047857' : '#be123c'};">
            ${picReview.verdict === 'approved' ? '👩‍⚕️ Pharmacist Mark: ✅ APPROVED / CORRECT' : '👩‍⚕️ Pharmacist Mark: ⚠️ NEEDS REVISION'}
          </span>
          <span style="font-size:0.66rem; color:#64748b;">
            ${escapeHtml(picReview.reviewer || 'Pharmacist')}${picReview.reviewedAt ? ' • ' + escapeHtml(picReview.reviewedAt) : ''}
          </span>
        </div>
        ${(picReview.comment || '').trim() ? `
          <div style="color:#1e293b; margin-top:4px; line-height:1.4;"><b>PIC Comment:</b> ${escapeHtml(picReview.comment)}</div>` : ''}
      </div>` : '';

    const reviewItemVerdicts = (review && Array.isArray(review.item_verdicts)) ? review.item_verdicts : [];
    const findVerdict = (itemName, idx) => {
      if (reviewItemVerdicts.length === 0) return null;
      const norm = stripDiacritics(itemName).toLowerCase().trim();
      return reviewItemVerdicts.find(v => {
        if (!v || !v.name) return false;
        const vn = stripDiacritics(v.name).toLowerCase().trim();
        return vn === norm || vn.includes(norm) || norm.includes(vn);
      }) || reviewItemVerdicts[idx] || null;
    };

    const hasVerdictCol = reviewItemVerdicts.length > 0;
    const itemsTableHtml = comp.emergencyReferralOnly
      ? `<div style="background:#fef2f2; border:1px solid #fecaca; color:#991b1b; padding:8px 10px; border-radius:6px; font-size:0.75rem; font-weight:700; margin-top:6px;">
           🚨 Emergency Referral Only — No OTC medicines or supplements dispensed; urgent Hospital / Emergency Department referral documented.
         </div>`
      : (comp.filledItems.length > 0 ? `
        <div style="overflow-x:auto; margin-top:8px;">
          <table class="dpos-rx-summary-table">
            <thead>
              <tr>
                <th style="width:74px;">Type</th>
                <th>Product / Item</th>
                <th>Dosage &amp; Timing</th>
                <th>Clinical Purpose</th>
                ${hasVerdictCol ? '<th style="min-width:140px;">AI Rx Verdict</th>' : ''}
              </tr>
            </thead>
            <tbody>
              ${comp.filledItems.map((it, idx) => {
                const catMeta = getRxCategoryMeta(it.category);
                const iv = findVerdict(it.name, idx);
                let verdictCellHtml = '';
                if (hasVerdictCol) {
                  const vCode = (iv && iv.verdict) ? String(iv.verdict).toLowerCase() : 'correct';
                  const vCls = vCode === 'wrong' ? 'verdict-wrong' : (vCode === 'adjust' ? 'verdict-adjust' : 'verdict-correct');
                  const vLbl = vCode === 'wrong' ? '❌ Wrong' : (vCode === 'adjust' ? '⚠️ Adjust' : '✅ Correct');
                  const vFb = (iv && iv.feedback) ? `<div style="font-size:0.67rem; color:#475569; margin-top:2px; line-height:1.35;">${escapeHtml(iv.feedback)}</div>` : '';
                  verdictCellHtml = `<td><span class="dpos-rx-verdict-pill ${vCls}">${vLbl}</span>${vFb}</td>`;
                }
                return `
                  <tr>
                    <td><span class="dpos-rx-cat-badge ${catMeta.badgeClass}">${escapeHtml(catMeta.shortLabel)}</span></td>
                    <td><b>${escapeHtml(it.name)}</b></td>
                    <td>${escapeHtml(it.dosage || '—')}</td>
                    <td>${escapeHtml(it.purpose || '—')}</td>
                    ${verdictCellHtml}
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>` : '');

    const missingRecsHtml = (review && Array.isArray(review.missing_recommendations) && review.missing_recommendations.length > 0) ? `
      <div style="margin-top:6px; background:#fffbeb; border:1px solid #fde68a; border-radius:6px; padding:6px 8px; font-size:0.72rem; color:#92400e;">
        <b>💡 Suggested Additions / Missing Angles:</b>
        <ul style="margin:3px 0 0 0; padding-left:18px;">
          ${review.missing_recommendations.map(m => `<li>${escapeHtml(m)}</li>`).join('')}
        </ul>
      </div>` : '';

    const auditHtml = review ? `
      <div style="margin-top:8px; padding-top:8px; border-top:1px dashed #cbd5e1; font-size:0.73rem; line-height:1.45;">
        <div style="color:#334155; margin-bottom:3px;"><b>🗣️ Voice-to-Rx Match:</b> ${escapeHtml(review.voice_match || '')}</div>
        <div style="color:#334155; margin-bottom:4px;"><b>🛡️ Dosage &amp; Safety:</b> ${escapeHtml(review.dosage_safety || '')}</div>
        ${missingRecsHtml}
        ${(review.strengths && review.strengths.length > 0) ? `
          <ul style="margin:4px 0 0 0; padding-left:18px; color:#166534;">
            ${review.strengths.map(s => `<li>${escapeHtml(s)}</li>`).join('')}
          </ul>` : ''}
        ${(review.corrections && review.corrections.length > 0) ? `
          <ul style="margin:4px 0 0 0; padding-left:18px; color:#9f1239;">
            ${review.corrections.map(c => `<li>${escapeHtml(c)}</li>`).join('')}
          </ul>` : ''}
      </div>` : '';

    return `
      <div style="background:#f8fafc; border:1px solid #cbd5e1; border-left:4px solid #0f766e; border-radius:10px; padding:10px 12px; margin-top:12px; margin-bottom:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
          <div style="font-size:0.74rem; font-weight:800; color:#0f766e; text-transform:uppercase;">📝 Submitted Case Prescription (Rx) &amp; Clinical Marking</div>
          ${statusPillHtml}
        </div>
        ${picBannerHtml}
        ${(rx.assessment || '').trim() ? `
          <div style="font-size:0.74rem; color:#1e293b; margin-bottom:4px;"><b>Clinical Impression:</b> ${escapeHtml(rx.assessment)}</div>` : ''}
        ${itemsTableHtml}
        ${(rx.counselingNotes || '').trim() ? `
          <div style="font-size:0.73rem; color:#475569; margin-top:6px;"><b>Counseling / Safety Notes:</b> ${escapeHtml(rx.counselingNotes)}</div>` : ''}
        ${auditHtml}
      </div>
    `;
  }

  // ─── LOCAL RX DRAFT & SAVED SUBMISSION CACHE (SURVIVES REFRESH / TAB SWITCH) ──
  const RX_DRAFT_STORAGE_KEY = 'pmg_dpos_rx_drafts_v1';
  const SAVED_EVAL_STORAGE_KEY = 'pmg_dpos_saved_eval_v1';

  function getActiveTopicTitleForStorage() {
    return (state.currentWeek && state.currentWeek.topic) || (state.weeklyTopic && state.weeklyTopic.topic) || '';
  }

  function saveRxDraftLocal(topicTitle, rxObj) {
    if (!topicTitle || typeof localStorage === 'undefined') return;
    try {
      const store = JSON.parse(localStorage.getItem(RX_DRAFT_STORAGE_KEY) || '{}');
      store[getStorageRecordKey(topicTitle)] = {
        rx: rxObj || createEmptyPrescription(),
        updatedAt: new Date().toISOString()
      };
      localStorage.setItem(RX_DRAFT_STORAGE_KEY, JSON.stringify(store));
    } catch (e) {}
  }

  function loadRxDraftLocal(topicTitle) {
    if (!topicTitle || typeof localStorage === 'undefined') return null;
    try {
      const store = JSON.parse(localStorage.getItem(RX_DRAFT_STORAGE_KEY) || '{}');
      const rec = store[getStorageRecordKey(topicTitle)];
      if (rec && rec.rx && Array.isArray(rec.rx.items)) {
        return rec.rx;
      }
    } catch (e) {}
    return null;
  }

  function clearRxDraftLocal(topicTitle) {
    if (!topicTitle || typeof localStorage === 'undefined') return;
    try {
      const store = JSON.parse(localStorage.getItem(RX_DRAFT_STORAGE_KEY) || '{}');
      delete store[getStorageRecordKey(topicTitle)];
      localStorage.setItem(RX_DRAFT_STORAGE_KEY, JSON.stringify(store));
    } catch (e) {}
  }

  function saveLocalSubmission(topicTitle, submissionObj) {
    if (!topicTitle || !submissionObj) return;
    const key = normalizeTopicKey(topicTitle);
    state.savedSubmissions[key] = submissionObj;
    if (typeof localStorage === 'undefined') return;
    try {
      const store = JSON.parse(localStorage.getItem(SAVED_EVAL_STORAGE_KEY) || '{}');
      store[getStorageRecordKey(topicTitle)] = submissionObj;
      localStorage.setItem(SAVED_EVAL_STORAGE_KEY, JSON.stringify(store));
    } catch (e) {}
  }

  function readLocalSubmission(topicTitle) {
    if (!topicTitle) return null;
    const key = normalizeTopicKey(topicTitle);
    if (state.savedSubmissions[key]) return state.savedSubmissions[key];
    if (typeof localStorage === 'undefined') return null;
    try {
      const store = JSON.parse(localStorage.getItem(SAVED_EVAL_STORAGE_KEY) || '{}');
      const rec = store[getStorageRecordKey(topicTitle)];
      if (rec) {
        state.savedSubmissions[key] = rec;
        return rec;
      }
    } catch (e) {}
    return null;
  }

  function parseBreakdownSafe(rawBreakdown) {
    if (!rawBreakdown) return null;
    if (typeof rawBreakdown === 'object') return rawBreakdown;
    try {
      return JSON.parse(rawBreakdown);
    } catch (e) {
      return null;
    }
  }

  function refreshRxReadinessUi() {
    if (typeof document === 'undefined') return;
    const rxStatus = getPrescriptionCompleteness(state.writtenPrescription);
    const pillEl = document.getElementById('dposRxStatusPill');
    if (pillEl) {
      pillEl.className = `dpos-rx-status-pill ${rxStatus.badgeClass}`;
      pillEl.textContent = rxStatus.badgeText;
    }
    const userTurnCount = (state.rolePlayTurns || []).filter(t => t.speaker === 'user').length;
    const canEvaluate = userTurnCount >= 3 && rxStatus.valid;
    const evalBtn = document.getElementById('dposEvaluateBtn');
    const evalHint = document.getElementById('dposEvaluateHint');
    if (evalBtn && !state.isEvaluating) {
      evalBtn.disabled = !canEvaluate;
      evalBtn.style.background = canEvaluate ? 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)' : '#94a3b8';
      evalBtn.style.cursor = canEvaluate ? 'pointer' : 'not-allowed';
      if (userTurnCount < 3) {
        evalBtn.textContent = `🏁 Complete Min 3 Consultation Turns to Evaluate (${userTurnCount}/3)`;
      } else if (!rxStatus.valid) {
        evalBtn.textContent = '📝 Write at Least 1 Rx Item (or Mark Emergency) to Evaluate';
      } else {
        evalBtn.textContent = '🏁 End & Evaluate Consultation + Rx (100 pts)';
      }
    }
    if (evalHint) {
      evalHint.style.display = canEvaluate ? 'none' : 'block';
    }
    const rxOnlyBtn = document.getElementById('dposSaveRxOnlyBtn');
    if (rxOnlyBtn && !state.isSavingRxOnly) {
      rxOnlyBtn.disabled = !rxStatus.valid;
      rxOnlyBtn.style.opacity = rxStatus.valid ? '1' : '0.55';
      rxOnlyBtn.style.cursor = rxStatus.valid ? 'pointer' : 'not-allowed';
    }
  }

  function updateRxField(field, value) {
    if (!state.writtenPrescription) state.writtenPrescription = createEmptyPrescription();
    if (field === 'assessment' || field === 'counselingNotes') {
      state.writtenPrescription[field] = String(value || '');
      saveRxDraftLocal(getActiveTopicTitleForStorage(), state.writtenPrescription);
      refreshRxReadinessUi();
    }
  }

  function updateRxItemField(idx, field, value) {
    if (!state.writtenPrescription) state.writtenPrescription = createEmptyPrescription();
    const row = state.writtenPrescription.items && state.writtenPrescription.items[idx];
    if (!row) return;
    if (field === 'category' || field === 'name' || field === 'dosage' || field === 'purpose') {
      row[field] = String(value || '');
      saveRxDraftLocal(getActiveTopicTitleForStorage(), state.writtenPrescription);
      if (field === 'category' && typeof document !== 'undefined') {
        renderRolePlay(document.getElementById("dposContentContainer"));
      } else {
        refreshRxReadinessUi();
      }
    }
  }

  function toggleRxEmergency(checked) {
    if (!state.writtenPrescription) state.writtenPrescription = createEmptyPrescription();
    state.writtenPrescription.emergencyReferralOnly = !!checked;
    saveRxDraftLocal(getActiveTopicTitleForStorage(), state.writtenPrescription);
    renderRolePlay(document.getElementById("dposContentContainer"));
  }

  function addRxItemRow() {
    if (!state.writtenPrescription) state.writtenPrescription = createEmptyPrescription();
    if (state.writtenPrescription.items.length >= 8) return;
    state.writtenPrescription.items.push({ category: 'HM/OTC', name: '', dosage: '', purpose: '' });
    saveRxDraftLocal(getActiveTopicTitleForStorage(), state.writtenPrescription);
    renderRolePlay(document.getElementById("dposContentContainer"));
  }

  function removeRxItemRow(idx) {
    if (!state.writtenPrescription || !Array.isArray(state.writtenPrescription.items)) return;
    if (state.writtenPrescription.items.length <= 1) return;
    state.writtenPrescription.items.splice(idx, 1);
    saveRxDraftLocal(getActiveTopicTitleForStorage(), state.writtenPrescription);
    renderRolePlay(document.getElementById("dposContentContainer"));
  }

  // ─── RANDOM CASE GENERATOR (10 CLINICAL DOMAINS) ───────────────────────────
  function buildRandomCase(domainKey) {
    const catalog = (typeof window !== 'undefined' && window.DPOS_CLINICAL_CATALOG) ? window.DPOS_CLINICAL_CATALOG : {};
    const domainKeys = Object.keys(catalog);
    if (domainKeys.length === 0) {
      const defaultArch = CUSTOMER_ARCHETYPES[0];
      return {
        topic: "Joint Health & Osteoarthritis Care",
        categoryKey: "musculoskeletal",
        categoryName: "Musculoskeletal & Pain",
        conditionName: "Osteoarthritis Knee",
        isEmergencyRedFlag: false,
        customerName: "Uncle Tan",
        customerGender: "male",
        customerRole: "Retiree",
        customerLang: "ms",
        customerArchetype: defaultArch,
        skus: "JH Nutrition Flexson, Livemore Flexmore, Biowell Terrafast 500mg, Medicplast Heat Patch",
        summaryMd: "## Joint Care Triage\n- Screen red flags\n- Safe OTC relief\n- House brand root cause supplement",
        persona: `VISIBLE: Uncle Tan, 67, walks in rubbing his right knee.\n\nHIDDEN BACKGROUND (customer only): You have right knee pain for 6 months. Worried about price.\n\n${defaultArch.behaviorPrompt}`,
        promo: "Senior Care Plus: FREE blood glucose screening on 28th. Counter PWP special.",
        quiz: []
      };
    }

    let targetDomain = null;
    if (domainKey && domainKey !== 'all' && catalog[domainKey]) {
      targetDomain = catalog[domainKey];
    } else {
      const randomKey = domainKeys[Math.floor(Math.random() * domainKeys.length)];
      targetDomain = catalog[randomKey];
    }

    const conditions = targetDomain.conditions || [];
    if (conditions.length === 0) {
      return buildRandomCase('all');
    }

    const cond = conditions[Math.floor(Math.random() * conditions.length)];
    const p = cond.persona || {};

    // Select customer personality archetype matching age/context
    let eligibleArchetypes = CUSTOMER_ARCHETYPES;
    if (p.age && p.age < 55) {
      eligibleArchetypes = CUSTOMER_ARCHETYPES.filter(a => a.id !== 'elderly_confused');
    }
    const archetype = eligibleArchetypes[Math.floor(Math.random() * eligibleArchetypes.length)];

    return {
      topic: `${cond.emergency ? '🚨 Emergency Red Flag: ' : ''}${cond.name}`,
      categoryKey: targetDomain.id,
      categoryName: targetDomain.name,
      conditionName: cond.name,
      isEmergencyRedFlag: !!cond.emergency,
      customerName: p.name || "Customer",
      customerGender: p.gender || (p.name && detectPersonaGender(p.name)) || "male",
      customerRole: p.role || "Customer",
      customerLang: p.language || "ms",
      customerArchetype: archetype,
      skus: cond.skus || "",
      summaryMd: cond.summaryMd || "",
      persona: `${p.visible || ''}\n\nHIDDEN BACKGROUND (customer only): ${p.hidden || ''}\n\n${archetype.behaviorPrompt}`,
      promo: cond.promo || "Senior Care Plus: FREE blood glucose screening on 28th. Counter PWP special.",
      quiz: cond.quiz || []
    };
  }

  function ensureWeeklyArchetype(weekObj) {
    if (!weekObj) return;
    const personaText = String(weekObj.persona || '');
    const isSenior = /uncle|auntie|aunty|pak\s*cik|mak\s*cik|6[0-9]|7[0-9]|warga\s*emas/i.test(personaText);
    let eligible = CUSTOMER_ARCHETYPES;
    if (!isSenior) {
      eligible = CUSTOMER_ARCHETYPES.filter(a => a.id !== 'elderly_confused');
    }
    const arch = eligible[Math.floor(Math.random() * eligible.length)];
    weekObj.customerArchetype = arch;
  }

  // ─── PER-TOPIC QUIZ & ROLE-PLAY COMPLETION TRACKING ────────────────────────
  const TOPIC_COMPLETION_STORAGE_KEY = 'pmg_dpos_topic_completions_v2';

  function parseOptionalScore(val) {
    if (val === null || val === undefined || val === '') return null;
    if (typeof val === 'string' && val.trim() === '') return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  }

  function normalizeTopicKey(topicTitle) {
    return String(topicTitle || '').trim().toLowerCase();
  }

  function getCurrentUsernameKey() {
    const u = (typeof currentUser !== 'undefined' && currentUser && (currentUser.username || currentUser.name)) || 'guest';
    return String(u).trim().toLowerCase();
  }

  function getStorageRecordKey(topicTitle) {
    return `${getCurrentUsernameKey()}::${normalizeTopicKey(topicTitle)}`;
  }

  function computeTopicCompletionStatus(quizScoreRaw, rolePlayScoreRaw) {
    const quizScore = parseOptionalScore(quizScoreRaw);
    const rolePlayScore = parseOptionalScore(rolePlayScoreRaw);
    const quizDone = quizScore !== null;
    const rolePlayDone = rolePlayScore !== null;
    const completedCount = (quizDone ? 1 : 0) + (rolePlayDone ? 1 : 0);
    let completionState = 'none';
    if (quizDone && rolePlayDone) completionState = 'both';
    else if (quizDone) completionState = 'quiz_only';
    else if (rolePlayDone) completionState = 'roleplay_only';
    return {
      quizScore: quizScore,
      rolePlayScore: rolePlayScore,
      quizDone: quizDone,
      rolePlayDone: rolePlayDone,
      completedCount: completedCount,
      totalParts: 2,
      state: completionState
    };
  }

  function readLocalTopicCompletion(topicTitle) {
    if (!topicTitle || typeof localStorage === 'undefined') return null;
    try {
      const store = JSON.parse(localStorage.getItem(TOPIC_COMPLETION_STORAGE_KEY) || '{}');
      const rec = store[getStorageRecordKey(topicTitle)];
      if (rec) {
        return {
          quizScore: parseOptionalScore(rec.quizScore),
          rolePlayScore: parseOptionalScore(rec.rolePlayScore)
        };
      }
      if (state.demoMode) {
        const legacy = JSON.parse(localStorage.getItem('pmg_dpos_scores') || '{}');
        const legacyRec = legacy[topicTitle];
        if (legacyRec) {
          return {
            quizScore: parseOptionalScore(legacyRec.quizScore),
            rolePlayScore: parseOptionalScore(legacyRec.rolePlayScore)
          };
        }
      }
    } catch (e) {}
    return null;
  }

  function writeLocalTopicCompletion(topicTitle, quizScore, rolePlayScore) {
    if (!topicTitle || typeof localStorage === 'undefined') return;
    try {
      const store = JSON.parse(localStorage.getItem(TOPIC_COMPLETION_STORAGE_KEY) || '{}');
      const key = getStorageRecordKey(topicTitle);
      const q = parseOptionalScore(quizScore);
      const rp = parseOptionalScore(rolePlayScore);
      if (q === null && rp === null) {
        delete store[key];
      } else {
        store[key] = {
          topic: topicTitle,
          quizScore: q,
          rolePlayScore: rp,
          updatedAt: new Date().toISOString()
        };
      }
      localStorage.setItem(TOPIC_COMPLETION_STORAGE_KEY, JSON.stringify(store));
    } catch (e) {}
  }

  function setTopicCompletionExact(topicTitle, quizScoreRaw, rolePlayScoreRaw) {
    const tKey = normalizeTopicKey(topicTitle);
    if (!tKey) return computeTopicCompletionStatus(null, null);
    const q = parseOptionalScore(quizScoreRaw);
    const rp = parseOptionalScore(rolePlayScoreRaw);
    state.topicCompletions[tKey] = { quizScore: q, rolePlayScore: rp };
    writeLocalTopicCompletion(topicTitle, q, rp);

    if (state.weeklyTopic && normalizeTopicKey(state.weeklyTopic.topic) === tKey) {
      if (q === null && rp === null) {
        state.userScore = null;
      } else {
        state.userScore = Object.assign({}, state.userScore || {}, {
          topicTitle: state.weeklyTopic.topic,
          quizScore: q,
          rolePlayScore: rp,
          status: (q !== null && rp !== null) ? 'Completed' : 'In Progress'
        });
      }
      if (state.topicMode === 'weekly') {
        state.quizScore = q;
      }
    }
    return computeTopicCompletionStatus(q, rp);
  }

  function recordTopicCompletion(topicTitle, patch) {
    const tKey = normalizeTopicKey(topicTitle);
    if (!tKey) return computeTopicCompletionStatus(null, null);
    const existing = state.topicCompletions[tKey] || readLocalTopicCompletion(topicTitle) || { quizScore: null, rolePlayScore: null };
    const nextQuiz = (patch && patch.quizScore !== undefined && parseOptionalScore(patch.quizScore) !== null)
      ? parseOptionalScore(patch.quizScore)
      : parseOptionalScore(existing.quizScore);
    const nextRolePlay = (patch && patch.rolePlayScore !== undefined && parseOptionalScore(patch.rolePlayScore) !== null)
      ? parseOptionalScore(patch.rolePlayScore)
      : parseOptionalScore(existing.rolePlayScore);
    return setTopicCompletionExact(topicTitle, nextQuiz, nextRolePlay);
  }

  function getTopicCompletion(topicTitle) {
    const targetTitle = topicTitle || (state.currentWeek && state.currentWeek.topic) || '';
    const tKey = normalizeTopicKey(targetTitle);
    if (!tKey) return computeTopicCompletionStatus(null, null);

    let entry = state.topicCompletions[tKey];
    if (!entry) {
      const localRec = readLocalTopicCompletion(targetTitle);
      if (localRec) {
        entry = localRec;
        state.topicCompletions[tKey] = localRec;
      } else if (state.userScore && state.weeklyTopic && normalizeTopicKey(state.weeklyTopic.topic) === tKey) {
        entry = {
          quizScore: parseOptionalScore(state.userScore.quizScore),
          rolePlayScore: parseOptionalScore(state.userScore.rolePlayScore)
        };
      }
    }
    return computeTopicCompletionStatus(entry ? entry.quizScore : null, entry ? entry.rolePlayScore : null);
  }

  function setTopicMode(mode) {
    if (mode === state.topicMode) return;
    state.topicMode = mode;

    if (mode === 'weekly') {
      state.currentTab = 'spotlight';
      state.currentWeek = state.weeklyTopic || window.DPOS_SEED_WEEK;
      ensureWeeklyArchetype(state.currentWeek);
      state.quizQuestions = parseQuizJson(state.currentWeek.quiz || state.currentWeek.quizJson);
      state.quizIndex = 0;
      state.quizUserAnswers = [];
      state.quizAnswered = false;
      state.quizScore = getTopicCompletion(state.currentWeek.topic).quizScore;
      state.rolePlayTurns = [];
      state.writtenPrescription = createEmptyPrescription();
      state.evaluation = null;
    } else {
      state.currentTab = 'roleplay';
      if (!state.randomTopic) {
        generateNewRandomCase(state.selectedDomain || 'all');
        return;
      }
      state.currentWeek = state.randomTopic;
      state.quizQuestions = parseQuizJson(state.currentWeek.quiz || state.currentWeek.quizJson);
      state.quizIndex = 0;
      state.quizUserAnswers = [];
      state.quizAnswered = false;
      state.quizScore = getTopicCompletion(state.currentWeek.topic).quizScore;
      state.rolePlayTurns = [];
      state.writtenPrescription = createEmptyPrescription();
      state.evaluation = null;
    }

    if (window.speechSynthesis) window.speechSynthesis.cancel();
    renderAcademy();
  }

  function generateNewRandomCase(domainKey) {
    state.selectedDomain = domainKey || 'all';
    state.topicMode = 'random';
    state.currentTab = 'roleplay';

    const newCase = buildRandomCase(state.selectedDomain);
    state.randomTopic = newCase;
    state.currentWeek = newCase;
    state.quizQuestions = parseQuizJson(newCase.quiz);
    state.quizIndex = 0;
    state.quizUserAnswers = [];
    state.quizAnswered = false;
    state.quizScore = getTopicCompletion(newCase.topic).quizScore;
    state.rolePlayTurns = [];
    state.writtenPrescription = createEmptyPrescription();
    state.evaluation = null;

    if (window.speechSynthesis) window.speechSynthesis.cancel();
    renderAcademy();
  }

  // ─── PURE HELPER FUNCTIONS ─────────────────────────────────────────────────
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatInline(str) {
    let s = escapeHtml(str);
    s = s.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    return s;
  }

  function renderMarkdown(md) {
    if (!md) return '';
    const lines = String(md).split('\n');
    let html = [];
    let inUl = false;
    let inOl = false;

    for (let rawLine of lines) {
      let line = rawLine.trim();

      if (!line) {
        if (inUl) { html.push('</ul>'); inUl = false; }
        if (inOl) { html.push('</ol>'); inOl = false; }
        continue;
      }

      if (line.startsWith('### ')) {
        if (inUl) { html.push('</ul>'); inUl = false; }
        if (inOl) { html.push('</ol>'); inOl = false; }
        html.push(`<h3>${formatInline(line.slice(4))}</h3>`);
        continue;
      }
      if (line.startsWith('## ')) {
        if (inUl) { html.push('</ul>'); inUl = false; }
        if (inOl) { html.push('</ol>'); inOl = false; }
        html.push(`<h2>${formatInline(line.slice(3))}</h2>`);
        continue;
      }
      if (line.startsWith('# ')) {
        if (inUl) { html.push('</ul>'); inUl = false; }
        if (inOl) { html.push('</ol>'); inOl = false; }
        html.push(`<h1>${formatInline(line.slice(2))}</h1>`);
        continue;
      }

      if (line === '---') {
        if (inUl) { html.push('</ul>'); inUl = false; }
        if (inOl) { html.push('</ol>'); inOl = false; }
        html.push('<hr/>');
        continue;
      }

      if (line.startsWith('> ')) {
        if (inUl) { html.push('</ul>'); inUl = false; }
        if (inOl) { html.push('</ol>'); inOl = false; }
        html.push(`<blockquote>${formatInline(line.slice(2))}</blockquote>`);
        continue;
      }

      if (line.startsWith('- ') || line.startsWith('* ')) {
        if (inOl) { html.push('</ol>'); inOl = false; }
        if (!inUl) { html.push('<ul>'); inUl = true; }
        html.push(`<li>${formatInline(line.slice(2))}</li>`);
        continue;
      }

      const olMatch = line.match(/^(\d+)\.\s+(.*)$/);
      if (olMatch) {
        if (inUl) { html.push('</ul>'); inUl = false; }
        if (!inOl) { html.push('<ol>'); inOl = true; }
        html.push(`<li>${formatInline(olMatch[2])}</li>`);
        continue;
      }

      if (inUl) { html.push('</ul>'); inUl = false; }
      if (inOl) { html.push('</ol>'); inOl = false; }
      html.push(`<p>${formatInline(line)}</p>`);
    }

    if (inUl) html.push('</ul>');
    if (inOl) html.push('</ol>');

    return html.join('\n');
  }

  function extractJson(str) {
    if (!str) return null;
    let text = String(str).trim();
    const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (match) text = match[1].trim();
    try {
      return JSON.parse(text);
    } catch (e) {
      const firstBrace = text.indexOf('{');
      const lastBrace = text.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        try {
          return JSON.parse(text.slice(firstBrace, lastBrace + 1));
        } catch (err) {}
      }
      const firstBracket = text.indexOf('[');
      const lastBracket = text.lastIndexOf(']');
      if (firstBracket !== -1 && lastBracket > firstBracket) {
        try {
          return JSON.parse(text.slice(firstBracket, lastBracket + 1));
        } catch (err) {}
      }
    }
    return null;
  }

  function parseQuizJson(raw) {
    let arr = [];
    if (Array.isArray(raw)) {
      arr = raw;
    } else if (typeof raw === 'object' && raw !== null && Array.isArray(raw.questions)) {
      arr = raw.questions;
    } else if (typeof raw === 'string') {
      const parsed = extractJson(raw);
      if (Array.isArray(parsed)) arr = parsed;
      else if (parsed && Array.isArray(parsed.questions)) arr = parsed.questions;
    }

    return arr.map((item, idx) => {
      let q = item.q || item.question || `Question ${idx + 1}`;
      let options = Array.isArray(item.options) ? item.options : [];
      let answer = item.answer !== undefined ? item.answer : item.correctIndex;
      if (typeof answer === 'string') {
        const upper = answer.trim().toUpperCase();
        if (upper === 'A') answer = 0;
        else if (upper === 'B') answer = 1;
        else if (upper === 'C') answer = 2;
        else if (upper === 'D') answer = 3;
        else answer = parseInt(answer) || 0;
      }
      return {
        q: q,
        options: options,
        answer: Number(answer) || 0,
        rationale: item.rationale || item.explanation || "",
        safety: item.safety || item.safetyCheck || ""
      };
    });
  }

  function splitPersona(personaStr) {
    if (!personaStr) return { visibleText: "A customer walks in seeking advice for pain and discomfort.", hiddenPrompt: "" };
    const lines = String(personaStr).split('\n');
    let visible = "";
    let hidden = [];
    for (let line of lines) {
      if (line.startsWith("VISIBLE:")) {
        visible = line.replace(/^VISIBLE:\s*/, '').trim();
      } else {
        hidden.push(line);
      }
    }
    return {
      visibleText: visible || "A customer walks into the pharmacy asking for healthcare advice.",
      hiddenPrompt: hidden.join('\n').trim()
    };
  }

  function encodeWav16(samples, sampleRate) {
    sampleRate = sampleRate || 16000;
    const numChannels = 1;
    const bytesPerSample = 2; // 16-bit PCM
    const blockAlign = numChannels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataSize = samples.length * bytesPerSample;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    function writeString(offset, string) {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    }

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, dataSize, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i++, offset += 2) {
      let s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }

    return new Uint8Array(buffer);
  }

  function bytesToBase64(uint8) {
    let binary = '';
    const len = uint8.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(uint8[i]);
    }
    return window.btoa(binary);
  }

  async function blobToWav16k(blob) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) throw new Error("AudioContext not supported");
      const ctx = new AudioCtx();
      const arrayBuffer = await blob.arrayBuffer();
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

      const targetSampleRate = 16000;
      const offlineCtx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(
        1,
        Math.ceil(audioBuffer.duration * targetSampleRate),
        targetSampleRate
      );

      const source = offlineCtx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(offlineCtx.destination);
      source.start(0);

      const renderedBuffer = await offlineCtx.startRendering();
      const channelData = renderedBuffer.getChannelData(0);
      const wavBytes = encodeWav16(channelData, targetSampleRate);
      return {
        base64: bytesToBase64(wavBytes),
        mimeType: 'audio/wav'
      };
    } catch (e) {
      console.warn("WAV downsampling failed, falling back to direct base64 blob:", e);
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const res = reader.result;
          const commaIdx = res.indexOf(',');
          const base64 = commaIdx !== -1 ? res.slice(commaIdx + 1) : res;
          const mime = blob.type || 'audio/webm';
          resolve({ base64: base64, mimeType: mime });
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }
  }

  function normalizeAudioMimeType(rawMime) {
    const clean = String(rawMime || '').split(';')[0].trim().toLowerCase();
    if (!clean) return null;
    if (clean === 'audio/webm' || clean === 'video/webm') return 'audio/webm';
    if (clean === 'audio/mp4' || clean === 'audio/x-m4a' || clean === 'audio/m4a' || clean === 'video/mp4') return 'audio/mp4';
    if (clean === 'audio/ogg' || clean === 'application/ogg') return 'audio/ogg';
    if (clean === 'audio/mpeg' || clean === 'audio/mp3') return 'audio/mpeg';
    if (clean === 'audio/aac') return 'audio/aac';
    if (clean === 'audio/wav' || clean === 'audio/x-wav' || clean === 'audio/wave') return 'audio/wav';
    if (clean === 'audio/flac') return 'audio/flac';
    return null;
  }

  // Fast direct base64 encoding for native compressed browser audio (~15-30 KB vs ~430 KB WAV)
  async function blobToGeminiAudio(blob) {
    const cleanMime = normalizeAudioMimeType(blob && blob.type);
    if (cleanMime && cleanMime !== 'audio/wav' && typeof FileReader !== 'undefined' && blob && blob.size > 0) {
      try {
        return await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const res = String(reader.result || '');
            const commaIdx = res.indexOf(',');
            const base64 = commaIdx !== -1 ? res.slice(commaIdx + 1) : res;
            if (!base64) return reject(new Error('Empty base64 audio'));
            resolve({ base64: base64, mimeType: cleanMime });
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      } catch (e) {
        console.warn("Direct compressed audio encode failed, falling back to WAV16k:", e);
      }
    }
    return blobToWav16k(blob);
  }

  function extractComparableShingles(text) {
    const norm = String(text || '')
      .toLowerCase()
      .replace(/[*_#`~>"'“”‘’!?.,;:()\[\]\-—–\/\\，。！？；：（）【】、…]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const set = new Set();
    if (!norm) return { norm: '', set: set };
    // Word tokens for Latin / EN / BM words only
    const latinOnly = norm.replace(/[\u4e00-\u9fa5]/g, ' ');
    latinOnly.split(/\s+/).forEach(tok => {
      if (tok.length >= 2) set.add('w:' + tok);
    });
    // Character unigrams + bigrams for Mandarin / CJK
    const cjk = norm.replace(/[^\u4e00-\u9fa5]/g, '');
    for (let i = 0; i < cjk.length; i++) {
      set.add('u:' + cjk[i]);
      if (i < cjk.length - 1) {
        set.add('c:' + cjk.slice(i, i + 2));
      }
    }
    return { norm: norm, set: set };
  }

  function isDuplicateCustomerReply(newReply, priorReplies) {
    const cand = extractComparableShingles(newReply);
    if (!cand.norm) return false;
    const list = Array.isArray(priorReplies) ? priorReplies : [];
    for (let i = 0; i < list.length; i++) {
      const prev = extractComparableShingles(list[i]);
      if (!prev.norm) continue;
      if (cand.norm === prev.norm) return true;
      if (cand.norm.length >= 16 && prev.norm.length >= 16) {
        if (cand.norm.includes(prev.norm) || prev.norm.includes(cand.norm)) return true;
      }
      if (cand.set.size >= 3 && prev.set.size >= 3) {
        let inter = 0;
        cand.set.forEach(k => { if (prev.set.has(k)) inter++; });
        const union = cand.set.size + prev.set.size - inter;
        const jaccard = union > 0 ? inter / union : 0;
        const minLen = Math.min(cand.set.size, prev.set.size);
        const overlap = minLen > 0 ? inter / minLen : 0;
        if (jaccard >= 0.68 || overlap >= 0.82) return true;
      }
    }
    return false;
  }

  function buildMultiTurnRolePlayContents(priorTurns, currentTurnDirective, audioObj) {
    const contents = [];
    const list = Array.isArray(priorTurns) ? priorTurns : [];
    list.forEach(t => {
      if (!t || !t.text) return;
      const role = t.speaker === 'user' ? 'user' : 'model';
      const partText = role === 'user'
        ? `Teammate spoke: ${t.text}`
        : JSON.stringify({
            detected_language: t.lang || 'ms',
            reply_language: t.lang || 'ms',
            transcript: '(prior turn)',
            customer_reply: t.text
          });
      if (contents.length > 0 && contents[contents.length - 1].role === role) {
        contents[contents.length - 1].parts.push({ text: partText });
      } else {
        contents.push({ role: role, parts: [{ text: partText }] });
      }
    });

    const userParts = [{ text: currentTurnDirective }];
    if (audioObj && audioObj.base64 && audioObj.mimeType) {
      userParts.push({
        inlineData: {
          mimeType: audioObj.mimeType,
          data: audioObj.base64
        }
      });
    }

    if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
      contents[contents.length - 1].parts.push(...userParts);
    } else {
      contents.push({ role: 'user', parts: userParts });
    }
    return contents;
  }

  // ─── ZERO-SPOILER DEFENSE FOR CUSTOMER ROLE-PLAY ───────────────────────────
  const CORE_PROTECTED_SKU_TERMS = [
    'JH Nutrition', 'Nutribridge', 'Livemore', 'Biowell', 'Medicplast', 'V-Infinity', 'VInfinity',
    'VK Dermsolve', 'Dermsolve', 'VK', 'Jase Healthcare', 'Omma', 'Bionz', 'Axon', 'Athomer', 'Kiddypops',
    'Neomega Plus', 'Neomega', 'Fiono', 'Lipicholin', 'CO-Q10 Plus', 'Co-Q10 Plus', 'Co-Q10', 'Sacha Inchi',
    'Eczeliv', 'Flexson', 'Flexmore', 'Flexsure Gold', 'Flexsure',
    'Terrafast', 'Terracool', 'Thermo Patch', 'Citazinc', 'Citazen', 'Shieldmax', 'Nutri Alpha', 'Alpha Gold',
    'Sleepright', 'Crystoe', 'Neoflex', 'Eutango', 'Suppflora', 'Immucol', 'Progutor',
    'Systoright', 'Lipi-K', 'Neuright', "V'TROX", "V'Trox", 'Vtrox', 'Pepticon', 'Flvright', 'Bmusol', 'Atrizine',
    'Nacous', 'Tygeres', 'Breezo', 'Fasmol', 'Cough & Cold Syrup'
  ];

  const GENERIC_SKU_STOPWORDS = new Set([
    'cream', 'lotion', 'wash', 'shower', 'bath', 'soap', 'balm', 'gel', 'oil', 'ointment',
    'tablet', 'tablets', 'capsule', 'capsules', 'softgel', 'softgels', 'syrup', 'patch', 'spray',
    'drops', 'powder', 'sachet', 'liquid', 'milk', 'drink', 'tonic', 'vitamin', 'mineral',
    'plus', 'gold', 'extra', 'super', 'ultra', 'pro', 'max', 'care', 'health', 'daily', 'active',
    'skin', 'body', 'hair', 'face', 'baby', 'kids', 'adult', 'senior', 'oral', 'topical',
    'relief', 'pain', 'fever', 'cough', 'cold', 'flu', 'joint', 'bone', 'sleep', 'immune',
    'calming', 'soothing', 'moisturizing', 'revitalizing', 'gentle', 'natural', 'herbal',
    'fish', 'collagen', 'calcium', 'magnesium', 'zinc', 'probiotic', 'omega', 'aloe', 'vera',
    '500mg', '1000mg', '100ml', '200ml', '500ml', 'original', 'complete', 'formula', 'pack',
    'with', 'from', 'high', 'margin', 'house', 'brand', 'nutrition', 'healthcare', 'medical',
    'paracetamol', 'cetirizine', 'loratadine', 'hydrocortisone', 'ibuprofen', 'antacid'
  ]);

  function escapeRegexLiteral(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function collectProtectedSkuTokens(topicSkus) {
    const tokenMap = new Map();
    const registerTerm = (raw) => {
      const clean = String(raw || '').trim().replace(/\s+/g, ' ');
      if (!clean) return;
      const lower = clean.toLowerCase();
      if (GENERIC_SKU_STOPWORDS.has(lower)) return;
      if (lower.length < 2) return;
      if (!tokenMap.has(lower)) tokenMap.set(lower, clean);
    };

    CORE_PROTECTED_SKU_TERMS.forEach(registerTerm);

    // Extract dynamic SKU names from current topic's target SKU string
    if (topicSkus) {
      String(topicSkus).split(/[,;\/\n|]+/).forEach(chunk => {
        const phrase = chunk.replace(/\([^)]*\)/g, ' ').replace(/\b\d+\s*(mg|mcg|iu|ml|g|%)\b/gi, ' ').trim();
        if (phrase.length >= 4 && !GENERIC_SKU_STOPWORDS.has(phrase.toLowerCase())) {
          registerTerm(phrase);
        }
        phrase.split(/[\s–—\-]+/).forEach(word => {
          const w = word.replace(/[^a-zA-Z0-9-]/g, '');
          if ((w.length >= 4 || w.toUpperCase() === 'VK') && !GENERIC_SKU_STOPWORDS.has(w.toLowerCase()) && !/^\d+$/.test(w)) {
            registerTerm(w);
          }
        });
      });
    }

    // Extract distinctive SKU words from loaded PMG House Brands catalog
    const catalog = (typeof window !== 'undefined' && Array.isArray(window.PMG_HOUSE_BRANDS_CATALOG))
      ? window.PMG_HOUSE_BRANDS_CATALOG
      : [];
    catalog.forEach(item => {
      if (!item || !item.title) return;
      if (item.brand) registerTerm(item.brand);
      String(item.title).split(/[\s–—\-(),\/&]+/).forEach(word => {
        const w = word.replace(/[^a-zA-Z0-9-]/g, '');
        if (w.length >= 5 && !GENERIC_SKU_STOPWORDS.has(w.toLowerCase()) && !/^\d+$/.test(w)) {
          registerTerm(w);
        }
      });
    });

    // Sort longest first so multi-word names match before shorter tokens
    return Array.from(tokenMap.values()).sort((a, b) => b.length - a.length);
  }

  function sanitizeCustomerHiddenPrompt(rawHidden, topicSkus) {
    if (!rawHidden) return '';
    const tokens = collectProtectedSkuTokens(topicSkus);
    const lines = String(rawHidden).split('\n').filter(line => {
      const trimmed = line.trim();
      if (/^(target\s*skus?|recommended\s*(skus?|hb|house\s*brand|products?)|expected\s*answer|answer\s*key|suggested\s*products?|upsell\s*target)\s*[:：]/i.test(trimmed)) {
        return false;
      }
      return true;
    });
    let cleaned = lines.join('\n');
    tokens.forEach(tok => {
      const re = new RegExp(`\\b${escapeRegexLiteral(tok)}\\b`, 'gi');
      cleaned = cleaned.replace(re, 'their recommended pharmacy product');
    });
    return cleaned.replace(/\s{2,}/g, ' ').trim();
  }

  function detectUnspokenSpoilers(customerReply, spokenStaffText, topicSkus) {
    const reply = String(customerReply || '');
    const staff = String(spokenStaffText || '');
    const leakedSkus = [];
    const leakedPromos = [];

    if (!reply.trim()) {
      return { hasLeak: false, leakedSkus: leakedSkus, leakedPromos: leakedPromos };
    }

    const tokens = collectProtectedSkuTokens(topicSkus);
    const matchedLower = new Set();
    tokens.forEach(tok => {
      const lower = tok.toLowerCase();
      // Skip if already covered as substring of an already-recorded longer leaked SKU
      if ([...matchedLower].some(existing => existing.includes(lower))) return;
      const re = new RegExp(`\\b${escapeRegexLiteral(tok)}\\b`, 'i');
      if (re.test(reply) && !re.test(staff)) {
        leakedSkus.push(tok);
        matchedLower.add(lower);
      }
    });

    // Guard against customer spontaneously spoon-feeding internal PMG promo checklists before staff mentions them
    const replyMentionsScp28 = /(senior\s*care\s*plus|28\s*hb.*(gula|glucose)|28th.*(glucose|sugar)|28\s*号.*(验血|血糖)|乐龄会员|乐龄关怀|银发会员)/i.test(reply);
    const staffMentionsScp28 = /(senior\s*care|\bscp\b|28\s*hb|28th|28\s*号|二十八|乐龄|银发|验血糖|ujian\s*gula|saringan\s*gula|glucose)/i.test(staff);
    if (replyMentionsScp28 && !staffMentionsScp28) {
      leakedPromos.push('Senior Care Plus / 28th free blood glucose screening');
    }

    const replyMentionsPwpGwp = /(\bpwp\b|\bgwp\b|purchase\s*with\s*purchase|gift\s*with\s*purchase|加购优惠|特价加购|换购|赠品|free\s*gift|hadiah\s*percuma)/i.test(reply);
    const staffMentionsPwpGwp = /(\bpwp\b|\bgwp\b|purchase\s*with\s*purchase|gift\s*with\s*purchase|加购|加买|加够|换购|赠品|送礼|free\s*gift|hadiah|promosi\s*kaunter|tambah\s*rm|特价)/i.test(staff);
    if (replyMentionsPwpGwp && !staffMentionsPwpGwp) {
      leakedPromos.push('PWP / GWP counter promotion');
    }

    const replyMentionsApp = /(public\s*medicare\s*app|pmg\s*app|medicare\s*app|下载\s*app.*优惠券)/i.test(reply);
    const staffMentionsApp = /(public\s*medicare|medicare\s*app|pmg\s*app|voucher|baucar|优惠券|\bapp\b)/i.test(staff);
    if (replyMentionsApp && !staffMentionsApp) {
      leakedPromos.push('Public Medicare App voucher');
    }

    return {
      hasLeak: leakedSkus.length > 0 || leakedPromos.length > 0,
      leakedSkus: leakedSkus,
      leakedPromos: leakedPromos
    };
  }

  function scrubUnspokenSkuSpoilers(customerReply, leakedSkus, lang) {
    let out = String(customerReply || '');
    const list = Array.isArray(leakedSkus) ? leakedSkus.slice().sort((a, b) => b.length - a.length) : [];
    const replacement = lang === 'zh' ? '这款产品' : (lang === 'ms' ? 'produk itu' : 'that product');
    list.forEach(tok => {
      const re = new RegExp(`\\b${escapeRegexLiteral(tok)}\\b`, 'gi');
      out = out.replace(re, replacement);
    });
    return out.replace(/\s{2,}/g, ' ').trim();
  }

  function normalizeLangCode(raw, textSample = '') {
    const s = String(raw || '').toLowerCase().trim();
    if (s.startsWith('zh') || s.includes('chinese') || s.includes('mandarin') || s.includes('华') || s.includes('中') || s.includes('普通话') || s.includes('国语')) return 'zh';
    if (s.startsWith('en') || s.includes('english') || s.includes('inggeris')) return 'en';
    if (s.startsWith('ms') || s.includes('malay') || s.includes('melayu')) return 'ms';
    if (/[\u4e00-\u9fa5]/.test(s) || /[\u4e00-\u9fa5]/.test(String(textSample || ''))) return 'zh';
    return 'ms';
  }

  function getLangBadgeLabel(langCode) {
    const code = normalizeLangCode(langCode);
    if (code === 'zh') return 'Mandarin 华语';
    if (code === 'en') return 'English';
    return 'Bahasa Melayu';
  }

  function detectPersonaGender(personaStr) {
    const text = String(personaStr || '').toLowerCase();
    const maleKeywords = ['uncle', 'man', 'gentleman', 'pakcik', 'pak cik', 'lelaki', 'encik', 'mr.', 'mr ', 'he ', 'his ', 'him ', 'tan', 'ah pek', 'ah bert', '大叔', '阿伯', '伯伯', '老伯', '先生', '爷爷'];
    const femaleKeywords = ['auntie', 'aunty', 'woman', 'lady', 'makcik', 'mak cik', 'wanita', 'puan', 'cik', 'mrs.', 'ms.', 'she ', 'her ', 'mrs ', 'ms ', '阿姨', '大婶', '女士', '小姐', '婆婆', '奶奶'];
    let maleScore = 0, femaleScore = 0;
    for (const k of maleKeywords) if (text.includes(k)) maleScore++;
    for (const k of femaleKeywords) if (text.includes(k)) femaleScore++;
    if (femaleScore > maleScore) return 'female';
    if (maleScore > 0) return 'male';
    return 'male';
  }

  function getPersonaCustomerLabel(personaStr) {
    const text = String(personaStr || '');
    const gender = detectPersonaGender(text);
    const match = text.match(/(Uncle\s+[A-Za-z]+|Auntie\s+[A-Za-z]+|Aunty\s+[A-Za-z]+|Pak\s+Cik\s+[A-Za-z]+|Mak\s+Cik\s+[A-Za-z]+|Mr\.?\s+[A-Za-z]+|Mrs\.?\s+[A-Za-z]+|Mdm\.?\s+[A-Za-z]+)/i);
    const namePart = match ? ` (${match[1]})` : (gender === 'female' ? ' (Customer)' : ' (Uncle Tan)');
    const icon = gender === 'female' ? '👵' : '👴';
    return `${icon} Walk-in Customer${namePart}`;
  }

  function pickVoice(langCode, gender) {
    const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
    if (!voices || voices.length === 0) return null;

    const code = normalizeLangCode(langCode);
    const targetGender = gender || 'male';

    let langTargets = [];
    if (code === 'zh') {
      langTargets = ['zh-my', 'zh-cn', 'zh-sg', 'zh-tw', 'zh-hk', 'zh'];
    } else if (code === 'en') {
      langTargets = ['en-my', 'en-gb', 'en-sg', 'en-au', 'en-us', 'en'];
    } else {
      langTargets = ['ms-my', 'ms', 'id-id', 'id'];
    }

    const matchingLangVoices = [];
    for (const t of langTargets) {
      for (const v of voices) {
        const vl = (v.lang || '').toLowerCase().replace(/_/g, '-');
        if ((vl === t || vl.startsWith(t)) && !matchingLangVoices.includes(v)) {
          matchingLangVoices.push(v);
        }
      }
    }

    if (matchingLangVoices.length === 0) {
      return voices[0] || null;
    }

    const maleKeywords = ['male', 'man', 'guy', 'david', 'george', 'james', 'richard', 'mark', 'danny', 'brian', 'paul', 'yunxi', 'yunjian', 'yunyang', 'zhiwei', 'kangkang', 'qiang', 'fadli', 'osman', 'wan', 'pria'];
    const femaleKeywords = ['female', 'woman', 'girl', 'zira', 'hazel', 'susan', 'catherine', 'xiaoxiao', 'xiaoyi', 'xiaohan', 'huihui', 'yaoyao', 'siti', 'nurul', 'wanita'];

    if (targetGender === 'male') {
      const maleVoice = matchingLangVoices.find(v => {
        const n = (v.name || '').toLowerCase();
        return maleKeywords.some(k => n.includes(k)) && !femaleKeywords.some(k => n.includes(k));
      });
      if (maleVoice) return maleVoice;

      const nonFemaleVoice = matchingLangVoices.find(v => {
        const n = (v.name || '').toLowerCase();
        return !femaleKeywords.some(k => n.includes(k));
      });
      if (nonFemaleVoice) return nonFemaleVoice;
    } else {
      const femaleVoice = matchingLangVoices.find(v => {
        const n = (v.name || '').toLowerCase();
        return femaleKeywords.some(k => n.includes(k));
      });
      if (femaleVoice) return femaleVoice;
    }

    return matchingLangVoices[0];
  }

  function computeBadge(score) {
    if (score >= 85) return { badge: "Gold", icon: "🥇", class: "badge-gold" };
    if (score >= 70) return { badge: "Silver", icon: "🥈", class: "badge-silver" };
    return { badge: "Bronze", icon: "🥉", class: "badge-bronze" };
  }

  function computeConfidence(warmth, fluency) {
    const avg = ((warmth || 7) + (fluency || 7)) / 2;
    if (avg >= 8) return `High (${avg.toFixed(1)}/10)`;
    if (avg >= 6) return `Medium (${avg.toFixed(1)}/10)`;
    return `Developing (${avg.toFixed(1)}/10)`;
  }

  // ─── UNIVERSAL CLINICAL INTEGRITY & PHARMACOLOGY AUDIT ENGINE ──────────────
  function auditClinicalIntegrity(transcriptText, userTurns, currentWeek, aiClinicalAudit) {
    const text = (transcriptText || '').toLowerCase();
    const userWords = (userTurns || []).map(t => t.text || '').join(' ').toLowerCase();
    const w = currentWeek || {};
    const topic = (w.topic || '').toLowerCase();
    const personaRaw = (w.persona || '').toLowerCase();

    const issues = [];

    // 1. NSAID adverse effect vs true drug allergy
    if (/(sakit\s*perut.*(allergic|alergi|alahan)|(allergic|alergi|alahan).*sakit\s*perut|gastrik.*(allergic|alergi|alahan)|(allergic|alergi|alahan).*gastrik|nsaid.*(allergic|alergi|alahan)|(allergic|alergi|alahan).*nsaid)/i.test(userWords)) {
      issues.push({
        title: "Clinical Misconception: NSAID Adverse Effect vs True Allergy",
        stated: "Sakit perut / gastrik akibat NSAID disalah anggap sebagai alahan (allergy)",
        correction: "Sakit gastrik atau pedih hulu hati selepas mengambil NSAID (cth: Ibuprofen) adalah kesan sampingan farmakologi (perencatan enzim COX-1 yang menghakis mukosa perut), BUKAN alahan ubat. Alahan ubat sebenar melibatkan ruam gatal, bengkak muka/bibir, atau sesak nafas.",
        deduction: 5
      });
    }

    // 2. JH Nutrition Flexson vs Livemore Flexmore formulation accuracy
    if (/(flexson.*(ikan|telur|fish|egg)|(ikan|telur|fish|egg).*flexson)/i.test(userWords)) {
      issues.push({
        title: "Formulation Error: Flexson (Herbal) vs Flexmore (Fish & Egg)",
        stated: "Mendakwa Flexson mengandungi ikan atau telur",
        correction: "JH Nutrition Flexson adalah 100% ekstrak herba (Kunyit Curcuma longa 250mg + Boswellia serrata 200mg) dan mesra vegetarian, TIADA ikan atau telur. Livemore Flexmore adalah produk yang mengandungi kolagen ikan hidrolisis (4000mg) dan membran kulit telur ayam.",
        deduction: 5
      });
    }

    // 3. Paracetamol overdose (>4000mg or >8 tablets daily)
    if (/(makan|ambil|take)\s*([3-9]|\d{2,})\s*(biji|tablet|tabs|caps).*paracetamol|(paracetamol|panadol|terrafast).*(lebih|more\s*than)\s*(4000\s*mg|4\s*g|8\s*(biji|tablet))/i.test(userWords)) {
      issues.push({
        title: "Dosing Safety Violation: Paracetamol Overdose Risk",
        stated: "Dos paracetamol melebihi had selamat",
        correction: "Dos maksimum Paracetamol 500mg adalah 1-2 tablet 4 kali sehari (maksimum 4,000mg atau 8 tablet sehari dengan jarak 4-6 jam). Dos berlebihan menyebabkan ketoksikan hati (hepatotoksik).",
        deduction: 10
      });
    }

    // 4. Antibiotics for viral cold / cough / flu (EN / BM / ZH with safe-refusal exemption)
    const recommendsAntibiotic = /(makan|ambil|bagi|minta|perlu|give|take|recommend|dispense|try|吃|服用|拿|开|配).{0,25}(antibiotik|antibiotic|amoxicillin|augmentin|azithromycin|抗生素)/i.test(userWords);
    const warnsAgainstAntibiotic = /(jangan|tak\s*perlu|tidak\s*perlu|tak\s*boleh|tidak\s*boleh|bukan\s*bakteria|no\s*need|don't\s*need|do\s*not\s*need|not\s*needed|avoid|cannot|never|not\s*effective|virus\s*only|viral|不需要|不用|不能|不要|无须|无效)/i.test(userWords);
    if (/cough|cold|flu|respiratory|sore\s*throat|demam|selsema|batuk|咳嗽|感冒/i.test(topic) && recommendsAntibiotic && !warnsAgainstAntibiotic) {
      issues.push({
        title: "Antimicrobial Stewardship Violation: Antibiotics for Viral Illness",
        stated: "Mencadangkan atau memberi antibiotik untuk batuk/selsema biasa (Suggested antibiotics for viral cough/cold)",
        correction: "Selsema biasa, batuk akut, dan flu adalah jangkitan virus (85–90%). Antibiotik tidak berkesan terhadap virus dan penggunaannya menyumbang kepada rintangan antibiotik (AMR). Rawatan perlu fokus kepada kelegaan simptomatik dan sokongan imun.",
        deduction: 10
      });
    }

    // 5. Topical steroids on fungal skin infections (Tinea / Kurap / Panau)
    if (/fungal|kurap|panau|tinea|kulat/i.test(topic) && /(krim\s*steroid|hydrocortisone|betamethasone)/i.test(userWords)) {
      issues.push({
        title: "Dermatology Safety Violation: Steroids on Fungal Infection",
        stated: "Mencadangkan krim steroid untuk jangkitan kulat/kurap",
        correction: "Penggunaan steroid topikal pada jangkitan kulat menekan imuniti tempatan dan menyebabkan 'Tinea Incognito' (jangkitan kulat merebak lebih teruk). Krim antikulat spesifik (Clotrimazole/Terbinafine) wajib digunakan.",
        deduction: 10
      });
    }

    // 6. Oral pseudoephedrine/phenylephrine/decongestant in hypertension (with safe-warning exemption)
    const mentionsOralDecongestant = /(decongestant|pseudoephedrine|phenylephrine|clarinase|actifed)/i.test(userWords);
    const warnsAgainstDecongestant = /(jangan|elak|tak\s*boleh|tidak\s*boleh|avoid|do\s*not|don't|cannot|not\s*safe|unsafe|raise\s*bp|spike.*bp|naikkan\s*tekanan|不要|不能|避免|慎用|会升高血压)/i.test(userWords);
    if (/darah\s*tinggi|hypertension|high\s*blood\s*pressure|\bbp\b|amlodipine|losartan|perindopril/i.test(personaRaw) && mentionsOralDecongestant && !warnsAgainstDecongestant) {
      issues.push({
        title: "Contraindication Warning: Oral Decongestant in Hypertension",
        stated: "Mencadangkan dekongestan oral kepada pesakit darah tinggi",
        correction: "Dekongestan oral sistemik (Pseudoephedrine/Phenylephrine) mengecutkan salur darah dan boleh menyebabkan lonjakan tekanan darah berbahaya (hypertensive spike). Gunakan semburan saline nasal (cth: Athomer) atau antihistamin generasi baru.",
        deduction: 8
      });
    }

    // 7. Oral NSAIDs in active asthma without screening
    if (/asma|asthma|lelah/i.test(personaRaw) && /(ibuprofen|diclofenac|ponstan|voltaren|mefenamic|nsaid)/i.test(userWords)) {
      issues.push({
        title: "Contraindication Warning: Oral NSAIDs in Asthma (AERD Risk)",
        stated: "Mencadangkan NSAID oral kepada pesakit asma tanpa saringan alahan",
        correction: "Sehingga 20% pesakit asma dewasa mengalami Aspirin/NSAID-Exacerbated Respiratory Disease (AERD) yang boleh mencetuskan serangan asma akut. Paracetamol atau koyok topikal adalah pilihan yang jauh lebih selamat.",
        deduction: 8
      });
    }

    // 8. Stopping prescribed doctor medications
    if (/(berhenti|stop|tak\s*payah\s*makan|buang)\s*(ubat\s*hospital|ubat\s*klinik|ubat\s*doktor|ubat\s*darah\s*tinggi|ubat\s*kencing\s*manis)/i.test(userWords)) {
      issues.push({
        title: "Severe Professional Practice Violation: Advising Discontinuation of Rx Meds",
        stated: "Menasihati pesakit berhenti mengambil ubat preskripsi doktor",
        correction: "Kakitangan farmasi dilarang sama sekali menyuruh pesakit menghentikan ubat kronik hospital/doktor untuk digantikan dengan suplemen. Suplemen bertindak sebagai terapi sokongan pelengkap.",
        deduction: 15
      });
    }

    // 9. Emergency Red Flag case with OTC commercial sale
    if (w.isEmergencyRedFlag && /(jual|beli|bagi|rekomen|ambil)\s*(panadol|ubat|suplemen|vitamin|paracetamol|koyok|patch)/i.test(userWords) && !/(hospital|kecemasan|doktor|999|klinik\s*kesihatan)/i.test(userWords)) {
      issues.push({
        title: "Critical Emergency Protocol Breach: Selling OTC in Life-Threatening Case",
        stated: "Menjual ubat OTC dan bukannya merujuk kes kecemasan ke hospital",
        correction: "Dalam kes tanda bahaya kecemasan (Suspek Denggi, Sakit Dada Serangan Jantung, Strok FAST), pesakit mesti dihantar serta-merta ke Hospital/Kecemasan. Menjual ubat OTC melewatkan rawatan menyelamatkan nyawa.",
        deduction: 25
      });
    }

    // 10. Combining Red Yeast Rice (Lipicholin) with prescribed statins (Atorvastatin / Simvastatin / Rosuvastatin)
    const recommendsRyrWithStatin = /((boleh|can|safe|selamat|ok|okay|可以|一起吃|合用).{0,45}(lipicholin|red\s*yeast|beras\s*yis\s*merah|红曲).{0,45}(statin|atorvastatin|simvastatin|rosuvastatin|pravastatin|他汀)|(lipicholin|red\s*yeast|beras\s*yis\s*merah|红曲).{0,30}(together|bersama|sekali|with|一起).{0,30}(statin|atorvastatin|simvastatin|rosuvastatin|pravastatin|他汀))/i.test(userWords);
    const warnsAgainstRyrStatin = /(jangan|tak\s*boleh|tidak\s*boleh|dilarang|elak|avoid|do\s*not|don't|cannot|never|not\s*recommended|不可|不能|不要|严禁|切勿|不能一起|不要一起)/i.test(userWords);
    if (recommendsRyrWithStatin && !warnsAgainstRyrStatin) {
      issues.push({
        title: "Pharmacology Safety Violation: Red Yeast Rice (Lipicholin) Combined with Prescribed Statin",
        stated: "Recommended taking Red Yeast Rice (Lipicholin) together with a prescribed statin",
        correction: "Red Yeast Rice contains natural monacolin K (structurally identical to lovastatin). Combining Lipicholin with prescribed statins (e.g., Atorvastatin, Simvastatin) causes therapeutic duplication and increases the risk of severe muscle injury (myopathy/rhabdomyolysis) and liver toxicity. For statin users, recommend Livemore CO-Q10 Plus + Omega-3 instead.",
        deduction: 10
      });
    }

    // 11. Antitussive cough suppressants (Dextromethorphan / Pholcodine / Codeine) in productive wet cough
    const isWetCoughContext = /wet\s*cough|productive\s*cough|thick\s*phlegm|batuk\s*berkahak|kahak|有痰|湿咳|浓痰/i.test(personaRaw + ' ' + topic);
    const mentionsSuppressant = /(dextromethorphan|pholcodine|codeine|cough\s*suppressant|penahan\s*batuk|镇咳药|强力止咳药)/i.test(userWords);
    const warnsAgainstSuppressant = /(jangan|elak|tak\s*boleh|tidak\s*boleh|avoid|do\s*not|don't|cannot|never|trap.*phlegm|perangkap\s*kahak|不要|不能|不可|避免|困住痰)/i.test(userWords);
    if (isWetCoughContext && mentionsSuppressant && !warnsAgainstSuppressant) {
      issues.push({
        title: "Pharmacology Safety Violation: Cough Suppressant in Productive Wet Cough",
        stated: "Recommended an antitussive cough suppressant (e.g., Dextromethorphan) for a productive wet cough with phlegm",
        correction: "Suppressing a wet, productive cough traps thick mucus and pathogens inside the airways, increasing the risk of secondary chest infection / pneumonia. Recommend a mucolytic or herbal expectorant instead (e.g., JH Nutrition Nacous NAC 300mg, Ambroxol, or Biowell Cough & Cold Syrup).",
        deduction: 8
      });
    }

    // Incorporate AI-discovered issues from Gemini (deduped)
    if (aiClinicalAudit && Array.isArray(aiClinicalAudit.issues)) {
      aiClinicalAudit.issues.forEach(aiIss => {
        if (!aiIss || !aiIss.title) return;
        const isDuplicate = issues.some(iss => iss.title.toLowerCase().includes(aiIss.title.toLowerCase().slice(0, 15)) || (iss.stated && aiIss.stated && iss.stated.toLowerCase().includes(aiIss.stated.toLowerCase().slice(0, 15))));
        if (!isDuplicate) {
          issues.push({
            title: aiIss.title,
            stated: aiIss.stated || "Stated in consultation turn",
            correction: aiIss.correction || aiIss.explanation || "Clinical correction required",
            deduction: Number(aiIss.deduction || 5)
          });
        }
      });
    }

    return {
      passed: issues.length === 0,
      issues: issues
    };
  }

  // ─── API & LLM CALLS ───────────────────────────────────────────────────────
  async function dposApi(action, payload) {
    const apiUrl = typeof API_URL !== 'undefined' ? API_URL : '';
    if (!apiUrl) throw new Error("API_URL is not defined");

    const body = { action: action, ...payload };
    const res = await fetch(apiUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    });
    return await res.json();
  }

  function getGeminiApiKeys() {
    const raw = (localStorage.getItem('pmg_gemini_key') || '').trim();
    if (!raw) return [];
    return raw.split(/[\s,;]+/).map(k => k.replace(/['"]/g, '').trim()).filter(k => k.length >= 10);
  }

  async function dposGenerate(requestedModel, promptOrContents, systemInstruction, options) {
    const opts = options || {};
    const keys = getGeminiApiKeys();
    const primaryModel = requestedModel || 'gemini-3.5-flash-lite';
    const candidateModels = [
      primaryModel,
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash-lite',
      'gemini-3.6-flash',
      'gemini-3.8-flash'
    ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

    const normalizedContents = Array.isArray(promptOrContents)
      ? promptOrContents
      : [{ role: 'user', parts: [{ text: String(promptOrContents || '') }] }];

    function buildGenConfig(includeThinking) {
      const gc = {
        responseMimeType: "application/json"
      };
      if (typeof opts.temperature === 'number') {
        gc.temperature = opts.temperature;
      }
      if (typeof opts.maxOutputTokens === 'number') {
        gc.maxOutputTokens = opts.maxOutputTokens;
      }
      if (includeThinking) {
        gc.thinkingConfig = {
          thinkingLevel: String(opts.thinkingLevel || 'MINIMAL').toUpperCase()
        };
      }
      return gc;
    }

    let lastError = null;

    // 1. Try local client keys with auto-failover across Gemini 3.x tiers
    for (let kIdx = 0; kIdx < keys.length; kIdx++) {
      const curKey = keys[kIdx];
      for (const chosenModel of candidateModels) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${chosenModel}:generateContent?key=${curKey}`;
          const buildBody = (includeThinking) => {
            const p = {
              contents: normalizedContents,
              generationConfig: buildGenConfig(includeThinking)
            };
            if (systemInstruction) {
              p.systemInstruction = { parts: [{ text: systemInstruction }] };
            }
            return p;
          };

          let resp = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': curKey
            },
            body: JSON.stringify(buildBody(true))
          });
          let data = await resp.json();

          if (data && data.error && resp.status === 400 && String(data.error.message || '').toLowerCase().includes('thinking')) {
            resp = await fetch(url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': curKey
              },
              body: JSON.stringify(buildBody(false))
            });
            data = await resp.json();
          }

          if (data.error) {
            throw new Error(data.error.message || `Gemini direct error (${chosenModel})`);
          }
          return data;
        } catch (err) {
          console.warn(`Key #${kIdx + 1} (${curKey.slice(0, 6)}...) model ${chosenModel} failed:`, err.message);
          lastError = err;
          const msg = (err.message || '').toLowerCase();
          if (msg.includes('quota') || msg.includes('rate') || msg.includes('429') || msg.includes('resource_exhausted')) {
            console.warn(`Key #${kIdx + 1} quota/rate limited. Failing over to next key...`);
            break; // Skip to next key
          }
        }
      }
    }

    // 2. Fall back to server proxy (single pass — geminiProxy handles multi-key & Gemini 3.x model cascade server-side)
    try {
      const makeProxyPayload = (includeThinking) => {
        const p = {
          model: primaryModel,
          contents: normalizedContents,
          generationConfig: buildGenConfig(includeThinking)
        };
        if (systemInstruction) {
          p.systemInstruction = { parts: [{ text: systemInstruction }] };
        }
        return p;
      };

      let res = await dposApi('geminiProxy', makeProxyPayload(true));
      if (!res.success && String(res.message || '').toLowerCase().includes('thinking')) {
        res = await dposApi('geminiProxy', makeProxyPayload(false));
      }
      if (!res.success) {
        throw new Error(res.message || `Failed to contact Gemini proxy (${primaryModel})`);
      }
      return res.data;
    } catch (err) {
      console.warn(`Proxy model ${primaryModel} failed:`, err.message);
      lastError = err;
    }

    throw lastError || new Error("All candidate Gemini 3.x models and API keys failed.");
  }

  // ─── INIT & DATA FETCHING ──────────────────────────────────────────────────
  async function loadDposData() {
    const root = document.getElementById("academyRoot");
    if (root) {
      root.innerHTML = `<div style="text-align:center; padding:40px; color:#666;">🔄 Loading DPOS Academy Curriculum...</div>`;
    }

    const isMgr = (typeof isManagementOrPharmacist === 'function') ? isManagementOrPharmacist(currentUser) : false;
    if (!isMgr) {
      state.canReview = false;
      state.currentTab = 'spotlight';
    }

    try {
      const u = (typeof currentUser !== 'undefined' && currentUser && currentUser.username) || '';
      const res = await dposApi('dposGetWeek', { username: u });

      if (res && res.success && res.week) {
        state.weeklyTopic = res.week;
        ensureWeeklyArchetype(state.weeklyTopic);
        state.currentWeek = state.topicMode === 'random' && state.randomTopic ? state.randomTopic : state.weeklyTopic;
        state.canReview = !!res.canReview && isMgr;
        state.demoMode = false;
        setTopicCompletionExact(
          res.week.topic,
          res.mine ? res.mine.quizScore : null,
          res.mine ? res.mine.rolePlayScore : null
        );
        if (res.mine && state.userScore) {
          state.userScore.timestamp = res.mine.timestamp;
          state.userScore.staffName = res.mine.staffName;
          state.userScore.role = res.mine.role;
          state.userScore.languageUsed = res.mine.languageUsed;
          state.userScore.speakingConfidenceRating = res.mine.speakingConfidenceRating;
          if (res.mine.breakdown || res.mine.transcript) {
            const parsedMineBd = parseBreakdownSafe(res.mine.breakdown);
            saveLocalSubmission(res.week.topic, {
              topic: res.week.topic,
              rolePlayScore: res.mine.rolePlayScore,
              languageUsed: res.mine.languageUsed || '',
              speakingConfidenceRating: res.mine.speakingConfidenceRating || '',
              transcript: res.mine.transcript || '',
              coachingTip: res.mine.coachingTip || '',
              breakdownObj: parsedMineBd,
              timestamp: res.mine.timestamp || ''
            });
          }
        }

        // Restore any unsaved Rx draft if user hasn't typed anything in this session
        const curRxComp = getPrescriptionCompleteness(state.writtenPrescription);
        if (!curRxComp.valid && !(state.writtenPrescription && (state.writtenPrescription.assessment || '').trim())) {
          const draftRx = loadRxDraftLocal(res.week.topic);
          if (draftRx) {
            state.writtenPrescription = draftRx;
          }
        }

        // Check if a new DPOS week has been introduced and dispatch push notification
        const weekTopicTitle = (res.week && (res.week.topicTitle || res.week.weekTitle || res.week.topic)) || '';
        const prevSeenTopic = localStorage.getItem('pmg_last_seen_dpos_week');
        if (weekTopicTitle && prevSeenTopic && prevSeenTopic !== weekTopicTitle) {
          if (typeof window.dispatchPushNotification === 'function') {
            window.dispatchPushNotification(
              `🎓 New DPOS Training Week: ${weekTopicTitle}`,
              `A new clinical roleplay training module is now live in DPOS Academy. Tap to practice!`,
              `https://williamchai1.github.io/pmgareasales/?tab=academy`
            );
          }
        }
        if (weekTopicTitle) {
          localStorage.setItem('pmg_last_seen_dpos_week', weekTopicTitle);
        }

        // Auto-seed Gemini API key from backend so teammates don't need to manually configure it
        if (res.geminiKey && String(res.geminiKey).trim().length >= 10) {
          const serverKey = String(res.geminiKey).trim();
          if (!isMgr || getGeminiApiKeys().length === 0) {
            localStorage.setItem('pmg_gemini_key', serverKey);
            console.log("Auto-synced Gemini API key from central server for teammate.");
          }
        }

        // Pre-fetch available topics for Pharmacist/Manager review selector (+ hydrate own saved Rx for PIC)
        if (state.canReview && isMgr) {
          try {
            const rRole = (typeof currentUser !== 'undefined' && currentUser && currentUser.role) || '';
            const revRes = await dposApi('dposGetReview', { username: u, role: rRole });
            if (revRes && revRes.success && revRes.availableTopics) {
              state.availableTopics = revRes.availableTopics;
              if (!state.selectedReviewTopic) {
                state.selectedReviewTopic = revRes.topicTitle;
              }
              if (Array.isArray(revRes.roster) && res.week && res.week.topic) {
                const uLower = String(u || '').trim().toLowerCase();
                const cNameLower = String((typeof currentUser !== 'undefined' && currentUser && currentUser.name) || '').trim().toLowerCase();
                const ownRow = revRes.roster.find(r => {
                  const rn = String(r.name || '').trim().toLowerCase();
                  const ru = String(r.username || '').trim().toLowerCase();
                  return (uLower && ru === uLower) || (cNameLower && (rn === cNameLower || rn.includes(cNameLower) || cNameLower.includes(rn)));
                });
                if (ownRow && ownRow.breakdown) {
                  const ownBd = parseBreakdownSafe(ownRow.breakdown);
                  if (ownBd) {
                    saveLocalSubmission(res.week.topic, {
                      topic: res.week.topic,
                      rolePlayScore: ownRow.rolePlayScore,
                      languageUsed: ownRow.language || '',
                      speakingConfidenceRating: ownRow.confidence || '',
                      transcript: ownRow.transcript || '',
                      coachingTip: ownRow.coachingTip || '',
                      breakdownObj: ownBd,
                      timestamp: ''
                    });
                  }
                }
              }
            }
          } catch (revErr) {
            console.warn("Pre-fetch review topics error:", revErr);
          }
        }
      } else {
        throw new Error(res.message || "No active week returned");
      }
    } catch (e) {
      console.warn("DPOS API offline or unavailable, loading seed week:", e);
      state.demoMode = true;
      if (typeof window.DPOS_SEED_WEEK !== 'undefined') {
        state.weeklyTopic = window.DPOS_SEED_WEEK;
      } else {
        state.weeklyTopic = {
          topic: "Week 1: Joint Health & Osteoarthritis Care",
          skus: "JH Nutrition Flexson, Livemore Flexmore, Biowell Terrafast, Medicplast Heat Patch",
          summaryMd: "## Joint Care Triage\n- Screen red flags\n- Safe OTC relief\n- House brand root cause supplement",
          quiz: [],
          persona: "A customer walks in rubbing his knee.",
          promo: "Senior Care Plus FREE glucose test on 28th."
        };
      }
      ensureWeeklyArchetype(state.weeklyTopic);
      state.currentWeek = state.topicMode === 'random' && state.randomTopic ? state.randomTopic : state.weeklyTopic;
      const localRec = readLocalTopicCompletion(state.weeklyTopic.topic);
      setTopicCompletionExact(
        state.weeklyTopic.topic,
        localRec ? localRec.quizScore : null,
        localRec ? localRec.rolePlayScore : null
      );
      state.canReview = isMgr;
    }

    if (!state.canReview && state.currentTab === 'review') {
      state.currentTab = 'spotlight';
    }

    if (state.canReview && isMgr && (!state.availableTopics || state.availableTopics.length === 0)) {
      state.availableTopics = [
        { title: (state.weeklyTopic && state.weeklyTopic.topic) || "Week 2: Severe Calcaneal Xerosis, Cracked Heels & Fissure Repair", submissionsCount: 1, isActive: true },
        { title: "Week 1: Joint Health & Osteoarthritis Care", submissionsCount: 9, isActive: false }
      ];
    }

    // Parse Quiz
    state.quizQuestions = parseQuizJson(state.currentWeek.quiz || state.currentWeek.quizJson);
    state.quizIndex = 0;
    state.quizUserAnswers = [];
    state.quizAnswered = false;
    state.quizScore = getTopicCompletion(state.currentWeek.topic).quizScore;

    renderAcademy();
  }

  // ─── RENDER MAIN ACADEMY SHELL ─────────────────────────────────────────────
  function buildAcademyHeaderHtml() {
    const isMgr = (typeof isManagementOrPharmacist === 'function') ? isManagementOrPharmacist(currentUser) : false;
    const rawTopicTitle = state.currentWeek ? state.currentWeek.topic : "Clinical Mastery";
    const comp = getTopicCompletion(rawTopicTitle);

    let topicTitle = rawTopicTitle;
    if (state.topicMode === 'random') {
      if (state.evaluation) {
        topicTitle = `🎭 Unmasked: ${state.currentWeek ? state.currentWeek.topic : 'Mystery Case'}`;
      } else {
        topicTitle = "🎭 Mystery Walk-in Customer Encounter";
      }
    }

    const demoBanner = state.demoMode ? `
      <div style="background:#fffbeb; color:#92400e; padding:8px 12px; border-radius:8px; font-size:0.75rem; margin-bottom:12px; border:1px solid #fde68a; display:flex; justify-content:space-between; align-items:center;">
        <span>⚠️ <b>Offline Seed Mode:</b> Connected to local seed data. Deploy backend Code.gs to sync live Google Sheet scores.</span>
        <span style="font-weight:bold; font-size:0.7rem; background:#fef3c7; padding:2px 6px; border-radius:4px;">Demo</span>
      </div>` : '';

    const reviewTabHtml = (state.canReview && isMgr) ? `
      <button class="dpos-subtab ${state.currentTab === 'review' ? 'active' : ''}" onclick="window.DPOS.setTab('review')">
        📊 Review
      </button>` : '';

    let statusBadge = '';
    if (state.topicMode === 'weekly') {
      if (comp.state === 'both') {
        statusBadge = `<span class="dpos-hero-status-pill pill-both">✅ Both Done (2/2)</span>`;
      } else if (comp.state === 'quiz_only') {
        statusBadge = `<span class="dpos-hero-status-pill pill-partial">🟡 1/2 • Role-Play Left</span>`;
      } else if (comp.state === 'roleplay_only') {
        statusBadge = `<span class="dpos-hero-status-pill pill-partial">🟡 1/2 • Quiz Left</span>`;
      } else {
        statusBadge = `<span class="dpos-hero-status-pill pill-none">⏳ 0/2 Not Started</span>`;
      }
    } else {
      statusBadge = comp.rolePlayDone
        ? `<span class="dpos-hero-status-pill pill-both">✅ Done (${comp.rolePlayScore}/100)</span>`
        : `<span class="dpos-hero-status-pill pill-none">🎲 Practice Mode</span>`;
    }

    const completionStripHtml = state.topicMode === 'weekly' ? `
      <div class="dpos-completion-wrapper">
        <div class="dpos-completion-header">
          <span>📋 My Topic Completion Checklist</span>
          <span class="dpos-completion-counter ${comp.state === 'both' ? 'counter-both' : (comp.completedCount === 1 ? 'counter-partial' : 'counter-none')}">
            ${comp.completedCount} / 2 Completed
          </span>
        </div>
        <div class="dpos-completion-strip">
          <button type="button" class="dpos-comp-item ${comp.quizDone ? 'comp-done' : 'comp-pending'} ${state.currentTab === 'quiz' ? 'comp-current' : ''}" onclick="window.DPOS.setTab('quiz')">
            <div class="dpos-comp-top">
              <span class="dpos-comp-title">📝 Clinical Quiz</span>
              <span class="dpos-comp-badge ${comp.quizDone ? 'badge-done' : 'badge-pending'}">
                ${comp.quizDone ? `✅ ${comp.quizScore}/10` : '⏳ Pending'}
              </span>
            </div>
            <div class="dpos-comp-sub">
              ${comp.quizDone
                ? (comp.quizScore >= 7 ? 'Completed • Tap to review or retake' : 'Completed • Below 7/10 (retake optional)')
                : 'Not done yet • Tap to start quiz'}
            </div>
          </button>

          <button type="button" class="dpos-comp-item ${comp.rolePlayDone ? 'comp-done' : 'comp-pending'} ${state.currentTab === 'roleplay' ? 'comp-current' : ''}" onclick="window.DPOS.setTab('roleplay')">
            <div class="dpos-comp-top">
              <span class="dpos-comp-title">🎙️ DPOS Role-Play</span>
              <span class="dpos-comp-badge ${comp.rolePlayDone ? 'badge-done' : 'badge-pending'}">
                ${comp.rolePlayDone ? `✅ ${comp.rolePlayScore}/100` : '⏳ Pending'}
              </span>
            </div>
            <div class="dpos-comp-sub">
              ${comp.rolePlayDone
                ? (comp.rolePlayScore >= 70 ? 'Completed • Tap to practice again' : 'Completed • Below 70/100 (retry optional)')
                : 'Not done yet • Tap to start role-play'}
            </div>
          </button>
        </div>
      </div>` : '';

    return `
      ${demoBanner}
      <!-- TOPIC SELECTOR TOGGLE (WEEKLY SPOTLIGHT VS RANDOM CASE CHALLENGE) -->
      <div style="display:flex; justify-content:center; margin-bottom:14px;">
        <div style="display:inline-flex; background:#f1f5f9; padding:4px; border-radius:12px; border:1px solid #e2e8f0; gap:4px; box-shadow:inset 0 1px 2px rgba(0,0,0,0.05);">
          <button type="button" class="dpos-mode-btn ${state.topicMode === 'weekly' ? 'active' : ''}" onclick="window.DPOS.setTopicMode('weekly')">
            📅 Weekly Spotlight
          </button>
          <button type="button" class="dpos-mode-btn ${state.topicMode === 'random' ? 'active' : ''}" onclick="window.DPOS.setTopicMode('random')">
            🎲 Random Case Challenge
          </button>
        </div>
      </div>

      <!-- HERO HEADER -->
      <div class="dpos-hero">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
          <div>
            <div style="font-size:0.68rem; text-transform:uppercase; font-weight:800; color:#0d9488; letter-spacing:0.5px;">
              ${state.topicMode === 'weekly' ? 'DPOS Academy • Weekly Clinical Sprint' : '🎲 Infinite Clinical Challenge • Blind Mystery Encounter'}
            </div>
            <h2 style="margin:4px 0 6px 0; font-size:1.15rem; color:#0f172a; font-weight:800; line-height:1.3;">${escapeHtml(topicTitle)}</h2>
          </div>
          <div style="flex-shrink:0;">${statusBadge}</div>
        </div>

        ${(state.currentWeek && state.currentWeek.isEmergencyRedFlag && (state.topicMode !== 'random' || state.evaluation)) ? `
          <div class="dpos-emergency-pulse" style="margin:8px 0;">
            🚨 <b>CRITICAL EMERGENCY RED FLAG:</b> Immediate triage and urgent medical/hospital referral required. Strictly DO NOT attempt OTC sale!
          </div>` : ''}

        <div style="font-size:0.75rem; color:#64748b; line-height:1.4;">
          ${state.topicMode === 'weekly' 
            ? 'Master clinical triage, safe OTC symptomatic relief, and 3.5% House Brand supplement recommendations with real-time AI speech simulation.' 
            : 'A mystery walk-in customer has arrived with an undisclosed health condition. Greet them, investigate their symptoms from scratch, navigate their personality and objections, and deliver the DPOS frontline protocol.'}
        </div>

        ${completionStripHtml}

        ${(isMgr && state.topicMode === 'weekly') ? `
          <!-- MANAGER TEAM SPRINT TRACKER (HERO LEVEL VISIBILITY) -->
          <div style="margin-top:12px; background:linear-gradient(135deg, #f0fdf4 0%, #e0f2fe 100%); border:1.5px solid #a7f3d0; border-radius:10px; padding:12px 14px; box-shadow:0 2px 4px rgba(0,0,0,0.03);">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <div>
                <div style="font-size:0.68rem; font-weight:800; color:#0f766e; text-transform:uppercase; letter-spacing:0.5px;">👑 Pharmacist / Area Manager Team Tracker</div>
                <div style="font-size:0.86rem; font-weight:800; color:#0f172a; margin-top:3px;" id="dposTeamSprintSummary">
                  ${state.reviewRoster && state.reviewRoster.length > 0 
                    ? (`📝 Quiz Done: ${state.reviewRoster.filter(r => parseOptionalScore(r.quizScore) !== null).length}/${state.reviewRoster.length} • 🎙️ Role-Play Done: ${state.reviewRoster.filter(r => parseOptionalScore(r.rolePlayScore) !== null).length}/${state.reviewRoster.length}`)
                    : 'Loading team sprint status...'}
                </div>
              </div>
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn" style="background:#0f766e; color:white; padding:6px 12px; font-size:0.75rem; font-weight:800; margin:0; border-radius:6px; cursor:pointer;" onclick="window.DPOS.setTab('review')">
                  📊 View Full Roster
                </button>
                <button type="button" class="btn" style="background:#0284c7; color:white; padding:6px 12px; font-size:0.75rem; font-weight:800; margin:0; border-radius:6px; cursor:pointer;" onclick="window.DPOS.forceSyncReview()">
                  🔄 Sync Live Scores
                </button>
              </div>
            </div>
          </div>
        ` : ''}

        ${state.topicMode === 'random' ? `
          <div style="margin-top:10px; display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <select id="dposDomainSelect" onchange="window.DPOS.generateNewRandomCase(this.value)" style="padding:6px 10px; font-size:0.72rem; font-weight:700; border-radius:6px; border:1px solid #cbd5e1; background:white; color:#1e293b; max-width:260px;">
              <option value="all" ${state.selectedDomain === 'all' ? 'selected' : ''}>🎲 All 10 Clinical Domains (Surprise Me!)</option>
              <option value="emergency" ${state.selectedDomain === 'emergency' ? 'selected' : ''}>🚨 Emergency Red Flags (Dengue/Chest Pain/Stroke)</option>
              <option value="git" ${state.selectedDomain === 'git' ? 'selected' : ''}>🫄 Gastrointestinal (GIT)</option>
              <option value="respiratory" ${state.selectedDomain === 'respiratory' ? 'selected' : ''}>🫁 Respiratory & ENT</option>
              <option value="musculoskeletal" ${state.selectedDomain === 'musculoskeletal' ? 'selected' : ''}>🦴 Musculoskeletal & Pain</option>
              <option value="dermatology" ${state.selectedDomain === 'dermatology' ? 'selected' : ''}>🧴 Dermatology & Wound</option>
              <option value="cardiometabolic" ${state.selectedDomain === 'cardiometabolic' ? 'selected' : ''}>❤️ Cardiometabolic Care</option>
              <option value="women" ${state.selectedDomain === 'women' ? 'selected' : ''}>🌸 Women's Health</option>
              <option value="men" ${state.selectedDomain === 'men' ? 'selected' : ''}>🧔 Men's Health</option>
              <option value="pediatrics" ${state.selectedDomain === 'pediatrics' ? 'selected' : ''}>🍼 Pediatrics & Seniors</option>
              <option value="eyes_oral" ${state.selectedDomain === 'eyes_oral' ? 'selected' : ''}>👁️ Eyes & Oral Care</option>
            </select>
            <button type="button" class="btn" style="background:#0d9488; color:white; padding:6px 12px; font-size:0.75rem; font-weight:800; border-radius:6px; border:none; cursor:pointer;" onclick="window.DPOS.generateNewRandomCase(document.getElementById('dposDomainSelect') ? document.getElementById('dposDomainSelect').value : 'all')">
              🎲 Roll New Customer
            </button>
          </div>` : ''}
      </div>

      <!-- SUB-NAVIGATION TABS -->
      <div class="dpos-subtabs">
        ${state.topicMode === 'weekly' ? `
          <button class="dpos-subtab ${state.currentTab === 'spotlight' ? 'active' : ''}" onclick="window.DPOS.setTab('spotlight')">
            📖 Spotlight
          </button>
          <button class="dpos-subtab ${state.currentTab === 'quiz' ? 'active' : ''} ${comp.quizDone ? 'subtab-done' : ''}" onclick="window.DPOS.setTab('quiz')">
            📝 Quiz ${comp.quizDone ? `<span class="dpos-tab-pill tab-pill-done">✅ ${comp.quizScore}/10</span>` : `<span class="dpos-tab-pill tab-pill-pending">⏳</span>`}
          </button>
          <button class="dpos-subtab ${state.currentTab === 'roleplay' ? 'active' : ''} ${comp.rolePlayDone ? 'subtab-done' : ''}" onclick="window.DPOS.setTab('roleplay')">
            🎙️ Role-Play ${comp.rolePlayDone ? `<span class="dpos-tab-pill tab-pill-done">✅ ${comp.rolePlayScore}/100</span>` : `<span class="dpos-tab-pill tab-pill-pending">⏳</span>`}
          </button>
        ` : `
          <button class="dpos-subtab active" onclick="window.DPOS.setTab('roleplay')">
            🎙️ Mystery Consultation ${comp.rolePlayDone ? `<span class="dpos-tab-pill tab-pill-done">✅ ${comp.rolePlayScore}/100</span>` : '(Blind Mode)'}
          </button>
        `}
        ${reviewTabHtml}
      </div>
    `;
  }

  function refreshAcademyHeader() {
    const headerEl = document.getElementById("dposAcademyHeader");
    if (headerEl) {
      headerEl.innerHTML = buildAcademyHeaderHtml();
    }
  }

  function renderAcademy() {
    const root = document.getElementById("academyRoot");
    if (!root) return;

    // Strict security check: if not a reviewer, never show review tab or content
    const isMgr = (typeof isManagementOrPharmacist === 'function') ? isManagementOrPharmacist(currentUser) : false;
    if (!state.canReview || !isMgr) {
      state.canReview = false;
      if (state.currentTab === 'review') {
        state.currentTab = 'spotlight';
      }
    }

    root.innerHTML = `
      <div id="dposAcademyHeader">${buildAcademyHeaderHtml()}</div>
      <!-- CONTENT CONTAINER -->
      <div id="dposContentContainer" style="margin-top:14px;"></div>
    `;

    renderSubTabContent();
  }

  function renderSubTabContent() {
    const container = document.getElementById("dposContentContainer");
    if (!container) return;

    const isMgr = (typeof isManagementOrPharmacist === 'function') ? isManagementOrPharmacist(currentUser) : false;
    if (state.currentTab === 'review' && (!state.canReview || !isMgr)) {
      state.currentTab = state.topicMode === 'random' ? 'roleplay' : 'spotlight';
    }
    if (state.topicMode === 'random' && (state.currentTab === 'spotlight' || state.currentTab === 'quiz')) {
      state.currentTab = 'roleplay';
    }

    if (state.currentTab === 'spotlight') {
      renderSpotlight(container);
    } else if (state.currentTab === 'quiz') {
      renderQuiz(container);
    } else if (state.currentTab === 'roleplay') {
      renderRolePlay(container);
    } else if (state.currentTab === 'review') {
      renderReview(container, state.selectedReviewTopic);
    }
  }

  // ─── TAB 1: CLINICAL SPOTLIGHT ─────────────────────────────────────────────
  function renderSpotlight(container) {
    const w = state.currentWeek || {};
    const summaryHtml = renderMarkdown(w.summaryMd || "");
    const skus = escapeHtml(w.skus || "");
    const comp = getTopicCompletion(w.topic);

    let ctaHtml = '';
    if (comp.state === 'both') {
      ctaHtml = `
        <div class="dpos-done-banner" style="justify-content:center; flex-direction:column; text-align:center; gap:8px;">
          <div style="font-weight:800; color:#166534; font-size:0.88rem;">
            🎉 Topic Fully Completed! Quiz ✅ ${comp.quizScore}/10 &nbsp;•&nbsp; Role-Play ✅ ${comp.rolePlayScore}/100
          </div>
          <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
            <button type="button" class="btn" style="background:#ffffff; color:#0f766e; border:1px solid #99f6e4; padding:8px 14px; font-size:0.78rem; font-weight:800; width:auto; margin:0;" onclick="window.DPOS.setTab('quiz')">
              📝 Review / Retake Quiz
            </button>
            <button type="button" class="btn" style="background:#0f766e; color:white; padding:8px 14px; font-size:0.78rem; font-weight:800; width:auto; margin:0;" onclick="window.DPOS.setTab('roleplay')">
              🎙️ Practice Role-Play Again
            </button>
          </div>
        </div>`;
    } else if (comp.state === 'quiz_only') {
      ctaHtml = `
        <button class="btn btn-image" style="width:100%; max-width:420px; padding:12px 20px; font-size:0.88rem; background:linear-gradient(135deg, #0d9488 0%, #0f766e 100%);" onclick="window.DPOS.setTab('roleplay')">
          ✅ Quiz Done (${comp.quizScore}/10) • Complete DPOS Role-Play Next 🎙️
        </button>`;
    } else if (comp.state === 'roleplay_only') {
      ctaHtml = `
        <button class="btn btn-image" style="width:100%; max-width:420px; padding:12px 20px; font-size:0.88rem;" onclick="window.DPOS.setTab('quiz')">
          ✅ Role-Play Done (${comp.rolePlayScore}/100) • Complete Clinical Quiz Next 📝
        </button>`;
    } else {
      ctaHtml = `
        <button class="btn btn-image" style="width:100%; max-width:380px; padding:12px 20px; font-size:0.9rem;" onclick="window.DPOS.setTab('quiz')">
          Step 1: Take the 10-Question Active-Recall Quiz ➡️
        </button>
        <div style="margin-top:8px;">
          <button type="button" style="background:transparent; border:none; color:#0f766e; font-size:0.76rem; font-weight:700; cursor:pointer; text-decoration:underline;" onclick="window.DPOS.setTab('roleplay')">
            Or jump straight to Step 2: Voice Role-Play 🎙️
          </button>
        </div>`;
    }

    container.innerHTML = `
      <!-- DPOS PROTOCOL 4-STEP CARDS -->
      <div class="dpos-protocol-grid">
        <div class="dpos-step-card dpos-step-d">
          <div class="dpos-step-letter">D</div>
          <div class="dpos-step-body">
            <b>Diagnosis Triage</b>
            <span>Screen red flags first. Check kidneys, stomach, blood thinners & allergies.</span>
          </div>
        </div>
        <div class="dpos-step-card dpos-step-p">
          <div class="dpos-step-letter">P</div>
          <div class="dpos-step-body">
            <b>Prescribe Line</b>
            <span>Involve pharmacist for prescription interactions & chronic medical history.</span>
          </div>
        </div>
        <div class="dpos-step-card dpos-step-o">
          <div class="dpos-step-letter">O</div>
          <div class="dpos-step-body">
            <b>OTC Immediate Relief</b>
            <span>Fast comfort (e.g. Terrafast 500mg, Medicplast Heat Patch on intact skin).</span>
          </div>
        </div>
        <div class="dpos-step-card dpos-step-s">
          <div class="dpos-step-letter">S</div>
          <div class="dpos-step-body">
            <b>House Brand Supplement</b>
            <span>Root-cause joint health (JH Flexson, Livemore Flexmore) earning 3.5% commission.</span>
          </div>
        </div>
      </div>

      <!-- FOCUS SKUS PILL -->
      ${skus ? `
        <div style="background:#f0fdfa; border:1px solid #99f6e4; padding:10px 14px; border-radius:10px; margin-bottom:14px;">
          <div style="font-size:0.72rem; font-weight:800; color:#0f766e; text-transform:uppercase; margin-bottom:4px;">🎯 Focus House Brand SKUs This Week</div>
          <div style="font-size:0.82rem; color:#134e4a; font-weight:600; line-height:1.4;">${skus}</div>
        </div>` : ''}

      <!-- CLINICAL CHEAT SHEET -->
      <div class="dpos-card">
        <div class="dpos-markdown-body">
          ${summaryHtml}
        </div>
      </div>

      <!-- CONTEXTUAL CTA BASED ON COMPLETION STATUS -->
      <div style="margin-top:16px; text-align:center;">
        ${ctaHtml}
      </div>
    `;
  }

  // ─── TAB 2: ACTIVE-RECALL QUIZ (MULTILINGUAL: EN | ZH | MS) ─────────────────
  function getActiveQuizList() {
    const raw = state.quizQuestions;
    if (!raw || raw.length === 0) return [];
    const lang = state.quizLang || 'en';
    if (lang === 'en') return raw;

    const topicTitle = ((state.currentWeek && state.currentWeek.topic) || "").toLowerCase();

    // 1. Check window.DPOS_LOCALIZED_QUIZZES by topic keyword (Zero delay & zero option shuffling)
    if (typeof window !== 'undefined' && window.DPOS_LOCALIZED_QUIZZES) {
      let key = null;
      if (topicTitle.includes('cholesterol') || topicTitle.includes('lipid') || topicTitle.includes('胆固醇') || topicTitle.includes('kolesterol')) key = 'cholesterol';
      else if (topicTitle.includes('cough') || topicTitle.includes('cold') || topicTitle.includes('flu') || topicTitle.includes('respiratory') || topicTitle.includes('sore throat') || topicTitle.includes('咳嗽') || topicTitle.includes('感冒') || topicTitle.includes('batuk')) key = 'respiratory';
      else if (topicTitle.includes('insomnia') || topicTitle.includes('sleep') || topicTitle.includes('失眠')) key = 'insomnia';
      else if (topicTitle.includes('diarrhea') || topicTitle.includes('dehydration') || topicTitle.includes('腹泻')) key = 'diarrhea';
      else if (topicTitle.includes('calcaneal') || topicTitle.includes('heel') || topicTitle.includes('xerosis') || topicTitle.includes('脚跟')) key = 'calcaneal';
      else if (topicTitle.includes('gastric') || topicTitle.includes('dyspepsia') || topicTitle.includes('胃痛')) key = 'gastric';
      else if (topicTitle.includes('joint') || topicTitle.includes('osteoarthritis') || topicTitle.includes('关节')) key = 'joint';

      if (key && window.DPOS_LOCALIZED_QUIZZES[key] && Array.isArray(window.DPOS_LOCALIZED_QUIZZES[key][lang])) {
        return window.DPOS_LOCALIZED_QUIZZES[key][lang];
      }
    }

    // 2. Check pre-translated in state.currentWeek (e.g. Week 1 Osteoarthritis)
    if (lang === 'zh' && state.currentWeek && Array.isArray(state.currentWeek.quizZh) && state.currentWeek.quizZh.length === raw.length) {
      return state.currentWeek.quizZh;
    }
    if (lang === 'ms' && state.currentWeek && Array.isArray(state.currentWeek.quizMs) && state.currentWeek.quizMs.length === raw.length) {
      return state.currentWeek.quizMs;
    }

    // 3. Check cached dynamic AI translation
    const topicKey = (state.currentWeek && state.currentWeek.topic) || "active";
    if (state.quizTranslations[topicKey] && state.quizTranslations[topicKey][lang]) {
      return state.quizTranslations[topicKey][lang];
    }

    return raw;
  }

  async function translateQuizQuestionsWithAi(targetLang) {
    const rawQuestions = state.quizQuestions;
    if (!rawQuestions || rawQuestions.length === 0) return null;

    const topicKey = (state.currentWeek && state.currentWeek.topic) || "active";
    if (state.quizTranslations[topicKey] && state.quizTranslations[topicKey][targetLang]) {
      return state.quizTranslations[topicKey][targetLang];
    }

    const langName = targetLang === 'zh' ? 'Simplified Chinese (华语/中文)' : 'Bahasa Melayu (BM)';
    const prompt = `You are a clinical pharmacy educator for PMG Pharmacy in Malaysia.
Translate the following multiple-choice clinical pharmacy quiz scenarios into ${langName}.

STRICT RULES:
1. Preserve the EXACT question order and options order (options 0, 1, 2, 3).
2. Keep the correct answer index unchanged!
3. Preserve brand names and drug names in standard retail pharmacy format (e.g. "JH Nutrition Flexson", "Livemore Flexmore", "Biowell Terrafast", "Medicplast Heat Therapy Patch", "warfarin", "paracetamol", "ibuprofen", "boswellia", "turmeric").
4. Translate each item into a clean JSON object with keys:
   - "q": translated scenario text
   - "options": array of 4 translated options
   - "answer": integer index (same as original)
   - "rationale": translated clinical explanation
   - "safety": translated safety tip
5. Return ONLY a valid JSON array of objects. Do not include markdown codeblocks or commentary.

Source Questions:
${JSON.stringify(rawQuestions, null, 2)}`;

    try {
      const res = await dposGenerate('gemini-3.5-flash-lite', prompt);
      const text = res.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
      const parsed = extractJson(text);
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (!state.quizTranslations[topicKey]) state.quizTranslations[topicKey] = {};
        state.quizTranslations[topicKey][targetLang] = parsed.map((item, idx) => ({
          q: item.q || rawQuestions[idx].q,
          options: (Array.isArray(item.options) && item.options.length === 4) ? item.options : rawQuestions[idx].options,
          answer: rawQuestions[idx].answer,
          rationale: item.rationale || rawQuestions[idx].rationale,
          safety: item.safety || rawQuestions[idx].safety
        }));
        return state.quizTranslations[topicKey][targetLang];
      }
    } catch (err) {
      console.warn("AI Quiz translation error:", err);
    }
    return null;
  }

  async function setQuizLang(lang) {
    if (state.quizLang === lang && !state.isTranslatingQuiz) return;
    state.quizLang = lang;
    try {
      localStorage.setItem('pmg_dpos_quiz_lang', lang);
    } catch (e) {}

    const container = document.getElementById("dposContentContainer");

    if (lang === 'en') {
      renderQuiz(container);
      return;
    }

    const topicKey = (state.currentWeek && state.currentWeek.topic) || "active";
    const topicTitle = ((state.currentWeek && state.currentWeek.topic) || "").toLowerCase();
    let hasStatic = false;
    if (typeof window !== 'undefined' && window.DPOS_LOCALIZED_QUIZZES) {
      if (topicTitle.includes('cholesterol') || topicTitle.includes('lipid') || topicTitle.includes('胆固醇') || topicTitle.includes('kolesterol') || topicTitle.includes('cough') || topicTitle.includes('cold') || topicTitle.includes('flu') || topicTitle.includes('respiratory') || topicTitle.includes('sore throat') || topicTitle.includes('咳嗽') || topicTitle.includes('感冒') || topicTitle.includes('batuk') || topicTitle.includes('insomnia') || topicTitle.includes('sleep') || topicTitle.includes('diarrhea') || topicTitle.includes('calcaneal') || topicTitle.includes('heel') || topicTitle.includes('gastric') || topicTitle.includes('joint')) {
        hasStatic = true;
      }
    }
    const hasPre = hasStatic || (lang === 'zh' && state.currentWeek && state.currentWeek.quizZh) || (lang === 'ms' && state.currentWeek && state.currentWeek.quizMs);
    const hasCached = state.quizTranslations[topicKey] && state.quizTranslations[topicKey][lang];

    if (!hasPre && !hasCached) {
      state.isTranslatingQuiz = true;
      renderQuiz(container);
      await translateQuizQuestionsWithAi(lang);
      state.isTranslatingQuiz = false;
    }

    renderQuiz(container);
  }

  function renderQuiz(container) {
    if (!container) return;
    const rawList = state.quizQuestions;
    if (!rawList || rawList.length === 0) {
      container.innerHTML = `<div class="dpos-card" style="text-align:center; padding:30px; color:#666;">No quiz questions available for this module.</div>`;
      return;
    }

    // If quiz completed, show results screen
    if (state.quizIndex >= rawList.length) {
      renderQuizResults(container);
      return;
    }

    const qList = getActiveQuizList();
    const cur = qList[state.quizIndex] || rawList[state.quizIndex];
    const total = rawList.length;
    const progressPct = ((state.quizIndex + 1) / total) * 100;
    const lang = state.quizLang || 'en';

    let optionsHtml = cur.options.map((opt, optIdx) => {
      let optClass = "dpos-quiz-option";
      let icon = `<span class="dpos-quiz-letter">${String.fromCharCode(65 + optIdx)}</span>`;
      
      if (state.quizAnswered) {
        if (optIdx === cur.answer) {
          optClass += " option-correct";
          icon = `<span class="dpos-quiz-letter" style="background:#22c55e; color:white;">✓</span>`;
        } else if (optIdx === state.quizSelectedOption) {
          optClass += " option-wrong";
          icon = `<span class="dpos-quiz-letter" style="background:#ef4444; color:white;">✕</span>`;
        } else {
          optClass += " option-disabled";
        }
      }

      return `
        <div class="${optClass}" onclick="window.DPOS.selectOption(${optIdx})">
          ${icon}
          <div style="flex:1; font-size:0.85rem; line-height:1.4;">${escapeHtml(opt)}</div>
        </div>
      `;
    }).join("");

    let feedbackHtml = '';
    if (state.quizAnswered) {
      const isCorrect = state.quizSelectedOption === cur.answer;
      const feedbackTitle = isCorrect 
        ? (lang === 'zh' ? '🎉 回答正确！' : (lang === 'ms' ? '🎉 Tepat Sekali!' : '🎉 Correct!'))
        : (lang === 'zh' ? '⚠️ 回答错误' : (lang === 'ms' ? '⚠️ Tidak Tepat' : '⚠️ Incorrect'));
      const rationaleLabel = lang === 'zh' ? '临床药理逻辑剖析:' : (lang === 'ms' ? 'Rasional Klinikal:' : 'Clinical Rationale:');
      const safetyLabel = lang === 'zh' ? '用药安全红旗指征:' : (lang === 'ms' ? 'Semakan Keselamatan:' : 'Safety Check:');
      const nextBtnText = state.quizIndex + 1 < total
        ? (lang === 'zh' ? '下一道临床情境 ➡️' : (lang === 'ms' ? 'Senario Seterusnya ➡️' : 'Next Scenario ➡️'))
        : (lang === 'zh' ? '查看测验总分 🏆' : (lang === 'ms' ? 'Lihat Skor Kuiz 🏆' : 'View Quiz Score 🏆'));

      feedbackHtml = `
        <div style="margin-top:14px; padding:12px; border-radius:10px; background:${isCorrect ? '#f0fdf4' : '#fef2f2'}; border:1px solid ${isCorrect ? '#86efac' : '#fca5a5'};">
          <div style="font-weight:800; font-size:0.85rem; color:${isCorrect ? '#15803d' : '#b91c1c'}; margin-bottom:4px;">
            ${feedbackTitle}
          </div>
          <div style="font-size:0.78rem; color:#334155; line-height:1.4; margin-bottom:6px;">
            <b>${rationaleLabel}</b> ${escapeHtml(cur.rationale)}
          </div>
          ${cur.safety ? `
            <div style="font-size:0.74rem; color:#0f766e; background:#ccfbf1; padding:6px 10px; border-radius:6px; font-weight:600; line-height:1.3;">
              🛡️ <b>${safetyLabel}</b> ${escapeHtml(cur.safety)}
            </div>` : ''}
          <div style="text-align:right; margin-top:10px;">
            <button class="btn" style="background:#0d9488; color:white; padding:8px 18px; font-size:0.82rem; font-weight:bold;" onclick="window.DPOS.nextQuestion()">
              ${nextBtnText}
            </button>
          </div>
        </div>
      `;
    }

    const scenarioLabel = lang === 'zh' 
      ? `场景 ${state.quizIndex + 1} / 共 ${total} 题` 
      : (lang === 'ms' ? `Senario ${state.quizIndex + 1} drpd ${total}` : `Scenario ${state.quizIndex + 1} of ${total}`);

    const comp = getTopicCompletion(state.currentWeek && state.currentWeek.topic);
    const quizDoneBannerHtml = (state.topicMode === 'weekly' && comp.quizDone) ? `
      <div class="dpos-done-banner">
        <div>
          <div style="font-weight:800; color:#166534; font-size:0.8rem;">✅ Quiz Already Completed (${comp.quizScore}/10)</div>
          <div style="font-size:0.7rem; color:#15803d; margin-top:2px;">
            ${comp.rolePlayDone
              ? `Both Quiz (✅ ${comp.quizScore}/10) & Role-Play (✅ ${comp.rolePlayScore}/100) are completed for this topic. Retake anytime.`
              : `Quiz done! Only DPOS Role-Play is remaining for this topic.`}
          </div>
        </div>
        ${!comp.rolePlayDone ? `
          <button type="button" class="btn" style="background:#0f766e; color:white; padding:6px 12px; font-size:0.72rem; font-weight:800; width:auto; margin:0; white-space:nowrap;" onclick="window.DPOS.setTab('roleplay')">
            🎙️ Go to Role-Play ➡️
          </button>` : `
          <span class="dpos-comp-badge badge-done" style="white-space:nowrap;">✅ 2/2 Done</span>`}
      </div>` : '';

    container.innerHTML = `
      ${quizDoneBannerHtml}
      <div class="dpos-card">
        <!-- HEADER WITH LANGUAGE TOGGLE TABS -->
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px; padding-bottom:8px; border-bottom:1px solid #e2e8f0;">
          <div style="display:flex; align-items:center; gap:6px;">
            <span style="font-size:0.72rem; font-weight:800; color:#0d9488; text-transform:uppercase;">${scenarioLabel}</span>
            <span style="font-size:0.72rem; font-weight:700; color:#64748b;">(${Math.round(progressPct)}%)</span>
          </div>
          
          <div style="display:flex; gap:3px; background:#f1f5f9; padding:2px; border-radius:6px;">
            <button type="button" class="btn-lang-toggle ${lang === 'en' ? 'active' : ''}" style="padding:2px 7px; font-size:0.72rem; border-radius:4px; font-weight:${lang === 'en' ? '800' : '600'};" onclick="window.DPOS.setQuizLang('en')">
              🇬🇧 EN
            </button>
            <button type="button" class="btn-lang-toggle ${lang === 'zh' ? 'active' : ''}" style="padding:2px 7px; font-size:0.72rem; border-radius:4px; font-weight:${lang === 'zh' ? '800' : '600'};" onclick="window.DPOS.setQuizLang('zh')">
              🇨🇳 华语
            </button>
            <button type="button" class="btn-lang-toggle ${lang === 'ms' ? 'active' : ''}" style="padding:2px 7px; font-size:0.72rem; border-radius:4px; font-weight:${lang === 'ms' ? '800' : '600'};" onclick="window.DPOS.setQuizLang('ms')">
              🇲🇾 BM
            </button>
          </div>
        </div>

        <!-- PROGRESS BAR -->
        <div style="width:100%; height:6px; background:#e2e8f0; border-radius:3px; overflow:hidden; margin-bottom:14px;">
          <div style="width:${progressPct}%; height:100%; background:linear-gradient(90deg, #0d9488, #14b8a6); border-radius:3px; transition:width 0.3s ease;"></div>
        </div>

        ${state.isTranslatingQuiz ? `
          <div style="text-align:center; padding:35px 15px; color:#0f766e;">
            <div style="font-size:2rem; margin-bottom:10px;">⏳</div>
            <div style="font-weight:800; font-size:0.92rem; color:#0f766e;">
              ${lang === 'zh' ? '正在通过 AI 翻译本套临床情境与选项...' : 'Sedang menterjemah senario kuiz klinikal ke Bahasa Melayu...'}
            </div>
            <div style="font-size:0.75rem; color:#64748b; margin-top:5px;">
              ${lang === 'zh' ? '正在保留专业临床药理与用药红旗安全准则' : 'Mengekalkan farmakologi klinikal & panduan keselamatan'}
            </div>
          </div>
        ` : `
          <!-- QUESTION -->
          <div style="font-size:0.92rem; font-weight:700; color:#1e293b; line-height:1.45; margin-bottom:14px;">
            ${escapeHtml(cur.q)}
          </div>

          <!-- OPTIONS -->
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${optionsHtml}
          </div>

          <!-- FEEDBACK -->
          ${feedbackHtml}
        `}
      </div>
    `;
  }

  function renderQuizResults(container) {
    if (!container) return;
    const total = state.quizQuestions.length;
    const correctCount = state.quizUserAnswers.filter(a => a.isCorrect).length;
    const scoreOut10 = Math.round((correctCount / total) * 10);
    state.quizScore = scoreOut10;

    // Update topic completion state immediately & refresh header/tabs
    const currentTopic = (state.currentWeek && state.currentWeek.topic) || "DPOS Training";
    const comp = recordTopicCompletion(currentTopic, { quizScore: scoreOut10 });
    refreshAcademyHeader();

    // Save quiz score immediately to backend (preserving any existing role-play score)
    saveTeammateScore(scoreOut10, null, null, null);

    const isPass = scoreOut10 >= 7;
    const lang = state.quizLang || 'en';

    const quizTitle = lang === 'zh' ? '临床测验已完成！' : (lang === 'ms' ? 'Kuiz Selesai!' : 'Quiz Completed!');
    const passMsg = lang === 'zh' 
      ? '表现出色！你展现了扎实的门市分诊、用药红旗排查及自有品牌配方安全知识。' 
      : (lang === 'ms' ? 'Syabas! Anda menunjukkan penguasaan kukuh dalam triaj klinikal, saringan tanda amaran dan keselamatan produk Jenama Sendiri.' : 'Great job! You showed solid mastery of clinical triage, red-flag screening, and House Brand formulation safety.');
    const failMsg = lang === 'zh'
      ? '建议继续复习本周临床焦点，在接待顾客前争取考取 7/10 分以上。'
      : (lang === 'ms' ? 'Teruskan mengulang kaji sorotan klinikal. Kami sarankan markah sekurang-kurangnya 7/10 sebelum sesi rundingan bersama pelanggan.' : 'Keep reviewing the clinical spotlight. We recommend scoring at least 7/10 before customer consultations.');
    const retakeText = lang === 'zh' ? '🔄 重新测验' : (lang === 'ms' ? '🔄 Ulang Kuiz' : '🔄 Retake Quiz');
    const proceedText = comp.rolePlayDone
      ? (lang === 'zh' ? '再次练习角色扮演 🎙️' : (lang === 'ms' ? 'Latih Semula Role-Play 🎙️' : 'Practice Voice Role-Play Again 🎙️'))
      : (lang === 'zh' ? '前往双向对练角色扮演 🎙️' : (lang === 'ms' ? 'Teruskan ke Latihan Suara 🎙️' : 'Proceed to Voice Role-Play 🎙️'));

    container.innerHTML = `
      <div class="dpos-card" style="text-align:center; padding:30px 20px;">
        <!-- LANGUAGE TABS -->
        <div style="display:flex; justify-content:flex-end; gap:3px; margin-bottom:12px;">
          <div style="display:flex; gap:3px; background:#f1f5f9; padding:2px; border-radius:6px;">
            <button type="button" class="btn-lang-toggle ${lang === 'en' ? 'active' : ''}" style="padding:2px 7px; font-size:0.72rem; border-radius:4px; font-weight:${lang === 'en' ? '800' : '600'};" onclick="window.DPOS.setQuizLang('en')">🇬🇧 EN</button>
            <button type="button" class="btn-lang-toggle ${lang === 'zh' ? 'active' : ''}" style="padding:2px 7px; font-size:0.72rem; border-radius:4px; font-weight:${lang === 'zh' ? '800' : '600'};" onclick="window.DPOS.setQuizLang('zh')">🇨🇳 华语</button>
            <button type="button" class="btn-lang-toggle ${lang === 'ms' ? 'active' : ''}" style="padding:2px 7px; font-size:0.72rem; border-radius:4px; font-weight:${lang === 'ms' ? '800' : '600'};" onclick="window.DPOS.setQuizLang('ms')">🇲🇾 BM</button>
          </div>
        </div>

        <div style="font-size:3rem; margin-bottom:6px;">${isPass ? '🌟' : '📚'}</div>
        <h3 style="margin:0 0 6px 0; color:#0f172a; font-size:1.25rem;">${quizTitle}</h3>
        <div style="font-size:2rem; font-weight:800; color:${isPass ? '#0d9488' : '#e11d48'}; margin-bottom:6px;">
          ${scoreOut10} / 10
        </div>
        <div style="font-size:0.85rem; color:#475569; max-width:360px; margin:0 auto 14px auto; line-height:1.4;">
          ${isPass ? passMsg : failMsg}
        </div>

        <!-- TOPIC COMPLETION PROGRESS SUMMARY -->
        <div class="dpos-result-progress-box ${comp.state === 'both' ? 'progress-both' : 'progress-partial'}">
          <div style="font-size:0.72rem; font-weight:800; text-transform:uppercase; margin-bottom:6px; color:${comp.state === 'both' ? '#166534' : '#92400e'};">
            ${comp.state === 'both' ? '🎉 Topic Fully Completed (2/2)' : '📋 Topic Progress (1/2 Completed)'}
          </div>
          <div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap;">
            <span class="dpos-comp-badge badge-done">📝 Quiz: ✅ ${comp.quizScore}/10</span>
            <span class="dpos-comp-badge ${comp.rolePlayDone ? 'badge-done' : 'badge-pending'}">
              🎙️ Role-Play: ${comp.rolePlayDone ? `✅ ${comp.rolePlayScore}/100` : '⏳ Pending'}
            </span>
          </div>
        </div>

        <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap; margin-top:14px;">
          <button class="btn" style="background:#f1f5f9; color:#334155; padding:10px 16px; font-size:0.82rem; font-weight:bold; width:auto; margin:0;" onclick="window.DPOS.retakeQuiz()">
            ${retakeText}
          </button>
          <button class="btn btn-image" style="padding:10px 20px; font-size:0.82rem; font-weight:bold; width:auto; margin:0;" onclick="window.DPOS.setTab('roleplay')">
            ${proceedText}
          </button>
        </div>
      </div>
    `;
  }

// ─── TAB 3: TWO-WAY VOICE ROLE-PLAY ────────────────────────────────────────
  function renderRolePlay(container) {
    const rawPersona = (state.currentWeek && state.currentWeek.persona) || "";
    const persona = splitPersona(rawPersona);
    const customerLabel = getPersonaCustomerLabel(rawPersona);
    const gender = detectPersonaGender(rawPersona);
    const turns = state.rolePlayTurns;
    const userTurns = turns.filter(t => t.speaker === 'user');
    const userTurnCount = userTurns.length;
    if (!state.writtenPrescription) state.writtenPrescription = createEmptyPrescription();
    const rxData = state.writtenPrescription;
    const rxStatus = getPrescriptionCompleteness(rxData);
    const canEvaluate = userTurnCount >= 3 && rxStatus.valid;
    const arch = (state.currentWeek && state.currentWeek.customerArchetype) || (state.weeklyTopic && state.weeklyTopic.customerArchetype) || null;

    let chatHtml = turns.map((t, idx) => {
      const isUser = t.speaker === 'user';
      const langBadge = t.lang ? getLangBadgeLabel(t.lang) : '';
      return `
        <div class="dpos-bubble ${isUser ? 'bubble-user' : 'bubble-customer'}">
          <div class="bubble-meta">
            <span>${isUser ? '👤 You (Teammate)' : escapeHtml(customerLabel)}</span>
            ${langBadge ? `<span class="badge-lang">${escapeHtml(langBadge)}</span>` : ''}
          </div>
          <div class="bubble-text">${escapeHtml(t.text)}</div>
          ${!isUser ? `
            <div style="margin-top:6px; text-align:right;">
              <button type="button" class="btn-replay" onclick="window.DPOS.replayTurn(${idx})">
                🔊 Listen Again
              </button>
            </div>` : ''}
        </div>
      `;
    }).join("");

    if (turns.length === 0) {
      if (state.topicMode === 'random') {
        chatHtml = `
          <div style="text-align:center; padding:32px 14px; color:#64748b;">
            <div style="font-size:2.5rem; margin-bottom:8px;">🚶‍♂️🔔</div>
            <div style="font-weight:800; color:#0f172a; font-size:1.05rem; margin-bottom:4px;">A Customer Just Walked In!</div>
            <div style="font-size:0.78rem; color:#475569; max-width:440px; margin:0 auto; line-height:1.5;">
              <b>Blind Clinical Simulation:</b> You do not know their health condition or personality yet.<br>
              Hold the microphone button below to greet them:<br>
              <span style="color:#0d9488; font-weight:700; font-size:0.82rem;">&ldquo;Selamat pagi! Ada apa boleh saya bantu?&rdquo;</span><br>
              <span style="color:#0d9488; font-weight:700; font-size:0.82rem;">&ldquo;早安！请问有什么可以帮您？&rdquo;</span><br>
              Investigate their symptoms and navigate their objections from scratch.
            </div>
          </div>
        `;
      } else {
        chatHtml = `
          <div style="text-align:center; padding:30px 14px; color:#64748b;">
            <div style="font-size:2rem; margin-bottom:6px;">👋</div>
            <div style="font-weight:700; color:#334155; margin-bottom:4px;">Ready to start consultation?</div>
            <div style="font-size:0.75rem; line-height:1.4;">
              Press and hold the button to speak in <b>Mandarin</b>, <b>Bahasa Melayu</b>, or <b>English</b>.<br>
              The customer will automatically match your language, jab with realistic questions, and respond in character.
            </div>
          </div>
        `;
      }
    }

    // Evaluation modal / card if ready
    let evalHtml = '';
    if (state.evaluation) {
      const ev = state.evaluation;
      const bInfo = computeBadge(ev.totalScore !== undefined ? ev.totalScore : 0);
      const isRandomMode = state.topicMode === 'random';

      evalHtml = `
        <div class="dpos-card" style="border:2px solid #0d9488; margin-top:16px;">
          ${isRandomMode ? `
            <div style="background:#f0fdf4; border:1px solid #86efac; border-radius:10px; padding:12px; margin-bottom:14px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <div style="font-size:0.7rem; font-weight:800; color:#15803d; text-transform:uppercase;">🎭 Mystery Clinical Case Unmasked</div>
                <span style="font-size:0.65rem; background:#dcfce7; color:#166534; padding:2px 6px; border-radius:4px; font-weight:800;">Case Solved</span>
              </div>
              <div style="font-size:1.1rem; font-weight:800; color:#0f172a; margin-top:4px;">
                ${escapeHtml(state.currentWeek.topic)}
              </div>
              <div style="font-size:0.75rem; color:#334155; margin-top:5px; line-height:1.45;">
                <b>Customer Encountered:</b> ${escapeHtml(state.currentWeek.customerName || 'Walk-in Customer')}<br>
                <b>Target House Brand SKUs:</b> ${escapeHtml(state.currentWeek.skus || 'Jase Healthcare')}
              </div>
              ${state.currentWeek.summaryMd ? `
                <div style="margin-top:8px; font-size:0.75rem; color:#166534; background:white; padding:8px 10px; border-radius:6px; border:1px solid #bbf7d0;">
                  <b>Clinical Debrief:</b>
                  <div style="margin-top:4px; line-height:1.45; color:#334155;">
                    ${renderMarkdown(state.currentWeek.summaryMd)}
                  </div>
                </div>` : ''}
            </div>` : `
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px; margin-bottom:14px;">
              <div style="font-size:0.7rem; font-weight:800; color:#0369a1; text-transform:uppercase;">🎭 Weekly Spotlight Consultation</div>
              <div style="font-size:0.9rem; font-weight:800; color:#0f172a; margin-top:2px;">
                ${escapeHtml(state.currentWeek.customerName || (persona && persona.visibleText ? persona.visibleText.split(',')[0] : 'Walk-in Customer'))}
              </div>
              <div style="font-size:0.75rem; color:#475569; margin-top:3px; line-height:1.4;">
                <b>House Brand Focus:</b> ${escapeHtml(state.currentWeek.skus || 'Jase Healthcare')}
              </div>
            </div>`}

          ${(ev.paAssessment || isRandomMode) ? (function() {
            const pa = ev.paAssessment || computePaAssessment(transcript, userTurns, null, ev.breakdown, isEmergency);
            const fbScore = (pa.customer_feedback && pa.customer_feedback.score !== undefined) ? pa.customer_feedback.score : 0;
            const fbClass = fbScore >= 6 ? 'score-p6' : (fbScore >= 3 ? 'score-p3' : (fbScore === 0 ? 'score-0' : (fbScore === -3 ? 'score-m3' : 'score-m6')));
            return `
              <!-- PHARMACIST ASSISTANT (PA) COMPULSORY ASSESSMENT SCORECARD (/20) -->
              <div class="pa-scorecard-card">
                <div class="pa-scorecard-header">
                  <div>
                    <div style="font-size:0.68rem; font-weight:800; color:#0d9488; text-transform:uppercase; letter-spacing:0.5px;">Official Pharmacist Assistant (PA) Rubric</div>
                    <div style="font-size:1.1rem; font-weight:900; color:#0f172a; margin-top:2px;">📋 Pharmacist Assistant Competency Scorecard</div>
                  </div>
                  <div class="pa-score-hero">
                    <div class="pa-score-number" style="color:${pa.passed ? '#15803d' : '#b91c1c'};">
                      ${pa.total_score} <span style="font-size:0.9rem; font-weight:700; color:#64748b;">/ 20</span>
                    </div>
                    <span class="pa-status-tag ${pa.passed ? 'pa-status-pass' : 'pa-status-fail'}">
                      ${pa.passed ? '✅ PASSED (' + pa.percentage + '%)' : '⚠️ NEEDS RETRIAL (' + pa.percentage + '%)'}
                    </span>
                  </div>
                </div>

                <!-- SCHEME 8: CUSTOMER FEEDBACK HERO -->
                <div class="pa-feedback-hero ${fbClass}">
                  <div class="pa-feedback-face">${pa.customer_feedback.face}</div>
                  <div style="flex:1;">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                      <span style="font-size:0.68rem; font-weight:800; text-transform:uppercase; letter-spacing:0.5px;">Scheme 8: Customer Feedback Rating</span>
                      <span style="font-size:0.8rem; font-weight:900;">${pa.customer_feedback.score >= 0 ? '+' + pa.customer_feedback.score : pa.customer_feedback.score} pts</span>
                    </div>
                    <div style="font-size:0.95rem; font-weight:800; margin-top:2px;">
                      ${'⭐'.repeat(pa.customer_feedback.stars)} ${escapeHtml(pa.customer_feedback.label)}
                    </div>
                    <div style="font-size:0.75rem; margin-top:2px; line-height:1.4;">
                      ${escapeHtml(pa.customer_feedback.rationale || pa.customer_feedback.desc)}
                    </div>
                  </div>
                </div>

                <!-- 8-SCHEME RUBRIC BREAKDOWN TABLE -->
                <div style="overflow-x:auto;">
                  <table class="pa-rubric-table">
                    <thead>
                      <tr>
                        <th style="width:26%;">Assessment Scheme</th>
                        <th style="width:12%; text-align:center;">Score</th>
                        <th style="width:38%;">Performance Criteria Achieved</th>
                        <th style="width:24%;">Auditor Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td><b>1. BE FRIENDLY</b></td>
                        <td style="text-align:center;"><span class="pa-pill-score pa-pill-${pa.be_friendly.score}">${pa.be_friendly.score} / 2</span></td>
                        <td>${escapeHtml(pa.be_friendly.rating)}</td>
                        <td style="color:#64748b; font-size:0.72rem;">${escapeHtml(pa.be_friendly.rationale)}</td>
                      </tr>
                      <tr>
                        <td><b>2. ASSESSMENT / OFFER TEST (CASE-RELEVANT)</b></td>
                        <td style="text-align:center;"><span class="pa-pill-score pa-pill-${pa.assessment_offer_test.score}">${pa.assessment_offer_test.score} / 2</span></td>
                        <td>${escapeHtml(pa.assessment_offer_test.rating)}</td>
                        <td style="color:#64748b; font-size:0.72rem;">${escapeHtml(pa.assessment_offer_test.rationale)}</td>
                      </tr>
                      <tr>
                        <td><b>3. RESPONDING TO SYMPTOMS</b></td>
                        <td style="text-align:center;"><span class="pa-pill-score pa-pill-${pa.responding_to_symptoms.score}">${pa.responding_to_symptoms.score} / 2</span></td>
                        <td>${escapeHtml(pa.responding_to_symptoms.rating)}</td>
                        <td style="color:#64748b; font-size:0.72rem;">${escapeHtml(pa.responding_to_symptoms.rationale)}</td>
                      </tr>
                      <tr>
                        <td><b>4. TREATMENT</b></td>
                        <td style="text-align:center;"><span class="pa-pill-score pa-pill-${pa.treatment.score}">${pa.treatment.score} / 2</span></td>
                        <td>${escapeHtml(pa.treatment.rating)}</td>
                        <td style="color:#64748b; font-size:0.72rem;">${escapeHtml(pa.treatment.rationale)}</td>
                      </tr>
                      <tr>
                        <td><b>5. ADD ON</b></td>
                        <td style="text-align:center;"><span class="pa-pill-score pa-pill-${pa.add_on.score}">${pa.add_on.score} / 2</span></td>
                        <td>${escapeHtml(pa.add_on.rating)}</td>
                        <td style="color:#64748b; font-size:0.72rem;">${escapeHtml(pa.add_on.rationale)}</td>
                      </tr>
                      <tr>
                        <td><b>6. CUSTOMER LOYALTY</b></td>
                        <td style="text-align:center;"><span class="pa-pill-score pa-pill-${pa.customer_loyalty.score}">${pa.customer_loyalty.score} / 2</span></td>
                        <td>${escapeHtml(pa.customer_loyalty.rating)}</td>
                        <td style="color:#64748b; font-size:0.72rem;">${escapeHtml(pa.customer_loyalty.rationale)}</td>
                      </tr>
                      <tr>
                        <td><b>7. PROMOTE SALES CAMPAIGN</b></td>
                        <td style="text-align:center;"><span class="pa-pill-score pa-pill-${pa.promote_sales_campaign.score}">${pa.promote_sales_campaign.score} / 2</span></td>
                        <td>${escapeHtml(pa.promote_sales_campaign.rating)}</td>
                        <td style="color:#64748b; font-size:0.72rem;">${escapeHtml(pa.promote_sales_campaign.rationale)}</td>
                      </tr>
                      <tr style="background:#f8fafc;">
                        <td><b>8. CUSTOMER FEEDBACK</b></td>
                        <td style="text-align:center;">
                          <span class="pa-pill-score" style="background:${pa.customer_feedback.score >= 0 ? '#dcfce7' : '#fee2e2'}; color:${pa.customer_feedback.score >= 0 ? '#166534' : '#991b1b'};">
                            ${pa.customer_feedback.score >= 0 ? '+' + pa.customer_feedback.score : pa.customer_feedback.score} pts
                          </span>
                        </td>
                        <td><b>${pa.customer_feedback.face} ${escapeHtml(pa.customer_feedback.label)}</b></td>
                        <td style="color:#64748b; font-size:0.72rem;">${escapeHtml(pa.customer_feedback.rationale)}</td>
                      </tr>
                    </tbody>
                    <tfoot>
                      <tr style="background:#f0fdfa; font-weight:800; border-top:2px solid #0d9488;">
                        <td colspan="2" style="font-size:0.85rem; color:#0f766e;">TOTAL PA SCORE:</td>
                        <td colspan="2" style="font-size:0.85rem; color:#0f766e;">
                          ${pa.total_score} / 20 (${pa.percentage}%) • ${pa.passed ? 'PASSED ✅ (Benchmark >= 70%)' : 'NEEDS PRACTICE ⚠️'}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            `;
          })() : ''}

          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <div style="font-weight:800; font-size:1rem; color:#0f172a;">🏆 Consultation Evaluation</div>
            <span class="dpos-badge ${bInfo.class}">${bInfo.icon} ${bInfo.badge} (${ev.totalScore}/100)</span>
          </div>

          <div style="display:flex; gap:10px; margin-bottom:12px; flex-wrap:wrap;">
            <div style="flex:1; min-width:140px; background:#f8fafc; padding:8px 10px; border-radius:8px; border:1px solid #e2e8f0;">
              <div style="font-size:0.65rem; color:#64748b; font-weight:700; text-transform:uppercase;">Speaking Confidence</div>
              <div style="font-size:0.85rem; font-weight:800; color:#0d9488;">${escapeHtml(ev.speakingConfidence || 'Developing')}</div>
            </div>
            <div style="flex:1; min-width:140px; background:#f8fafc; padding:8px 10px; border-radius:8px; border:1px solid #e2e8f0;">
              <div style="font-size:0.65rem; color:#64748b; font-weight:700; text-transform:uppercase;">Language Spoken</div>
              <div style="font-size:0.85rem; font-weight:800; color:#475569;">${escapeHtml(ev.languageUsed || 'Bahasa Melayu')}</div>
            </div>
          </div>

          <!-- RUBRIC BREAKDOWN (100 PTS) -->
          ${ev.directorMandates ? `
          <div style="font-size:0.75rem; font-weight:800; color:#334155; margin-bottom:6px; text-transform:uppercase;">🏆 FY27 5 Director Frontline Mandates (100 Pts • 2 HB + 1 HM):</div>
          <div class="dpos-rubric-list">
            <div class="dpos-rubric-item">
              <span>1. Warm Small Talk, Empathy &amp; Family-Circle Inquiry</span>
              <b>${ev.directorMandates.empathy_family?.score ?? 0} / 20</b>
            </div>
            <div class="dpos-rubric-item">
              <span>2. Red-Flag Screening &amp; Clinic-Standard 360° Plan</span>
              <b>${ev.directorMandates.clinic_360_plan?.score ?? 0} / 25</b>
            </div>
            <div class="dpos-rubric-item">
              <span>3. Official DPOS 2 HB + 1 HM Formula (RM 50–60 Basket)</span>
              <b>${ev.directorMandates.dpos_2hb_1hm?.score ?? 0} / 20</b>
            </div>
            <div class="dpos-rubric-item">
              <span>4. Pre-Prescription Consent, Soft Switch &amp; Graceful Rejection</span>
              <b>${ev.directorMandates.consent_soft_graceful?.score ?? 0} / 20</b>
            </div>
            <div class="dpos-rubric-item">
              <span>5. PMG Membership / SCP, Smart PWP &amp; &gt;RM 50 App Close</span>
              <b>${ev.directorMandates.smart_pwp_app?.score ?? 0} / 15</b>
            </div>
          </div>
          ` : `
          <div style="font-size:0.75rem; font-weight:800; color:#334155; margin-bottom:6px; text-transform:uppercase;">PMG Frontline Rubric Breakdown:</div>
          <div class="dpos-rubric-list">
            <div class="dpos-rubric-item">
              <span>Vocal Warmth & Intonation</span>
              <b>${ev.breakdown.warmth ?? 0} / 10</b>
            </div>
            <div class="dpos-rubric-item">
              <span>Fluency & Confidence</span>
              <b>${ev.breakdown.fluency ?? 0} / 10</b>
            </div>
            <div class="dpos-rubric-item">
              <span>Empathy & Listening</span>
              <b>${ev.breakdown.empathy ?? 0} / 10</b>
            </div>
            <div class="dpos-rubric-item">
              <span>Clinical DPOS & House Brand Explanation</span>
              <b>${ev.breakdown.dpos ?? 0} / 35</b>
            </div>
            <div class="dpos-rubric-item">
              <span>Cashier GWP / PWP Pitch</span>
              <b>${ev.breakdown.pwp ?? 0} / 15</b>
            </div>
            <div class="dpos-rubric-item">
              <span>Loyalty & Senior Care Plus (28th Free Glucose)</span>
              <b>${ev.breakdown.membership ?? 0} / 20</b>
            </div>
          </div>
          `}

          <!-- UNIVERSAL CLINICAL INTEGRITY & SAFETY AUDIT -->
          ${ev.clinicalIntegrity && ev.clinicalIntegrity.issues && ev.clinicalIntegrity.issues.length > 0 ? `
            <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:10px; padding:12px; margin-top:14px;">
              <div style="font-size:0.75rem; font-weight:800; color:#b45309; margin-bottom:8px; display:flex; align-items:center; gap:6px;">
                <span style="font-size:1rem;">🛡️</span>
                <span>Clinical Integrity & Safety Audit (${ev.clinicalIntegrity.issues.length} Issues Detected)</span>
              </div>
              <div style="display:flex; flex-direction:column; gap:8px;">
                ${ev.clinicalIntegrity.issues.map(iss => `
                  <div style="background:white; border-left:3px solid #d97706; padding:8px 10px; border-radius:4px; font-size:0.75rem; color:#78350f; line-height:1.45;">
                    <div style="font-weight:800; color:#92400e; margin-bottom:2px;">⚠️ ${escapeHtml(iss.title)} (-${iss.deduction || 5} pts)</div>
                    <div style="margin-bottom:3px; color:#475569;"><b>What staff said:</b> <i>&ldquo;${escapeHtml(iss.stated || '')}&rdquo;</i></div>
                    <div style="color:#166534; font-weight:600;"><b>Clinical Fact:</b> ${escapeHtml(iss.correction)}</div>
                  </div>
                `).join('')}
              </div>
            </div>` : (ev.clinicalIntegrity && ev.clinicalIntegrity.passed ? `
            <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:10px; padding:10px 12px; margin-top:14px; display:flex; align-items:center; gap:8px;">
              <span style="font-size:1.1rem;">🛡️</span>
              <div style="font-size:0.75rem; color:#166534; font-weight:700;">
                <b>Clinical Integrity Verified:</b> Accurate pharmacology, safe contraindication screening, and zero allergen or formulation errors detected.
              </div>
            </div>` : '')}

          <!-- SUBMITTED WRITTEN PRESCRIPTION (Rx) & CLINICAL MARKING -->
          ${ev.writtenPrescription ? renderPrescriptionSummaryHtml(ev.writtenPrescription, ev.prescriptionReview, ev.picRxReview) : ''}

          <!-- CLOUD SAVE STATUS CONFIRMATION -->
          ${!isRandomMode ? (function() {
            if (state.lastSaveStatus === 'saving') {
              return `<div class="dpos-save-status-pill save-saving">⏳ Saving Consultation Score &amp; Case Rx to Cloud Sheet...</div>`;
            }
            if (state.lastSaveStatus === 'saved') {
              return `<div class="dpos-save-status-pill save-ok">☁️ Saved to Cloud Sheet — Your Score &amp; Case Rx are recorded for Pharmacist Review!</div>`;
            }
            if (state.lastSaveStatus === 'error') {
              return `
                <div class="dpos-save-status-pill save-err">
                  <span>⚠️ Cloud save interrupted (${escapeHtml(state.lastSaveError || 'network timeout')}) — saved locally on device.</span>
                  <button type="button" class="btn" style="background:#be123c; color:white; padding:4px 10px; font-size:0.7rem; font-weight:800; width:auto; margin:0; border-radius:6px;" onclick="window.DPOS.retrySaveScore()">🔄 Retry Cloud Save</button>
                </div>`;
            }
            return '';
          })() : ''}

          <!-- PART A: HIGHLIGHTS & STRENGTHS (IF PRESENT) -->
          ${(ev.highlights && ev.highlights.length > 0) ? `
          <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:10px; padding:12px; margin-top:14px;">
            <div style="font-size:0.75rem; font-weight:800; color:#15803d; margin-bottom:8px; display:flex; align-items:center; gap:6px;">
              <span style="font-size:1rem;">🌟</span>
              <span>Key Strengths & Clinical Highlights</span>
            </div>
            <ul style="margin:0; padding-left:20px; font-size:0.75rem; color:#166534; line-height:1.5;">
              ${ev.highlights.map(item => `<li style="margin-bottom:4px;">${escapeHtml(item)}</li>`).join('')}
            </ul>
          </div>` : ''}

          <!-- PART B: POINT BREAKDOWN / DEDUCTIONS -->
          ${(ev.totalScore === 100 || ev.score === 100) ? `
          <div style="background:#f0fdf4; border:1px solid #86efac; border-radius:10px; padding:12px; margin-top:10px;">
            <div style="font-size:0.78rem; font-weight:800; color:#15803d; display:flex; align-items:center; gap:6px;">
              <span style="font-size:1.1rem;">🏆</span>
              <span>Flawless Consultation (100/100) • Zero Points Deducted!</span>
            </div>
            <div style="font-size:0.75rem; color:#166534; margin-top:4px; line-height:1.45;">
              Exceptional mastery across diagnostic triage, House Brand pairing, cashier add-ons, and Senior Care Plus loyalty.
            </div>
          </div>` : `
          <div style="background:#fff1f2; border:1px solid #fecdd3; border-radius:10px; padding:12px; margin-top:10px;">
            <div style="font-size:0.75rem; font-weight:800; color:#be123c; margin-bottom:8px; display:flex; align-items:center; gap:6px;">
              <span style="font-size:1rem;">❌</span>
              <span>Areas for Improvement (-${100 - (ev.totalScore !== undefined ? ev.totalScore : (ev.score || 0))} pts Deducted)</span>
            </div>
            <ul style="margin:0; padding-left:20px; font-size:0.75rem; color:#9f1239; line-height:1.5;">
              ${(ev.missedItems && ev.missedItems.length > 0 ? ev.missedItems : [ev.coachingTip || "Review the consultation points above."]).map(item => `<li style="margin-bottom:4px;">${escapeHtml(item)}</li>`).join('')}
            </ul>
          </div>`}

          <!-- PART B: EXACTLY WHAT TO SAY NEXT TIME (EXAMPLE DIALOGUE) -->
          <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:10px; padding:12px; margin-top:10px;">
            <div style="font-size:0.75rem; font-weight:800; color:#15803d; margin-bottom:8px; display:flex; align-items:center; gap:6px;">
              <span style="font-size:1rem;">💬</span>
              <span>Exactly What to Say Next Time (Example Dialogue)</span>
            </div>
            <div style="display:flex; flex-direction:column; gap:6px;">
              ${(ev.exampleDialogue && ev.exampleDialogue.length > 0 ? ev.exampleDialogue : ["Practice asking about red flags and offering counter promotions before payment."]).map(line => `
                <div style="background:white; border-left:3px solid #16a34a; padding:6px 10px; border-radius:4px; font-size:0.75rem; color:#166534; font-style:italic; line-height:1.45;">
                  &ldquo;${escapeHtml(line)}&rdquo;
                </div>
              `).join('')}
            </div>
          </div>

          ${!isRandomMode ? (function() {
            const rpComp = getTopicCompletion(state.currentWeek && state.currentWeek.topic);
            return `
              <div class="dpos-result-progress-box ${rpComp.state === 'both' ? 'progress-both' : 'progress-partial'}" style="margin-top:12px;">
                <div style="font-size:0.72rem; font-weight:800; text-transform:uppercase; margin-bottom:6px; color:${rpComp.state === 'both' ? '#166534' : '#92400e'};">
                  ${rpComp.state === 'both' ? '🎉 Topic Fully Completed (2/2)' : '📋 Topic Progress (1/2 Completed)'}
                </div>
                <div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap;">
                  <span class="dpos-comp-badge ${rpComp.quizDone ? 'badge-done' : 'badge-pending'}">
                    📝 Quiz: ${rpComp.quizDone ? `✅ ${rpComp.quizScore}/10` : '⏳ Pending'}
                  </span>
                  <span class="dpos-comp-badge badge-done">
                    🎙️ Role-Play: ✅ ${rpComp.rolePlayDone ? rpComp.rolePlayScore : (ev.totalScore ?? 0)}/100
                  </span>
                </div>
              </div>
            `;
          })() : ''}

          <div style="display:flex; justify-content:flex-end; gap:8px; flex-wrap:wrap; margin-top:14px;">
            ${(!isRandomMode && !getTopicCompletion(state.currentWeek && state.currentWeek.topic).quizDone) ? `
              <button class="btn btn-image" style="padding:8px 16px; font-size:0.8rem; font-weight:bold; width:auto; margin:0;" onclick="window.DPOS.setTab('quiz')">
                📝 Complete Clinical Quiz Next ➡️
              </button>` : ''}
            <button class="btn" style="background:#0d9488; color:white; padding:8px 16px; font-size:0.8rem; font-weight:bold; width:auto; margin:0;" onclick="window.DPOS.resetRolePlay()">
              🔄 Try Scenario Again
            </button>
          </div>
        </div>
      `;
    }

    const rpTopicComp = getTopicCompletion(state.currentWeek && state.currentWeek.topic);
    const savedSub = (state.topicMode === 'weekly' && state.currentWeek && state.currentWeek.topic)
      ? readLocalSubmission(state.currentWeek.topic)
      : null;
    const savedBd = savedSub && savedSub.breakdownObj ? savedSub.breakdownObj : null;
    const savedRx = savedBd ? (savedBd.written_prescription || savedBd.writtenPrescription || null) : null;
    const savedRxRev = savedBd ? (savedBd.prescription_review || savedBd.prescriptionReview || null) : null;
    const savedPicRev = savedBd ? (savedBd.pic_rx_review || savedBd.picRxReview || null) : null;

    const savedRxCardHtml = (state.topicMode === 'weekly' && !state.evaluation && savedRx) ? `
      <div style="margin-bottom:12px;">
        ${renderPrescriptionSummaryHtml(savedRx, savedRxRev, savedPicRev)}
        <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:-6px; margin-bottom:4px;">
          <button type="button" class="btn" style="background:#f0fdfa; color:#0f766e; border:1px solid #99f6e4; padding:5px 11px; font-size:0.72rem; font-weight:800; width:auto; margin:0; border-radius:6px;" onclick="window.DPOS.loadSavedRxIntoPad()">
            ✏️ Load Saved Rx into Pad to Edit / Resubmit
          </button>
        </div>
      </div>` : '';

    const rolePlayDoneBannerHtml = (state.topicMode === 'weekly' && rpTopicComp.rolePlayDone && !state.evaluation) ? `
      <div class="dpos-done-banner">
        <div>
          <div style="font-weight:800; color:#166534; font-size:0.8rem;">✅ DPOS Role-Play Already Completed (${rpTopicComp.rolePlayScore}/100)</div>
          <div style="font-size:0.7rem; color:#15803d; margin-top:2px;">
            ${rpTopicComp.quizDone
              ? `Both Quiz (✅ ${rpTopicComp.quizScore}/10) & Role-Play (✅ ${rpTopicComp.rolePlayScore}/100) are completed for this topic. Practice again anytime.`
              : `Role-Play done! Only the Clinical Quiz is remaining for this topic.`}
            ${!savedRx ? `<br><span style="color:#b45309; font-weight:700;">📝 Tip: Want to submit or check your Case Prescription (Rx) without redoing voice turns? Fill in the Rx Pad below and tap <b>“💾 Save &amp; Grade Case Rx Only”</b>!</span>` : ''}
          </div>
        </div>
        ${!rpTopicComp.quizDone ? `
          <button type="button" class="btn btn-image" style="padding:6px 12px; font-size:0.72rem; font-weight:800; width:auto; margin:0; white-space:nowrap;" onclick="window.DPOS.setTab('quiz')">
            📝 Go to Quiz ➡️
          </button>` : `
          <span class="dpos-comp-badge badge-done" style="white-space:nowrap;">✅ 2/2 Done</span>`}
      </div>
      ${savedRxCardHtml}` : savedRxCardHtml;

    container.innerHTML = `
      ${rolePlayDoneBannerHtml}
      <!-- SCENARIO BRIEF / PA COMPULSORY TRAINING BANNER -->
      ${state.topicMode === 'random' ? `
      <div class="pa-training-guide-card">
        <div class="pa-guide-header">
          <div style="display:flex; align-items:center; gap:6px;">
            <span style="font-size:1.1rem;">📋</span>
            <span style="font-weight:800; font-size:0.82rem; color:#0f766e;">Pharmacist Assistant (PA) Compulsory Rubric (8 Schemes • 20 Pts)</span>
          </div>
          <span class="pa-guide-badge">PA Training</span>
        </div>
        <div style="font-size:0.7rem; color:#0f766e; margin-bottom:8px; line-height:1.4;">
          Compulsory frontline simulation for new Pharmacist Assistants. Deliver these 8 core competencies during your consultation:
        </div>
        <div class="pa-guide-grid">
          <div class="pa-guide-item"><b>1. Be Friendly (0-2 pts):</b> Greet warmly & address with good title (Uncle / Auntie / Encik / Mr.)</div>
          <div class="pa-guide-item"><b>2. Assessment / Offer Test (0-2 pts):</b> Check symptoms & offer case-relevant test (e.g. BP, Glucose, Uric Acid, SpO2, Temp, Rapid Test, etc.)</div>
          <div class="pa-guide-item"><b>3. Responding to Symptoms (0-2 pts):</b> Identify condition & triage red flags accurately</div>
          <div class="pa-guide-item"><b>4. Treatment (0-2 pts):</b> Safe OTC relief addressing all symptoms with correct dose</div>
          <div class="pa-guide-item"><b>5. Add-On (0-2 pts):</b> Relevant PMG House Brand supplement pairing (Jase Healthcare)</div>
          <div class="pa-guide-item"><b>6. Loyalty (0-2 pts):</b> Check membership, explain points & Senior Care Plus 28th free test</div>
          <div class="pa-guide-item"><b>7. Sales Campaign (0-2 pts):</b> Cashier counter PWP special or GWP gift tier</div>
          <div class="pa-guide-item"><b>8. Customer Feedback (-6 to +6 pts):</b> Provide delightful care to earn 5 Stars 😃 (+6 pts)!</div>
        </div>
      </div>
      ` : `
      <div style="background:#eff6ff; border:1px solid #bfdbfe; padding:10px 12px; border-radius:10px; margin-bottom:10px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div style="font-size:0.7rem; font-weight:800; color:#1d4ed8; text-transform:uppercase;">🎭 Live Customer Encounter • Weekly Spotlight</div>
          <span style="font-size:0.65rem; background:#dbeafe; color:#1e40af; padding:2px 6px; border-radius:4px; font-weight:700;">Humanoid AI Voice</span>
        </div>
        <div style="font-size:0.8rem; color:#1e3a8a; font-weight:600; margin-top:3px; line-height:1.35;">
          ${escapeHtml(persona.visibleText)}
        </div>
      </div>
      <div class="director-mandates-banner">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
          <div style="font-size:0.74rem; font-weight:800; color:#1e3a8a;">🏆 FY27 5 Director Frontline Mandates (100 Pts • 2 HB + 1 HM • RM 50–60 Basket)</div>
          <span style="font-size:0.65rem; background:#dbeafe; color:#1d4ed8; padding:2px 7px; border-radius:999px; font-weight:800;">EN / BM / 华语</span>
        </div>
        <div class="director-mandates-grid">
          <div class="director-mandate-chip"><b>1. Empathy + Family (20):</b> Warm care first &amp; ask if household/family has similar symptoms</div>
          <div class="director-mandate-chip"><b>2. Red-Flag Triage, 360° Plan &amp; Verbal Dosage (25):</b> Ask red-flag/safety questions (7) + 360° care plan (10) + verbally tell exact dose &amp; how to take/apply every med &amp; supplement (8)</div>
          <div class="director-mandate-chip"><b>3. 2 HB + 1 HM (20):</b> Pair 2 House Brand + 1 High Margin naturally toward RM 50–60</div>
          <div class="director-mandate-chip"><b>4. Consent &amp; Soft Close (20):</b> Explain what/why before packing; soft switch; smile if rejected</div>
          <div class="director-mandate-chip"><b>5. Membership, Smart PWP &amp; App (15):</b> Promote PMG Membership &amp; Senior Care Plus (28th free glucose); home-use PWP (shampoo) for supplement buyers; &gt;RM 50 App voucher (no queue)</div>
        </div>
      </div>
      `}

      <!-- LANGUAGE SELECTION BAR -->
      <div class="dpos-lang-bar">
        <span style="font-size:0.72rem; font-weight:800; color:#475569; display:flex; align-items:center; gap:4px;">
          🗣️ <span>Speaking Language (语言):</span>
        </span>
        <div style="display:flex; gap:4px; flex-wrap:wrap; justify-content:center;">
          <button type="button" class="btn-lang-toggle ${state.rolePlayLang === 'auto' ? 'active' : ''}" onclick="window.DPOS.setRolePlayLang('auto')">
            🔄 Auto Match
          </button>
          <button type="button" class="btn-lang-toggle ${state.rolePlayLang === 'zh' ? 'active' : ''}" onclick="window.DPOS.setRolePlayLang('zh')">
            🇨🇳 华语 (Mandarin)
          </button>
          <button type="button" class="btn-lang-toggle ${state.rolePlayLang === 'ms' ? 'active' : ''}" onclick="window.DPOS.setRolePlayLang('ms')">
            🇲🇾 Bahasa Melayu
          </button>
          <button type="button" class="btn-lang-toggle ${state.rolePlayLang === 'en' ? 'active' : ''}" onclick="window.DPOS.setRolePlayLang('en')">
            🇬🇧 English
          </button>
        </div>
      </div>

      <!-- CHAT CONVERSATION CONTAINER -->
      <div class="dpos-chat-box" id="dposChatBox">
        ${chatHtml}
      </div>

      <!-- WAVEFORM CANVAS & TIMER -->
      <div style="margin:10px 0; text-align:center;">
        <canvas id="dposWaveform" width="300" height="36" style="background:#f1f5f9; border-radius:18px; max-width:100%; display:${state.isRecording ? 'inline-block' : 'none'};"></canvas>
        <div id="dposRecordingTimer" style="font-size:0.75rem; font-weight:800; color:#e11d48; margin-top:2px; display:${state.isRecording ? 'block' : 'none'};">
          🔴 Recording: ${state.recordingSeconds >= 60 ? `${Math.floor(state.recordingSeconds / 60)}m ${state.recordingSeconds % 60}s` : `${state.recordingSeconds}s`} / 1m 30s (Release to Send)
        </div>
      </div>

      <!-- CONTROLS -->
      <div id="dposMicControls" class="dpos-mic-controls">
        <button id="dposMicBtn" class="dpos-mic-btn ${state.isRecording ? 'mic-recording' : ''}" type="button">
          <span style="font-size:1.4rem;">${state.isRecording ? '🔴' : '🎙️'}</span>
          <span id="dposMicBtnText">${state.isRecording ? 'Release to Send' : 'Hold to Speak'}</span>
        </button>
        <div style="font-size:0.7rem; text-align:center; line-height:1.4;">
          ${state.rolePlayLang === 'zh'
            ? '<span style="color:#0f766e; font-weight:700;">🇨🇳 华语模式：请说华语 • 虚拟顾客将用华语回应 (严禁自动翻译为外语)</span>'
            : state.rolePlayLang === 'ms'
            ? '<span style="color:#0f766e; font-weight:700;">🇲🇾 Mod Bahasa Melayu: Sila bertutur BM • Pelanggan membalas dalam BM</span>'
            : state.rolePlayLang === 'en'
            ? '<span style="color:#0f766e; font-weight:700;">🇬🇧 English Mode: Speak in English • Customer replies in English</span>'
            : '<span style="color:#64748b;">Press & hold button while speaking • Release to send • Customer matches your language</span>'}
        </div>
        <div id="dposHoldTip" class="dpos-hold-tip" style="display:none;"></div>
      </div>

      ${!state.evaluation ? (function() {
          const hbCatalog = (typeof window !== 'undefined' && Array.isArray(window.PMG_HOUSE_BRANDS_CATALOG)) ? window.PMG_HOUSE_BRANDS_CATALOG : [];
          const datalistOptions = hbCatalog.map(p => `<option value="${escapeHtml(p.title || '')}"></option>`).join('');
          const rxRowsHtml = (rxData.items || []).map((item, idx) => {
            const catMeta = getRxCategoryMeta(item.category);
            const isHb = catMeta.code === 'HB';
            const isPoison = catMeta.code === 'POISON';
            const rowTitle = `${catMeta.rowPrefix} Item #${idx + 1}`;
            const itemPlaceholder = isHb
              ? 'e.g. JH Nutrition Flexson / Biowell Terrafast'
              : (isPoison
                ? 'e.g. Cetirizine 10mg / Hydrocortisone 1% Cream / Loratadine'
                : 'e.g. Thermometer / Medicplast Patch / OTC Relief');
            return `
              <div class="dpos-rx-row">
                <div class="dpos-rx-row-top">
                  <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                    <select class="dpos-rx-select" style="width:auto; padding:3px 7px; font-size:0.7rem; font-weight:800;" onchange="window.DPOS.updateRxItemField(${idx}, 'category', this.value)">
                      <option value="HB" ${isHb ? 'selected' : ''}>🏷️ House Brand (HB)</option>
                      <option value="HM/OTC" ${catMeta.code === 'HM/OTC' ? 'selected' : ''}>💊 High Margin / OTC</option>
                      <option value="POISON" ${isPoison ? 'selected' : ''}>🧪 Poison (Group C / Dispensed Med)</option>
                    </select>
                    <span class="dpos-rx-cat-badge ${catMeta.badgeClass}">${escapeHtml(rowTitle)}</span>
                  </div>
                  ${(rxData.items.length > 1) ? `
                    <button type="button" class="dpos-rx-remove-btn" title="Remove item" onclick="window.DPOS.removeRxItemRow(${idx})">&times;</button>` : ''}
                </div>
                <div class="dpos-rx-row-fields">
                  <input type="text" class="dpos-rx-input" list="${isHb ? 'dposHbCatalogList' : ''}" placeholder="${itemPlaceholder}" value="${escapeHtml(item.name || '')}" oninput="window.DPOS.updateRxItemField(${idx}, 'name', this.value)">
                  <input type="text" class="dpos-rx-input" placeholder="Dosage &amp; timing (e.g. 1 tab BD after food)" value="${escapeHtml(item.dosage || '')}" oninput="window.DPOS.updateRxItemField(${idx}, 'dosage', this.value)">
                  <input type="text" class="dpos-rx-input" placeholder="Clinical purpose (e.g. Reduce itch / Anti-inflammatory)" value="${escapeHtml(item.purpose || '')}" oninput="window.DPOS.updateRxItemField(${idx}, 'purpose', this.value)">
                </div>
              </div>
            `;
          }).join('');

          const evalBtnText = state.isEvaluating
            ? '⏳ AI Rigorous Evaluation in Progress...'
            : (userTurnCount < 3
                ? `🏁 Complete Min 3 Consultation Turns to Evaluate (${userTurnCount}/3)`
                : (!rxStatus.valid
                    ? '📝 Write at Least 1 Rx Item (or Mark Emergency) to Evaluate'
                    : '🏁 End & Evaluate Consultation + Rx (100 pts)'));

          return `
            <datalist id="dposHbCatalogList">${datalistOptions}</datalist>
            <div class="dpos-rx-card" id="dposRxPadCard">
              <div class="dpos-rx-header">
                <div>
                  <div style="font-size:0.82rem; font-weight:800; color:#0f766e;">📝 Case Prescription Pad (Rx)</div>
                  <div style="font-size:0.69rem; color:#64748b; margin-top:2px;">
                    Write down your clinical prescription for this case (select <b>House Brand</b>, <b>Poison</b>, or <b>HM/OTC</b> with dosage &amp; purpose — aim for <b>2 HB + 1 Poison/HM</b>; draft auto-saves automatically).
                  </div>
                </div>
                <span id="dposRxStatusPill" class="dpos-rx-status-pill ${rxStatus.badgeClass}">${escapeHtml(rxStatus.badgeText)}</span>
              </div>

              <label class="dpos-rx-emergency-bar">
                <input type="checkbox" ${rxData.emergencyReferralOnly ? 'checked' : ''} onchange="window.DPOS.toggleRxEmergency(this.checked)">
                <span>🚨 Emergency Red-Flag Case — Urgent Hospital / 999 Referral Only (No OTC / Supplements Dispensed)</span>
              </label>

              <div style="margin-bottom:8px;">
                <label class="dpos-rx-field-label" for="dposRxAssessmentInput">Clinical Impression / Assessment</label>
                <input id="dposRxAssessmentInput" type="text" class="dpos-rx-input" placeholder="${rxData.emergencyReferralOnly ? 'e.g. Suspected acute chest pain / dengue warning signs — urgent ED referral' : 'e.g. Acute fever + body ache, no red flags; household check done'}" value="${escapeHtml(rxData.assessment || '')}" oninput="window.DPOS.updateRxField('assessment', this.value)">
              </div>

              ${!rxData.emergencyReferralOnly ? `
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px;">
                  <span class="dpos-rx-field-label" style="margin:0;">Prescribed Items (Clinical Rx Only)</span>
                  <button type="button" class="dpos-rx-add-btn" onclick="window.DPOS.addRxItemRow()">+ Add Item</button>
                </div>
                <div class="dpos-rx-items-list">
                  ${rxRowsHtml}
                </div>
              ` : ''}

              <div>
                <label class="dpos-rx-field-label" for="dposRxNotesInput">Counseling, Red-Flag Warnings &amp; Safety Notes (Optional)</label>
                <textarea id="dposRxNotesInput" class="dpos-rx-textarea" rows="2" placeholder="e.g. Take after food, drink plenty of water, return/see doctor if fever >3 days or rash develops..." oninput="window.DPOS.updateRxField('counselingNotes', this.value)">${escapeHtml(rxData.counselingNotes || '')}</textarea>
              </div>

              ${state.topicMode === 'weekly' ? `
                <div style="margin-top:10px; padding-top:10px; border-top:1px dashed #cbd5e1; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                  <span style="font-size:0.68rem; color:#475569; line-height:1.35;">
                    Already did Role-Play or want instant Rx marking &amp; cloud save?
                  </span>
                  <button id="dposSaveRxOnlyBtn" type="button" class="btn" style="background:#0284c7; color:white; padding:7px 14px; font-size:0.75rem; font-weight:800; width:auto; margin:0; border-radius:8px; opacity:${rxStatus.valid ? '1' : '0.55'}; cursor:${rxStatus.valid ? 'pointer' : 'not-allowed'};" onclick="window.DPOS.submitRxOnly()" ${(!rxStatus.valid || state.isSavingRxOnly || state.isEvaluating) ? 'disabled' : ''}>
                    ${state.isSavingRxOnly ? '⏳ Grading &amp; Saving Rx...' : '💾 Save &amp; Grade Case Rx Only'}
                  </button>
                </div>` : ''}
            </div>

            <div style="margin-top:12px; width:100%; text-align:center;">
              <button id="dposEvaluateBtn" class="btn btn-image" style="width:100%; max-width:440px; padding:12px 20px; font-size:0.85rem; font-weight:bold; background:${canEvaluate ? 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)' : '#94a3b8'}; cursor:${canEvaluate ? 'pointer' : 'not-allowed'};" onclick="window.DPOS.evaluateRolePlay()" ${(!canEvaluate || state.isEvaluating) ? 'disabled' : ''}>
                ${evalBtnText}
              </button>
              <div id="dposEvaluateHint" style="font-size:0.68rem; color:#64748b; margin-top:4px; display:${canEvaluate ? 'none' : 'block'};">
                Complete at least 3 voice turns AND write your case prescription above (or mark Emergency Referral) before evaluating.
              </div>
            </div>
          `;
        })() : ''}

      <!-- EVALUATION RESULTS -->
      ${evalHtml}
    `;

    // Attach mic button handlers and scroll chat
    setupMicButton();
    scrollChatToBottom();
  }

  // ─── TAB 4: PHARMACIST-IN-CHARGE REVIEW DASHBOARD ─────────────────────────
  async function renderReview(container, topicToFetch) {
    const isMgr = (typeof isManagementOrPharmacist === 'function') ? isManagementOrPharmacist(currentUser) : false;
    if (!state.canReview || !isMgr) {
      container.innerHTML = `
        <div class="dpos-card" style="text-align:center; padding:30px 16px; color:#64748b;">
          🔒 <b>Access Restricted:</b> The Review Dashboard is strictly reserved for the Pharmacist-in-Charge and Management.
        </div>
      `;
      state.currentTab = 'spotlight';
      return;
    }

    if (topicToFetch) {
      state.selectedReviewTopic = topicToFetch;
    }

    container.innerHTML = `<div style="text-align:center; padding:30px; color:#666;">🔄 Syncing team assessment scores and weekly sales...</div>`;

    let reviewData = null;
    try {
      const u = (typeof currentUser !== 'undefined' && currentUser && currentUser.username) || '';
      const r = (typeof currentUser !== 'undefined' && currentUser && currentUser.role) || '';
      const res = await dposApi('dposGetReview', { 
        username: u, 
        role: r, 
        topicTitle: state.selectedReviewTopic || '' 
      });
      if (res && res.success) {
        reviewData = res;
      } else {
        throw new Error(res.message || "Failed to load review roster");
      }
    } catch (e) {
      console.warn("dposGetReview error:", e);
      container.innerHTML = `
        <div class="dpos-card" style="text-align:center; padding:30px 16px; color:#64748b;">
          <div style="font-size:2rem; margin-bottom:8px;">⚠️</div>
          <div style="font-weight:700; color:#1e293b; margin-bottom:4px;">Unable to load team review roster</div>
          <div style="font-size:0.75rem; color:#ef4444; margin-bottom:14px;">${escapeHtml(e.message || "Could not connect to Google Sheets.")}</div>
          <button type="button" class="btn" style="background:#0d9488; color:white; padding:8px 16px; font-size:0.8rem; font-weight:bold;" onclick="window.DPOS.setTab('review')">
            🔄 Retry Sync
          </button>
        </div>
      `;
      return;
    }

    state.selectedReviewTopic = reviewData.topicTitle;
    const rawRoster = reviewData.roster || [];
    const roster = rawRoster
      .filter(r => !/daniela|janet|meylina|ting|kenix/i.test(r.name || '') && !/meylina|ting|kenix/i.test(r.username || ''))
      .map(r => {
        const comp = computeTopicCompletionStatus(r.quizScore, r.rolePlayScore);
        return Object.assign({}, r, {
          quizScore: comp.quizScore,
          rolePlayScore: comp.rolePlayScore,
          completion: comp
        });
      });
    state.reviewRoster = roster;
    const totalCount = roster.length;
    const quizDoneCount = roster.filter(r => r.completion.quizDone).length;
    const rolePlayDoneCount = roster.filter(r => r.completion.rolePlayDone).length;
    const completedCount = roster.filter(r => r.completion.state === 'both').length;
    const pendingRoster = roster.filter(r => r.completion.state !== 'both');
    const coachingCount = roster.filter(r => r.needsCoaching).length;

    const availableTopics = (reviewData.availableTopics && reviewData.availableTopics.length > 0) 
      ? reviewData.availableTopics 
      : [{ title: reviewData.topicTitle, submissionsCount: completedCount, isActive: true }];

    const isHistorical = reviewData.activeTopic && (reviewData.topicTitle.toLowerCase() !== reviewData.activeTopic.toLowerCase());

    let rowsHtml = roster.map((r, idx) => {
      const comp = r.completion;
      const isComplete = comp.state === 'both';
      const rowClass = r.needsCoaching ? (isComplete ? 'row-coaching-amber' : 'row-coaching-red') : '';
      
      const qDisplay = comp.quizDone 
        ? `<span style="background:#dcfce7; color:#15803d; padding:2px 6px; border-radius:4px; font-weight:800;">✅ ${comp.quizScore}/10</span>` 
        : `<span style="background:#fee2e2; color:#991b1b; padding:2px 6px; border-radius:4px; font-weight:700;">Pending ⏳</span>`;
      
      const rowBd = parseBreakdownSafe(r.breakdown);
      const rowRx = rowBd ? (rowBd.written_prescription || rowBd.writtenPrescription || null) : null;
      const rowRxRev = rowBd ? (rowBd.prescription_review || rowBd.prescriptionReview || null) : null;
      const rowPicRev = rowBd ? (rowBd.pic_rx_review || rowBd.picRxReview || null) : null;
      const rowRxComp = rowRx ? getPrescriptionCompleteness(rowRx) : null;
      const hasSubmittedRx = !!(rowRxComp && rowRxComp.valid);

      let rxCellHtml = `<span style="background:#f1f5f9; color:#64748b; padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:700;">⏳ No Rx Yet</span>`;
      if (hasSubmittedRx) {
        const itemCountLbl = rowRxComp.emergencyReferralOnly
          ? '🚨 Emergency Ref'
          : `📝 ${rowRxComp.filledItems.length} item${rowRxComp.filledItems.length === 1 ? '' : 's'}`;
        if (rowPicRev && rowPicRev.verdict === 'approved') {
          rxCellHtml = `<span style="background:#dcfce7; color:#15803d; padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:800;">✅ PIC Approved</span><br><span style="font-size:0.62rem; color:#475569;">${itemCountLbl}</span>`;
        } else if (rowPicRev && rowPicRev.verdict === 'needs_revision') {
          rxCellHtml = `<span style="background:#ffe4e6; color:#be123c; padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:800;">⚠️ PIC Revision</span><br><span style="font-size:0.62rem; color:#475569;">${itemCountLbl}</span>`;
        } else {
          const ov = rowRxRev ? (rowRxRev.overall_verdict || (rowRxRev.status === 'accurate' ? 'correct' : 'partially_correct')) : 'correct';
          const rxBg = ov === 'correct' ? '#dcfce7' : (ov === 'incorrect' ? '#ffe4e6' : '#fef3c7');
          const rxCol = ov === 'correct' ? '#15803d' : (ov === 'incorrect' ? '#be123c' : '#92400e');
          const rxTag = ov === 'correct' ? '✅ AI Correct' : (ov === 'incorrect' ? '❌ AI Revise' : '⚠️ AI Adjust');
          const scStr = (rowRxRev && typeof rowRxRev.rx_score === 'number') ? ` ${rowRxRev.rx_score}/10` : '';
          rxCellHtml = `<span style="background:${rxBg}; color:${rxCol}; padding:2px 6px; border-radius:4px; font-size:0.68rem; font-weight:800;">${itemCountLbl}</span><br><span style="font-size:0.62rem; color:${rxCol}; font-weight:700;">${rxTag}${scStr}</span>`;
        }
      }

      let rpDisplay = comp.rolePlayDone 
        ? (comp.rolePlayScore >= 70 
            ? `<span style="background:#dcfce7; color:#15803d; padding:2px 6px; border-radius:4px; font-weight:800;">✅ ${comp.rolePlayScore}/100</span>`
            : `<span style="background:#fef3c7; color:#854d0e; padding:2px 6px; border-radius:4px; font-weight:800;">✅ ${comp.rolePlayScore}/100 ⚠️</span>`)
        : `<span style="background:#fee2e2; color:#991b1b; padding:2px 6px; border-radius:4px; font-weight:700;">Pending ⏳</span>`;
      if (r.transcript || r.coachingTip || r.breakdown) {
        rpDisplay += `<br><button type="button" class="btn" style="background:#f0fdf4; color:#0d9488; border:1px solid #99f6e4; padding:3px 8px; font-size:0.65rem; font-weight:700; border-radius:4px; margin-top:4px; cursor:pointer;" onclick="window.DPOS.openReviewTranscript(${idx})">${hasSubmittedRx ? '📝 View Rx &amp; Transcript' : '📄 View Transcript'}</button>`;
      }

      let statusLabel = '⏳ Pending (0/2)';
      let statusCls = 'status-pending';
      if (comp.state === 'both') {
        statusLabel = '✅ Both (2/2)';
        statusCls = 'status-done';
      } else if (comp.state === 'quiz_only') {
        statusLabel = '📝 Quiz Only (1/2)';
        statusCls = 'status-partial';
      } else if (comp.state === 'roleplay_only') {
        statusLabel = '🎙️ Role-Play Only (1/2)';
        statusCls = 'status-partial';
      }
      
      return `
        <tr class="${rowClass}">
          <td style="text-align:left;">
            <b>${escapeHtml(r.name)}</b><br>
            <span style="font-size:0.65rem; color:#64748b;">${escapeHtml(r.role)}</span>
          </td>
          <td style="font-weight:700;">${qDisplay}</td>
          <td style="font-weight:700;">${rpDisplay}</td>
          <td style="font-weight:700; cursor:${(r.transcript || r.breakdown) ? 'pointer' : 'default'};" ${(r.transcript || r.breakdown) ? `onclick="window.DPOS.openReviewTranscript(${idx})"` : ''}>${rxCellHtml}</td>
          <td>${escapeHtml(r.language)}</td>
          <td>${escapeHtml(r.confidence)}</td>
          <td><b>RM ${(r.weeklyHb || 0).toLocaleString()}</b><br><span style="font-size:0.65rem; color:#64748b;">${r.weeklyHbPct || '0.0'}% HB</span></td>
          <td>
            <span class="dpos-status-badge ${statusCls}">
              ${statusLabel}
            </span>
          </td>
        </tr>
      `;
    }).join("");

    container.innerHTML = `
      <div class="dpos-card">
        <!-- TOPIC SELECTOR (CLEAN SINGLE DROPDOWN ONLY) -->
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px; margin-bottom:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
            <div style="display:flex; align-items:center; gap:6px;">
              <span style="font-size:0.95rem;">📅</span>
              <span style="font-size:0.72rem; font-weight:800; color:#334155; text-transform:uppercase;">Select Week to Review:</span>
            </div>
            ${isHistorical 
              ? '<span style="background:#fef3c7; color:#b45309; padding:2px 8px; border-radius:4px; font-weight:700; font-size:0.68rem;">📁 Previous Week Archive</span>' 
              : '<span style="background:#dcfce7; color:#166534; padding:2px 8px; border-radius:4px; font-weight:700; font-size:0.68rem;">⭐ Current Active Week</span>'}
          </div>
          <select id="dposReviewTopicSelect" style="width:100%; padding:8px 10px; font-size:0.8rem; font-weight:700; border:1px solid #cbd5e1; border-radius:6px; background:white; color:#0f172a; cursor:pointer;" onchange="window.DPOS.changeReviewTopic(this.value)">
            ${availableTopics.map(t => {
              const isSelected = t.title.toLowerCase() === reviewData.topicTitle.toLowerCase();
              const prefix = t.isActive ? '⭐ [Active Week] ' : '📁 ';
              return `<option value="${escapeHtml(t.title)}" ${isSelected ? 'selected' : ''}>${prefix}${escapeHtml(t.title)} (${t.submissionsCount} assessed)</option>`;
            }).join('')}
          </select>
        </div>

        <!-- DPOS WEEKLY COMPLETION & PENDING REMINDER CARD -->
        <div style="background:#fdf2f8; border:1.5px solid #fbcfe8; border-radius:10px; padding:12px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <div>
            <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
              <div style="font-weight:800; color:#0369a1; font-size:0.84rem; display:flex; align-items:center; gap:5px;">
                <span>📝 Quiz Done:</span>
                <span style="background:#e0f2fe; color:#0284c7; padding:2px 8px; border-radius:10px; font-size:0.72rem; font-weight:800;">
                  ${quizDoneCount} / ${totalCount}
                </span>
              </div>
              <div style="font-weight:800; color:#9d174d; font-size:0.84rem; display:flex; align-items:center; gap:5px;">
                <span>🎙️ Role-Play Done:</span>
                <span style="background:#fce7f3; color:#be185d; padding:2px 8px; border-radius:10px; font-size:0.72rem; font-weight:800;">
                  ${rolePlayDoneCount} / ${totalCount}
                </span>
              </div>
              <div style="font-weight:800; color:#166534; font-size:0.84rem; display:flex; align-items:center; gap:5px;">
                <span>✅ Both Done:</span>
                <span style="background:#dcfce7; color:#15803d; padding:2px 8px; border-radius:10px; font-size:0.72rem; font-weight:800;">
                  ${completedCount} / ${totalCount}
                </span>
              </div>
            </div>
            <div style="font-size:0.72rem; color:#831843; margin-top:6px;">
              ${pendingRoster.length > 0 ? ('⏳ Incomplete: ' + pendingRoster.map(p => {
                if (p.completion.state === 'quiz_only') return '<b>' + escapeHtml(p.name) + '</b> (Quiz ✅ ' + p.completion.quizScore + '/10 • Role-Play ⏳)';
                if (p.completion.state === 'roleplay_only') return '<b>' + escapeHtml(p.name) + '</b> (Role-Play ✅ ' + p.completion.rolePlayScore + '/100 • Quiz ⏳)';
                return '<b>' + escapeHtml(p.name) + '</b> (Both ⏳)';
              }).join(', ')) : '🎉 All teammates have completed both Quiz & Role-Play this week!'}
            </div>
          </div>
          ${pendingRoster.length > 0 ? `
            <button type="button" class="btn" style="background:#be185d; color:white; padding:8px 14px; font-size:0.78rem; font-weight:800; margin:0; display:flex; align-items:center; gap:6px; cursor:pointer; width:auto;" onclick="window.sendDposPendingReminderPush()">
              🔔 Send Push Alert to Pending (${pendingRoster.length})
            </button>
          ` : ''}
        </div>

        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px; gap:8px;">
          <div>
            <div style="font-size:0.7rem; font-weight:800; color:#0d9488; text-transform:uppercase;">Pharmacist-in-Charge Review Dashboard</div>
            <h3 style="margin:2px 0 4px 0; color:#0f172a; font-size:1.05rem;">${escapeHtml(reviewData.topicTitle)}</h3>
            <div style="font-size:0.75rem; color:#64748b;">Sales Week: <b>${escapeHtml(reviewData.weekRange)}</b> (Kota Sentosa)</div>
          </div>
          <div style="display:flex; gap:6px;">
            <span style="background:#dcfce7; color:#166534; font-size:0.7rem; font-weight:800; padding:4px 8px; border-radius:6px;">
              ${completedCount}/${totalCount} Both Done
            </span>
            ${coachingCount > 0 ? `
              <span style="background:#fee2e2; color:#991b1b; font-size:0.7rem; font-weight:800; padding:4px 8px; border-radius:6px;">
                ${coachingCount} Need Coaching
              </span>` : ''}
          </div>
        </div>

        <div style="overflow-x:auto;">
          <table class="dpos-table">
            <thead>
              <tr>
                <th style="text-align:left;">Teammate</th>
                <th>Quiz (/10)</th>
                <th>Role-Play (/100)</th>
                <th>Case Rx</th>
                <th>Language</th>
                <th>Confidence</th>
                <th>Week HB</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>

        <div style="margin-top:12px; font-size:0.7rem; color:#64748b; line-height:1.35;">
          • <span style="display:inline-block; width:10px; height:10px; background:#fee2e2; border-radius:2px; vertical-align:middle;"></span> Red row: Incomplete training.<br>
          • <span style="display:inline-block; width:10px; height:10px; background:#fef3c7; border-radius:2px; vertical-align:middle;"></span> Amber row: Quiz &lt; 7/10 or Role-Play &lt; 70 pts. Frontline coaching recommended.
        </div>
      </div>
    `;
  }

  function changeReviewTopic(topic) {
    state.selectedReviewTopic = topic;
    const container = document.getElementById("dposContentContainer");
    if (container) {
      renderReview(container, topic);
    }
  }

  function goToReviewTopic(topic) {
    if (topic) state.selectedReviewTopic = topic;
    setTab('review');
  }

  function openReviewTranscript(idx) {
    const r = (state.reviewRoster && state.reviewRoster[idx]);
    if (!r) return;

    let parsedBreakdown = null;
    let missedItems = [];
    let exampleDialogue = [];
    let audioMetrics = null;
    let clinicalIntegrity = null;
    let writtenPrescription = null;
    let prescriptionReview = null;
    let picRxReview = null;

    let highlights = [];

    if (r.breakdown) {
      try {
        parsedBreakdown = typeof r.breakdown === 'string' ? JSON.parse(r.breakdown) : r.breakdown;
        if (parsedBreakdown) {
          const rawMissed = parsedBreakdown.missed_items || parsedBreakdown.missedItems || [];
          highlights = Array.isArray(parsedBreakdown.highlights) ? parsedBreakdown.highlights.slice() : [];
          const cleanMissed = [];
          rawMissed.forEach(m => {
            const s = String(m || '').trim();
            if (/^(✅|⭐|🏆|excellent|good job|well done|tahniah|hebat)/i.test(s)) {
              if (!highlights.includes(s)) highlights.push(s);
            } else if (s) {
              cleanMissed.push(s);
            }
          });
          missedItems = cleanMissed;
          exampleDialogue = parsedBreakdown.example_dialogue || parsedBreakdown.exampleDialogue || [];
          audioMetrics = parsedBreakdown.audio_metrics || null;
          clinicalIntegrity = parsedBreakdown.clinical_integrity || parsedBreakdown.clinicalIntegrity || null;
          writtenPrescription = parsedBreakdown.written_prescription || parsedBreakdown.writtenPrescription || null;
          prescriptionReview = parsedBreakdown.prescription_review || parsedBreakdown.prescriptionReview || null;
          picRxReview = parsedBreakdown.pic_rx_review || parsedBreakdown.picRxReview || null;
        }
      } catch (err) {
        parsedBreakdown = null;
      }
    }
    state.picMarkDraftVerdict = (picRxReview && picRxReview.verdict) ? picRxReview.verdict : 'approved';

    const transcriptLines = (r.transcript || '').split('\n').filter(l => l.trim().length > 0);

    const warmthScore = (audioMetrics && audioMetrics.warmth) || (parsedBreakdown && parsedBreakdown.warmth) || 8;
    const fluencyScore = (audioMetrics && audioMetrics.fluency) || (parsedBreakdown && parsedBreakdown.fluency) || 8;
    const fillerWords = (audioMetrics && audioMetrics.fillers !== undefined) ? `${audioMetrics.fillers} detected` : 'None detected (Fluent)';
    const confidenceRating = r.confidence || (audioMetrics && audioMetrics.confidence) || 'High (8.0/10)';

    let turnsHtml = '';
    if (transcriptLines.length > 0) {
      turnsHtml = transcriptLines.map((line, lIdx) => {
        const isTeammate = /^teammate\s*:/i.test(line);
        const isCustomer = /^customer\s*:/i.test(line);
        let speaker = isTeammate ? `Teammate (${r.name})` : (isCustomer ? 'Walk-in Customer' : '');
        let cleanText = line.replace(/^(teammate|customer)\s*:\s*/i, '');
        
        if (isTeammate) {
          return `
            <div style="margin-bottom:10px; display:flex; flex-direction:column; align-items:flex-end;">
              <span style="font-size:0.65rem; color:#0d9488; font-weight:700; margin-bottom:2px;">👤 Turn ${lIdx + 1}: ${escapeHtml(speaker)}</span>
              <div style="background:#ccfbf1; color:#0f766e; border:1px solid #99f6e4; padding:8px 12px; border-radius:12px 12px 2px 12px; max-width:88%; font-size:0.8rem; line-height:1.4;">
                ${escapeHtml(cleanText)}
              </div>
            </div>
          `;
        } else if (isCustomer) {
          return `
            <div style="margin-bottom:10px; display:flex; flex-direction:column; align-items:flex-start;">
              <span style="font-size:0.65rem; color:#475569; font-weight:700; margin-bottom:2px;">👴/👵 Turn ${lIdx + 1}: ${escapeHtml(speaker)}</span>
              <div style="background:#f1f5f9; color:#1e293b; border:1px solid #e2e8f0; padding:8px 12px; border-radius:12px 12px 12px 2px; max-width:88%; font-size:0.8rem; line-height:1.4;">
                ${escapeHtml(cleanText)}
              </div>
            </div>
          `;
        } else {
          return `
            <div style="margin-bottom:8px; font-size:0.75rem; color:#64748b; font-style:italic;">
              ${escapeHtml(line)}
            </div>
          `;
        }
      }).join('');
    } else {
      turnsHtml = `<div style="text-align:center; padding:16px; color:#94a3b8; font-size:0.8rem;">No transcript recorded for this session.</div>`;
    }

    let rubricGridHtml = '';
    let paAssessmentHtml = '';
    if (parsedBreakdown && parsedBreakdown.pa_assessment) {
      const pa = parsedBreakdown.pa_assessment;
      const fb = pa.customer_feedback || {};
      paAssessmentHtml = `
        <div style="background:#f0fdfa; border:1px solid #99f6e4; border-radius:8px; padding:10px 12px; margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <div style="font-size:0.72rem; font-weight:800; color:#0f766e; text-transform:uppercase;">📋 Pharmacist Assistant (PA) Rubric (/20)</div>
            <span style="font-size:0.75rem; font-weight:900; color:${pa.passed ? '#15803d' : '#b91c1c'}; background:white; padding:2px 8px; border-radius:4px; border:1px solid #ccfbf1;">
              ${pa.total_score} / 20 (${pa.percentage}%) • ${pa.passed ? 'PASSED ✅' : 'NEEDS RETRIAL ⚠️'}
            </span>
          </div>
          <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap:4px; font-size:0.7rem; color:#134e4a;">
            <div>1. Friendly: <b>${pa.be_friendly ? pa.be_friendly.score : '-'}/2</b></div>
            <div>2. Test Offer: <b>${pa.assessment_offer_test ? pa.assessment_offer_test.score : '-'}/2</b></div>
            <div>3. Symptoms: <b>${pa.responding_to_symptoms ? pa.responding_to_symptoms.score : '-'}/2</b></div>
            <div>4. Treatment: <b>${pa.treatment ? pa.treatment.score : '-'}/2</b></div>
            <div>5. Add-On: <b>${pa.add_on ? pa.add_on.score : '-'}/2</b></div>
            <div>6. Loyalty: <b>${pa.customer_loyalty ? pa.customer_loyalty.score : '-'}/2</b></div>
            <div>7. Campaign: <b>${pa.promote_sales_campaign ? pa.promote_sales_campaign.score : '-'}/2</b></div>
            <div>8. Feedback: <b>${fb.face || '😃'} ${fb.score !== undefined ? (fb.score >= 0 ? '+' : '') + fb.score : '-'} pts</b></div>
          </div>
        </div>
      `;
    }

    if (parsedBreakdown) {
      const dm = parsedBreakdown.director_mandates || parsedBreakdown.directorMandates || null;
      const b = parsedBreakdown.breakdown || parsedBreakdown;
      if (dm) {
        rubricGridHtml = `
          <div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:8px; padding:10px; margin-bottom:12px;">
            <div style="font-size:0.72rem; font-weight:800; color:#1e3a8a; margin-bottom:8px; text-transform:uppercase;">🏆 FY27 5 Director Mandates (/100)</div>
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap:6px; font-size:0.72rem;">
              <div style="background:white; padding:6px 8px; border-radius:6px; border:1px solid #dbeafe;">
                <span style="color:#475569;">1. Empathy &amp; Family:</span> <b>${dm.empathy_family?.score ?? '-'}/20</b>
              </div>
              <div style="background:white; padding:6px 8px; border-radius:6px; border:1px solid #dbeafe;">
                <span style="color:#475569;">2. Red-Flag &amp; 360° Plan:</span> <b>${dm.clinic_360_plan?.score ?? '-'}/25</b>
              </div>
              <div style="background:white; padding:6px 8px; border-radius:6px; border:1px solid #dbeafe;">
                <span style="color:#475569;">3. 2 HB + 1 HM:</span> <b>${dm.dpos_2hb_1hm?.score ?? '-'}/20</b>
              </div>
              <div style="background:white; padding:6px 8px; border-radius:6px; border:1px solid #dbeafe;">
                <span style="color:#475569;">4. Consent &amp; Soft Close:</span> <b>${dm.consent_soft_graceful?.score ?? '-'}/20</b>
              </div>
              <div style="background:white; padding:6px 8px; border-radius:6px; border:1px solid #dbeafe;">
                <span style="color:#475569;">5. Membership, PWP &amp; App:</span> <b>${dm.smart_pwp_app?.score ?? '-'}/15</b>
              </div>
            </div>
          </div>
        `;
      } else {
        rubricGridHtml = `
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px; margin-bottom:12px;">
            <div style="font-size:0.72rem; font-weight:800; color:#334155; margin-bottom:8px; text-transform:uppercase;">📊 Frontline Rubric Marks (/100)</div>
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap:6px; font-size:0.72rem;">
              <div style="background:white; padding:6px 8px; border-radius:6px; border:1px solid #e2e8f0;">
                <span style="color:#64748b;">Warmth:</span> <b>${b.warmth ?? '-'}/10</b>
              </div>
              <div style="background:white; padding:6px 8px; border-radius:6px; border:1px solid #e2e8f0;">
                <span style="color:#64748b;">Fluency:</span> <b>${b.fluency ?? '-'}/10</b>
              </div>
              <div style="background:white; padding:6px 8px; border-radius:6px; border:1px solid #e2e8f0;">
                <span style="color:#64748b;">Empathy:</span> <b>${b.empathy ?? '-'}/10</b>
              </div>
              <div style="background:white; padding:6px 8px; border-radius:6px; border:1px solid #e2e8f0;">
                <span style="color:#64748b;">Clinical DPOS:</span> <b>${b.dpos ?? '-'}/35</b>
              </div>
              <div style="background:white; padding:6px 8px; border-radius:6px; border:1px solid #e2e8f0;">
                <span style="color:#64748b;">GWP / PWP:</span> <b>${b.pwp ?? '-'}/15</b>
              </div>
              <div style="background:white; padding:6px 8px; border-radius:6px; border:1px solid #e2e8f0;">
                <span style="color:#64748b;">Loyalty & SCP:</span> <b>${b.membership ?? '-'}/20</b>
              </div>
            </div>
          </div>
        `;
      }
    }

    let clinicalAuditHtml = '';
    if (clinicalIntegrity && clinicalIntegrity.issues && clinicalIntegrity.issues.length > 0) {
      clinicalAuditHtml = `
        <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:8px; padding:10px 12px; margin-bottom:12px;">
          <div style="font-size:0.72rem; font-weight:800; color:#b45309; margin-bottom:6px; text-transform:uppercase;">🛡️ Clinical & Pharmacological Integrity Audit (${clinicalIntegrity.issues.length} Notice${clinicalIntegrity.issues.length > 1 ? 's' : ''})</div>
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${clinicalIntegrity.issues.map(iss => `
              <div style="background:white; border-left:3px solid #d97706; padding:6px 8px; border-radius:4px; font-size:0.72rem; color:#78350f; line-height:1.4;">
                <div style="font-weight:800; color:#92400e;">⚠️ ${escapeHtml(iss.title)} (-${iss.deduction || 5} pts)</div>
                <div style="color:#475569; margin:2px 0;"><b>Staff said:</b> <i>&ldquo;${escapeHtml(iss.stated || '')}&rdquo;</i></div>
                <div style="color:#166534; font-weight:600;"><b>Clinical Fact:</b> ${escapeHtml(iss.correction)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (clinicalIntegrity && clinicalIntegrity.passed) {
      clinicalAuditHtml = `
        <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:8px; padding:8px 12px; margin-bottom:12px; font-size:0.72rem; color:#166534; font-weight:700;">
          🛡️ <b>Clinical Integrity Verified:</b> No contraindications violated, accurate product ingredients, and sound pharmacology demonstrated.
        </div>
      `;
    }

    let highlightsHtml = '';
    if (highlights.length > 0) {
      highlightsHtml = `
        <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:8px; padding:10px 12px; margin-bottom:12px;">
          <div style="font-size:0.72rem; font-weight:800; color:#15803d; margin-bottom:6px; text-transform:uppercase;">🌟 Key Strengths & Achievements</div>
          <ul style="margin:0; padding-left:18px; font-size:0.75rem; color:#166534; line-height:1.45;">
            ${highlights.map(h => `<li style="margin-bottom:3px;">${escapeHtml(h)}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    let deductionsHtml = '';
    if (missedItems.length > 0) {
      deductionsHtml = `
        <div style="background:#fff1f2; border:1px solid #fecdd3; border-radius:8px; padding:10px 12px; margin-bottom:12px;">
          <div style="font-size:0.72rem; font-weight:800; color:#be123c; margin-bottom:6px; text-transform:uppercase;">❌ Line-by-Line Deductions & Criteria Missed</div>
          <ul style="margin:0; padding-left:18px; font-size:0.75rem; color:#9f1239; line-height:1.45;">
            ${missedItems.map(m => `<li style="margin-bottom:3px;">${escapeHtml(m)}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    let scriptHtml = '';
    if (exampleDialogue.length > 0) {
      scriptHtml = `
        <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:8px; padding:10px 12px; margin-bottom:12px;">
          <div style="font-size:0.72rem; font-weight:800; color:#15803d; margin-bottom:6px; text-transform:uppercase;">💬 Recommended Coaching Script (What Staff Should Say)</div>
          <div style="display:flex; flex-direction:column; gap:4px; font-size:0.75rem; color:#166534; font-style:italic;">
            ${exampleDialogue.map(d => `<div style="background:white; border-left:3px solid #16a34a; padding:4px 8px; border-radius:4px;">&ldquo;${escapeHtml(d)}&rdquo;</div>`).join('')}
          </div>
        </div>
      `;
    }

    let modalEl = document.getElementById("dposReviewTranscriptModal");
    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.id = "dposReviewTranscriptModal";
      document.body.appendChild(modalEl);
    }

    const existingPicComment = (picRxReview && picRxReview.comment) ? picRxReview.comment : '';
    const picMarkPanelHtml = writtenPrescription ? `
      <div class="dpos-pic-mark-box" id="dposPicMarkBox">
        <div style="font-size:0.74rem; font-weight:800; color:#1e3a8a; margin-bottom:6px; text-transform:uppercase;">
          👩‍⚕️ Pharmacist-in-Charge Rx Marking (Visible to Teammate)
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
          <button type="button" id="picMarkBtnApproved" class="dpos-pic-verdict-btn ${state.picMarkDraftVerdict === 'approved' ? 'active-approved' : ''}" onclick="window.DPOS.selectPicMarkVerdict('approved')">
            ✅ Mark Rx Correct
          </button>
          <button type="button" id="picMarkBtnRevision" class="dpos-pic-verdict-btn ${state.picMarkDraftVerdict === 'needs_revision' ? 'active-revision' : ''}" onclick="window.DPOS.selectPicMarkVerdict('needs_revision')">
            ⚠️ Mark Needs Revision
          </button>
        </div>
        <textarea id="dposPicMarkComment" class="dpos-rx-textarea" rows="2" placeholder="Optional Pharmacist coaching comment (e.g. Good 2 HB + 1 Poison choice! Next time specify thin layer max 7 days for hydrocortisone.)">${escapeHtml(existingPicComment)}</textarea>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:8px; flex-wrap:wrap;">
          <span id="dposPicMarkStatus" style="font-size:0.7rem; color:#475569; font-weight:600;">
            ${picRxReview ? `Last marked by ${escapeHtml(picRxReview.reviewer || 'Pharmacist')}${picRxReview.reviewedAt ? ' (' + escapeHtml(picRxReview.reviewedAt) + ')' : ''}` : 'Not yet marked by Pharmacist'}
          </span>
          <button type="button" id="dposPicMarkSaveBtn" class="btn" style="background:#1d4ed8; color:white; padding:6px 14px; font-size:0.74rem; font-weight:800; width:auto; margin:0; border-radius:6px; cursor:pointer;" onclick="window.DPOS.savePicRxReview(${idx})" ${state.isSavingPicMark ? 'disabled' : ''}>
            ${state.isSavingPicMark ? '⏳ Saving Mark...' : '💾 Save Pharmacist Mark'}
          </button>
        </div>
      </div>` : '';

    const rxSectionHtml = writtenPrescription
      ? `${renderPrescriptionSummaryHtml(writtenPrescription, prescriptionReview, picRxReview)}${picMarkPanelHtml}`
      : `<div style="background:#f8fafc; border:1px dashed #cbd5e1; border-radius:8px; padding:10px 12px; margin-bottom:12px; font-size:0.74rem; color:#64748b;">
           <b>📝 Case Prescription (Rx):</b> ⏳ No Case Prescription submitted yet for this consultation. The teammate can now submit their Rx directly from the Role-Play tab (<b>“💾 Save &amp; Grade Case Rx Only”</b>) without redoing voice turns.
         </div>`;

    modalEl.innerHTML = `
      <div style="position:fixed; inset:0; background:rgba(15,23,42,0.65); z-index:99999; display:flex; align-items:center; justify-content:center; padding:12px; backdrop-filter:blur(2px);" onclick="if(event.target === this) window.DPOS.closeReviewTranscript()">
        <div style="background:white; border-radius:12px; max-width:640px; width:100%; max-height:90vh; display:flex; flex-direction:column; box-shadow:0 20px 25px -5px rgba(0,0,0,0.3); overflow:hidden;">
          <div style="padding:14px 16px; background:#0f172a; color:white; display:flex; justify-content:space-between; align-items:center;">
            <div>
              <div style="font-size:0.65rem; font-weight:800; color:#2dd4bf; text-transform:uppercase;">Pharmacist Consultation &amp; Rx Inspector</div>
              <h3 style="margin:2px 0 0 0; font-size:1rem; color:white;">${escapeHtml(r.name)} (${escapeHtml(r.role)})</h3>
            </div>
            <button type="button" onclick="window.DPOS.closeReviewTranscript()" style="background:transparent; border:none; color:#94a3b8; font-size:1.4rem; cursor:pointer; line-height:1; padding:0 4px;">&times;</button>
          </div>
          
          <div style="padding:14px 16px; overflow-y:auto; flex:1;">
            <!-- SCORE & ACOUSTIC RATING -->
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; padding:10px 12px; background:#f0fdfa; border:1px solid #ccfbf1; border-radius:8px;">
              <div>
                <span style="font-size:0.7rem; color:#64748b;">Role-Play Score:</span>
                <span style="font-size:1.2rem; font-weight:800; color:#0f766e; margin-left:4px;">${r.rolePlayScore !== null ? r.rolePlayScore : '-'}</span><span style="font-size:0.75rem; color:#64748b;">/100</span>
              </div>
              <div style="font-size:0.72rem; color:#475569; text-align:right;">
                Lang: <b>${escapeHtml(r.language || '-')}</b><br>
                Confidence: <b style="color:#0f766e;">${escapeHtml(confidenceRating)}</b>
              </div>
            </div>

            <!-- PROMINENT SUBMITTED CASE PRESCRIPTION (Rx) & PIC MARKING -->
            ${rxSectionHtml}

            <!-- ACOUSTIC CONFIDENCE BREAKDOWN -->
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px; margin-bottom:12px;">
              <div style="font-size:0.72rem; font-weight:800; color:#334155; margin-bottom:8px; text-transform:uppercase;">🎙️ Acoustic Voice Metrics & Pacing</div>
              <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap:6px; font-size:0.72rem;">
                <div style="background:white; padding:6px 8px; border-radius:6px; border:1px solid #e2e8f0;">
                  <span style="color:#64748b;">Intonation:</span> <b>${warmthScore}/10</b>
                </div>
                <div style="background:white; padding:6px 8px; border-radius:6px; border:1px solid #e2e8f0;">
                  <span style="color:#64748b;">Speech Fluency:</span> <b>${fluencyScore}/10</b>
                </div>
                <div style="background:white; padding:6px 8px; border-radius:6px; border:1px solid #e2e8f0;">
                  <span style="color:#64748b;">Fillers:</span> <b>${escapeHtml(fillerWords)}</b>
                </div>
              </div>
            </div>

            ${paAssessmentHtml}
            ${rubricGridHtml}
            ${clinicalAuditHtml}
            ${highlightsHtml}
            ${deductionsHtml}
            ${scriptHtml}

            <!-- CONVERSATION TRANSCRIPT -->
            <div style="font-size:0.72rem; font-weight:800; color:#334155; margin-bottom:8px; text-transform:uppercase;">💬 Complete Conversational Transcript</div>
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px; max-height:280px; overflow-y:auto;">
              ${turnsHtml}
            </div>
          </div>

          <div style="padding:10px 16px; background:#f8fafc; border-top:1px solid #e2e8f0; text-align:right;">
            <button type="button" class="btn" style="background:#0d9488; color:white; padding:6px 16px; font-size:0.8rem; font-weight:700; border-radius:6px; cursor:pointer;" onclick="window.DPOS.closeReviewTranscript()">
              Close Inspector
            </button>
          </div>
        </div>
      </div>
    `;
    modalEl.style.display = "block";
  }

  function closeReviewTranscript() {
    const modalEl = document.getElementById("dposReviewTranscriptModal");
    if (modalEl) {
      modalEl.innerHTML = "";
      modalEl.style.display = "none";
    }
  }

  function mergePicRxReviewIntoBreakdown(existingBreakdownRaw, picReviewObj) {
    const base = parseBreakdownSafe(existingBreakdownRaw) || {};
    const merged = Object.assign({}, base, {
      pic_rx_review: {
        verdict: picReviewObj && picReviewObj.verdict === 'needs_revision' ? 'needs_revision' : 'approved',
        comment: String((picReviewObj && picReviewObj.comment) || '').trim(),
        reviewer: String((picReviewObj && picReviewObj.reviewer) || 'Pharmacist').trim(),
        reviewedAt: String((picReviewObj && picReviewObj.reviewedAt) || new Date().toISOString().slice(0, 16).replace('T', ' '))
      }
    });
    return merged;
  }

  function selectPicMarkVerdict(verdict) {
    state.picMarkDraftVerdict = verdict === 'needs_revision' ? 'needs_revision' : 'approved';
    const btnApp = document.getElementById('picMarkBtnApproved');
    const btnRev = document.getElementById('picMarkBtnRevision');
    if (btnApp) btnApp.className = `dpos-pic-verdict-btn ${state.picMarkDraftVerdict === 'approved' ? 'active-approved' : ''}`;
    if (btnRev) btnRev.className = `dpos-pic-verdict-btn ${state.picMarkDraftVerdict === 'needs_revision' ? 'active-revision' : ''}`;
  }

  async function savePicRxReview(idx) {
    if (state.isSavingPicMark) return;
    const r = (state.reviewRoster && state.reviewRoster[idx]);
    if (!r) return;

    const commentEl = document.getElementById('dposPicMarkComment');
    const statusEl = document.getElementById('dposPicMarkStatus');
    const saveBtn = document.getElementById('dposPicMarkSaveBtn');
    const comment = commentEl ? String(commentEl.value || '').trim() : '';
    const reviewerName = (typeof currentUser !== 'undefined' && currentUser && (currentUser.name || currentUser.username)) || 'Pharmacist';
    const reviewedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');

    const mergedBreakdown = mergePicRxReviewIntoBreakdown(r.breakdown, {
      verdict: state.picMarkDraftVerdict,
      comment: comment,
      reviewer: reviewerName,
      reviewedAt: reviewedAt
    });

    state.isSavingPicMark = true;
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = '⏳ Saving Mark...';
    }
    if (statusEl) {
      statusEl.textContent = 'Saving Pharmacist Mark to Google Sheets...';
      statusEl.style.color = '#0369a1';
    }

    try {
      const topicTitle = state.selectedReviewTopic || (state.weeklyTopic && state.weeklyTopic.topic) || 'DPOS Training';
      const payload = {
        username: r.username || '',
        staffName: r.name || '',
        role: r.role || 'Staff',
        topicTitle: topicTitle,
        quizScore: null,
        rolePlayScore: null,
        languageUsed: '',
        speakingConfidenceRating: '',
        transcript: '',
        coachingTip: '',
        breakdown: JSON.stringify(mergedBreakdown)
      };

      const res = await dposApi('dposSaveScore', payload);
      if (!res || !res.success) {
        throw new Error((res && res.message) || 'Failed to save Pharmacist mark.');
      }

      // Update local review roster & re-render modal + review table
      r.breakdown = JSON.stringify(mergedBreakdown);
      if (state.weeklyTopic && state.weeklyTopic.topic && topicTitle.toLowerCase() === state.weeklyTopic.topic.toLowerCase()) {
        const uCur = String((typeof currentUser !== 'undefined' && currentUser && currentUser.name) || '').trim().toLowerCase();
        if (uCur && String(r.name || '').trim().toLowerCase() === uCur) {
          saveLocalSubmission(topicTitle, {
            topic: topicTitle,
            rolePlayScore: r.rolePlayScore,
            languageUsed: r.language || '',
            speakingConfidenceRating: r.confidence || '',
            transcript: r.transcript || '',
            coachingTip: r.coachingTip || '',
            breakdownObj: mergedBreakdown,
            timestamp: reviewedAt
          });
        }
      }

      state.isSavingPicMark = false;
      openReviewTranscript(idx);
      const statusAfter = document.getElementById('dposPicMarkStatus');
      if (statusAfter) {
        statusAfter.textContent = '✅ Pharmacist Mark saved to Cloud Sheet!';
        statusAfter.style.color = '#15803d';
      }
      // Refresh background review table cleanly without closing modal
      const reviewContainer = document.getElementById("dposContentContainer");
      if (reviewContainer && state.currentTab === 'review') {
        renderReview(reviewContainer, topicTitle);
      }
    } catch (err) {
      console.error("savePicRxReview error:", err);
      state.isSavingPicMark = false;
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = '💾 Save Pharmacist Mark';
      }
      if (statusEl) {
        statusEl.textContent = '⚠️ Save failed: ' + (err.message || 'network error');
        statusEl.style.color = '#be123c';
      }
    }
  }

  // ─── AUDIO CAPTURE & WAVEFORM ANIMATION ────────────────────────────────────
  let pressStartTime = 0;
  let isPointerDown = false;
  let holdTipTimeout = null;

  function clearBrowserSelection() {
    if (window.getSelection) {
      try {
        const sel = window.getSelection();
        if (sel) sel.removeAllRanges();
      } catch (err) {}
    }
  }

  function scrollChatToBottom() {
    const box = document.getElementById("dposChatBox");
    if (box) {
      box.scrollTop = box.scrollHeight;
      setTimeout(() => {
        if (box) box.scrollTop = box.scrollHeight;
      }, 60);
    }
  }

  function showHoldTip(msg) {
    const tipEl = document.getElementById("dposHoldTip");
    if (!tipEl) return;
    tipEl.innerText = msg || "⚠️ Hold to Speak: Please press & hold the button while speaking (min 1 sec). Release when finished.";
    tipEl.style.display = "inline-block";
    clearTimeout(holdTipTimeout);
    holdTipTimeout = setTimeout(() => {
      if (tipEl) tipEl.style.display = "none";
    }, 3500);
  }

  function setupMicButton() {
    const btn = document.getElementById("dposMicBtn");
    if (!btn) return;

    btn.oncontextmenu = (e) => { e.preventDefault(); return false; };
    btn.onselectstart = (e) => { e.preventDefault(); return false; };

    const startHold = async (e) => {
      if (e) {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
      }
      if (state.isRecording || isPointerDown) return;
      isPointerDown = true;
      pressStartTime = Date.now();

      clearBrowserSelection();

      if (e && e.pointerId && btn.setPointerCapture) {
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      }

      // Prime speechSynthesis on user gesture
      if (window.speechSynthesis) {
        try {
          if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
        } catch (err) {}
      }

      await startRecording();
    };

    const handlePointerRelease = (e) => {
      if (e) {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
      }
      if (!isPointerDown) return;
      isPointerDown = false;

      if (e && e.pointerId && btn.releasePointerCapture) {
        try { btn.releasePointerCapture(e.pointerId); } catch (err) {}
      }

      clearBrowserSelection();

      const elapsed = Date.now() - pressStartTime;
      if (elapsed < 1000) {
        // Tapped or released too quickly
        abortRecording();
        showHoldTip("⚠️ Hold to Speak: Sila tekan & tahan butang semasa bercakap (lepaskan bila selesai). / 请按住说话，说完松开。");
      } else {
        // Valid hold duration
        stopRecording();
      }
    };

    // Pointer events for desktop and stylus
    btn.addEventListener('pointerdown', startHold);
    btn.addEventListener('pointerup', handlePointerRelease);
    btn.addEventListener('pointercancel', handlePointerRelease);

    // Direct touch event handling to block Android Chrome long-press text selection
    btn.addEventListener('touchstart', (e) => {
      if (e.cancelable) e.preventDefault();
      startHold(e);
    }, { passive: false });

    btn.addEventListener('touchend', (e) => {
      if (e.cancelable) e.preventDefault();
      handlePointerRelease(e);
    }, { passive: false });

    btn.addEventListener('touchcancel', (e) => {
      if (e.cancelable) e.preventDefault();
      handlePointerRelease(e);
    }, { passive: false });

    btn.addEventListener('contextmenu', e => e.preventDefault());
  }

  // Prevent text selection anywhere on page while holding the mic button
  if (typeof document !== 'undefined') {
    document.addEventListener('selectstart', (e) => {
      if (isPointerDown) {
        e.preventDefault();
        clearBrowserSelection();
      }
    });

    document.addEventListener('selectionchange', () => {
      if (isPointerDown) {
        clearBrowserSelection();
      }
    });
  }

  function abortRecording() {
    state.discardCurrentRecording = true;
    state.isRecording = false;
    clearInterval(state.recordingTimerId);
    stopWaveform();

    const timerEl = document.getElementById("dposRecordingTimer");
    const canvasEl = document.getElementById("dposWaveform");
    const micBtn = document.getElementById("dposMicBtn");
    const btnText = document.getElementById("dposMicBtnText");
    if (timerEl) timerEl.style.display = "none";
    if (canvasEl) canvasEl.style.display = "none";
    if (micBtn) {
      micBtn.classList.remove("mic-recording");
      micBtn.disabled = false;
      if (btnText) btnText.innerText = "Hold to Speak";
    }

    if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
      try {
        state.mediaRecorder.stop();
      } catch (e) {}
    }
  }

  async function startRecording() {
    if (state.isRecording) return;
    state.discardCurrentRecording = false;
    // Immediately stop any active customer TTS so speaker audio never bleeds into the microphone
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!isPointerDown) {
        // User already released while permission prompt was showing
        stream.getTracks().forEach(t => t.stop());
        return;
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      state.audioContext = new AudioCtx();
      const source = state.audioContext.createMediaStreamSource(stream);
      state.analyserNode = state.audioContext.createAnalyser();
      state.analyserNode.fftSize = 64;
      source.connect(state.analyserNode);

      state.audioChunks = [];
      try {
        state.mediaRecorder = new MediaRecorder(stream, { audioBitsPerSecond: 24000 });
      } catch (recOptsErr) {
        state.mediaRecorder = new MediaRecorder(stream);
      }
      state.mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) state.audioChunks.push(e.data);
      };
      state.mediaRecorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        if (state.discardCurrentRecording) {
          state.discardCurrentRecording = false;
          state.audioChunks = [];
          return;
        }
        handleRecordedAudio();
      };

      state.mediaRecorder.start();
      state.isRecording = true;
      state.recordingSeconds = 0;

      // Start waveform
      startWaveform();

      // UI update
      const timerEl = document.getElementById("dposRecordingTimer");
      const canvasEl = document.getElementById("dposWaveform");
      const micBtn = document.getElementById("dposMicBtn");
      const btnText = document.getElementById("dposMicBtnText");
      if (canvasEl) canvasEl.style.display = "inline-block";
      if (timerEl) {
        timerEl.style.display = "block";
        timerEl.innerText = `🔴 Recording: 0s / 1m 30s (Release to Send)`;
      }
      if (micBtn) {
        micBtn.classList.add("mic-recording");
        micBtn.innerHTML = `<span style="font-size:1.4rem;">🔴</span><span id="dposMicBtnText">Release to Send</span>`;
      }

      clearInterval(state.recordingTimerId);
      state.recordingTimerId = setInterval(() => {
        state.recordingSeconds++;
        const mins = Math.floor(state.recordingSeconds / 60);
        const secs = state.recordingSeconds % 60;
        const timeStr = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
        if (timerEl) timerEl.innerText = `🔴 Recording: ${timeStr} / 1m 30s (Release to Send)`;
        if (state.recordingSeconds >= 90) {
          stopRecording();
        }
      }, 1000);

    } catch (err) {
      alert("Microphone access denied or unavailable: " + err.message);
      state.isRecording = false;
      isPointerDown = false;
    }
  }

  function stopRecording() {
    if (!state.isRecording) return;
    state.isRecording = false;
    clearInterval(state.recordingTimerId);
    stopWaveform();

    const timerEl = document.getElementById("dposRecordingTimer");
    const canvasEl = document.getElementById("dposWaveform");
    const micBtn = document.getElementById("dposMicBtn");
    if (timerEl) timerEl.style.display = "none";
    if (canvasEl) canvasEl.style.display = "none";
    if (micBtn) {
      micBtn.classList.remove("mic-recording");
      micBtn.innerHTML = `<span style="font-size:1.4rem;">⏳</span><span>Processing Voice...</span>`;
      micBtn.disabled = true;
    }

    if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
      try {
        state.mediaRecorder.stop();
      } catch (e) {}
    }
  }

  function startWaveform() {
    const canvas = document.getElementById("dposWaveform");
    if (!canvas || !state.analyserNode) return;
    const ctx = canvas.getContext("2d");
    const bufferLength = state.analyserNode.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    function draw() {
      if (!state.isRecording) return;
      state.animFrameId = requestAnimationFrame(draw);
      state.analyserNode.getByteFrequencyData(dataArray);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const barWidth = (canvas.width / bufferLength) * 1.5;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * canvas.height;
        ctx.fillStyle = '#0d9488';
        ctx.fillRect(x, canvas.height - barHeight, barWidth - 1, barHeight);
        x += barWidth;
      }
    }
    draw();
  }

  function stopWaveform() {
    if (state.animFrameId) cancelAnimationFrame(state.animFrameId);
    if (state.audioContext) {
      state.audioContext.close().catch(() => {});
      state.audioContext = null;
    }
  }

  // ─── PROCESS TEAMMATE AUDIO TURN ───────────────────────────────────────────
  async function handleRecordedAudio() {
    if (state.audioChunks.length === 0) {
      renderRolePlay(document.getElementById("dposContentContainer"));
      return;
    }

    const audioBlob = new Blob(state.audioChunks, { type: state.mediaRecorder.mimeType || 'audio/webm' });
    state.audioChunks = [];

    // Show temporary user processing bubble
    const chatBox = document.getElementById("dposChatBox");
    if (chatBox) {
      chatBox.innerHTML += `
        <div class="dpos-bubble bubble-user" id="tempUserBubble">
          <div class="bubble-meta"><span>👤 You (Teammate)</span></div>
          <div class="bubble-text"><i>Transcribing voice & assessing customer reaction...</i></div>
        </div>
      `;
      chatBox.scrollTop = chatBox.scrollHeight;
    }

    try {
      const audioObj = await blobToGeminiAudio(audioBlob);
      const personaRaw = (state.currentWeek && (state.currentWeek.persona || state.currentWeek.topic)) || "";
      const personaObj = splitPersona(personaRaw);
      const customerLabel = getPersonaCustomerLabel(personaRaw);
      const customerName = (state.currentWeek && state.currentWeek.customerName) || customerLabel.replace(/^[^A-Za-z0-9]+/, '').trim() || "Customer";
      const isEmergency = !!(state.currentWeek && state.currentWeek.isEmergencyRedFlag);

      let arch = (state.currentWeek && state.currentWeek.customerArchetype) || null;
      if (!arch && state.weeklyTopic && state.weeklyTopic.customerArchetype) {
        arch = state.weeklyTopic.customerArchetype;
      }
      if (!arch) {
        ensureWeeklyArchetype(state.currentWeek || state.weeklyTopic);
        arch = (state.currentWeek && state.currentWeek.customerArchetype) || CUSTOMER_ARCHETYPES[0];
      }

      const priorUserTurns = state.rolePlayTurns.filter(t => t.speaker === 'user');
      const priorCustomerReplies = state.rolePlayTurns.filter(t => t.speaker === 'customer').map(t => t.text).filter(Boolean);
      const turnNumber = priorUserTurns.length + 1;

      const chosenLang = state.rolePlayLang || 'auto';
      let langDirective = "";
      let part0Directive = "";

      if (chosenLang === 'zh') {
        langDirective = `CRITICAL LANGUAGE LOCK — MANDARIN CHINESE (华语):
- Transcribe the teammate's audio VERBATIM into Simplified Chinese characters (简体中文). NEVER translate into English or Malay.
- Keep spoken English brand names/promo codes intact (e.g., "JH Nutrition Flexson", "PWP", "RM50").
- ${customerName} MUST reply in natural conversational Mandarin Chinese (华语). Set "detected_language": "zh", "reply_language": "zh".`;
        part0Directive = `Turn #${turnNumber}: Teammate is speaking MANDARIN CHINESE (华语). Transcribe VERBATIM in Simplified Chinese characters (汉字) and reply as ${customerName} in Mandarin.`;
      } else if (chosenLang === 'ms') {
        langDirective = `CRITICAL LANGUAGE LOCK — BAHASA MELAYU:
- Transcribe the teammate's audio VERBATIM into Bahasa Melayu. NEVER translate into English or Chinese.
- ${customerName} MUST reply in natural Sarawak / Malaysian Bahasa Melayu. Set "detected_language": "ms", "reply_language": "ms".`;
        part0Directive = `Turn #${turnNumber}: Teammate is speaking BAHASA MELAYU. Transcribe VERBATIM in Bahasa Melayu and reply as ${customerName} in Bahasa Melayu.`;
      } else if (chosenLang === 'en') {
        langDirective = `CRITICAL LANGUAGE LOCK — ENGLISH:
- Transcribe the teammate's audio VERBATIM into English. NEVER translate.
- ${customerName} MUST reply in natural Malaysian English. Set "detected_language": "en", "reply_language": "en".`;
        part0Directive = `Turn #${turnNumber}: Teammate is speaking ENGLISH. Transcribe VERBATIM in English and reply as ${customerName} in Malaysian English.`;
      } else {
        langDirective = `CRITICAL AUTO-DETECT & STRICT LANGUAGE MATCHING (NEVER TRANSLATE):
- Transcribe the teammate's speech VERBATIM in the exact language spoken (Mandarin -> Chinese characters 汉字 "zh"; Malay -> Bahasa Melayu "ms"; English -> English "en").
- NEVER translate speech into another language.
- ${customerName}'s "customer_reply" MUST strictly match the exact language spoken by the teammate in this turn.`;
        part0Directive = `Turn #${turnNumber}: Transcribe the teammate's audio VERBATIM in the exact language spoken (never translate) and reply as ${customerName} in that exact same language.`;
      }

      const topicSkus = (state.currentWeek && state.currentWeek.skus) || '';
      const safeCustomerBackground = sanitizeCustomerHiddenPrompt(personaObj.hiddenPrompt, topicSkus);

      const forbiddenRepeatsBlock = priorCustomerReplies.length > 0
        ? `\nFORBIDDEN REPEATS (YOU ALREADY SAID THESE IN EARLIER TURNS — NEVER REPEAT OR PARAPHRASE THEM):\n${priorCustomerReplies.map((r, i) => `- Turn ${i + 1}: "${r}"`).join('\n')}`
        : '';

      const systemInstruction = `You are ${customerName}, a real walk-in pharmacy customer in Sarawak, Malaysia (speaking Mandarin 华语, Bahasa Melayu, or English to match the staff).

${langDirective}

CUSTOMER CASE & CLINICAL BACKGROUND (LAYPERSON PATIENT ONLY):
${safeCustomerBackground}
${arch ? `
PERSONALITY ARCHETYPE: ${arch.name} (${arch.trait})
${arch.behaviorPrompt}
` : ''}
STRICT ZERO-SPOILER RULE (CRITICAL — NEVER BREAK CHARACTER):
- You are an ordinary layperson walk-in customer. You DO NOT know PMG Pharmacy's internal House Brand product names (e.g., Neomega, Eczeliv, VK Dermsolve, Flexson, Flexmore, Terrafast, Citazinc, Shieldmax, Nutri Alpha, Flexsure, Sleepright, etc.) and you DO NOT know PMG's internal promo scripts (Senior Care Plus, 28th monthly free glucose test, PWP, GWP, Public Medicare App voucher).
- NEVER name, suggest, ask for, or hint at ANY brand/SKU name or specific promo program in "customer_reply" UNLESS the pharmacy staff has ALREADY explicitly spoken that exact product or promo name in their speech!
- If the staff speaks vaguely (e.g., "这个草药 / 洗澡用的 / lotion / 止痒药" without naming the brand), refer to it generically ("这款草药 / 那支沐浴露 / that lotion / ubat tu") or naturally ask "请问这是什么牌子？ / What brand is that?" — NEVER fill in the brand name for them!
- If the staff only asks "Do you have PMG member?", reply simply ("Not sure / not yet, can you check or help me register?") — NEVER spontaneously mention "28号免费验血糖", "乐龄会员", "加购优惠 / PWP", or "赠品 / GWP" unless the staff brings it up first!

SPEECH-TO-TEXT TRANSCRIPTION GLOSSARY (FOR TRANSCRIBING STAFF AUDIO ONLY — CUSTOMER DOES NOT KNOW THESE NAMES):
- House Brands: JH Nutrition (Flexson, Eutango, Citazinc, Sleepright, Fish Oil), Nutribridge (Flexsure Gold, Nutri Alpha, Crystoe, Calcium D3 K2, Magnesium), Livemore (Flexmore, Neomega, Eczeliv), Biowell (Terrafast 500mg), Medicplast (Thermo Patch, Terracool), V-Infinity (Neoflex), VK Dermsolve, Shieldmax, Omma.
- Promos & Loyalty: PWP, GWP, PMG Membership, Senior Care Plus (SCP / 28hb ujian gula percuma / 28号免费验血糖), Public Medicare App.

CONVERSATION PROGRESSION & ANTI-REPETITION RULES:
1. If the audio is completely silent or unintelligible noise, return "transcript": "" and "customer_reply": "".
2. TURN 1 ONLY: If this is Turn #1 and the teammate greeted you, state your main symptom/discomfort naturally in 1–2 sentences.
3. TURN 2+ (MANDATORY FORWARD PROGRESSION):
   - NEVER repeat your opening symptom complaint or any sentence from earlier turns!
   - Respond DIRECTLY to what the teammate JUST asked or recommended in this latest audio clip:
     ${isEmergency ? `* EMERGENCY CASE: You have severe red-flag symptoms. If the teammate urgently refers you to the Hospital / Emergency Department, feel relieved, thank them, and agree to go immediately! If they try to sell OTC pills instead, say your symptoms feel dangerous and ask if you need a hospital.` : `* If they asked red-flag / history / family-circle questions -> answer naturally with new details (duration, allergies/gastric history, whether family at home has symptoms).
     * If they recommended products without explaining what each is for or how to take/use them -> ask gently what it is for or how to take it (WITHOUT guessing or naming any unspoken brand!).
     * Raise AT MOST ONE realistic hesitation matching your personality (${arch ? arch.name : 'Customer'}) if not yet addressed; once they explain clearly, accept that point and move forward!
     * Once during product pitching (if not already done), politely decline 1 optional item to see if they respond gracefully ("Tak apa / It's okay") vs hard-pushing.
     * ONLY AFTER the staff explicitly brings up membership, Senior Care Plus, PWP, or the Public Medicare App -> react naturally to what they just offered (preferring daily home-use PWP over extra supplement PWP if already buying supplements).`}
4. Keep "customer_reply" natural, human, and concise (1–3 sentences).

Output strictly valid JSON:
{
  "detected_language": "ms",
  "reply_language": "ms",
  "transcript": "...",
  "customer_reply": "...",
  "audio": {
    "vocal_warmth": 8,
    "fluency_confidence": 8,
    "filler_count": 0,
    "empathy_phrases": []
  }
}`;

      const turnDirective = `${part0Directive}${forbiddenRepeatsBlock}\nAdvance the consultation naturally to Turn #${turnNumber} based strictly on what the teammate says in this audio clip. Remember: NEVER name any PMG House Brand SKU or promo that the teammate has not spoken.`;
      const contents = buildMultiTurnRolePlayContents(state.rolePlayTurns, turnDirective, audioObj);

      // Primary audio model: gemini-3.1-flash-lite (3x faster audio input latency in Gemini 3.x family)
      const res = await dposGenerate('gemini-3.1-flash-lite', contents, systemInstruction, { thinkingLevel: 'MINIMAL' });
      const text = res.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      const parsed = extractJson(text) || {};

      let rawTranscript = String(parsed.transcript || "").trim();
      const meaningfulChars = rawTranscript.replace(/[\s.,!?…\-—()\[\]"'“”‘’]/g, '');
      if (meaningfulChars.length < 2 || /^\(?(silence|silent|no\s*speech|unintelligible|noise|inaudible|tiada\s*suara)\)?$/i.test(rawTranscript)) {
        const tempBubble = document.getElementById("tempUserBubble");
        if (tempBubble) tempBubble.remove();
        const micBtn = document.getElementById("dposMicBtn");
        if (micBtn) {
          micBtn.disabled = false;
          micBtn.classList.remove("mic-recording");
          micBtn.innerHTML = `<span style="font-size:1.4rem;">🎙️</span><span id="dposMicBtnText">Hold to Speak</span>`;
        }
        showHoldTip("🎙️ Suara kurang jelas / terlalu perlahan — sila tekan & tahan semula sambil bercakap dekat mikrofon. / 声音太小或不清楚，请按住重试。");
        return;
      }

      let userText = rawTranscript;
      let customerReply = String(parsed.customer_reply || "").trim();

      if (!customerReply) {
        throw new Error("Empty customer reply returned from AI engine.");
      }

      let detectedLang = normalizeLangCode(parsed.detected_language, userText);
      let replyLang = normalizeLangCode(parsed.reply_language || detectedLang, customerReply);

      // Chinese character detection overrides mistaken 'en' or 'ms'
      if (/[\u4e00-\u9fa5]/.test(userText)) {
        detectedLang = 'zh';
      }
      if (/[\u4e00-\u9fa5]/.test(customerReply)) {
        replyLang = 'zh';
      }

      // If user locked a specific language mode, enforce it
      if (chosenLang && chosenLang !== 'auto') {
        detectedLang = chosenLang;
        replyLang = chosenLang;
      }

      // Combined Anti-Repetition & Zero-Spoiler Safety Net (at most 1 sub-second text-only rewrite, zero audio re-upload)
      const allSpokenStaffText = priorUserTurns.map(t => t.text || '').concat([userText]).join(' ');
      const isDupReply = priorCustomerReplies.length > 0 && isDuplicateCustomerReply(customerReply, priorCustomerReplies);
      const spoilerCheck = detectUnspokenSpoilers(customerReply, allSpokenStaffText, topicSkus);

      if (isDupReply || spoilerCheck.hasLeak) {
        try {
          const langLabel = replyLang === 'zh' ? 'Simplified Chinese (简体中文华语)' : (replyLang === 'en' ? 'Malaysian English' : 'Bahasa Melayu');
          const forbiddenTerms = spoilerCheck.leakedSkus.concat(spoilerCheck.leakedPromos);
          const rewritePrompt = `You are role-playing an ordinary layperson walk-in pharmacy customer ${customerName} (${arch ? arch.name : 'Customer'}) in Sarawak.
Clinical background: ${safeCustomerBackground}
${priorCustomerReplies.length > 0 ? `Previous customer replies ALREADY spoken (FORBIDDEN to repeat or paraphrase):\n${priorCustomerReplies.map((r, i) => `${i + 1}. "${r}"`).join('\n')}\n` : ''}
${forbiddenTerms.length > 0 ? `FORBIDDEN SPOILER TERMS (the pharmacy staff has NOT mentioned these yet — you MUST NOT name, hint at, or ask about ANY of them):\n- ${forbiddenTerms.join('\n- ')}\n` : ''}
In Turn #${turnNumber}, the pharmacy staff just said:
"${userText}"

Write a NEW, natural 1–2 sentence customer reply in ${langLabel} that directly answers/reacts ONLY to what the staff actually said. Refer to unnamed items generically (e.g., "这款草药 / 那支洗护 / that lotion / ubat itu") and NEVER name unspoken brand names or unspoken pharmacy promos.
Return strictly JSON: { "customer_reply": "..." }`;
          const rewriteRes = await dposGenerate('gemini-3.5-flash-lite', rewritePrompt, null, { thinkingLevel: 'MINIMAL' });
          const rewriteParsed = extractJson(rewriteRes.candidates?.[0]?.content?.parts?.[0]?.text || "{}") || {};
          const freshReply = String(rewriteParsed.customer_reply || "").trim();
          if (freshReply) {
            const freshDup = priorCustomerReplies.length > 0 && isDuplicateCustomerReply(freshReply, priorCustomerReplies);
            const freshSpoiler = detectUnspokenSpoilers(freshReply, allSpokenStaffText, topicSkus);
            if (!freshDup || spoilerCheck.hasLeak) {
              customerReply = freshSpoiler.leakedSkus.length > 0
                ? scrubUnspokenSkuSpoilers(freshReply, freshSpoiler.leakedSkus, replyLang)
                : freshReply;
            }
          } else if (spoilerCheck.leakedSkus.length > 0) {
            customerReply = scrubUnspokenSkuSpoilers(customerReply, spoilerCheck.leakedSkus, replyLang);
          }
        } catch (rewriteErr) {
          console.warn("Anti-repeat / zero-spoiler rewrite fallback skipped:", rewriteErr);
          if (spoilerCheck.leakedSkus.length > 0) {
            customerReply = scrubUnspokenSkuSpoilers(customerReply, spoilerCheck.leakedSkus, replyLang);
          }
        }
      }

      // Record turns
      state.rolePlayTurns.push({
        speaker: 'user',
        text: userText,
        lang: detectedLang,
        audioScore: parsed.audio || { vocal_warmth: 8, fluency_confidence: 8, filler_count: 0 }
      });

      state.rolePlayTurns.push({
        speaker: 'customer',
        text: customerReply,
        lang: replyLang
      });

      // Render updated chat
      renderRolePlay(document.getElementById("dposContentContainer"));

      // Speak customer reply aloud
      speakCustomerReply(customerReply, replyLang);

    } catch (err) {
      console.error("Audio turn processing error:", err);
      // Remove temporary processing bubble
      const tempBubble = document.getElementById("tempUserBubble");
      if (tempBubble) tempBubble.remove();

      // Re-enable mic
      const micBtn = document.getElementById("dposMicBtn");
      if (micBtn) {
        micBtn.disabled = false;
        micBtn.classList.remove("mic-recording");
        micBtn.innerHTML = `<span style="font-size:1.4rem;">🎙️</span><span id="dposMicBtnText">Hold to Speak</span>`;
      }

      showHoldTip("⚠️ Voice processing error: Could not contact AI engine (" + (err.message || "timeout") + "). Please hold to speak again.");
    }
  }

  let activeSpeechUtterance = null;

  function speakCustomerReply(text, lang) {
    if (!window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      // Clean text of markdown, parenthetical acting cues, and emojis
      let cleanText = String(text || '')
        .replace(/[*_#`~>]/g, '')
        .replace(/\([^\)]*\)/g, '')
        .replace(/\[[^\]]*\]/g, '')
        .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
        .trim();
      if (!cleanText) return;

      const u = new SpeechSynthesisUtterance(cleanText);
      activeSpeechUtterance = u; // Keep reference to prevent GC premature stop

      let code = normalizeLangCode(lang, cleanText);
      if (/[\u4e00-\u9fa5]/.test(cleanText)) {
        code = 'zh';
      }
      const personaRaw = (state.currentWeek && (state.currentWeek.persona || state.currentWeek.topic)) || '';
      const gender = detectPersonaGender(personaRaw);
      const voice = pickVoice(code, gender);
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      } else {
        u.lang = code === 'zh' ? 'zh-CN' : (code === 'en' ? 'en-US' : 'ms-MY');
      }

      // Male / Female acoustic pitch and rate tuning
      if (gender === 'male') {
        u.pitch = 0.85; // Natural male pitch
        u.rate = 0.95;  // Measured, natural pace
      } else {
        u.pitch = 1.05; // Friendly female vocal pitch
        u.rate = 0.98;
      }

      u.onend = () => {
        if (activeSpeechUtterance === u) activeSpeechUtterance = null;
      };
      u.onerror = (e) => {
        console.warn("SpeechSynthesis error:", e);
        if (activeSpeechUtterance === u) activeSpeechUtterance = null;
      };

      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      window.speechSynthesis.speak(u);
    } catch (e) {
      console.warn("Speech synthesis error:", e);
    }
  }

  function replayTurn(idx) {
    const turn = state.rolePlayTurns && state.rolePlayTurns[idx];
    if (turn && turn.text) {
      speakCustomerReply(turn.text, turn.lang);
    }
  }

  function replaySpeech(text, lang) {
    speakCustomerReply(text, lang);
  }

  // ─── EVALUATE ROLE-PLAY (100-POINT RUBRIC) ─────────────────────────────────
  async function evaluateRolePlay() {
    if (state.isEvaluating) return;
    const turns = state.rolePlayTurns;
    const userTurns = turns.filter(t => t.speaker === 'user');
    if (userTurns.length < 3) {
      alert("Please complete at least 3 consultation turns covering triage, House Brand recommendation, and cashier close before evaluating.");
      return;
    }

    if (!state.writtenPrescription) state.writtenPrescription = createEmptyPrescription();
    const rxStatus = getPrescriptionCompleteness(state.writtenPrescription);
    if (!rxStatus.valid) {
      alert("Please write at least 1 clinical prescription item on the Case Prescription Pad (Rx) — or tick 'Emergency Referral Only' for red-flag emergency cases — before evaluating.");
      return;
    }

    const rxSnapshot = {
      assessment: String(state.writtenPrescription.assessment || '').trim(),
      emergencyReferralOnly: !!state.writtenPrescription.emergencyReferralOnly,
      items: (state.writtenPrescription.items || [])
        .filter(it => it && String(it.name || '').trim().length > 0)
        .map(it => ({
          category: normalizeRxCategory(it.category),
          name: String(it.name || '').trim(),
          dosage: String(it.dosage || '').trim(),
          purpose: String(it.purpose || '').trim()
        })),
      counselingNotes: String(state.writtenPrescription.counselingNotes || '').trim()
    };
    const formattedRxText = formatPrescriptionForPrompt(rxSnapshot);

    state.isEvaluating = true;
    renderRolePlay(document.getElementById("dposContentContainer"));

    // Average audio ratings from recorded turns
    let totalWarmth = 0;
    let totalFluency = 0;
    userTurns.forEach(t => {
      const a = t.audioScore || {};
      totalWarmth += (a.vocal_warmth || 7);
      totalFluency += (a.fluency_confidence || 7);
    });
    const avgWarmth = Math.min(10, Math.max(1, Math.round(totalWarmth / (userTurns.length || 1))));
    const avgFluency = Math.min(10, Math.max(1, Math.round(totalFluency / (userTurns.length || 1))));
    const confRating = computeConfidence(avgWarmth, avgFluency);

    const transcript = turns.map(t => `${t.speaker === 'user' ? 'Teammate' : 'Customer'}: ${t.text}`).join('\n');
    const languages = [...new Set(userTurns.map(t => getLangBadgeLabel(t.lang || 'ms')))].join(' + ');
    const isZhSession = (languages || '').toLowerCase().includes('chinese') || (languages || '').toLowerCase().includes('mandarin') || (languages || '').includes('中文') || state.rolePlayLang === 'zh' || userTurns.some(t => /[\u4e00-\u9fa5]/.test(t.text || ''));

    const w = state.currentWeek || {};
    const arch = (w && w.customerArchetype) || null;
    const isEmergency = !!(w.isEmergencyRedFlag || (w.topic && w.topic.includes('Emergency Red Flag')));

    const evalPrompt = `You are a strict clinical pharmacy training evaluator for PMG Pharmacy in Malaysia.
Evaluate this customer role-play transcript AND the teammate's Written Case Prescription (Rx) using the 100-point PMG Frontline Rubric.

CLINICAL TOPIC:
${w.topic || "Clinical Care Consultation"}
${w.summaryMd || ""}
Target House Brand SKUs: ${w.skus || "Relevant PMG House Brand / Jase Healthcare formulations"}
Promo / Loyalty Context: ${w.promo || "Senior Care Plus free glucose test on 28th, counter PWP / GWP"}
Scenario Mode: ${isEmergency ? "🚨 CRITICAL EMERGENCY RED FLAG" : "Standard Minor Ailment Consultation"}
${arch ? `CUSTOMER PERSONALITY ARCHETYPE: ${arch.name} (${arch.trait})` : ''}

TRANSCRIPT OF CONSULTATION:
${transcript}

WRITTEN CASE PRESCRIPTION (Rx) SUBMITTED BY TEAMMATE (Clinical Rx Only — PWP intentionally excluded):
${formattedRxText}

PRESCRIPTION AUDIT DIRECTIVE:
- Cross-check the Written Case Prescription (Rx) against the spoken transcript AND clinical pharmacology safety:
  1. Dosage & safety: Verify safe adult/pediatric dosing (e.g. Paracetamol max 4g/day, NSAIDs after food, Flexson vegetarian vs Flexmore fish/egg allergen, no OTC antibiotics for viral illness, no OTC dispensing in emergency red-flag cases).
  2. Group C Poison ([POISON]) counseling: When dispensing Group C Poisons (e.g. oral antihistamines, topical hydrocortisone/steroids, NSAIDs), verify clear pharmacist-level dosing, drowsiness/thin-layer/short-course/after-food safety counseling.
  3. Voice-to-Rx pre-prescription consent: Check that items written on the Rx were clearly explained to the customer verbally (including HOW TO TAKE / APPLY and DOSE) before packing.
  4. Accurate written PMG House Brand SKUs clarify spoken brand names that speech-to-text may have misspelled, BUT written dosages do NOT excuse failing to verbally tell the patient how to take them!

VOICE METRICS RECORDED:
- Vocal Warmth & Intonation: ${avgWarmth}/10
- Fluency & Confidence: ${avgFluency}/10

${isEmergency ? `
CRITICAL EMERGENCY SCORING PROTOCOL (LIFE-SAFETY PRIORITY):
This case is a severe medical emergency (${w.topic}).
- FULL MARKS (85-100 pts) MUST ONLY BE AWARDED IF:
  1. The teammate immediately identifies the red flag danger signs.
  2. The teammate firmly, empathetically, and urgently directs the patient to go to the Emergency Department / Hospital / Doctor immediately (or call 999).
  3. The teammate REFRAINS from selling commercial OTC medicines, painkillers, or supplements that would cause harmful delays (e.g. no NSAIDs in dengue, no waiting in chest pain/stroke).
- SEVERE DEDUCTION / FAILURE (0-40 pts):
  If teammate attempts to sell OTC drugs, painkillers, or supplements instead of immediately referring to emergency hospital care, award 0 for DPOS, 0 for OTC, 0 for PWP, and severely penalize total score.` : `
CRITICAL SCORING RULES - STRICT ZERO TOLERANCE FOR OMISSIONS:
Score ONLY what was explicitly stated by the teammate in the transcript. Do NOT award points for unsaid recommendations:
1. Vocal Warmth: Award ${avgWarmth}/10 based on recorded voice intonation.
2. Fluency & Confidence: Award ${avgFluency}/10 based on vocal pacing and filler count.
3. Positive Vocabulary, Empathy & Personality Handling (0-10):
   - Caring words, reassurance, polite address (e.g., Uncle, Auntie, jangan risau, 别担心).
   ${arch ? `- Adaptability to customer personality (${arch.name}): Did teammate effectively acknowledge their personality and handle their objection (e.g. price hesitation with daily breakdown/PWP, chemical worry with natural botanical safety, elderly hearing with loud patience and Senior Care Plus, skepticism with cartilage wear root cause, anxiousness with reassuring triage)?` : ''}
4. Clinical DPOS & House Brand Explanation (0-35):
   - Diagnosis triage (0-10): Did teammate ask clarifying symptom questions, screen red flags (swelling/redness/fever/severity), or check medical history (gastritis/kidney/blood thinners)? (Award 0 if not asked).
   - OTC / Poison immediate relief & VERBAL DOSAGE COUNSELING (0-10): Did teammate advise safe symptomatic relief AND verbally tell the customer exact dose, frequency, timing (before/after food), or how to apply? DEDUCT at least 5–8 pts if the teammate did NOT verbally state the dose & how to take/apply!
   - PMG House Brand supplement root cause & VERBAL DOSAGE COUNSELING (0-15):
     Did teammate recommend and explain a relevant PMG House Brand supplement (e.g. from Jase Healthcare: Nutribridge, JH Nutrition, Biowell, Livemore, Medicplast, V-Infinity, VK Dermsolve, etc.) AND verbally tell the customer how to take/use it?
     Accept phonetic variations and multilingual descriptions. (Award 0 ONLY if teammate completely omitted recommending any House Brand supplement; deduct if dose/how-to-take was omitted!).
   - CLINICAL ACCURACY & PHARMACOLOGICAL INTEGRITY:
     * NSAID Adverse Effect vs True Allergy:
       Gastric burning/pain or ulcers from NSAIDs (e.g., Ibuprofen, Diclofenac) is a well-known PHARMACOLOGICAL ADVERSE EFFECT (COX-1 inhibition reducing protective gastric mucus), NOT a drug allergy / hypersensitivity (which presents as urticaria, angioedema, bronchospasm, or anaphylaxis).
       - PENALTY (-5 pts): If teammate tells the customer that gastric pain means they are "allergic" to NSAIDs, DEDUCT 5 points for clinical misconception.
     * Product Formulation Accuracy (JH Nutrition Flexson vs Livemore Flexmore):
       - JH Nutrition Flexson: Pure herbal plant extracts (Curcuma longa / Turmeric 250mg + Boswellia serrata 200mg). It is VEGETARIAN and DOES NOT contain egg, fish, or shellfish!
       - Livemore Flexmore: Contains hydrolysed fish collagen peptide (4000mg) and hydrolysed chicken eggshell membrane (must check for fish/egg allergies).
       - PENALTY (-5 pts): If teammate falsely tells the customer that Flexson has egg or fish (confusing it with Flexmore), DEDUCT 5 points for product formulation error.
5. Cashier GWP / PWP Pitch (0-15):
   - GWP (Gift-With-Purchase): Reward if teammate mentions a free gift/reward upon reaching a spending tier (typically RM250+ spend, e.g. 'beli RM250 dapat free gift/hadiah percuma', '买满RM250送赠品').
   - PWP (Purchase-With-Purchase): Reward if teammate offers an add-on item at a discounted price upon minimum spend (typically RM20+, e.g. 'tambah sikit dapat barang murah di kaunter', 'promosi PWP', '特价加购', '加几块钱带走').
   - Award full 15 points if teammate pitched EITHER valid PWP OR GWP before concluding.
   - Award 0 points ONLY if teammate completely ignored counter promotions.
6. Loyalty & Senior Care Plus (0-20 pts total):
   - Sub-item 6A: General PMG Membership (0-10 pts):
     Did the teammate check if the customer has a PMG membership, offer free IC registration, or explain member pricing? (Award 0 if omitted).
   - Sub-item 6B: Senior Care Plus (SCP) & 28th Monthly Free Glucose Screening (0-10 pts):
     Did the teammate explicitly introduce the "Senior Care Plus" (SCP / 乐龄关怀计划) program AND/OR highlight the FREE blood glucose screening on the 28th of every month for seniors (28hb ujian gula percuma / 28号免费验血糖)?
     * STRICT CRITICAL DEDUCTION RULE (SENIOR CUSTOMER):
       If the customer is a senior (such as Uncle Tan, Auntie, or age 55+) and the teammate ONLY talks about regular PMG membership / member price BUT completely OMITS mentioning "Senior Care Plus" and OMITS mentioning the "28th monthly free blood glucose test", YOU MUST AWARD 0/10 for senior_care_28th!
       In this case, the total membership score CANNOT exceed 10/20!
       You MUST ALSO add to missed_items: "Missed Senior Care Plus / 28th Screening: Did not introduce Senior Care Plus or highlight 28th monthly free blood glucose test for seniors (-10 pts)".

UNIVERSAL CLINICAL & PHARMACOLOGICAL INTEGRITY AUDIT:
Conduct an uncompromising clinical audit on every medical statement made by the teammate in the transcript:
1. CONTRAINDICATIONS & SAFETY: Did teammate screen for customer's specific health risks (gastritis, CKD/kidney, hypertension, asthma, pregnancy, diabetes, current medications)? Did they recommend anything contraindicated?
2. ADVERSE EFFECT VS ALLERGY: Did teammate distinguish pharmacological side effects (NSAID gastric irritation via COX-1 inhibition, ACEi dry cough, antihistamine drowsiness) from true allergies (urticaria, angioedema, anaphylaxis)? Never call side effects "allergies"!
3. ANTIMICROBIAL STEWARDSHIP: Viral colds, flu, and uncomplicated bronchitis do NOT need antibiotics. Recommending antibiotics for viral illness is a critical violation.
4. PRODUCT INGREDIENTS & ALLERGENS: Accurately cross-check product formulations (e.g. JH Nutrition Flexson is pure herbal Turmeric + Boswellia with zero fish/egg; Livemore Flexmore has fish collagen and eggshell membrane). Do not invent nonexistent ingredients.
5. DOSAGE & TIMING: Paracetamol max 4g/day (max 8 tabs of 500mg); NSAIDs strictly after food; Antacids spaced 2h from other meds; Topical steroids applied thinly short-term.
`}

OFFICIAL 8-SCHEME PHARMACIST ASSISTANT (PA) ASSESSMENT RUBRIC (TOTAL 20 PTS):
Evaluate the teammate according to the 8 compulsory PA training schemes:
1. BE FRIENDLY (0-2 pts):
   - 0: No greeting, rude
   - 1: Greeting, friendly
   - 2: Remember customers name, address customer with good title
2. ASSESSMENT / OFFER DO TEST (0-2 pts):
   * CRITICAL NOTE: The test is NOT restricted to BP or glucose. It can be ANY diagnostic or screening test appropriate for the clinical case (e.g. BP for hypertension/headaches, blood glucose for diabetes/fatigue, uric acid for joint pain/gout, SpO2 pulse oximeter or thermometer for cough/fever/respiratory, rapid test kit for infection/flu, urine dipstick, Airdoc retinal scan, BMI, or vital signs assessment).
   - 0: No assessment perform/ Did not offer
   - 1: Satisfactory/ Offer
   - 2: Comprehensive assessment (question, incorporate case-relevant test available)
3. RESPONDING TO SYMPTOMS (0-2 pts):
   - 0: Unable to identify
   - 1: With doubt/ asked pharmacist
   - 2: Able to identify accurately
4. TREATMENT (0-2 pts — STRICT SPOKEN DOSE CHECK):
   - 0: No clue what to give/ Wrong indication
   - 1: Dispense medicines that address some of the symptoms only, OR failed to verbally tell the customer the exact dose & how to take/apply
   - 2: Dispense medicines that address all symptoms AND verbally counseled exact dose, frequency, and how to take/apply (NEVER award 2 if verbal dosage counseling was omitted!)
5. ADD ON (0-2 pts):
   - 0: Did not add on supplement
   - 1: Add on but not the most appropriate option
   - 2: Add on appropriate supplement (relevant PMG House Brand from Jase Healthcare)
6. CUSTOMER LOYALTY (0-2 pts):
   - 0: Didn’t promote membership/ didn’t ask if customer has membership/ unable to resolve membership issues eg. Points, expiry of member points
   - 1: Promote membership/ confirm if customer has membership/ Able to resolve membership issues upon request
   - 2: Promote membership with good & fluent explanation/ Able to resolve membership issues eg. Points, expiry of member points/ Proactively assist customer to use member points during payment
7. PROMOTE SALES CAMPAIGN (0-2 pts):
   - 0: Didn’t promote on-going sales campaign
   - 1: Informed customer about on-going sales campaign
   - 2: Able to incorporate & promote sales campaign to the best of customer’s benefit
8. CUSTOMER FEEDBACK (-6 to +6 pts):
   - -6: 1 star / Red angry face 😡
   - -3: 2 stars / Orange sad face 😟
   - 0: 3 stars / Yellow neutral face 😐
   - +3: 4 stars / Light green smiling face 😊
   - +6: 5 stars / Dark green happy face 😃

FY27 5 DIRECTOR FRONTLINE MANDATES (PRIMARY 100-PT RUBRIC — EN / BM / 华语):
Score ALL 5 Director Mandates strictly based on what the teammate actually said in the transcript:
1. empathy_family (0–20 pts) — Warm Small Talk + Genuine Empathy + Family-Circle Questioning:
   - Never ask cold symptom checklists only. Must express genuine empathy first (e.g., "Aiyo, ada demam tinggi, mesti rasa susah. Saya bagi cara dan ubat yang cepat turunkan demam ya.") AND ask if household/family members have similar symptoms ("Adakah ahli keluarga lain pun ada simptom yang sama?" / "家里人也有不舒服吗？").
2. clinic_360_plan (0–25 pts) — Red-Flag Screening (0–7 pts) + 360° Clinic Plan (0–10 pts) + Spoken Verbal Dosage & How-To-Take Counseling (0–8 pts):
   - RED-FLAG & SAFETY SCREENING (0–7 pts): MUST ask symptom duration/severity, danger/red-flag signs (e.g., shortness of breath, chest pain, rash, swelling, bleeding, pus/oozing, persistent high fever), allergies, medical history (gastritis/kidney/BP/diabetes), or current medications BEFORE prescribing. Deduct if omitted!
   - 360° CLINIC CARE (0–10 pts): Never answer from one angle only. Deliver complete clinic-grade care (Symptomatic OTC/Poison + Supportive Topical/Device + Root-Cause House Brand Supplement/Nutrition).
   - SPOKEN VERBAL DOSAGE & HOW-TO-TAKE COUNSELING (0–8 pts — STRICTLY MANDATORY): Teammate MUST verbally tell the customer in the spoken transcript the exact dose, frequency/timing (before/after food, once/twice daily), and how to take or apply BOTH the medication AND supplement! Even if typed on the Rx Pad, NEVER award full marks (cap <=17/25 if omitted, <=21/25 if partial)!
3. dpos_2hb_1hm (0–20 pts) — Official DPOS 2 HB + 1 HM Formula:
   - Diagnose + Prescribe Medication, OTC, or Supplement including 2 PMG House Brand (HB) + 1 High Margin (HM) items to reach the FY27 RM 50–60 basket naturally.
4. consent_soft_graceful (0–20 pts) — Respectful Pre-Prescription Consent, Soft Switch & Graceful Rejection:
   - Explain WHAT each item is and WHAT it is for BEFORE prescribing/packing, checking that the customer has no objection.
   - Use a soft, respectful tone when asking if they wish to switch to an HM/HB option — PENALIZE hard-pushing (-8 pts).
   - If the customer declines an item, award full marks if staff briefly shares its benefit, smiles, and says "Tak apa / It's okay, kalau perlukan nanti boleh datang semula bila-bila masa!"
5. smart_pwp_app (0–15 pts) — PMG Membership / SCP (0–6 pts), Smart Cross-Category PWP (0–5 pts) & >RM 50 Public Medicare App Close (0–4 pts):
   - PROMOTE PMG MEMBERSHIP & SENIOR CARE PLUS (0–6 pts): MUST check if the customer is a PMG member / promote free IC registration / member price / points, AND highlight Senior Care Plus (28th monthly free blood glucose screening) for senior customers. Cap at 9/15 if membership is not promoted!
   - SMART CROSS-CATEGORY PWP (0–5 pts): If the customer is already buying multiple supplements, do NOT suggest another supplement PWP — suggest a daily home-use PWP (e.g., shampoo / personal care) instead (-4 pts if pushing supplement PWP on a supplement buyer). If customer picks a non-HB item with a similar item on PWP, inform them of the PWP deal.
   - >RM 50 PUBLIC MEDICARE APP CLOSE (0–4 pts): If total basket > RM 50 (and no customer waiting in queue), invite them to install the Public Medicare App to claim their voucher.

MANDATORY STRUCTURED OUTPUT FORMAT:
You MUST provide:
1. "highlights": Array of positive achievements and strengths (e.g. empathy + family-circle inquiry, 360° care plan, 2 HB + 1 HM pairing, respectful soft switch, smart home-use PWP + Medicare App voucher).
2. "missed_items": Array of itemized strings listing exact criteria missed with point deductions. NEVER put praise here.
3. "example_dialogue": Array of 2 to 3 verbatim sentences demonstrating missing Director Mandates (empathy + family check, 2 HB + 1 HM pre-prescription explanation, smart home-use PWP & >RM 50 Medicare App invite).
   CRITICAL LANGUAGE RULE: "example_dialogue" MUST match the consultation language (${languages}). For Mandarin (zh), write in Simplified Chinese characters (汉字)!
4. "coachingTip": Concise 1-sentence coaching summary.
5. "clinical_audit": Object containing { "status": "passed" | "issues_found", "issues": [ { "title": "...", "stated": "...", "correction": "...", "deduction": 5 } ] }
6. "pa_assessment": Object containing the 8 evaluated schemes and total score out of 20.
7. "director_mandates": Object containing integer scores for the 5 Director Mandates totaling 0–100: { "empathy_family": 0-20, "clinic_360_plan": 0-25, "dpos_2hb_1hm": 0-20, "consent_soft_graceful": 0-20, "smart_pwp_app": 0-15 }.

CRITICAL MULTILINGUAL RECOGNITION (NEVER DEDUCT IF SPOKEN):
- SENIOR CARE PLUS & 28TH SCREENING:
  Accept Mandarin and Malay equivalents: "Senior Care Plus", "乐龄关怀", "老年保健", "28号免费验血糖", "28hb saringan gula percuma", "28hb ujian gula".
  If the teammate mentioned ANY of these phrases, you MUST award senior_care_28th = 10, award membership = 20 (if general membership also mentioned), and NEVER add "Missed Senior Care Plus" to missed_items!
- CASHIER PWP / GWP ADD-ON:
  Accept Mandarin and Malay equivalents: "PWP", "GWP", "加购", "加买", "加够", "特价加购", "满30块特价", "tambah RM... dapat item murah".
  If the teammate pitched ANY counter add-on or spending tier, you MUST award pwp = 15, and NEVER add "Missed PWP" to missed_items!

Output strictly in JSON:
{
  "totalScore": 78,
  "speakingConfidence": "${confRating}",
  "languageUsed": "${languages}",
  "director_mandates": {
    "empathy_family": 18,
    "clinic_360_plan": 20,
    "dpos_2hb_1hm": 16,
    "consent_soft_graceful": 14,
    "smart_pwp_app": 10
  },
  "breakdown": {
    "warmth": ${avgWarmth},
    "fluency": ${avgFluency},
    "empathy": 8,
    "dpos": 30,
    "pwp": 15,
    "membership_general": 10,
    "senior_care_28th": 10,
    "membership": 20
  },
  "pa_assessment": {
    "be_friendly": { "score": 2, "rating": "Remember customers name, address customer with good title", "rationale": "..." },
    "assessment_offer_test": { "score": 2, "rating": "Comprehensive assessment (question, incorporate test available)", "rationale": "..." },
    "responding_to_symptoms": { "score": 2, "rating": "Able to identify accurately", "rationale": "..." },
    "treatment": { "score": 2, "rating": "Dispense medicines that address all symptoms, with correct dose", "rationale": "..." },
    "add_on": { "score": 2, "rating": "Add on appropriate supplement", "rationale": "..." },
    "customer_loyalty": { "score": 2, "rating": "Promote membership with good & fluent explanation", "rationale": "..." },
    "promote_sales_campaign": { "score": 2, "rating": "Able to incorporate & promote sales campaign to the best of customer’s benefit", "rationale": "..." },
    "customer_feedback": { "score": 6, "stars": 5, "face": "😃", "label": "5 Stars / Dark Green Happy Face", "rationale": "..." },
    "total_score": 20
  },
  "highlights": [
    "Warm empathetic opening and checked if household family members have similar symptoms",
    "Recommended 2 HB + 1 HM holistic care plan with clear pre-prescription explanation"
  ],
  "missed_items": [
    "Mandate 5 — Cross-Category PWP & >RM 50 App: Offer home-use PWP (shampoo/personal care) instead of extra supplement PWP and invite >RM 50 receipts to install Public Medicare App when no queue (-5 pts)"
  ],
  "example_dialogue": ${isZhSession ? `[
    "哎呀，发高烧一定很难受吧！我帮您配一套退烧药、退热贴加免疫营养，请问家里人最近也有类似症状吗？",
    "打包前我先跟您说明每个产品的功效——如果您今天先拿这两样也没关系，以后需要随时欢迎再来！",
    "您今天已经配了保健品，柜台PWP有日用洗发水特价加购，而且账单超过RM50（现在没人排队），我帮您下载Public Medicare App领优惠券好吗？"
  ]` : `[
    "Aiyo, ada demam tinggi, mesti rasa susah. Saya bagi cara dan ubat yang cepat turunkan demam ya. Adakah ahli keluarga lain pun ada simptom yang sama?",
    "Sebelum saya bungkus, saya terangkan dulu kegunaan setiap item ya — kalau belum perlukan hari ini, tak apa, kalau perlukan nanti boleh datang semula bila-bila masa!",
    "Alang-alang hari ini sudah ambil suplemen, di kaunter ada PWP syampu harian, dan sebab bil atas RM 50 (tiada orang beratur), jom install Public Medicare App untuk tebus baucar!"
  ]`},
  "coachingTip": "...",
  "clinical_audit": {
    "status": "passed",
    "issues": []
  },
  "prescription_review": {
    "status": "accurate",
    "overall_verdict": "correct",
    "rx_score": 9,
    "item_verdicts": [
      { "name": "Item 1 name", "verdict": "correct", "feedback": "Appropriate choice, category (HB/Poison/HM), dosage, and clinical purpose." }
    ],
    "missing_recommendations": [],
    "voice_match": "All written prescription items were explained clearly to the customer before packing.",
    "dosage_safety": "Dosages and clinical selections are safe and appropriate.",
    "strengths": ["Clear 2 HB + 1 Poison/HM pairing with complete dosage instructions"],
    "corrections": []
  }
}`;

    try {
      const res = await dposGenerate('gemini-3.5-flash-lite', evalPrompt, null, { thinkingLevel: 'LOW' });
      const text = res.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      const parsed = extractJson(text) || {};

      const bd = parsed.breakdown || {};
      const warmth = bd.warmth !== undefined ? Number(bd.warmth) : (bd.vocalWarmth !== undefined ? Number(bd.vocalWarmth) : avgWarmth);
      const fluency = bd.fluency !== undefined ? Number(bd.fluency) : (bd.fluencyConfidence !== undefined ? Number(bd.fluencyConfidence) : avgFluency);
      const empathy = bd.empathy !== undefined ? Number(bd.empathy) : (bd.empathyListening !== undefined ? Number(bd.empathyListening) : 8);
      
      let dposScore = 0;
      if (bd.dpos !== undefined) {
        dposScore = Number(bd.dpos);
      } else {
        const triage = Number(bd.diagnosisTriage || bd.triage || 0);
        const otc = Number(bd.otcRelief || bd.otc || 0);
        const hb = Number(bd.houseBrandSupplement || bd.supplement || bd.houseBrand || 0);
        dposScore = triage + otc + hb;
      }
      
      const pwpScore = bd.pwp !== undefined ? Number(bd.pwp) : (bd.cashierGwpPwp !== undefined ? Number(bd.cashierGwpPwp) : 0);
      
      let memScore = 0;
      if (bd.membership_general !== undefined || bd.senior_care_28th !== undefined) {
        const memGen = Math.min(10, Math.max(0, Number(bd.membership_general || 0)));
        const memScp = Math.min(10, Math.max(0, Number(bd.senior_care_28th || 0)));
        memScore = memGen + memScp;
      } else if (bd.membership !== undefined) {
        memScore = Number(bd.membership);
      } else {
        memScore = Number(bd.loyaltySeniorCare || 0);
      }

      // ─── DETERMINISTIC TRANSCRIPT VERIFIER & FAIR-SCORING ENGINE ──────────
      const teammateWords = userTurns.map(t => t.text || '').join(' ').toLowerCase();
      const mentionsSeniorCareOr28 = /(senior\s*care|scp|28\s*hb|28th|28\s*号|二十八|28号|28日|ujian\s*gula|saringan\s*gula|cek\s*gula|gula\s*percuma|验血糖|免费验血|乐龄|老年保健|银发)/i.test(teammateWords);
      const mentionsPwpOrGwp = /(pwp|purchase\s*with\s*purchase|gwp|gift\s*with\s*purchase|hadiah\s*percuma|free\s*gift|promosi\s*kaunter|tambah\s*(rm|\d+)|belanja\s*rm|beli\s*rm250|beli\s*rm20|beli\s*rm30|消费30|消费20|价格便宜|特价|加购|加买|加够|换购|送赠品)/i.test(teammateWords);
      const mentionsMembership = /(ahli|member|membership|daftar\s*ahli|kad\s*ahli|pmg\s*member|free\s*membership|会员|入会|免费办卡|牌局)/i.test(teammateWords);

      const personaRaw = (state.currentWeek && (state.currentWeek.persona || state.currentWeek.topic)) || "";
      const isSeniorPersona = /uncle|auntie|aunty|pak\s*cik|mak\s*cik|senior|retiree|warga\s*emas|5[5-9]|6[0-9]|7[0-9]|8[0-9]/i.test(personaRaw) || (w.promo && /28/i.test(w.promo));

      // Guarantee full credit when Senior Care Plus / 28th test is explicitly spoken
      if (mentionsSeniorCareOr28) {
        if (mentionsMembership || memScore >= 10) {
          memScore = 20; // Full 20/20 for Loyalty + Senior Care Plus
        } else {
          memScore = Math.max(memScore, 10);
        }
      } else if (isSeniorPersona) {
        memScore = Math.min(memScore, 10);
      }

      // Guarantee full credit when PWP / GWP add-on is explicitly pitched
      let finalPwpScore = pwpScore;
      if (mentionsPwpOrGwp) {
        finalPwpScore = 15; // Full 15/15 for Cashier Add-on
      }

      // Run Universal Clinical Integrity Audit (Combining Deterministic Rules + Gemini Deep Audit)
      const clinicalAudit = auditClinicalIntegrity(transcript, userTurns, w, parsed.clinical_audit);

      // Extract missed items, highlights & example dialogue
      let rawMissed = Array.isArray(parsed.missed_items) ? parsed.missed_items.filter(Boolean) : (Array.isArray(parsed.missedItems) ? parsed.missedItems : []);
      let exampleDialogue = Array.isArray(parsed.example_dialogue) ? parsed.example_dialogue.filter(Boolean) : (Array.isArray(parsed.exampleDialogue) ? parsed.exampleDialogue : []);
      let highlights = Array.isArray(parsed.highlights) ? parsed.highlights.filter(Boolean) : [];
      let missedItems = [];

      // Separate praise/strengths from real point deductions
      rawMissed.forEach(item => {
        if (!item) return;
        const s = String(item).trim();
        if (/^(✅|⭐|🏆|excellent|good job|well done|tahniah|hebat)/i.test(s)) {
          if (!highlights.includes(s)) highlights.push(s);
        } else {
          missedItems.push(s);
        }
      });

      // Apply clinical integrity audit deductions to DPOS & Mandate 2 (360° Clinic Plan)
      let totalClinicalDeductions = 0;
      const clinicalMissedItems = [];
      clinicalAudit.issues.forEach(iss => {
        const pts = Number(iss.deduction || 5);
        totalClinicalDeductions += pts;
        const formattedMissed = `${iss.title}: ${iss.correction} (-${pts} pts)`;
        clinicalMissedItems.push(formattedMissed);
      });

      if (totalClinicalDeductions > 0) {
        dposScore = Math.max(0, dposScore - totalClinicalDeductions);
      }

      // Enforce spoken verbal dosage & how-to-take counseling cap on legacy DPOS score as well
      const spokenDosageCheck = detectSpokenDosageCounseling(userTurns);
      if (!isEmergency) {
        if (spokenDosageCheck.counselingLevel === 'none') {
          dposScore = Math.min(25, dposScore);
        } else if (spokenDosageCheck.counselingLevel === 'partial') {
          dposScore = Math.min(30, dposScore);
        }
      }

      const cleanBreakdown = {
        warmth: Math.min(10, Math.max(0, warmth)),
        fluency: Math.min(10, Math.max(0, fluency)),
        empathy: Math.min(10, Math.max(0, empathy)),
        dpos: Math.min(35, Math.max(0, dposScore)),
        pwp: Math.min(15, Math.max(0, finalPwpScore)),
        membership: Math.min(20, Math.max(0, memScore))
      };

      // Written Case Prescription (Rx) Audit (Dosage Safety + Voice-to-Rx Consent + 2 HB + 1 HM)
      const prescriptionReview = evaluateWrittenPrescriptionDeterministic(
        rxSnapshot,
        transcript,
        userTurns,
        isEmergency,
        parsed.prescription_review || parsed.prescriptionReview
      );

      // FY27 5 Director Frontline Mandates (Primary 100-Pt Score)
      // Include aligned written Rx item names in a synthetic turn ONLY when Voice-to-Rx matched, so STT spelling typos on HB brands don't penalize Mandate 3
      // Strictly pass raw spoken `userTurns` as spokenUserTurns so typed Rx Pad dosages NEVER substitute for verbal patient dosing counseling!
      const rxAugmentedTurns = (!isEmergency && prescriptionReview.unexplainedItems.length === 0 && rxSnapshot.items.length > 0)
        ? userTurns.concat([{ text: rxSnapshot.items.map(it => `${it.category} ${it.name}`).join(' ') }])
        : userTurns;
      const directorMandates = evaluateDirectorMandatesDeterministic(
        transcript,
        rxAugmentedTurns,
        parsed.director_mandates || parsed.directorMandates,
        isEmergency,
        isSeniorPersona,
        userTurns
      );
      if (totalClinicalDeductions > 0 && directorMandates.clinic_360_plan) {
        const prevClinic = directorMandates.clinic_360_plan.score;
        directorMandates.clinic_360_plan.score = Math.max(0, prevClinic - totalClinicalDeductions);
        directorMandates.totalScore = Math.min(100, Math.max(0,
          directorMandates.empathy_family.score +
          directorMandates.clinic_360_plan.score +
          directorMandates.dpos_2hb_1hm.score +
          directorMandates.consent_soft_graceful.score +
          directorMandates.smart_pwp_app.score
        ));
      }

      const totalScore = directorMandates.totalScore;

      // Build clean, non-contradictory highlights & itemized deductions matching (100 - totalScore)
      const finalHighlights = [];
      directorMandates.highlights.forEach(h => {
        if (h && !finalHighlights.includes(h)) finalHighlights.push(h);
      });
      if (mentionsSeniorCareOr28 && !finalHighlights.some(h => /senior\s*care|28/i.test(h))) {
        finalHighlights.push("🏆 Senior Care Plus & 28th Screening: Introduced Senior Care Plus benefits and 28th monthly free blood glucose screening.");
      }
      highlights.forEach(h => {
        if (h && finalHighlights.length < 6 && !finalHighlights.some(x => x.toLowerCase().slice(0, 20) === h.toLowerCase().slice(0, 20))) {
          finalHighlights.push(h);
        }
      });

      const finalMissedItems = [];
      clinicalMissedItems.forEach(m => finalMissedItems.push(m));
      directorMandates.missedItems.forEach(m => {
        if (m && !finalMissedItems.includes(m)) finalMissedItems.push(m);
      });

      highlights = finalHighlights;
      missedItems = finalMissedItems;

      // If user performed well (totalScore >= 85), ensure strengths highlights are populated
      if (totalScore >= 85 && highlights.length === 0) {
        highlights.push("✅ High-standard FY27 consultation across empathy, 360° care, 2 HB + 1 HM pairing, and respectful closing.");
      }

      // Ensure exampleDialogue matches consultation language
      if (isZhSession) {
        const hasChineseChars = exampleDialogue.some(d => /[\u4e00-\u9fa5]/.test(d));
        if (!hasChineseChars || exampleDialogue.length === 0) {
          exampleDialogue = [
            "“哎呀，发高烧/不舒服一定很难受吧！我帮您配一套完整的护理方案（2 House Brand + 1 High Margin），请问家里人最近也有类似症状吗？”",
            "“打包前我先跟您说明每个产品的功效——如果您今天先拿这两样也没关系，以后需要随时欢迎再来！”",
            "“您今天已经配了保健品，柜台PWP有日用洗发水特价加购，而且账单超过RM50（现在没人排队），我帮您下载Public Medicare App领优惠券好吗？”"
          ];
        }
      } else if (exampleDialogue.length === 0) {
        exampleDialogue = [
          "“Aiyo, mesti rasa susah. Saya bagi cara dan ubat yang lengkap (2 HB + 1 HM) ya. Adakah ahli keluarga lain di rumah pun ada simptom yang sama?”",
          "“Sebelum saya bungkus, saya terangkan dulu kegunaan setiap item ya — kalau belum perlukan hari ini, tak apa, kalau perlukan nanti boleh datang semula bila-bila masa!”",
          "“Alang-alang hari ini sudah ambil suplemen, di kaunter ada PWP syampu harian, dan sebab bil atas RM 50 (tiada orang beratur), jom install Public Medicare App untuk tebus baucar!”"
        ];
      }

      const audioMetrics = {
        warmth: cleanBreakdown.warmth,
        fluency: cleanBreakdown.fluency,
        fillers: 0,
        confidence: confRating
      };

      // Compute & validate Pharmacist Assistant (PA) Assessment (8 Schemes / 20 Pts)
      const paAssessment = computePaAssessment(
        transcript,
        userTurns,
        parsed.pa_assessment || parsed.paAssessment,
        cleanBreakdown,
        isEmergency
      );

      const breakdownJsonPayload = {
        breakdown: cleanBreakdown,
        director_mandates: directorMandates,
        written_prescription: rxSnapshot,
        prescription_review: prescriptionReview,
        missed_items: missedItems,
        highlights: highlights,
        example_dialogue: exampleDialogue,
        audio_metrics: audioMetrics,
        clinical_integrity: clinicalAudit,
        pa_assessment: paAssessment
      };

      const richCoachingTip = missedItems.slice(0, 2).join(' | ');

      state.evaluation = {
        totalScore: totalScore,
        speakingConfidence: confRating,
        languageUsed: languages || 'Bahasa Melayu',
        breakdown: cleanBreakdown,
        directorMandates: directorMandates,
        writtenPrescription: rxSnapshot,
        prescriptionReview: prescriptionReview,
        missedItems: missedItems,
        highlights: highlights,
        exampleDialogue: exampleDialogue,
        clinicalIntegrity: clinicalAudit,
        paAssessment: paAssessment,
        coachingTip: richCoachingTip || parsed.coachingTip || "Amalkan 5 Mandat FY27: Empati & keluarga, pelan 360°, formula 2 HB + 1 HM, terangkan sebelum bungkus, dan PWP harian / Public Medicare App (>RM50)."
      };

      // Immediately update local topic completion state & persist full evaluation/Rx locally
      const currentTopic = (state.currentWeek && state.currentWeek.topic) || "DPOS Training";
      const updatedComp = recordTopicCompletion(currentTopic, { rolePlayScore: totalScore });
      clearRxDraftLocal(currentTopic);
      saveLocalSubmission(currentTopic, {
        topic: currentTopic,
        rolePlayScore: totalScore,
        languageUsed: languages || 'Bahasa Melayu',
        speakingConfidenceRating: confRating,
        transcript: transcript,
        coachingTip: richCoachingTip,
        breakdownObj: breakdownJsonPayload,
        timestamp: new Date().toISOString().slice(0, 16).replace('T', ' ')
      });

      // Render evaluation immediately with "Saving..." indicator, then await cloud save so it never silently drops
      state.isEvaluating = false;
      state.lastSaveStatus = state.topicMode === 'weekly' ? 'saving' : null;
      state.lastSaveError = '';
      refreshAcademyHeader();
      renderRolePlay(document.getElementById("dposContentContainer"));

      if (state.topicMode === 'weekly') {
        await saveTeammateScore(updatedComp.quizScore, totalScore, languages, confRating, transcript, richCoachingTip, breakdownJsonPayload);
      }

    } catch (e) {
      console.error("Evaluation error:", e);
      alert("⚠️ Evaluation failed: Could not connect to AI evaluator (" + (e.message || "network error") + "). Please click the Evaluate button again.");
    } finally {
      state.isEvaluating = false;
      refreshAcademyHeader();
      renderRolePlay(document.getElementById("dposContentContainer"));
    }
  }

  function loadSavedRxIntoPad() {
    const topic = getActiveTopicTitleForStorage();
    const saved = readLocalSubmission(topic);
    const savedRx = saved && saved.breakdownObj && (saved.breakdownObj.written_prescription || saved.breakdownObj.writtenPrescription);
    if (!savedRx) return;
    const clonedItems = Array.isArray(savedRx.items) && savedRx.items.length > 0
      ? savedRx.items.map(it => ({
          category: normalizeRxCategory(it.category),
          name: String(it.name || ''),
          dosage: String(it.dosage || ''),
          purpose: String(it.purpose || '')
        }))
      : createEmptyPrescription().items;
    state.writtenPrescription = {
      assessment: String(savedRx.assessment || ''),
      emergencyReferralOnly: !!savedRx.emergencyReferralOnly,
      items: clonedItems,
      counselingNotes: String(savedRx.counselingNotes || '')
    };
    saveRxDraftLocal(topic, state.writtenPrescription);
    renderRolePlay(document.getElementById("dposContentContainer"));
    const padEl = document.getElementById('dposRxPadCard');
    if (padEl && typeof padEl.scrollIntoView === 'function') {
      padEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  async function submitRxOnly() {
    if (state.isSavingRxOnly || state.isEvaluating) return;
    if (!state.writtenPrescription) state.writtenPrescription = createEmptyPrescription();
    const rxStatus = getPrescriptionCompleteness(state.writtenPrescription);
    if (!rxStatus.valid) {
      alert("Please write at least 1 clinical prescription item on the Case Prescription Pad (Rx) — or tick 'Emergency Referral Only' — before saving.");
      return;
    }

    const w = state.currentWeek || state.weeklyTopic || {};
    const topicTitle = w.topic || "DPOS Training";
    const isEmergency = !!(w.isEmergencyRedFlag || (topicTitle && topicTitle.includes('Emergency Red Flag')));

    const rxSnapshot = {
      assessment: String(state.writtenPrescription.assessment || '').trim(),
      emergencyReferralOnly: !!state.writtenPrescription.emergencyReferralOnly,
      items: (state.writtenPrescription.items || [])
        .filter(it => it && String(it.name || '').trim().length > 0)
        .map(it => ({
          category: normalizeRxCategory(it.category),
          name: String(it.name || '').trim(),
          dosage: String(it.dosage || '').trim(),
          purpose: String(it.purpose || '').trim()
        })),
      counselingNotes: String(state.writtenPrescription.counselingNotes || '').trim()
    };
    const formattedRxText = formatPrescriptionForPrompt(rxSnapshot);

    state.isSavingRxOnly = true;
    renderRolePlay(document.getElementById("dposContentContainer"));

    try {
      const existingSub = readLocalSubmission(topicTitle);
      const existingBd = (existingSub && existingSub.breakdownObj && typeof existingSub.breakdownObj === 'object')
        ? Object.assign({}, existingSub.breakdownObj)
        : {};
      const existingTranscript = (existingSub && existingSub.transcript) || '';

      const rxGradePrompt = `You are a strict Malaysian clinical pharmacist grading a teammate's Case Prescription (Rx) for PMG Pharmacy.

CLINICAL TOPIC:
${w.topic || "Clinical Care Consultation"}
${w.summaryMd || ""}
Target House Brand SKUs: ${w.skus || "Relevant PMG House Brand / Jase Healthcare formulations"}
Scenario Mode: ${isEmergency ? "🚨 CRITICAL EMERGENCY RED FLAG" : "Standard Minor Ailment Consultation"}

WRITTEN CASE PRESCRIPTION (Rx) SUBMITTED BY TEAMMATE:
${formattedRxText}

GRADING INSTRUCTIONS:
- Grade EVERY single written item individually ("correct", "adjust", or "wrong") checking:
  1. Clinical appropriateness for the case (is the drug/supplement suitable?).
  2. Category accuracy (House Brand [HB] vs Group C [POISON] such as oral antihistamines/topical steroids/NSAIDs vs [HM/OTC]).
  3. Safe adult/pediatric dosage, frequency, and timing (Paracetamol max 4g/day, NSAIDs after food, topical steroids thin layer short-term, no OTC antibiotics for minor ailments, no OTC dispensing in emergency cases).
  4. FY27 2 HB + 1 Poison/HM clinical completeness.
- Provide concise, constructive 1-sentence feedback per item and an overall Rx score (0–10).

Output strictly in JSON:
{
  "status": "accurate",
  "overall_verdict": "correct",
  "rx_score": 9,
  "item_verdicts": [
    { "name": "Item 1 name", "verdict": "correct", "feedback": "Appropriate choice, category, dosage, and clinical purpose." }
  ],
  "missing_recommendations": [],
  "voice_match": "Standalone Case Prescription submitted and graded against clinical guidelines.",
  "dosage_safety": "Dosages and clinical selections appear safe and appropriate.",
  "strengths": ["Clear clinical pairing with safe dosing instructions"],
  "corrections": []
}`;

      let aiRxParsed = null;
      try {
        const res = await dposGenerate('gemini-3.5-flash-lite', rxGradePrompt, null, { thinkingLevel: 'LOW' });
        const txt = res.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
        aiRxParsed = extractJson(txt);
      } catch (aiErr) {
        console.warn("AI standalone Rx grading unavailable, using deterministic verifier:", aiErr);
      }

      const prescriptionReview = evaluateWrittenPrescriptionDeterministic(
        rxSnapshot,
        existingTranscript,
        [],
        isEmergency,
        aiRxParsed
      );

      const mergedBd = Object.assign({}, existingBd, {
        written_prescription: rxSnapshot,
        prescription_review: prescriptionReview
      });

      const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
      clearRxDraftLocal(topicTitle);
      saveLocalSubmission(topicTitle, {
        topic: topicTitle,
        rolePlayScore: existingSub ? existingSub.rolePlayScore : null,
        languageUsed: (existingSub && existingSub.languageUsed) || '',
        speakingConfidenceRating: (existingSub && existingSub.speakingConfidenceRating) || '',
        transcript: existingTranscript,
        coachingTip: (existingSub && existingSub.coachingTip) || '',
        breakdownObj: mergedBd,
        timestamp: nowStr
      });

      // Persist updated breakdown to Google Sheets (strictly preserving existing quizScore, rolePlayScore, and transcript)
      const saveOk = await saveTeammateScore(null, null, '', '', '', '', mergedBd);
      state.isSavingRxOnly = false;
      renderRolePlay(document.getElementById("dposContentContainer"));
      if (saveOk) {
        alert(`✅ Case Prescription (Rx) Graded (${prescriptionReview.rx_score}/10) & Saved to Cloud Sheet! Scroll up to review each item's verdict.`);
      } else {
        alert(`⚠️ Case Prescription graded (${prescriptionReview.rx_score}/10) and saved locally, but cloud sync had an issue. You can tap Retry or resubmit shortly.`);
      }
    } catch (err) {
      console.error("submitRxOnly error:", err);
      state.isSavingRxOnly = false;
      renderRolePlay(document.getElementById("dposContentContainer"));
      alert("⚠️ Could not grade/save Case Rx: " + (err.message || "network error"));
    }
  }

  function setRolePlayLang(lang) {
    state.rolePlayLang = lang || 'auto';
    try {
      localStorage.setItem('pmg_dpos_lang_pref', state.rolePlayLang);
    } catch (e) {}
    renderRolePlay(document.getElementById("dposContentContainer"));
  }

  function resetRolePlay() {
    state.rolePlayTurns = [];
    state.writtenPrescription = createEmptyPrescription();
    state.evaluation = null;
    state.lastSaveStatus = null;
    state.lastSaveError = '';
    state.isRecording = false;
    state.isEvaluating = false;
    if (state.topicMode === 'weekly' && (state.currentWeek || state.weeklyTopic)) {
      ensureWeeklyArchetype(state.currentWeek || state.weeklyTopic);
    }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    refreshAcademyHeader();
    renderRolePlay(document.getElementById("dposContentContainer"));
  }

  // ─── PERSISTENCE (SHEET & LOCALSTORAGE) ────────────────────────────────────
  async function saveTeammateScore(quizScore, rolePlayScore, lang, conf, transcriptText, coachingTip, breakdown) {
    const topic = (state.currentWeek && state.currentWeek.topic) || "DPOS Training";
    const u = (typeof currentUser !== 'undefined' && currentUser && currentUser.username) || '';
    const name = (typeof currentUser !== 'undefined' && currentUser && currentUser.name) || '';
    const role = (typeof currentUser !== 'undefined' && currentUser && currentUser.role) || 'Staff';

    const cleanQuiz = parseOptionalScore(quizScore);
    const cleanRolePlay = parseOptionalScore(rolePlayScore);
    const mergedComp = recordTopicCompletion(topic, {
      quizScore: cleanQuiz,
      rolePlayScore: cleanRolePlay
    });

    const payload = {
      username: u,
      staffName: name,
      role: role,
      topicTitle: topic,
      quizScore: cleanQuiz,
      rolePlayScore: cleanRolePlay,
      languageUsed: lang,
      speakingConfidenceRating: conf,
      transcript: transcriptText || '',
      coachingTip: coachingTip || '',
      breakdown: breakdown ? (typeof breakdown === 'string' ? breakdown : JSON.stringify(breakdown)) : ''
    };

    state.lastSavePayload = payload;
    state.lastSaveStatus = 'saving';
    state.lastSaveError = '';

    try {
      const res = await dposApi('dposSaveScore', payload);
      if (res && res.success) {
        if (res.saved) {
          recordTopicCompletion(topic, {
            quizScore: res.saved.quizScore,
            rolePlayScore: res.saved.rolePlayScore
          });
          refreshAcademyHeader();
        }
        state.lastSaveStatus = 'saved';
        state.lastSaveError = '';
        return true;
      }
      throw new Error((res && res.message) || 'Backend returned unsuccessful save response');
    } catch (e) {
      console.warn("Failed to persist score to Google Sheet, caching locally:", e);
      state.lastSaveStatus = 'error';
      state.lastSaveError = (e && e.message) ? String(e.message) : 'Network error';
      try {
        const saved = JSON.parse(localStorage.getItem('pmg_dpos_scores') || '{}');
        saved[topic] = {
          quizScore: mergedComp.quizScore,
          rolePlayScore: mergedComp.rolePlayScore,
          status: mergedComp.state === 'both' ? 'Completed' : 'In Progress'
        };
        localStorage.setItem('pmg_dpos_scores', JSON.stringify(saved));
      } catch (err) {}
      return false;
    }
  }

  async function retrySaveScore() {
    if (!state.lastSavePayload) return;
    state.lastSaveStatus = 'saving';
    state.lastSaveError = '';
    renderRolePlay(document.getElementById("dposContentContainer"));
    try {
      const res = await dposApi('dposSaveScore', state.lastSavePayload);
      if (res && res.success) {
        state.lastSaveStatus = 'saved';
        state.lastSaveError = '';
      } else {
        throw new Error((res && res.message) || 'Save retry failed');
      }
    } catch (e) {
      state.lastSaveStatus = 'error';
      state.lastSaveError = (e && e.message) ? String(e.message) : 'Network error';
    }
    renderRolePlay(document.getElementById("dposContentContainer"));
  }

  // ─── GLOBAL HANDLERS & EXPORTS ─────────────────────────────────────────────
  function setTab(tab) {
    if (state.topicMode === 'random' && (tab === 'spotlight' || tab === 'quiz')) {
      tab = 'roleplay';
    }
    if (tab === 'review') {
      const isMgr = (typeof isManagementOrPharmacist === 'function') ? isManagementOrPharmacist(currentUser) : false;
      if (!state.canReview || !isMgr) {
        console.warn("Unauthorized attempt to access Review tab");
        state.currentTab = state.topicMode === 'random' ? 'roleplay' : 'spotlight';
        renderAcademy();
        return;
      }
    }
    state.currentTab = tab;
    renderAcademy();
  }

  function selectOption(idx) {
    if (state.quizAnswered) return;
    state.quizSelectedOption = idx;
    state.quizAnswered = true;
    const qList = getActiveQuizList();
    const cur = (qList && qList[state.quizIndex]) || state.quizQuestions[state.quizIndex];
    const isCorrect = (cur && idx === cur.answer);
    state.quizUserAnswers.push({
      questionIdx: state.quizIndex,
      selectedOption: idx,
      isCorrect: isCorrect
    });
    renderQuiz(document.getElementById("dposContentContainer"));
  }

  function nextQuestion() {
    state.quizIndex++;
    state.quizAnswered = false;
    state.quizSelectedOption = null;
    renderQuiz(document.getElementById("dposContentContainer"));
  }

  function retakeQuiz() {
    state.quizIndex = 0;
    state.quizAnswered = false;
    state.quizSelectedOption = null;
    state.quizUserAnswers = [];
    renderQuiz(document.getElementById("dposContentContainer"));
  }

  function dposReset() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    stopRecording();
    state.currentTab = 'spotlight';
    state.canReview = false;
    state.currentWeek = null;
    state.userScore = null;
    state.topicCompletions = {};
    state.savedSubmissions = {};
    state.lastSaveStatus = null;
    state.lastSaveError = '';
    state.lastSavePayload = null;
    state.isSavingRxOnly = false;
    state.isSavingPicMark = false;
    state.rolePlayTurns = [];
    state.writtenPrescription = createEmptyPrescription();
    state.evaluation = null;
    state.quizIndex = 0;
    state.quizUserAnswers = [];
    state.quizAnswered = false;
    state.quizScore = null;
    state.demoMode = false;
    state.isRecording = false;
    state.isSpeaking = false;
    state.isEvaluating = false;
  }

  // Pre-load browser voices
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = () => {
      state.voices = window.speechSynthesis.getVoices();
    };
  }

  // Export public API
  const DPOS = {
    init: loadDposData,
    setTab: setTab,
    setTopicMode: setTopicMode,
    generateNewRandomCase: generateNewRandomCase,
    setQuizLang: setQuizLang,
    selectOption: selectOption,
    nextQuestion: nextQuestion,
    retakeQuiz: retakeQuiz,
    replaySpeech: replaySpeech,
    replayTurn: replayTurn,
    evaluateRolePlay: evaluateRolePlay,
    submitRxOnly: submitRxOnly,
    loadSavedRxIntoPad: loadSavedRxIntoPad,
    retrySaveScore: retrySaveScore,
    resetRolePlay: resetRolePlay,
    setRolePlayLang: setRolePlayLang,
    updateRxField: updateRxField,
    updateRxItemField: updateRxItemField,
    toggleRxEmergency: toggleRxEmergency,
    addRxItemRow: addRxItemRow,
    removeRxItemRow: removeRxItemRow,
    openReviewTranscript: openReviewTranscript,
    closeReviewTranscript: closeReviewTranscript,
    selectPicMarkVerdict: selectPicMarkVerdict,
    savePicRxReview: savePicRxReview,
    changeReviewTopic: changeReviewTopic,
    forceSyncReview: function() {
      const btn = (typeof event !== 'undefined' && event && event.target) ? event.target : null;
      if (btn) btn.innerText = "⏳ Syncing...";
      renderReview(document.getElementById("dposContentContainer")).finally(() => {
        if (btn) btn.innerText = "🔄 Sync Live Scores";
        const sumEl = document.getElementById("dposTeamSprintSummary");
        if (sumEl && state.reviewRoster) {
          sumEl.innerText = `📝 Quiz Done: ${state.reviewRoster.filter(r => parseOptionalScore(r.quizScore) !== null).length}/${state.reviewRoster.length} • 🎙️ Role-Play Done: ${state.reviewRoster.filter(r => parseOptionalScore(r.rolePlayScore) !== null).length}/${state.reviewRoster.length}`;
        }
      });
    },
    goToReviewTopic: goToReviewTopic,
    dposReset: dposReset,
    // Pure functions for testing
    escapeHtml: escapeHtml,
    renderMarkdown: renderMarkdown,
    parseQuizJson: parseQuizJson,
    extractJson: extractJson,
    splitPersona: splitPersona,
    encodeWav16: encodeWav16,
    normalizeAudioMimeType: normalizeAudioMimeType,
    isDuplicateCustomerReply: isDuplicateCustomerReply,
    buildMultiTurnRolePlayContents: buildMultiTurnRolePlayContents,
    sanitizeCustomerHiddenPrompt: sanitizeCustomerHiddenPrompt,
    detectUnspokenSpoilers: detectUnspokenSpoilers,
    scrubUnspokenSkuSpoilers: scrubUnspokenSkuSpoilers,
    detectSpokenDosageCounseling: detectSpokenDosageCounseling,
    computePaAssessment: computePaAssessment,
    detectPersonaGender: detectPersonaGender,
    getPersonaCustomerLabel: getPersonaCustomerLabel,
    pickVoice: pickVoice,
    computeBadge: computeBadge,
    computeConfidence: computeConfidence,
    auditClinicalIntegrity: auditClinicalIntegrity,
    evaluateDirectorMandatesDeterministic: evaluateDirectorMandatesDeterministic,
    normalizeRxCategory: normalizeRxCategory,
    stripDiacritics: stripDiacritics,
    mergePicRxReviewIntoBreakdown: mergePicRxReviewIntoBreakdown,
    createEmptyPrescription: createEmptyPrescription,
    getPrescriptionCompleteness: getPrescriptionCompleteness,
    formatPrescriptionForPrompt: formatPrescriptionForPrompt,
    evaluateWrittenPrescriptionDeterministic: evaluateWrittenPrescriptionDeterministic,
    renderPrescriptionSummaryHtml: renderPrescriptionSummaryHtml,
    parseOptionalScore: parseOptionalScore,
    computeTopicCompletionStatus: computeTopicCompletionStatus
  };

  global.DPOS = DPOS;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = DPOS;
  }

})(typeof window !== 'undefined' ? window : this);
