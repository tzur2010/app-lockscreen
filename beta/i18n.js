// ============================================================================
// שפת האפליקציה: עברית (ברירת מחדל) או אנגלית
// ----------------------------------------------------------------------------
// כשנבחרה אנגלית, כל טקסט בעברית שמופיע במסך מתורגם אוטומטית לפי המילון
// (כולל טקסטים שנוצרים תוך כדי ריצה, דרך MutationObserver).
// הקובץ נטען לפני app.js.
// ============================================================================
(function () {
  var CONFIG_KEY = 'magic_lockscreen_config_v6';
  var lang = 'he';
  try {
    var raw = localStorage.getItem(CONFIG_KEY);
    var cfg = JSON.parse(raw || '{}');
    if (cfg && cfg.uiLang === 'en') lang = 'en';
    // התקנה ראשונה (עוד אין הגדרות שמורות) בטלפון שהשפה שלו לא עברית -> מתחילים באנגלית
    // (הרבה ישראלים מחזיקים טלפון באנגלית - לכן גם אזור זמן של ישראל = עברית)
    else if (!raw) {
      var langs = [].concat(navigator.languages || [], navigator.language || []);
      var tz = '';
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e2) {}
      var israeli = /^(Asia\/Jerusalem|Asia\/Tel_Aviv)$/.test(tz) || langs.some(function (l) { return /^(he|iw)/i.test(l); });
      if (!israeli && langs.length) lang = 'en';
    }
  } catch (e) {}

  var isEn = lang === 'en';
  window.MagicI18n = { lang: lang, isEn: isEn, t: function (s) { return s; } };
  if (!isEn) return;

  document.documentElement.lang = 'en';
  document.documentElement.dir = 'ltr';

  var D = {
    // הרשמה ורישיון
    'הרשמה לאפליקציה': 'Sign up',
    'הזן שם מלא ומספר טלפון לקבלת אישור גישה': 'Enter your full name and phone number to request access',
    'שלח בקשה': 'Send request',
    'שולח בקשה...': 'Sending request...',
    'הבקשה נשלחה וממתינה לאישור': 'Request sent, waiting for approval',
    'האפליקציה תיפתח אוטומטית מיד עם אישור הבקשה': 'The app will open automatically once your request is approved',
    'הגישה למכשיר זה בוטלה': 'Access for this device has been revoked',
    'לפרטים יש לפנות למנהל': 'Please contact the administrator',
    'בודק הרשאת גישה...': 'Checking access...',
    'נדרש חיבור לאינטרנט': 'Internet connection required',
    'המערכת עדיין לא הוגדרה. פנה למנהל.': 'The system is not set up yet. Contact the administrator.',
    'אין חיבור לאינטרנט. יש להתחבר כדי לאמת את הגישה.': 'No internet connection. Connect to verify access.',
    'אין חיבור לאינטרנט, מנסה שוב...': 'No internet connection, retrying...',
    'אין חיבור לאינטרנט, נסה שוב': 'No internet connection, try again',
    'אנא הזן שם מלא': 'Please enter your full name',
    'אנא הזן את קוד ההזמנה': 'Please enter your invite code',
    'יש להזין קוד אימות': 'Enter your PIN',
    'יש להזין את הסיסמה': 'Enter your password',
    '✨ קסמים מיוחדים': '✨ Special tricks',
    '⚙️ תחליף לי את הסיסמה': '⚙️ Change my passcode',
    'במקום מסך נעילה נפתחות "ההגדרות" של סמסונג. הצופה קובע לך PIN חדש - והקוד מגיע אליך בסתר.': 'Instead of a lock screen, Samsung "Settings" opens. The spectator sets you a new PIN - and the code reaches you secretly.',
    'השם שמופיע בראש ההגדרות (החשבון שלך)': 'Name shown at the top of Settings (your account)',
    '⚠️ "פתיחה בכל קוד" כבויה - כבתה בלחיצה כפולה על השעון. רק הקוד שהגדרת יפתח.': '⚠️ "Unlock with any code" is OFF - it was turned off by a double-tap on the clock. Only your set code will unlock.',
    'הדלק': 'Turn on',
    '"פתיחה בכל קוד" כבויה': '"Unlock with any code" is off',
    'רק הקוד שהגדרת יפתח את הטלפון. אם זה לא בכוונה - הדלק.': 'Only your set code will unlock the phone. If that\'s not on purpose - turn it on.',
    'פתיחה בכל קוד': 'Unlock with any code',
    'מצלמה (זיהוי הצופה)': 'Camera (spectator recognition)',
    'מוכנה': 'Ready',
    'אין גישה למצלמה': 'No camera access',
    'הטפט לא שלך': 'The wallpaper isn\'t yours',
    'נפתח בתוך Safari': 'Opened inside Safari',
    'יופיע הסרגל של Safari. פתח את Lockscreen מהאייקון במסך הבית.': 'The Safari bar will show. Open Lockscreen from the home screen icon.',
    'הצצה בשעון לא זמינה באייפון': 'Clock peek isn\'t available on iPhone',
    'באייפון השעה למעלה היא של המערכת. השתמש בלחיצה ארוכה על המסך להצצה.': 'On iPhone the top clock belongs to the system. Use a long-press on the screen to peek.',
    '8 שניות אחרי הקוד האחרון - כשהטלפון כבר אצלך (לא ביד של הצופה)': '8 seconds after the last code - when the phone is already back with you (not in the spectator\'s hand)',
    '📷 בחר תמונה מהגלריה שלך (הטפט האמיתי שלך)': '📷 Choose a photo from your gallery (your real wallpaper)',
    'שם הספק בפינה למעלה (כמו אצלך במסך הנעילה)': 'Carrier name in the top corner (like on your lock screen)',
    'טקסט במסך הנעילה (פרטי קשר - אם יש לך כזה)': 'Lock screen text (contact info - if you have one)',
    '🤳 הטלפון מזהה את הצופה': '🤳 The phone knows the spectator',
    'הטלפון לא נפתח לפנים שלך - אבל נפתח מיד לצופה. ובמסך הבית: תמונה של הצופה כטפט.': 'It won\'t unlock for your face - but unlocks instantly for the spectator. And on the home screen: their photo as the wallpaper.',
    'כמה פעמים זה "נכשל" לך לפני שמגישים לצופה': 'How many times it "fails" for you before handing it over',
    '🎂 תאריך לידה': '🎂 Birthday',
    'חשיפה': 'Reveal',
    '🎧 קריאה בזמן אמת': '🎧 Live reading',
    'אתה עומד עם הגב, והצופה מקליד קוד. כל ספרה נלחשת לך באוזנייה ברגע שהוא לוחץ - ואתה אומר אותה בקול, אחת אחרי השנייה.': 'Your back is turned while the spectator types a code. Every digit is whispered into your earphone the moment it is pressed - and you say it out loud, one after another.',
    'שפת הלחישה': 'Whisper language',
    'המסך נראה כבוי. הצופה אומר בקול מילה כלשהי - מפורסם, עיר, חיה. מדליקים את הטלפון - ובמסך הנעילה האמיתי, בשורה שלמטה, כתובה המילה.': 'The screen looks off. The spectator says any word out loud - a celebrity, a city, an animal. Turn the phone on - and on the REAL lock screen, in the line at the bottom, the word is written.',
    'איפה המילה מופיעה במסך הנעילה האמיתי': 'Where the word appears on the real lock screen',
    '🖼️ בשורה למטה': '🖼️ Bottom line',
    '📩 כהתראה': '📩 As a notification',
    'מה כתוב ({מילה} = מה שהצופה אמר)': 'What is written ({word} = what the spectator said)',
    'אחרי "שמור וסגור" המסך נהיה שחור ומקשיב. כשבאוזנייה נשמע "נקלט: ..." - לוחצים פעמיים על כפתור הצד, ומסך הנעילה האמיתי נדלק עם המילה. הסבר מלא: כפתור ה-?': 'After "Save & Close" the screen goes black and listens. When you hear "got: ..." in the earphone - press the side button twice, and the REAL lock screen lights up with the word. Full how-to: the ? button.',
    'אין טפט שמור': 'No wallpaper saved',
    'המילה נכתבת על הטפט שלך. לשונית מראה ← "בחר תמונה מהגלריה שלך".': 'The word is written on your wallpaper. Look tab → "Choose a photo from your gallery".',
    'כשנשמע "נקלט" באוזנייה - לוחצים פעמיים על כפתור הצד.': 'When you hear "got" in the earphone - press the side button twice.',
    '3. כשבאוזנייה נשמע "נקלט" - לוחצים פעמיים על כפתור הצד. מסך הנעילה האמיתי נדלק, ובשורה שלמטה כתובה המילה.': '3. When you hear "got" in the earphone - press the side button twice. The REAL lock screen lights up with the word in the bottom line.',
    'המסך נראה כבוי. הצופה אומר בקול מילה כלשהי - מפורסם, עיר, חיה. מדליקים את הטלפון - ובמסך הנעילה האמיתי מחכה התראה "מלפני 3 שעות" עם המילה.': 'The screen looks off. The spectator says any word out loud - a celebrity, a city, an animal. Turn the phone on - and the REAL lock screen shows a notification "from 3 hours ago" with the word.',
    'כותרת ההתראה': 'Notification title',
    'תוכן ההתראה ({מילה} = מה שהצופה אמר)': 'Notification text ({word} = what the spectator said)',
    'ההתראה "נשלחה"': 'The notification was "sent"',
    'לפני חצי שעה': 'half an hour ago',
    'לפני 3 שעות': '3 hours ago',
    'אחרי "שמור וסגור" המסך נהיה שחור ומקשיב. אחרי שהצופה אומר את המילה: לוחצים פעמיים על כפתור הצד - ומסך הנעילה האמיתי נדלק עם ההתראה. הסבר מלא: כפתור ה-?': 'After "Save & Close" the screen goes black and listens. After the spectator says the word: press the side button twice - and the REAL lock screen lights up with the notification. Full how-to: the ? button.',
    'ההתראות כבויות': 'Notifications are off',
    'בלי התראות המילה לא תופיע במסך הנעילה האמיתי.': 'Without notifications the word will not appear on the real lock screen.',
    'ודא שבהגדרות הטלפון מופעל "הצג תוכן התראות במסך הנעילה".': 'Make sure "show notification content on lock screen" is on in the phone settings.',
    '3. לוחצים פעמיים על כפתור הצד - מסך הנעילה האמיתי נדלק, ובו התראה עם המילה.': '3. Press the side button twice - the REAL lock screen lights up with a notification showing the word.',
    '🔮 הטלפון ידע מראש': '🔮 My phone knew',
    'המסך נראה כבוי. הצופה אומר בקול מילה כלשהי - מפורסם, עיר, חיה. נוגעים במסך - והמילה כתובה מתחת לשעון, כאילו הגדרת אותה מזמן.': 'The screen looks off. The spectator says any word out loud - a celebrity, a city, an animal. Tap the screen - and the word is written under the clock, as if you set it long ago.',
    'מה כתוב מתחת לשעון ({מילה} = מה שהצופה אמר)': 'What is written under the clock ({word} = what the spectator said)',
    'שפת הזיהוי': 'Recognition language',
    'אחרי "שמור וסגור" המסך נהיה שחור ומקשיב. עם אוזנייה מחוברת שומעים בסתר "נקלט: ..." לפני שנוגעים. הסבר מלא: כפתור ה-?': 'After "Save & Close" the screen goes black and listens. With an earphone connected you secretly hear "got: ..." before you tap. Full how-to: the ? button.',
    'הטלפון ידע מראש - מוכן': 'My phone knew - ready',
    'אחרי "שמור וסגור" המסך נהיה שחור ומקשיב. נגיעה = מסך הנעילה עם המילה.': 'After "Save & Close" the screen goes black and listens. A tap = the lock screen with the word.',
    'בלי מיקרופון "הטלפון ידע מראש" לא יעבוד.': 'Without the microphone "My phone knew" will not work.',
    '1. "שמור וסגור" - המסך נהיה שחור, כאילו הטלפון כבוי.': '1. "Save & Close" - the screen goes black, as if the phone is off.',
    '2. הצופה אומר בקול מילה כלשהי (מפורסם, עיר, חיה). אתה שותק.': '2. The spectator says any word out loud (a celebrity, a city, an animal). You stay silent.',
    '3. נוגעים במסך - מסך הנעילה נדלק והמילה כתובה מתחת לשעון.': '3. Tap the screen - the lock screen lights up and the word is written under the clock.',
    '💡 אנדרואיד בלבד. עם אוזנייה שומעים בסתר "נקלט: ..." לפני שנוגעים.': '💡 Android only. With an earphone you secretly hear "got: ..." before you tap.',
    '🗣️ חזרה בפקודה קולית': '🗣️ Voice command repeat',
    'אחרי הקוד, אומרים "תחזור על הקוד" (או "תחזרי") - והקוד נלחש לך שוב. הטלפון צריך להישאר על מסך הנעילה.': 'After the code, say "repeat the code" - and it is whispered to you again. The phone must stay on the lock screen.',
    'פקודה קולית מוכנה': 'Voice command ready',
    'אחרי הקוד: "תחזור על הקוד" - והקוד נלחש שוב.': 'After the code: "repeat the code" - and it is whispered again.',
    'אין הרשאת מיקרופון': 'No microphone permission',
    'בלי מיקרופון הפקודה הקולית לא תעבוד.': 'Without the microphone the voice command will not work.',
    'אשר': 'Allow',
    '🔁 חזרה על כל הקוד בסוף': '🔁 Repeat the whole code at the end',
    'כשהצופה מסיים להקליד, שומעים שוב את כל הקוד ברצף - גם אם פספסת ספרה.': 'When the spectator finishes typing, you hear the whole code again in one go - even if you missed a digit.',
    '🔊 בדיקת אוזנייה': '🔊 Earphone test',
    'צריך אוזניית בלוטות\' אחת באוזן. באנדרואיד הטלפון שותק לגמרי אם אין אוזנייה מחוברת. עובד עם קוד PIN. הסבר מלא ומה אומרים לצופה: כפתור ה-?': 'You need one Bluetooth earphone in your ear. On Android the phone stays completely silent if no earphone is connected. Works with a PIN. Full how-to and what to say: the ? button.',
    'קריאה בזמן אמת עובדת רק עם קוד PIN': 'Live reading works only with a PIN',
    'בחר "קוד PIN" בחלון סוג הנעילה.': 'Choose "PIN" in the lock type window.',
    'אוזנייה מחוברת': 'Earphone connected',
    'קריאה בזמן אמת מוכנה. כדאי ללחוץ "בדיקת אוזנייה" פעם אחת.': 'Live reading is ready. Tap "Earphone test" once to be sure.',
    'אין אוזנייה מחוברת': 'No earphone connected',
    'בלי אוזנייה הטלפון שותק ולא תשמע את הספרות. חבר אוזניית בלוטות\'.': 'Without an earphone the phone stays silent and you will not hear the digits. Connect a Bluetooth earphone.',
    'האוזנייה נבדקה': 'Earphone tested',
    'בדוק את האוזנייה': 'Test the earphone',
    'באייפון הטלפון לא בודק לבד: אם האוזנייה תתנתק, הספרות יישמעו בקול.': 'On iPhone the phone cannot check by itself: if the earphone disconnects, the digits will be heard out loud.',
    'בדוק': 'Test',
    '1. אוזניית בלוטות\' אחת באוזן, מחוברת לטלפון. בהגדרות: "🔊 בדיקת אוזנייה".': '1. One Bluetooth earphone in your ear, connected to the phone. In settings: "🔊 Earphone test".',
    '2. נותנים לצופה את הטלפון ומסתובבים עם הגב: "תקליד קוד, ספרה אחרי ספרה".': '2. Hand the spectator the phone and turn your back: "Type a code, one digit at a time".',
    '3. כל ספרה נלחשת לך באוזנייה ברגע שהיא נלחצת - אומרים אותה בקול, לאט.': '3. Every digit is whispered into your earphone the moment it is pressed - say it out loud, slowly.',
    '💡 באנדרואיד: בלי אוזנייה הטלפון שותק לגמרי. באייפון: בודקים אוזנייה לפני כל הופעה.': '💡 On Android: without an earphone the phone stays completely silent. On iPhone: test the earphone before every show.',
    'מי שמכיר את הטלפון שלך ישים לב. בחר את התמונה שלך: לשונית מראה ← "בחר תמונה מהגלריה שלך".': 'Anyone who knows your phone will notice. Pick your own photo: Look tab → "Choose a photo from your gallery".',
    'פתיחה': 'Unlock',
    'באנדרואיד: הטלפון יוצא באמת למסך הבית האמיתי שלך.': 'On Android: the phone really exits to your real home screen.',
    'באייפון: אפל לא מאפשרת לאף אפליקציה לצאת לבד למסך הבית, לכן מוצג צילום של מסך הבית שלך - עם השעה והסוללה האמיתיות למעלה.': 'On iPhone: Apple doesn\'t let any app exit to the home screen by itself, so a screenshot of your home screen is shown - with the real time and battery on top.',
    'פעם אחת: במסך הבית לוחצים צד + עוצמה למעלה, ואז לשונית פתיחה ← "בחר צילום של מסך הבית שלך".': 'Once: on your home screen press side + volume up, then Unlock tab → "Pick a screenshot of your home screen".',
    '1. אומרים לצופה: "תחשוב על מישהו שאתה אוהב, ותקליד כקוד את תאריך הלידה שלו: יום, חודש ושנה - 6 ספרות. אל תגיד לי של מי." (15 במרץ 1992 = 150392)': '1. Tell the spectator: "Think of someone you love and type their birthday as the code: day, month and year - 6 digits. Don\'t tell me who." (March 15, 1992 = 150392)',
    '2. לחיצה ארוכה במסך: מתחת לקוד מופיעים מזל, גיל ויום בשבוע.': '2. Long-press the screen: under the code you see star sign, age and weekday.',
    '3. אם כתוב "❌ לא תאריך" - הצופה לא הקליד תאריך: עוברים לחשיפה רגילה של הקוד.': '3. If it says "❌ Not a date" - they didn\'t type a date: reveal the code normally.',
    '4. סדר החשיפה: קודם מי זה לפי הגיל ("מישהו צעיר... הילד שלך?"), אחר כך המזל, ובסוף היום שבו נולד.': '4. Reveal order: first who it is by age ("someone young... your child?"), then the star sign, and last the weekday they were born.',
    '💡 לעולם לא חושפים את התאריך עצמו - ככה זה קריאת מחשבות ולא "ראית את הקוד".': '💡 Never reveal the date itself - that way it\'s mind reading, not "you saw the code".',
    '🏠 אחרי הפתיחה': '🏠 After unlocking',
    'הטלפון נפתח למסך הבית האמיתי': 'The phone opens to the real home screen',
    'באנדרואיד הטלפון יוצא באמת למסך הבית שלך.': 'On Android the phone really exits to your real home screen.',
    '📷 בחר צילום של מסך הבית שלך': '📷 Pick a screenshot of your home screen',
    'איפוס מסך בית': 'Reset home screen',
    'אין צילום של מסך הבית שלך': 'No screenshot of your home screen',
    'מסך הבית שלך מוכן': 'Your home screen is ready',
    'אחרי הפתיחה יופיע מסך הבית שלך, עם השעה והסוללה האמיתיות.': 'After unlocking your home screen appears, with the real time and battery.',
    'באייפון, אחרי הפתיחה הצופה רואה צילום של מסך הבית שלך. בלי צילום הוא יראה מסך ריק. במסך הבית: צד + עוצמה למעלה, ואז לשונית פתיחה ← "בחר צילום של מסך הבית שלך".': 'On iPhone, after unlocking the spectator sees a screenshot of your home screen. Without it they see an empty screen. On your home screen press side + volume up, then Unlock tab → "Pick a screenshot of your home screen".',
    '🏠 אחרי הפתיחה: מסך הבית': '🏠 After unlocking: the home screen',
    '🎂 תאריך לידה': '🎂 Birthday',
    '🏠 מסך בית': '🏠 Home screen',
    '📝 פתקים': '📝 Notes',
    '🖼️ גלריה': '🖼️ Gallery',
    '🔍 חיפוש': '🔍 Search',
    'מה הצופה רואה כשהטלפון נפתח': 'What the spectator sees when it unlocks',
    'מדריך': 'Guide',
    'סיור בהגדרות': 'Settings tour',
    'מה חדש': 'What\'s new',
    '🔓 הבסיס': '🔓 The basics',
    '💾 רוטינות שמורות': '💾 Saved routines',
    '📲 מה נפתח אחרי הפתיחה': '📲 What opens after unlocking',
    '💥 חשיפה בהפתעה': '💥 Surprise reveals',
    '📋 מה הצופה הקליד': '📋 What the spectator typed',
    '👆 הצצה בטלפון עצמו': '👆 Peek on the phone itself',
    '📡 הצצה מרחוק': '📡 Remote peek',
    '🎯 תרגול': '🎯 Practice',
    '📱 דגם הטלפון': '📱 Phone model',
    '🖼️ טפט': '🖼️ Wallpaper',
    '🔒 מסך הנעילה': '🔒 Lock screen',
    '🔢 קוד ונעילה': '🔢 Code & lock',
    '❓ עזרה': '❓ Help',
    '🔐 קוד אישי, טביעת אצבע וזיהוי פנים': '🔐 Personal code, fingerprint & face ID',
    'הצופה מקליד כקוד תאריך לידה של מישהו שהוא אוהב, בלי לומר של מי. אתה מקבל בסתר: מזל, גיל, באיזה יום בשבוע נולד ועוד.': 'The spectator types a loved one\'s birthday as the code, without saying whose. You secretly get: star sign, age, the weekday they were born and more.',
    'איך הצופה מקליד את התאריך': 'How the spectator types the date',
    '8 ספרות': '8 digits',
    'סדר התאריך': 'Date order',
    'יום ואז חודש': 'Day then month',
    'חודש ואז יום': 'Month then day',
    'איפה רואים: לחיצה ארוכה על המסך (מתחת לקוד), לשונית "הצצה" (פירוט מלא) ושעון חכם. אם הצופה הקליד משהו שאינו תאריך - יופיע "❌ לא תאריך", ואז חושפים את הקוד כרגיל. הסבר מלא ומה אומרים לצופה: כפתור ה-?': 'Where you see it: long-press the screen (under the code), the Peek tab (full details) and smartwatch. If the spectator typed something that isn\'t a date you\'ll see "❌ Not a date" - then reveal the code normally. Full how-to and what to say: the ? button.',
    'Face ID: הפנים לא זוהו': 'Face ID: Face not recognized',
    'הפנים לא זוהו. נסה שוב': 'Face not recognized. Try again',
    'הזן את קוד מסך הנעילה': 'Enter lock screen password',
    'יש לצייר את קו ביטול הנעילה': 'Draw your unlock pattern',
    'צייר את הדפוס': 'Draw pattern',
    'אנדרואיד': 'Android',
    'קוד ההזמנה לא נכון - בדוק אותו ונסה שוב': 'This invite code is not valid - check it and try again',
    'אנא הזן מספר טלפון תקין': 'Please enter a valid phone number',
    'שליחת הבקשה נכשלה, נסה שוב': 'Sending failed, try again',
    'שם מלא': 'Full name',
    'מספר טלפון': 'Phone number',

    // מדריך
    '📖 מדריך מהיר': '📖 Quick Guide',
    '🚀 התחלה מהירה': '🚀 Quick start',
    '1. בוחרים את הטלפון שלך: Samsung, Pixel, Xiaomi או iPhone, ואת הדגם.': '1. Choose your phone: Samsung, Pixel, Xiaomi or iPhone, and the model.',
    '2. מגדירים בהגדרות מה שרוצים.': '2. Set up whatever you want in the settings.',
    '3. לוחצים': '3. Tap',
    '"שמור וסגור"': '"Save & Close"',
    'ובוחרים סוג נעילה: קוד 4 או 6 ספרות, סיסמה, דפוס או החלקה.': 'and pick a lock type: 4 or 6-digit PIN, password, pattern or swipe.',
    '4. מסך הנעילה מוכן. נותנים את הטלפון לצופה.': '4. The lock screen is ready. Hand the phone to the spectator.',
    '🔐 איך חוזרים להגדרות (בסתר)': '🔐 How to get back to settings (secretly)',
    'כל אחת מהדרכים פותחת את התפריט הסודי:': 'Any of these opens the secret menu:',
    '• לחיצה ארוכה של': '• Long-press for',
    '3 שניות על השעון': '3 seconds on the clock',
    '2.5 שניות בפינה הימנית העליונה': '2.5 seconds in the top-right corner',
    '3 הקשות': '3 taps',
    'על סמל המנעול': 'on the lock icon',
    'בפינה השמאלית העליונה': 'in the top-left corner',
    '🎯 פתיחה בכל קוד ובחירת ניסיון': '🎯 Any-code unlock & choosing the attempt',
    'כש': 'When',
    '"פתיחה בכל קוד"': '"Unlock with any code"',
    'דולק, כל קוד שהצופה מקליד פותח את הטלפון. ב': 'is on, any code the spectator types unlocks the phone. In',
    '"באיזה ניסיון הטלפון ייפתח"': '"Which attempt unlocks the phone"',
    'בוחרים 1–5: למשל 2 = בפעם הראשונה "קוד שגוי", ובשנייה נפתח.': 'choose 1–5: e.g. 2 = the first try shows "wrong code" and the second one unlocks.',
    'לחיצה כפולה על השעון': 'Double-tap the clock',
    'מדליקה/מכבה את "פתיחה בכל קוד" בסתר (מרגישים רטט קצר).': 'to secretly turn "Unlock with any code" on/off (you feel a short buzz).',
    '👁️ איך רואים מה הצופה הקליד': '👁️ How to see what the spectator typed',
    'לחיצה ארוכה בשטח ריק': 'Long-press an empty area',
    'במסך: מופיעה תיבה עם הקוד. בדפוס, הנקודות ממוספרות לפי הסדר (1 בירוק = התחלה).': 'of the screen: a box shows the code. For patterns the dots are numbered in order (green 1 = start).',
    'הקשה אחת על השעון': 'One tap on the clock',
    ': השעון מציג לשלוש שניות את הקוד כאילו הוא השעה.': ': the clock shows the code for 3 seconds as if it were the time.',
    'רטט בכיס': 'Pocket vibration',
    ': הטלפון רוטט את הספרות. מספר הרטטים = הספרה, רטט ארוך = 0.': ': the phone buzzes the digits. Number of buzzes = the digit, a long buzz = 0.',
    'שעון חכם': 'Smartwatch',
    ': מדליקים "שלח את הקוד לשעון", והקוד מופיע על השעון שביד.': ': turn on "Send the code to the watch" and the code appears on your wrist.',
    '💬 חשיפה בהתראה': '💬 Notification reveal',
    'כמה שניות אחרי שהטלפון נפתח, מגיעה הודעה שבתוכה הקוד שהצופה בחר. בהגדרות בוחרים את שם השולח, את התמונה, את הטקסט (': 'A few seconds after the phone unlocks, a message arrives containing the code the spectator chose. In settings you pick the sender name, photo, text (',
    '{קוד}': '{code}',
    'מוחלף בקוד) ואחרי כמה שניות ההודעה מגיעה.': 'is replaced with the code) and how many seconds until it arrives.',
    '📝 חשיפה בפתקים': '📝 Notes reveal',
    'בלשונית': 'In the',
    'למעלה בהגדרות (תמיד שם) לוחצים': 'At the top of settings (always there) tap',
    'מראה': 'Look',
    'מדליקים "חשיפה בפתקים". אחרי שהטלפון נפתח מופיע פתק שבו כבר כתוב הקוד שהצופה בחר, עם שעה מוקדמת ("לפני שעה" / "אתמול"), כאילו חזית אותו מראש. במקום שבו המספר צריך להופיע כותבים': 'tab, turn on "Notes reveal". After unlocking, a note opens that already contains the spectator\'s code, with an earlier time ("1 hour ago" / "yesterday"), as if you predicted it. Where the number should appear, write',
    '🔄 בין צופה לצופה': '🔄 Between spectators',
    'טריק': 'Trick',
    'לוחצים': 'Tap',
    '"מוכן לצופה הבא"': '"Ready for next spectator"',
    ': הקוד האחרון נמחק, הניסיונות מתאפסים והטלפון חוזר למסך הנעילה. כל הקודים נשמרים ב': ': the last code is cleared, attempts reset and the phone goes back to the lock screen. All codes are kept in the',
    'היסטוריית הקודים': 'code history',
    'בלשונית הצצה.': 'in the Peek tab.',
    'בלי להיכנס להגדרות:': 'Without opening settings:',
    '2 הקשות בפינה הימנית העליונה': '2 taps in the top-right corner',
    'של מסך הבית נועלות מחדש.': 'of the home screen lock it again.',
    '🚪 יציאת חירום': '🚪 Emergency exit',
    '3 הקשות מהירות': '3 quick taps',
    'על סמל הסוללה/Wi-Fi פותחות את הטלפון מיד.': 'on the battery/Wi-Fi icon unlock the phone immediately.',
    '• לחיצה על': '• Pressing the',
    'חיישן טביעת האצבע': 'fingerprint sensor',
    'בתחתית, עם האצבע שרשמת בהגדרות. אצבע אחרת תקבל "טביעת אצבע לא תואמת".': 'at the bottom with the finger you enrolled. Any other finger gets "Fingerprint not recognized".',
    '⭐ רוטינות וגיבוי': '⭐ Routines & backup',
    'רוטינות': 'Routines',
    ': מגדירים טריק, נותנים לו שם ולוחצים "שמור". אחר כך עוברים בין טריקים בלחיצה על "טען".': ': set up a trick, give it a name and tap "Save". Then switch between tricks with "Load".',
    'גיבוי': 'Backup',
    ': ההגדרות נשמרות בענן אוטומטית. בטלפון חדש מכניסים את קוד הגיבוי ומקבלים הכל בחזרה. שמור את הקוד!': ': settings are saved to the cloud automatically. On a new phone, enter the backup code and get everything back. Keep the code!',
    '⚡ הפעלה מהירה': '⚡ Quick launch',
    'בהגדרות:': 'In settings:',
    '"הוסף ווידג\'ט שקוף למסך הבית"': '"Add invisible widget to home screen"',
    '. לחיצה על המקום השקוף במסך הבית פותחת את מסך הנעילה המזויף, בלי לחפש את האפליקציה.': '. Tapping the invisible spot on the home screen opens the fake lock screen without searching for the app.',
    'הבנתי': 'Got it',
    'מדריך': 'Guide',

    // חלונות
    'הודעות': 'Messages',
    'עכשיו': 'now',
    'איזו נעילה להציג?': 'Which lock to show?',
    'קוד PIN': 'PIN code',
    '4 ספרות': '4 digits',
    '6 ספרות': '6 digits',
    '✨ בדיוק כמו הטלפון שלי': '✨ Exactly like my phone',
    '✨ התאם לטלפון שלי': '✨ Match my phone',
    'חזרה למראה הרגיל': 'Back to the standard look',
    'לא יצא מדויק? שלח דוח מראה': 'Not accurate? Send a look report',
    'הדוח לא נוצר. נסה שוב.': 'The report was not created. Try again.',
    'מזהה את הטלפון ולוקח ממנו את הגופן והכיתובים. לפני שמתחילים: צלם מטלפון אחר את המסך שבו אתה מקליד קוד, כדי להשוות ולתקן מה ששונה.': 'Detects your phone and takes its font and wording. Before you start: use another phone to photograph your PIN screen, so you can compare and fix what is different.',
    'לחץ על מה ששונה מהטלפון שלך': 'Tap what differs from your phone',
    'מה כתוב שם בטלפון שלך?': 'What does it say on your phone?',
    'כיוון ידני': 'Manual tuning',
    '📡 סרוק את מסך הנעילה שלי': '📡 Scan my lock screen',
    'הסר את אפליקציית הסריקה': 'Remove the scan app',
    'ככה זה ייראה. משהו שונה? לחץ עליו': 'This is how it will look. Something off? Tap it',
    '✓ נסרק': '✓ Scanned',
    'סורקים פעם אחת את מסך הקוד האמיתי, והאפליקציה מסתדרת לפיו לבד: אותם מקומות, אותם גדלים ואותן מילים.': 'Scan your real PIN screen once and the app arranges itself to match: same positions, sizes and wording.',
    'מוריד את אפליקציית הסריקה. כשההורדה מסתיימת: פתח את הקובץ, התקן, ולחץ "פתיחה". היא תדריך אותך משם.': 'Downloading the scan app. When it finishes: open the file, install it and tap Open. It will guide you from there.',
    'הסריקה לא הצליחה לזהות את המקשים. שלח דוח מראה, או כוון ידנית.': 'The scan could not recognise the keys. Send a look report, or tune manually.',
    'הכותרת': 'Title', 'השורה השנייה': 'Second line', 'הנקודות': 'Dots', 'המקשים': 'Keys', 'הספרות': 'Digits', 'הרקע': 'Background',
    'גודל': 'Size', 'גובה במסך': 'Position', 'רווח': 'Spacing', 'רווח לרוחב': 'Horizontal gap', 'רווח לגובה': 'Vertical gap',
    'בהירות העיגול': 'Circle brightness', 'עובי': 'Weight', 'טשטוש': 'Blur', 'כהות': 'Darkness',
    'להסתיר': 'Hide', 'להציג': 'Show', 'בלי מסגרת': 'No outline', 'בלי אותיות מתחת לספרות': 'No letters under digits',
    'סיום ✓': 'Done ✓',
    'כל אורך (4-16), עם לחיצה על אישור': 'Any length (4-16), press OK',
    '👀 הצצה אחרי הפתיחה': '👀 Peek after unlocking',
    'הקוד מחכה במגירת ההתראות בתוך "הגיבוי הושלם · מזהה: 4827". בלי צליל, ונמחק לבד אחרי 10 דקות. שים לב: מי שפותח את המגירה יכול לראות את ההתראה. (אנדרואיד)': 'The code waits in the notification shade inside "Backup complete · ID: 4827". Silent, and removed after 10 minutes. Note: anyone who opens the shade can see it. (Android)',
    'סיסמה': 'Password',
    'אותיות ומספרים': 'Letters & numbers',
    'דפוס': 'Pattern',
    'ציור 3×3': '3×3 drawing',
    'החלקה': 'Swipe',
    'בלי קוד': 'No code',
    'חזרה להגדרות': 'Back to settings',
    'יש עדכון חדש': 'New update available',
    'עדכן עכשיו': 'Update now',
    'אחר כך': 'Later',
    'הודעה מהמפתח': 'Message from the developer',
    'תודה, הבנתי': 'Thanks, got it',
    'רוצה לענות? כתוב משוב': 'Want to reply? Write feedback',
    'ממשק One UI מדויק 1:1': 'Exact 1:1 One UI',
    'בחר מכשיר': 'Choose a device',
    'ממשק iOS עם Face ID': 'iOS with Face ID',
    '→ החלף מכשיר': '← Change device',

    // לשוניות הגדרות
    'הצצה': 'Peek',
    'אבטחה': 'Security',
    'עוד': 'More',
    '🔄 מוכן לצופה הבא': '🔄 Ready for next spectator',
    'רוטינות שמורות': 'Saved routines',
    'שומרים את כל ההגדרות הנוכחיות בשם, ועוברים בין טריקים בלחיצה אחת.': 'Save all current settings under a name and switch between tricks with one tap.',
    'שמור': 'Save',
    'טען': 'Load',
    'מחק': 'Delete',
    'בטוח?': 'Sure?',
    'עוד אין רוטינות שמורות': 'No saved routines yet',
    'מצבי מנטליזם וקסמים': 'Mentalism & magic modes',
    'פתיחה בכל קוד': 'Unlock with any code',
    'כל קוד של 4/6 ספרות או דפוס שיוקשו יפתחו את המכשיר מיד ויישמרו בזיכרון': 'Any 4/6-digit code or pattern entered unlocks the device and is saved',
    'באיזה ניסיון הטלפון ייפתח': 'Which attempt unlocks the phone',
    'הטלפון נפתח כבר בניסיון הראשון.': 'The phone unlocks on the first attempt.',
    'כמה שניות אחרי שהטלפון נפתח, מגיעה הודעה שבתוכה הקוד שהצופה בחר.': 'A few seconds after the phone unlocks, a message arrives containing the code the spectator chose.',
    'שם השולח': 'Sender name',
    'תמונת השולח (מה שמופיע בהודעה במקום הלוגו)': 'Sender photo (shown in the message instead of the logo)',
    'בחר תמונה מהגלריה': 'Choose from gallery',
    'הסר': 'Remove',
    'בלי תמונה: עיגול צבעוני עם האות הראשונה של השם, כמו איש קשר בלי תמונה.': 'No photo: a colored circle with the first letter of the name, like a contact without a photo.',
    'תוכן ההודעה ({קוד} יוחלף בקוד שהוקלד)': 'Message text ({code} is replaced with the typed code)',
    'אחרי כמה שניות ההודעה מגיעה': 'Seconds until the message arrives',
    'נסה עכשיו (עם הקוד 1234)': 'Try now (with code 1234)',
    'התאמה חזותית של מסך הנעילה': 'Lock screen appearance',
    'בחירת טפט': 'Wallpaper',
    'טפט מובנה של הדגם או העלאת תמונה מהגלריה': 'Built-in model wallpaper or a photo from your gallery',
    'החלף טפט': 'Change wallpaper',
    'גלריה': 'Gallery',
    'איפוס': 'Reset',
    'טפט אישי': 'Custom',
    'בחירת מצב נעילה': 'Lock mode',
    'אורך קוד PIN (פתיחה אוטומטית ללא צורך ב-OK)': 'PIN length (auto-unlock, no OK needed)',
    'דפוס בלתי נראה (ללא קו מצויר)': 'Invisible pattern (no line drawn)',
    'דגם מכשיר': 'Device model',
    'לאחר הפתיחה': 'After unlocking',
    'יעד מיד לאחר שחרור הנעילה': 'Destination after unlocking',
    'מסך בית סמסונג': 'Home screen',
    'דף פתקים מדומה (Notes)': 'Fake Notes page',
    '📝 חשיפה בפתקים (תחזית)': '📝 Notes reveal (prediction)',
    'אחרי הפתיחה נפתח פתק שבו כבר כתוב הקוד שהצופה בחר, עם שעה מוקדמת, כאילו חזית אותו מראש.': 'After unlocking, a note opens that already contains the spectator\'s code with an earlier time, as if you predicted it.',
    'תוכן הפתק ({קוד} יוחלף בקוד שהוקלד)': 'Note text ({code} is replaced with the typed code)',
    'הפתק "נכתב"': 'The note was "written"',
    'לפני רבע שעה': '15 min ago',
    'לפני שעה': '1 hour ago',
    'לפני 3 שעות': '3 hours ago',
    'אתמול': 'Yesterday',
    'צילום מסך בית אישי': 'Custom home screenshot',
    'איפוס מסך בית': 'Reset home screen',
    'קוד אישי, טביעת אצבע וזיהוי פנים': 'Personal code, fingerprint & face ID',
    'פתיחה בטביעת אצבע': 'Fingerprint unlock',
    'החיישן בתחתית פותח את המכשיר רק עם האצבע שנרשמה (מיקום, משך לחיצה וגודל מגע). אצבע אחרת = "טביעת אצבע לא תואמת".': 'The sensor at the bottom unlocks only with the enrolled finger (position, press time and contact size). Another finger = "Fingerprint not recognized".',
    'קוד ספציפי (כשכפיית פתיחה כבויה):': 'Specific code (when any-code unlock is off):',
    'נשמר ✓': 'Saved ✓',
    'רישום דפוס (Pattern) אישי': 'Personal pattern',
    'דפוס שמור ✓': 'Pattern saved ✓',
    'חבר לפחות 4 נקודות כדי לשמור דפוס אישי!': 'Connect at least 4 dots to save a pattern!',
    'כיול טביעת אצבע מדויקת': 'Fingerprint calibration',
    'כייל חיישן': 'Calibrate',
    'הנח את האצבע שתפתח את הטלפון, באותה נקודה ובאותו משך, 4 פעמים': 'Place the finger that will unlock the phone, same spot and same duration, 4 times',
    'הנח את אותה אצבע באותה נקודה ובאותו משך לחיצה כמו בלחיצה הראשונה': 'Use the same finger, same spot and same press time as the first press',
    'לחיצה ארוכה מדי! החזק כחצי שנייה ושחרר': 'Too long! Hold for about half a second and release',
    'לחיצה קצרה מדי! החזק את האצבע כחצי שנייה ושחרר': 'Too short! Hold your finger for about half a second and release',
    'נראה כמו אצבע אחרת. השתמש באותה אצבע בכל הלחיצות.': 'Looks like a different finger. Use the same finger every time.',
    'רישום זיהוי פנים (Face ID)': 'Face ID enrollment',
    'טרם נרשמו פנים — לחץ "סרוק פנים כעת" לרישום הפנים שלך': 'No face enrolled — tap "Scan face" to register your face',
    'סרוק פנים': 'Scan face',
    'מקם את הפנים במסגרת לסריקה...': 'Place your face in the frame...',
    'טוען את מנוע זיהוי הפנים...': 'Loading the face engine...',
    'מפעיל מצלמת סלפי... הבט ישירות למצלמה': 'Starting the selfie camera... look straight at it',
    'הבט למצלמה והזז מעט את הראש מצד לצד...': 'Look at the camera and move your head slightly side to side...',
    'הפנים שלך נשמרו! רק הפנים שלך יפתחו ✓': 'Your face is saved! Only your face will unlock ✓',
    'הפנים שלך שמורות (זיהוי פנים חכם). רק הן יפתחו ✓': 'Your face is saved (smart recognition). Only it will unlock ✓',
    'הסריקה לא הייתה יציבה. נסה שוב, רק אדם אחד מול המצלמה.': 'The scan was unstable. Try again with only one person in front of the camera.',
    'לא זוהו פנים ברורות. נסה שוב באור טוב, עם הפנים במרכז העיגול.': 'No clear face detected. Try again in good light with your face in the circle.',
    'לא הצלחנו לטעון את מנוע זיהוי הפנים. נסה שוב.': 'Could not load the face engine. Try again.',
    'לא ניתן לגשת למצלמה — אשר הרשאת מצלמה בדפדפן לסריקת פנים': 'Cannot access the camera — allow camera permission to scan your face',
    'זיהוי הפנים שודרג — לחץ "סרוק פנים כעת" כדי לרשום את הפנים מחדש': 'Face recognition was upgraded — tap "Scan face" to enroll again',
    'הצצה ותצוגה': 'Peek & display',
    'קוד אחרון שנקלט:': 'Last captured code:',
    'היסטוריית קודים': 'Code history',
    'נקה': 'Clear',
    'עוד לא הוקלדו קודים': 'No codes typed yet',
    '⌚ שלח את הקוד לשעון החכם': '⌚ Send the code to your smartwatch',
    'כל קוד או דפוס שהצופה מקליד מופיע מיד על השעון שמחובר לטלפון, בלי לגעת בטלפון. בטלפון עצמו לא רואים ולא שומעים כלום.': 'Every code or pattern the spectator enters appears instantly on the watch connected to the phone. Nothing shows or sounds on the phone itself.',
    'זמין רק באפליקציית האנדרואיד (עם שעון חכם שמחובר לטלפון).': 'Available only in the Android app (with a smartwatch connected to the phone).',
    'שלח בדיקה לשעון': 'Send a test to the watch',
    'בשעון Galaxy: באפליקציית Galaxy Wearable ← התראות ← יש להדליק "הצג התראות בשעון גם כשהטלפון בשימוש", ולוודא שההתראות של Lockscreen מופעלות.': 'On a Galaxy Watch: in the Galaxy Wearable app → Notifications → turn on "Show phone notifications on watch while using phone", and make sure Lockscreen notifications are allowed.',
    'בדיקה - אם זה מופיע בשעון, הכל עובד': 'Test - if you see this on the watch, it works',
    'ההתראות חסומות. אשר את הרשאת ההתראות שקפצה ונסה שוב.': 'Notifications are blocked. Allow the notification permission and try again.',
    'נשלח ✓ בדוק את השעון. אם לא הופיע: באפליקציית Galaxy Wearable ← התראות ← הדלק "הצג התראות בשעון גם כשהטלפון בשימוש".': 'Sent ✓ Check the watch. If nothing appeared: Galaxy Wearable → Notifications → turn on "Show phone notifications on watch while using phone".',
    '📲 שלח את הקוד לטלפון שני': '📲 Send the code to a second phone',
    'כל קוד שהצופה מקליד מופיע מיד בגדול בטלפון אחר: של עוזר בקהל, או טלפון שני בכיס שלך. הטלפון השני רק פותח קישור - לא צריך להתקין כלום.': 'Every code the spectator types appears instantly, big, on another phone: a helper in the audience or a second phone in your pocket. The second phone just opens a link - nothing to install.',
    'שלח קישור בוואטסאפ': 'Send link on WhatsApp',
    'העתק קישור': 'Copy link',
    'שלח בדיקה': 'Send test',
    'קישור חדש': 'New link',
    'פתח את הקישור בטלפון השני והשאר את המסך דולק. הקישור סודי - מי שיש לו אותו רואה את הקודים.': 'Open the link on the second phone and keep the screen on. The link is secret - anyone who has it sees the codes.',
    'הקישור הועתק ✓': 'Link copied ✓',
    'לא הצלחתי להעתיק - סמן את הקישור והעתק ידנית': 'Could not copy - select the link and copy it manually',
    'שולח...': 'Sending...',
    'נשלח ✓ בטלפון השני אמור להופיע 1234': 'Sent ✓ The second phone should show 1234',
    'השליחה נכשלה - בדוק חיבור לאינטרנט': 'Sending failed - check your internet connection',
    'נוצר קישור חדש - שלח אותו שוב לטלפון השני': 'New link created - send it to the second phone again',
    'ליצור קישור חדש? הקישור הישן יפסיק לקבל קודים.': 'Create a new link? The old link will stop receiving codes.',
    'צליל מקשים מקורי של סמסונג': 'Original keypad sound',
    'רטט סודי של הקוד בכיס (Haptic Peek)': 'Secret pocket vibration of the code (Haptic Peek)',
    'הצגה בשעון העליון בלחיצה (Clock Peek)': 'Show in the top clock on tap (Clock Peek)',
    'הצצה בלחיצה ממושכת בשטח ריק (Hold Peek)': 'Peek by long-pressing an empty area (Hold Peek)',
    'הצג פס סטטוס עליון (שעה, סוללה וקליטה)': 'Show status bar (time, battery, signal)',
    'הצג חור מצלמה / Dynamic Island': 'Show camera hole / Dynamic Island',
    'הצג חיישן טביעת אצבע בתחתית': 'Show fingerprint sensor at the bottom',
    'הצג פס עליון': 'Show top bar',
    'ללא פס עליון': 'No top bar',
    '📖 מדריך: איך משתמשים באפליקציה': '📖 Guide: how to use the app',
    'הפעלה מהירה': 'Quick launch',
    'הפעלה מהירה וסמויה (Quick Trigger)': 'Quick hidden launch (Quick Trigger)',
    "הפעל את מסך הנעילה בלחיצה אחת מבלי לחפש ברשימת האפליקציות: ווידג'ט שקוף 1×1 למסך הבית או כפתור צד סמסונג (לחיצה כפולה → פתיחת אפליקציה → Lockscreen).": 'Launch the lock screen with one tap without searching your apps: an invisible 1×1 home screen widget, or the Samsung side key (double press → open app → Lockscreen).',
    "+ הוסף ווידג'ט שקוף למסך הבית": '+ Add invisible widget to home screen',
    '✓ אשר את הוספת הווידג׳ט בחלונית שנפתחה': '✓ Confirm adding the widget in the dialog',
    'להוספת ווידג׳ט שקוף: לחץ לחיצה ארוכה על מסך הבית בטלפון -> ווידג׳טים -> בחר Lockscreen.\n\nלהפעלה מכפתור הצד של סמסונג: הגדרות המכשיר -> תכונות מתקדמות -> מקש צד -> לחיצה כפולה -> פתיחת אפליקציה -> Lockscreen.': 'To add an invisible widget: long-press your home screen -> Widgets -> choose Lockscreen.\n\nTo launch from the Samsung side key: Settings -> Advanced features -> Side key -> Double press -> Open app -> Lockscreen.',
    'גיבוי הגדרות': 'Settings backup',
    'ההגדרות והרוטינות נשמרות בענן אוטומטית. בטלפון חדש או אחרי התקנה מחדש, מכניסים את הקוד ומקבלים הכל בחזרה.': 'Settings and routines are saved to the cloud automatically. On a new phone or after reinstalling, enter the code and get everything back.',
    'העתק': 'Copy',
    'הועתק ✓': 'Copied ✓',
    'סמן והעתק': 'Select and copy',
    '💡 שמור את הקוד, למשל שלח אותו לעצמך בוואטסאפ.': '💡 Keep the code, e.g. send it to yourself on WhatsApp.',
    'גבה עכשיו': 'Back up now',
    'מגבה...': 'Backing up...',
    'עוד לא בוצע גיבוי': 'No backup yet',
    'הגיבוי זמין רק כשהאפליקציה מאושרת ומחוברת': 'Backup is available only when the app is approved and online',
    'הגיבוי נכשל, נסה שוב': 'Backup failed, try again',
    'שחזור מקוד גיבוי': 'Restore from backup code',
    'שחזר': 'Restore',
    'משחזר...': 'Restoring...',
    'ההגדרות שוחזרו ✓': 'Settings restored ✓',
    'לא נמצא גיבוי עם הקוד הזה': 'No backup found with this code',
    'השחזור נכשל, נסה שוב': 'Restore failed, try again',
    'השחזור יחליף את כל ההגדרות הנוכחיות. לחץ שוב לאישור.': 'Restoring replaces all current settings. Tap again to confirm.',
    'הקוד צריך להיות 12 תווים (למשל K7P2-9XQM-4RTA)': 'The code must be 12 characters (e.g. K7P2-9XQM-4RTA)',
    'משוב על האפליקציה': 'App feedback',
    'ספר לנו מה דעתך': 'Tell us what you think',
    'מה עבד טוב, מה לא עבד ומה חסר לך. המשוב נשלח ישירות למפתח.': 'What worked, what didn\'t and what you are missing. Feedback goes straight to the developer.',
    '💬 הודעה אחרונה מהמפתח:': '💬 Last message from the developer:',
    'שלח משוב': 'Send feedback',
    'כתוב משהו לפני השליחה': 'Write something before sending',
    'המשוב הקודם נשלח הרגע, נסה שוב בעוד חצי דקה': 'Feedback was just sent, try again in 30 seconds',
    'המערכת לא מחוברת כרגע': 'The system is not connected right now',
    'תודה! המשוב נשלח ✓': 'Thanks! Feedback sent ✓',
    'השליחה נכשלה, נסה שוב': 'Sending failed, try again',
    'גרסת אפליקציה ועדכונים': 'App version & updates',
    'הגדרות המשתמש נשמרות במלואן בעת עדכון': 'All your settings are kept when updating',
    'בדוק עדכון': 'Check for update',
    'בודק...': 'Checking...',
    'ההורדה נפתחת בדפדפן. בסיום יש לפתוח את הקובץ ולאשר "עדכן" (ההגדרות שלך נשמרות).': 'The download opens in the browser. When done, open the file and tap "Update" (your settings are kept).',
    'קובץ העדכון ירד בהצלחה! אשר "עדכן" בחלונית ההתקנה של אנדרואיד (כל ההגדרות שלך נשמרות).': 'The update downloaded! Tap "Update" in the Android installer (all your settings are kept).',
    'לא ניתן לפתוח את ההורדה. נסה שוב.': 'Could not open the download. Try again.',
    'התמונה גדולה מדי לשמירה בזיכרון הדפדפן.': 'The image is too large to save.',
    'שמור וסגור': 'Save & Close',
    'שפה': 'Language',

    // מסך הנעילה המזויף
    'החלק או הקש להזנת סיסמה': 'Swipe or tap to enter password',
    'הזן קוד גישה': 'Enter Passcode',
    'הזן קוד PIN': 'Enter PIN',
    'הזן סיסמה': 'Enter password',
    'סיסמה חייבת להכיל לפחות 4 תווים, ביניהם אות אחת לפחות.': 'Password must contain at least 4 characters, including at least 1 letter.',
    'צייר דפוס': 'Draw pattern',
    'צייר דפוס לשחרור': 'Draw pattern to unlock',
    'החלק לפתיחת המכשיר': 'Swipe to unlock',
    'סיסמה שגויה': 'Wrong password',
    'קוד PIN שגוי. נסה שוב': 'Incorrect PIN. Try again.',
    'דפוס שגוי. נסה שוב': 'Incorrect pattern. Try again.',
    'סיסמה שגויה. נסה שוב': 'Incorrect password. Try again.',
    'טביעת אצבע לא תואמת': 'Fingerprint not recognized',
    'החלק למעלה לפתיחה': 'Swipe up to open',
    'שיחת חירום': 'Emergency call',
    'חירום': 'Emergency',
    'ביטול': 'Cancel',
    '‹ כל הפתקים': '‹ All Notes',
    'פתקים': 'Notes',
    'סיום': 'Done',
    'קוד': 'Code',

    // תכונות (placeholder / title)
    'החלף בין מצב כהה לבהיר': 'Switch dark / light',
    'החלף ערכת נושא': 'Change theme',
    'סגור הגדרות': 'Close settings',
    'שם הרוטינה, למשל: PIN בניסיון שני': 'Routine name, e.g. PIN on 2nd try',
    'העלה טפט אישי': 'Upload custom wallpaper',
    'למשל: 1234 או ab12': 'e.g. 1234 or ab12',
    'כתוב כאן את המשוב שלך...': 'Write your feedback here...',
    'הצג/הסתר תווים': 'Show/hide characters',
    'חזרה למסך השעון הראשי': 'Back to the main clock screen',
    'אמא': 'Mom',

    // 5.4: גלריה, שיחה נכנסת, תרגול, שלט רחוק
    '🖼️ גלריה (תחזית בתמונה)': '🖼️ Gallery (photo prediction)',
    'אחרי הפתיחה נפתחת הגלריה, והתמונה האחרונה (מ"אתמול") היא פתק בכתב יד עם הקוד שהצופה בחר.': 'After unlocking, the gallery opens and the latest photo (from "yesterday") is a handwritten note with the spectator\'s code.',
    'מה כתוב על הפתק ({קוד} יוחלף בקוד)': 'Text on the note ({code} is replaced with the code)',
    '📞 חשיפה בשיחה נכנסת': '📞 Incoming call reveal',
    'כמה שניות אחרי שהטלפון נפתח הוא "מצלצל", ושם המתקשר על המסך הוא הקוד שהצופה בחר.': 'A few seconds after unlocking, the phone "rings" and the caller name on screen is the spectator\'s code.',
    'שם המתקשר ({קוד} יוחלף בקוד)': 'Caller name ({code} is replaced with the code)',
    'אחרי כמה שניות הטלפון מצלצל': 'Seconds until the phone rings',
    '💡 עובד כשהטלפון נפתח בכל קוד. באנדרואיד האפליקציה נשארת פתוחה אחרי הפתיחה (במקום לצאת למסך הבית האמיתי) כדי שהשיחה תופיע.': '💡 Works when "unlock with any code" is on. On Android the app stays open after unlocking (instead of going to the real home screen) so the call can appear.',
    '🎯 מצב תרגול': '🎯 Practice mode',
    'מתרגלים את ההצצות (רטט, שעון, לחיצה ארוכה, שעון חכם, טלפון שני) בלי שהקודים נשמרים בהיסטוריה ובלי שזה נספר בסטטיסטיקה. זכור לכבות לפני הופעה.': 'Practice the peeks (vibration, clock, long-press, smartwatch, second phone) without saving codes to history or counting stats. Remember to turn it off before a show.',
    'שיחה נכנסת': 'Incoming call',
    'נייד': 'mobile',
    'דחה': 'Decline',
    'ענה': 'Accept',
    'נתק': 'End',

    // 5.6: חיפוש, סיור, טיפים
    '🔍 חיפוש (תחזית בחיפוש)': '🔍 Search (search prediction)',
    'אחרי הפתיחה נפתח מסך חיפוש, והחיפוש האחרון (מ"אתמול") הוא הקוד או המילה שהצופה בחר.': 'After unlocking, a search screen opens and the most recent search (from "yesterday") is the spectator\'s code or word.',
    'מה חיפשת "אתמול" ({קוד} יוחלף בקוד)': 'What you searched "yesterday" ({code} is replaced with the code)',
    'חיפוש': 'Search',
    'חיפושים אחרונים': 'Recent searches',
    '🧭 סיור היכרות בהגדרות': '🧭 Settings tour',
    '🎉 מה חדש באפליקציה': "🎉 What's new",
    '🧪 גרסת בטא - רק לבודקים': '🧪 Beta version - testers only',
    // 6.0: מכירה
    'קראתי ואני מסכים ל': 'I have read and agree to the ',
    'תנאי השימוש': 'Terms of Use',
    'ול': ' and the ',
    'מדיניות הפרטיות': 'Privacy Policy',
    '⏰ תקופת הניסיון הסתיימה': '⏰ Your free trial has ended',
    'שילמתי ✓ שלח הודעה': 'I paid ✓ send a message',
    'אחרי שהתשלום יאושר - האפליקציה תיפתח לבד.': 'Once the payment is confirmed, the app opens by itself.',
    'ההודעה נשלחה ✓ האפליקציה תיפתח לבד ברגע שהתשלום יאושר.': 'Message sent ✓ The app opens as soon as the payment is confirmed.',
    'השליחה נכשלה - בדוק חיבור לאינטרנט ונסה שוב': 'Sending failed - check your connection and try again',
    'יש לאשר את תנאי השימוש ומדיניות הפרטיות': 'Please accept the Terms of Use and Privacy Policy',
    'לרכישה': 'Buy',
    'דלג': 'Skip',
    'הסבר': 'Help',
    '💬 מה אומרים לקהל': '💬 What to say',

    // 5.5: בדיקה לפני הופעה
    '✅ בדיקה לפני הופעה': '✅ Pre-show check',
    'בדוק שוב': 'Check again',
    'סגור': 'Close',
    'תקן': 'Fix',
    'חיבור לאינטרנט': 'Internet connection',
    'מחובר': 'Connected',
    'אין חיבור לאינטרנט': 'No internet connection',
    'מסך הנעילה עובד גם בלי אינטרנט, אבל טלפון שני, גיבוי ועדכונים לא.': 'The lock screen works offline, but the second phone, backup and updates do not.',
    'רישיון': 'License',
    'האפליקציה מאושרת': 'The app is approved',
    'הגישה בוטלה - פנה למנהל': 'Access revoked - contact the administrator',
    'הבקשה עוד לא אושרה': 'The request is not approved yet',
    'מצב תרגול דולק': 'Practice mode is on',
    'הקודים לא יישמרו בהיסטוריה.': 'Codes will not be saved to history.',
    'כבה': 'Turn off',
    'מצב תרגול כבוי': 'Practice mode is off',
    'נשאר קוד מהצופה הקודם': 'A code from the previous spectator is still saved',
    'אפס': 'Reset',
    'מוכן לצופה חדש': 'Ready for a new spectator',
    'אין קוד שמור מהצופה הקודם': 'No code saved from the previous spectator',
    'פתיחה בכל קוד: כבוי': 'Unlock with any code: off',
    'החשיפה לא תופעל': 'The reveal will not trigger',
    'שיחה נכנסת וחשיפה בהודעה עובדות רק כש"פתיחה בכל קוד" דולק.': 'The incoming call and message reveal only work when "unlock with any code" is on.',
    'הדלק': 'Turn on',
    'התראות מותרות': 'Notifications allowed',
    'השעון והחשיפה בהודעה יעבדו': 'The watch and message reveal will work',
    'ההתראות חסומות': 'Notifications are blocked',
    'השעון והחשיפה בהודעה לא יעבדו.': 'The watch and message reveal will not work.',
    'אשר': 'Allow',
    'טלפון שני': 'Second phone',
    'מחובר - הקודים והשלט יעבדו': 'Connected - codes and remote will work',
    'טלפון שני לא מחובר': 'Second phone not connected',
    'ודא שיש אינטרנט ושהקישור פתוח בטלפון השני.': 'Make sure there is internet and the link is open on the second phone.',
    'חבר מחדש': 'Reconnect',
    'מומלץ לעדכן אחרי ההופעה, לא רגע לפניה.': 'Better to update after the show, not right before it.',
    'כדאי להטעין לפני ההופעה.': 'Charge before the show.',
    'מספיק להופעה קצרה.': 'Enough for a short show.',
    'בטעינה': 'Charging',
    'הכל מוכן להופעה ✓': 'Everything is ready for the show ✓',
    'דבר אחד חייב תיקון לפני ההופעה': '1 thing must be fixed before the show',
    'כמעט מוכן - דבר אחד לבדוק': 'Almost ready - 1 thing to check',
    'הבדיקה נכשלה, נסה שוב': 'The check failed, try again',
    'שלט רחוק:': 'Remote control:',
    'בטלפון השני יש גם כפתורים: להדליק/לכבות "פתיחה בכל קוד", לבחור באיזה ניסיון הטלפון ייפתח, ולאפס לצופה הבא - בלי לגעת בטלפון של הצופה.': 'the second phone also has buttons: turn "unlock with any code" on/off, choose which attempt unlocks, and reset for the next spectator - without touching the spectator\'s phone.'
  };

  var ORD = { 'הראשון': '1st', 'השני': '2nd', 'השלישי': '3rd', 'הרביעי': '4th', 'החמישי': '5th' };
  var KIND = { 'קוד': 'Code', 'סיסמה': 'Password', 'דפוס': 'Pattern' };

  // טקסטים עם מספרים / ערכים משתנים
  var R = [
    [/^רשמי \((.+)\)$/, 'Official ($1)'],
    [/^(קוד|סיסמה|דפוס) · (.*)$/, function (m, k, t) { return KIND[k] + ' · ' + t; }],
    [/^גרסה מותקנת: (\S+) · 🧪 בודק בטא$/, 'Installed version: $1 · 🧪 Beta tester'],
    [/^גרסה מותקנת: (.+)$/, 'Installed version: $1'],
    [/^גובה לאחרונה: (.+)$/, 'Last backup: $1'],
    [/^היום, (\d{1,2}:\d{2})$/, 'Today, $1'],
    [/^אתמול, (\d{1,2}:\d{2})$/, 'Yesterday, $1'],
    [/^יש עדכון זמין \((v[\d.]+)\) - לחץ לעדכון$/, 'Update available ($1) - tap to update'],
    [/^יש עדכון חדש \((v[\d.]+)\)$/, 'New update ($1)'],
    [/^זמינה גרסה חדשה \((v[\d.]+)\) — לחץ על הכפתור הירוק למעלה$/, 'New version available ($1) — tap the green button above'],
    [/^האפליקציה מעודכנת לגרסה האחרונה \((v[\d.]+)\) ✓$/, 'The app is up to date ($1) ✓'],
    [/^הגרסה שלך: (v[\d.]+)\. כל ההגדרות נשמרות בעדכון\.$/, 'Your version: $1. All settings are kept when updating.'],
    [/^ההורדה הושלמה \((v[\d.]+)\) - פותח מתקין\.\.\.$/, 'Download complete ($1) - opening installer...'],
    [/^מוריד עדכון \((v[\d.]+)\)\.\.\.$/, 'Downloading update ($1)...'],
    [/^ההודעה תגיע בעוד (\d+) שניות\.\.\.$/, 'The message will arrive in $1 seconds...'],
    [/^(\d+) הניסיונות הראשונים יציגו "קוד שגוי" עם רטט קל, והטלפון ייפתח בניסיון (\S+)\.$/, function (m, n, o) { return 'The first ' + n + ' attempts show "wrong code" with a light buzz, and the phone unlocks on the ' + (ORD[o] || o) + ' attempt.'; }],
    [/^טרם נרשמה טביעת אצבע — (\d+) לחיצות \((\d+)\/(\d+)\)$/, 'No fingerprint enrolled — $1 presses ($2/$3)'],
    [/^לחיצה 1 מתוך (\d+): הנח את האצבע שתפתח את הטלפון, החזק כחצי שנייה ושחרר$/, 'Press 1 of $1: place the finger that will unlock the phone, hold for half a second and release'],
    [/^מעולה \((\d+)\/(\d+)\)! אותה אצבע, אותה לחיצה, עוד פעם$/, 'Great ($1/$2)! Same finger, same press, once more'],
    [/^סורק\.\.\. \((\d+)\/(\d+)\)$/, 'Scanning... ($1/$2)'],
    [/^טביעת אצבע שמורה \(מיקום \+ משך ~(\d+)ms( \+ גודל מגע)?\) ✓$/, function (m, ms, s) { return 'Fingerprint saved (position + ~' + ms + 'ms' + (s ? ' + contact size' : '') + ') ✓'; }],
    [/^טביעת האצבע נשמרה ✓ רק האצבע הזו \(גודל מגע, מיקום ומשך ~(\d+)ms\) תפתח$/, 'Fingerprint saved ✓ only this finger (contact size, position and ~$1ms) will unlock'],
    [/^טביעת האצבע נשמרה ✓ תפתח רק בלחיצה של ~(\d+)ms באותה נקודה$/, 'Fingerprint saved ✓ unlocks only with a ~$1ms press on the same spot'],
    [/^דפוס אישי מוגדר \((.+)\) - צייר דפוס חדש לשינוי$/, 'Personal pattern set ($1) - draw a new one to change it'],
    [/^קוד ה-PIN שלך מכיל לפחות (\d+) ספרות$/, 'Your PIN contains at least $1 digits'],
    [/^פתח את הקישור הזה בטלפון השני והשאר אותו פתוח:\n([\s\S]+)$/, 'Open this link on the second phone and keep it open:\n$1'],
    [/^הקוד האחרון \((.+)\) עדיין שמור - ההצצות יראו אותו\.$/, 'The last code ($1) is still saved - the peeks will show it.'],
    [/^פתיחה בכל קוד: דולק \(ניסיון (\d)\)$/, 'Unlock with any code: on (attempt $1)'],
    [/^✓ מותאם(?: ל-(.+?))?\. עכשיו בחר למטה את הטפט שלך מהגלריה\.$/, function (m, k) { return '✓ Matched' + (k ? ' to ' + k : '') + '. Now pick your wallpaper from the gallery below.'; }],
    [/^זוהה: (.+)$/, 'Detected: $1'],
    [/^נעילה: (.+)$/, function (m, k) { return 'Lock: ' + ({ 'קוד בכל אורך': 'Any-length PIN', 'קוד 4 ספרות': '4-digit PIN', 'קוד 6 ספרות': '6-digit PIN', 'דפוס': 'Pattern', 'סיסמה': 'Password', 'החלקה': 'Swipe' }[k] || k.replace(/^🎂 תאריך לידה \((\d) ספרות\)$/, '🎂 Birthday ($1 digits)')); }],
    [/^יש גרסה חדשה \((v[\d.]+)\)$/, 'New version available ($1)'],
    [/^סוללה (\d+)%$/, 'Battery $1%'],
    [/^(\d+) דברים חייבים תיקון לפני ההופעה$/, '$1 things must be fixed before the show'],
    [/^כמעט מוכן - (\d+) דברים לבדוק$/, 'Almost ready - $1 things to check'],
    [/^(יום \S+), (\d+) ב(\S+)$/, function (m) { return m; }]
  ];

  function translate(raw) {
    if (!raw || !/[֐-׿]/.test(raw)) return null;
    var trimmed = raw.replace(/\s+/g, ' ').trim();
    var out = null;
    if (Object.prototype.hasOwnProperty.call(D, trimmed)) out = D[trimmed];
    else if (Object.prototype.hasOwnProperty.call(D, raw.trim())) out = D[raw.trim()];
    else {
      for (var i = 0; i < R.length; i++) {
        if (R[i][0].test(trimmed)) {
          out = trimmed.replace(R[i][0], R[i][1]);
          if (out === trimmed) out = null;
          break;
        }
      }
    }
    if (out === null) return null;
    // שומרים על רווחים בתחילת ובסוף הטקסט (חשוב לקטעים שמחוברים ל-<b>)
    var lead = /^\s/.test(raw) ? ' ' : '';
    var trail = /\s$/.test(raw) ? ' ' : '';
    return lead + out + trail;
  }

  window.MagicI18n.t = function (s) {
    var r = translate(String(s));
    return r === null ? s : r.trim();
  };

  var ATTRS = ['placeholder', 'title', 'aria-label'];
  var busy = false;

  function translateNode(node) {
    if (node.nodeType === 3) {
      var p = node.parentNode;
      if (p && (p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || p.nodeName === 'TEXTAREA')) return;
      var tr = translate(node.nodeValue);
      if (tr !== null && tr !== node.nodeValue) node.nodeValue = tr;
      return;
    }
    if (node.nodeType !== 1) return;
    for (var a = 0; a < ATTRS.length; a++) {
      var v = node.getAttribute && node.getAttribute(ATTRS[a]);
      if (v) {
        var t = translate(v);
        if (t !== null) node.setAttribute(ATTRS[a], t.trim());
      }
    }
    var kids = node.childNodes;
    for (var i = 0; i < kids.length; i++) translateNode(kids[i]);
  }

  function run(root) {
    busy = true;
    try {
      translateNode(root);
    } finally {
      busy = false;
    }
  }

  // alert / confirm מתורגמים גם הם
  var origAlert = window.alert;
  var origConfirm = window.confirm;
  window.alert = function (m) { return origAlert.call(window, window.MagicI18n.t(m)); };
  window.confirm = function (m) { return origConfirm.call(window, window.MagicI18n.t(m)); };

  function start() {
    // שדות שהוגדרו מימין לשמאל - באנגלית הכיוון נקבע לפי מה שמקלידים
    document.querySelectorAll('[dir="rtl"]').forEach(function (el) { el.setAttribute('dir', 'auto'); });
    run(document.body);
    new MutationObserver(function (muts) {
      if (busy) return;
      busy = true;
      try {
        muts.forEach(function (m) {
          if (m.type === 'characterData') translateNode(m.target);
          else if (m.type === 'attributes') translateNode(m.target);
          else m.addedNodes.forEach(translateNode);
        });
      } finally {
        busy = false;
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
})();
