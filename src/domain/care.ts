import type { Language, SamvadAnswer } from './types';

/**
 * Someone who may be thinking of self-harm must get help at once: with no
 * credits left, without a network and on the sample build too. The server runs
 * the same check (CARE in engine/patri_engine/samvad.py), and there Claude also
 * looks for other wordings. Keep the two in step; engine/tests/test_samvad.py
 * compares them.
 */
const CARE = new RegExp(
  String.raw`suicid|kill(ing)? my ?self|end(ing)? (my|it) (own )?(life|all)|take my (own )?life|self[- ]?harm|(hurt|harm|cut)(ing|ting)? my ?self|(want|wish|going|ready|better) (to|if i) (die|be dead|were dead|was dead)|\bi (wanna|should) die\b|(don'?t|do not|no longer) want to (live|be alive|exist)|no reason to live|better off dead|(marna|mar jana|marne) (chahta|chahti|ka man)|mar ja(u|oo)n|jeena nahi|jeene ka man nahi|khudkushi|aatmahatya|atmahatya|आत्महत्या|खुदकुशी|ख़ुदकुशी|मरना चाहत|मर जाना चाहत|मर जाऊ|मरने का मन|जीना नहीं चाहत|जीने का मन नहीं|जान दे (दूँ|दूं|दूंगा|दूँगा|दूंगी|दूँगी)|अपनी जान ले|खुद को (नुकसान|चोट)|ख़ुद को (नुकसान|चोट)`,
  'i',
);

const CARE_TEXT = {
  en: "I'm really glad you wrote this. What you are feeling matters more than any chart, and you don't have to carry it alone. Please talk to someone now: Tele-MANAS is free, open day and night, and speaks many Indian languages. Call 14416 or 1800-89-14416. If you are in danger right now, call 112, or go to someone you trust and stay with them.",
  hi: 'अच्छा किया कि आपने यह लिखा। आप जो महसूस कर रहे हैं, वह किसी भी कुंडली से अधिक महत्वपूर्ण है, और आपको यह अकेले नहीं सहना है। कृपया अभी किसी से बात करें: टेली-मानस निःशुल्क है, दिन-रात खुला है और कई भारतीय भाषाओं में बात करता है। 14416 या 1800-89-14416 पर कॉल करें। यदि आप अभी खतरे में हैं, तो 112 पर कॉल करें, या किसी भरोसेमंद व्यक्ति के पास जाएँ और उनके साथ रहें।',
};

export function careReply(question: string, lang: Language): SamvadAnswer | null {
  if (!CARE.test(question)) return null;
  return {
    kind: 'care', headline: '', reading: CARE_TEXT[lang], points: [], window: null, gita: null, ramayana: null,
    step: '', followUps: [], charge: false, source: 'fixed',
  };
}
