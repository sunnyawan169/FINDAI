/**
 * Citizen-portal translations — English (en) ⇄ Urdu (ur).
 *
 * Flat, dot-namespaced keys keep `t()` calls short and make a missing string
 * a compile error: `ur` is typed as `Record<TKey, string>`, so any key added
 * to `en` must also exist in `ur`.
 *
 * Dynamic values use `{placeholder}` tokens filled in by `t(key, params)`.
 * Runs of digits/IDs (CNIC, tracking ID, case ID, coordinates) are never
 * translated — they are rendered in `.font-mono`, which stays LTR in both
 * languages so the numbers read the same for everyone.
 */

export type Lang = 'en' | 'ur';

export const LANGS: { code: Lang; label: string; native: string }[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'ur', label: 'Urdu', native: 'اردو' },
];

export const en = {
  /* ── Shared chrome (header / footer / language switch) ───────────── */
  'app.brandSub': 'Citizen Portal · Public Services',
  'app.portalOnline': 'Portal · Online',
  'app.navComplaint': 'File Complaint',
  'app.navTrack': 'Track Complaint',
  'app.navStaff': 'Staff Sign In',
  'app.language': 'Language',
  'app.languageEn': 'English',
  'app.languageUr': 'اردو',
  'app.switchHint': 'Choose your language',
  'app.footerTagline': 'FindAI — Every Face Matters. Every Second Counts.',
  'app.footerAlt':
    'گمشدہ افراد کی بحالی کا قومی پلیٹ فارم — شکایت درج کریں اور اپنی درخواست ٹریک کریں',
  'app.footerDisclaimer': 'AI results are candidate matches · not proof of identity',

  /* ── Shared field labels / small words ───────────────────────────── */
  'common.back': 'Back',
  'common.next': 'Next',
  'common.submitting': 'Submitting…',
  'common.copyTracking': 'Copy tracking ID',
  'common.copied': 'Copied to clipboard',
  'common.fullName': 'Full Name',
  'common.fatherName': 'Father Name',
  'common.cnicNumber': 'CNIC Number',
  'common.phoneNumber': 'Phone Number',
  'common.emailAddress': 'Email Address',
  'common.asPerCnic': 'As per CNIC',
  'common.digits13': '13 digits without dashes',
  'common.selectGender': 'Select gender',
  'common.male': 'Male',
  'common.female': 'Female',
  'common.other': 'Other',

  /* ── Case status chips (StatusBadge) ─────────────────────────────── */
  'status.MISSING': 'Missing',
  'status.POTENTIAL_MATCH': 'Potential Match',
  'status.POTENTIAL': 'Potential',
  'status.VERIFIED': 'Verified',
  'status.RESOLVED': 'Resolved',
  'status.REJECTED': 'Rejected',
  'status.UNDER_REVIEW': 'Under Review',
  'status.NEW': 'New',
  'status.DISMISSED': 'Dismissed',
  'status.MATCHED': 'Matched',
  'status.PENDING': 'Pending',
  'status.PROCESSING': 'Processing',
  'status.IDLE': 'Idle',
  'status.OFFLINE': 'Offline',
  'status.ONLINE': 'Online',
  'status.ERROR': 'Error',

  /* ── File Complaint: intro strip ─────────────────────────────────── */
  'complaint.introMicro': 'Complaint Intake · No Account Required',
  'complaint.introMain':
    'No account needed — file your complaint with your CNIC and phone number, then track it anytime.',
  'complaint.introAlt':
    'براہ کرم اپنا مسئلہ واضح کریں اور اپنی درست معلومات درج کریں۔ اس کے بعد یہاں کلک کر کے اپنی شکایت جمع کروائیں۔',

  /* ── File Complaint: card header + steps ─────────────────────────── */
  'complaint.formMicro': 'Form · Missing & Found Persons',
  'complaint.formTitle': 'FindAI Complaint Reporting Form',
  'complaint.step1': 'Personal Info',
  'complaint.step2': 'Complaint Details',
  'complaint.step3': 'Review & Submit',

  /* ── File Complaint: step 1 ──────────────────────────────────────── */
  'complaint.personalInfo': 'Personal Information',
  'complaint.cnicPlaceholder': 'Start typing — saved details auto-fill',
  'complaint.cnicHint':
    '13-digit number without dashes — returning complainants get their saved details auto-filled',

  /* ── File Complaint: step 2 ──────────────────────────────────────── */
  'complaint.detailsHeading': 'Complaint Details',
  'complaint.needHelp': 'I need help related to',
  'complaint.typeMissing': 'Missing Person',
  'complaint.typeMissingDesc': 'Report a person who is missing / last seen.',
  'complaint.typeFound': 'Found Person',
  'complaint.typeFoundDesc': 'Report a person you have found / seen.',
  'complaint.missingPersonName': 'Missing Person Name',
  'complaint.foundAgeEstimate': 'Estimated Age of Found Person',
  'complaint.missingNamePlaceholder': 'Name of the missing person',
  'complaint.agePlaceholder': 'Approximate age',
  'complaint.ageIfKnown': 'Age (if known)',
  'complaint.genderIfKnown': 'Gender (if known)',
  'complaint.ageInYears': 'Age in years',
  'complaint.lastSeenLocation': 'Last Seen Location',
  'complaint.foundLocation': 'Found Location',
  'complaint.locationPlaceholder': 'Start typing an area, city or landmark…',
  'complaint.pickOnMap': 'Pick on Map (optional)',
  'complaint.mapLabelMissing': 'Last seen location — click the map to drop the pin',
  'complaint.mapLabelFound': 'Found location — click the map to drop the pin',
  'complaint.lastSeenDateTime': 'Last Seen Date & Time',
  'complaint.foundDateTime': 'Found Date & Time',
  'complaint.description': 'Description',
  'complaint.descriptionPlaceholder': 'Clothing, identifying marks, circumstances…',
  'complaint.photoLabel': 'Photo of the Person',
  'complaint.photoCta': 'Click to upload a clear face photo',
  'complaint.photoHint': 'JPG / PNG — a clear, front-facing photo works best',
  'complaint.liveMatchAttached':
    'The captured photo is attached. Continue to submit — admins verify the match and your tracking ID is generated.',
  'complaint.caseLabel': 'Case',
  'complaint.scoreFaceOverall': 'Face {face}% · Overall {overall}%',

  /* ── File Complaint: step 3 (review) ─────────────────────────────── */
  'complaint.reviewHeading': 'Review & Submit',
  'complaint.reviewType': 'Complaint Type',
  'complaint.reviewCnic': 'CNIC',
  'complaint.reviewPhone': 'Phone',
  'complaint.reviewComplainant': 'Complainant',
  'complaint.reviewEmail': 'Email',
  'complaint.reviewFoundPerson': 'Found Person (est. age)',
  'complaint.reviewGender': 'Gender',
  'complaint.reviewCoordinates': 'Map Coordinates',
  'complaint.reviewLastSeenTime': 'Last Seen Time',
  'complaint.reviewFoundTime': 'Found Time',
  'complaint.reviewLiveMatch': 'Live Camera Match',
  'complaint.reviewPhoto': 'Photo',
  'complaint.sonOf': '{name} s/o {father}',
  'complaint.liveMatchSummary': '{name} ({case}) — {pct}% overall',
  'complaint.disclaimer':
    'By submitting you confirm the information above is accurate. False reporting is a punishable offence. Your CNIC & phone are used only to track this complaint.',
  'complaint.submit': 'Submit Complaint',

  /* ── File Complaint: success screen ──────────────────────────────── */
  'complaint.successTitle': 'Complaint Submitted Successfully',
  'complaint.successBody':
    'Your complaint has been recorded. Please save your tracking ID — you will need it (with your CNIC & phone) to check the status.',
  'complaint.internalCaseRef': 'Internal case reference:',
  'complaint.matchesFound':
    '{count} potential match(es) found! Administrators will verify them — track your complaint for updates.',
  'complaint.potentialMatch': 'Potential match: {name}',
  'complaint.matchDetail':
    'Overall {pct}%. Administrators will verify this match in the Verification Center.',
  'complaint.trackMine': 'Track My Complaint',
  'complaint.fileAnother': 'File Another Complaint',

  /* ── File Complaint: validation / failures ───────────────────────── */
  'complaint.errCnic': 'CNIC must be exactly 13 digits without dashes or spaces.',
  'complaint.errPhone': 'Phone must be a 10-digit mobile number like 3XXXXXXXXX.',
  'complaint.errName': 'Full name is required.',
  'complaint.errEmail': 'Email format is invalid.',
  'complaint.errMissingName': 'Missing person name is required.',
  'complaint.errLocation': 'Location is required.',
  'complaint.errPhoto': 'A clear photo of the person is required.',
  'complaint.errSubmit': 'Submission failed. Please try again.',

  /* ── Track Complaint ─────────────────────────────────────────────── */
  'track.introMicro': 'Status Lookup · Tracking ID / CNIC',
  'track.introMain':
    'Enter your tracking ID — or your CNIC with phone number — to see the current status of your complaint.',
  'track.introAlt':
    'اپنی شکایت یا درخواست کا حال جاننے کے لیے ٹریکنگ آئی ڈی یا اپنا شناختی کارڈ نمبر درج کریں۔',
  'track.headerMicro': 'Case Status · Live',
  'track.headerTitle': 'Track Your Complaint / Request',
  'track.tabTracking': 'Tracking ID',
  'track.tabCnic': 'CNIC + Phone',
  'track.trackingId': 'Tracking ID',
  'track.trackingIdPlaceholder': 'e.g. MIS-2026-000001',
  'track.trackingIdHint': 'Provided on the confirmation screen after submitting your complaint',
  'track.searching': 'Searching…',
  'track.trackStatus': 'Track Status',
  'track.errTrack': 'Tracking failed. Please check your details.',
  'track.noResults':
    'No complaint found for the provided details. Please check the tracking ID / CNIC and phone, or file a new complaint.',
  'track.typeMissing': 'Missing Person',
  'track.typeFound': 'Found Person',
  'track.person': 'Person:',
  'track.location': 'Location:',
  'track.filed': 'Filed:',
  'track.potentialMatches': 'Potential matches:',
  'track.noteResolved':
    'This case has been confirmed / resolved. The relevant parties have been notified.',
  'track.noteMatched': 'Potential matches found — administrators are verifying them now.',
  'track.noteDefault':
    'Your complaint is registered and under review. You will see status changes here.',

  /* ── Request Admin / Staff Account ───────────────────────────────── */
  'admin.headerMicro': 'Staff Access · Approval Required',
  'admin.headerTitle': 'Request Admin / Staff Account',
  'admin.banner':
    'For government & field staff only. Every request goes to the Super Admin for approval — approval is required before you can sign in.',
  'admin.officialEmail': 'Official Email',
  'admin.password': 'Password',
  'admin.confirmPassword': 'Confirm Password',
  'admin.passwordPlaceholder': 'Minimum 8 characters',
  'admin.confirmPlaceholder': 'Repeat password',
  'admin.submit': 'Submit Admin Request',
  'admin.submitting': 'Submitting Request…',
  'admin.successTitle': 'Admin Account Request Submitted',
  'admin.successLead': 'Your request is now awaiting Super Admin approval.',
  'admin.successBody':
    'You cannot sign in yet. Once the Super Admin approves your request you will be able to sign in with the email and password you just provided, and you will receive a notification on your first sign-in.',
  'admin.statusLabel': 'Status:',
  'admin.statusPending': 'Pending Approval',
  'admin.statusNote': '— this is stored securely in the database.',
  'admin.goSignIn': 'Go to Sign In',
  'admin.publicPortal': 'Public Complaint Portal',
  'admin.errPassword': 'Password must be at least 8 characters.',
  'admin.errMatch': 'Passwords do not match.',
  'admin.errCnic': 'CNIC must be exactly 13 digits without dashes.',
  'admin.errSubmit': 'Request failed. Please try again.',

  /* ── Live camera scanner (found-person flow) ─────────────────────── */
  'camera.micro': 'Face Scan · Optional',
  'camera.title': 'Live Camera Match',
  'camera.desc':
    'Point the camera at the found person — if they match a missing case we show it instantly. No match? Capture a photo here or upload one below.',
  'camera.offline': 'Camera offline',
  'camera.scanning': 'Scanning · frame {frame} — hold the face in view',
  'camera.noFace': 'No face detected yet — move closer and improve lighting',
  'camera.start': 'Start Live Camera Scan',
  'camera.scanAgain': 'Scan Again',
  'camera.stop': 'Stop Camera',
  'camera.capture': 'Capture Photo (no match)',
  'camera.errAccess':
    'Camera access denied or unavailable. Allow camera permission in your browser, or capture / upload a photo instead.',
  'camera.attachedNote':
    'The captured photo is attached to your report. Continue to submit — admins verify the match and your tracking ID is generated.',

  /* ── CNIC type-ahead ─────────────────────────────────────────────── */
  'cnic.suggestionsFooter':
    'Previously filed with this CNIC — select to auto-fill your details',

  /* ── Place type-ahead ────────────────────────────────────────────── */
  'place.placeholder': 'Search a place, area, city…',
  'place.searching': 'Searching places…',
  'place.none': 'No suggestions — you can still type the location manually.',
  'place.attribution': 'Suggestions by OpenStreetMap (Nominatim)',

  /* ── Map picker ──────────────────────────────────────────────────── */
  'map.defaultLabel': 'Click on the map to set the location (or drag the marker)',
  'map.selected': 'Selected: {lat}, {lng}',
  'map.none': 'No location selected yet.',
} as const;

export type TKey = keyof typeof en;

export const ur: Record<TKey, string> = {
  /* ── Shared chrome ───────────────────────────────────────────────── */
  'app.brandSub': 'شہری پورٹل · عوامی خدمات',
  'app.portalOnline': 'پورٹل · آن لائن',
  'app.navComplaint': 'شکایت درج کریں',
  'app.navTrack': 'شکایت ٹریک کریں',
  'app.navStaff': 'اسٹاف سائن اِن',
  'app.language': 'زبان',
  'app.languageEn': 'English',
  'app.languageUr': 'اردو',
  'app.switchHint': 'اپنی زبان منتخب کریں',
  'app.footerTagline': 'فائنڈ اے آئی — ہر چہرہ اہم ہے، ہر لمحہ قیمتی ہے۔',
  'app.footerAlt': 'FindAI — Every Face Matters. Every Second Counts.',
  'app.footerDisclaimer':
    'اے آئی کے نتائج ممکنہ مماثلتیں ہیں · شناخت کا حتمی ثبوت نہیں',

  /* ── Shared field labels / small words ───────────────────────────── */
  'common.back': 'واپس',
  'common.next': 'آگے',
  'common.submitting': 'جمع ہو رہا ہے…',
  'common.copyTracking': 'ٹریکنگ آئی ڈی کاپی کریں',
  'common.copied': 'کلپ بورڈ پر کاپی ہو گیا',
  'common.fullName': 'پورا نام',
  'common.fatherName': 'والد کا نام',
  'common.cnicNumber': 'شناختی کارڈ نمبر',
  'common.phoneNumber': 'فون نمبر',
  'common.emailAddress': 'ای میل پتہ',
  'common.asPerCnic': 'شناختی کارڈ کے مطابق',
  'common.digits13': '13 ہندسے بغیر ڈیش کے',
  'common.selectGender': 'جنس منتخب کریں',
  'common.male': 'مرد',
  'common.female': 'عورت',
  'common.other': 'دیگر',

  /* ── Case status chips ───────────────────────────────────────────── */
  'status.MISSING': 'گمشدہ',
  'status.POTENTIAL_MATCH': 'ممکنہ مماثلت',
  'status.POTENTIAL': 'ممکنہ',
  'status.VERIFIED': 'تصدیق شدہ',
  'status.RESOLVED': 'حل شدہ',
  'status.REJECTED': 'مسترد',
  'status.UNDER_REVIEW': 'زیرِ جائزہ',
  'status.NEW': 'نیا',
  'status.DISMISSED': 'خارج شدہ',
  'status.MATCHED': 'مماثلت پائی گئی',
  'status.PENDING': 'زیرِ التوا',
  'status.PROCESSING': 'زیرِ عمل',
  'status.IDLE': 'غیر فعال',
  'status.OFFLINE': 'آف لائن',
  'status.ONLINE': 'آن لائن',
  'status.ERROR': 'خرابی',

  /* ── File Complaint: intro strip ─────────────────────────────────── */
  'complaint.introMicro': 'شکایت اندراج · اکاؤنٹ کی ضرورت نہیں',
  'complaint.introMain':
    'کسی اکاؤنٹ کی ضرورت نہیں — اپنا شناختی کارڈ نمبر اور فون نمبر درج کر کے شکایت جمع کروائیں اور کسی بھی وقت اس کی حالت دیکھیں۔',
  'complaint.introAlt':
    'No account needed — file your complaint with your CNIC and phone number, then track it anytime.',

  /* ── File Complaint: card header + steps ─────────────────────────── */
  'complaint.formMicro': 'فارم · گمشدہ و پائے گئے افراد',
  'complaint.formTitle': 'فائنڈ اے آئی — شکایت رجسٹریشن فارم',
  'complaint.step1': 'ذاتی معلومات',
  'complaint.step2': 'شکایت کی تفصیلات',
  'complaint.step3': 'جائزہ اور جمع',

  /* ── File Complaint: step 1 ──────────────────────────────────────── */
  'complaint.personalInfo': 'ذاتی معلومات',
  'complaint.cnicPlaceholder': 'لکھنا شروع کریں — محفوظ شدہ تفصیلات خود بخود بھر جائیں گی',
  'complaint.cnicHint':
    'بغیر ڈیش کے 13 ہندسوں کا نمبر — پرانے درخواست گزاروں کی محفوظ شدہ تفصیلات خود بخود بھر جائیں گی',

  /* ── File Complaint: step 2 ──────────────────────────────────────── */
  'complaint.detailsHeading': 'شکایت کی تفصیلات',
  'complaint.needHelp': 'مجھے کس سلسلے میں مدد چاہیے',
  'complaint.typeMissing': 'گمشدہ شخص',
  'complaint.typeMissingDesc': 'کسی گمشدہ یا آخری بار دیکھے گئے شخص کی رپورٹ درج کریں۔',
  'complaint.typeFound': 'پایا گیا شخص',
  'complaint.typeFoundDesc': 'کسی ایسے شخص کی رپورٹ درج کریں جسے آپ نے پایا یا دیکھا ہو۔',
  'complaint.missingPersonName': 'گمشدہ شخص کا نام',
  'complaint.foundAgeEstimate': 'پائے گئے شخص کی تخمینی عمر',
  'complaint.missingNamePlaceholder': 'گمشدہ شخص کا نام',
  'complaint.agePlaceholder': 'تخمینی عمر',
  'complaint.ageIfKnown': 'عمر (اگر معلوم ہو)',
  'complaint.genderIfKnown': 'جنس (اگر معلوم ہو)',
  'complaint.ageInYears': 'سالوں میں عمر',
  'complaint.lastSeenLocation': 'آخری بار دیکھے جانے کی جگہ',
  'complaint.foundLocation': 'پائے جانے کی جگہ',
  'complaint.locationPlaceholder': 'کسی علاقے، شہر یا نمایاں جگہ کا نام لکھنا شروع کریں…',
  'complaint.pickOnMap': 'نقشے پر منتخب کریں (اختیاری)',
  'complaint.mapLabelMissing':
    'آخری بار دیکھے جانے کی جگہ — پن لگانے کے لیے نقشے پر کلک کریں',
  'complaint.mapLabelFound': 'پائے جانے کی جگہ — پن لگانے کے لیے نقشے پر کلک کریں',
  'complaint.lastSeenDateTime': 'آخری بار دیکھے جانے کی تاریخ اور وقت',
  'complaint.foundDateTime': 'پائے جانے کی تاریخ اور وقت',
  'complaint.description': 'تفصیل',
  'complaint.descriptionPlaceholder': 'لباس، شناختی علامات، حالات…',
  'complaint.photoLabel': 'شخص کی تصویر',
  'complaint.photoCta': 'واضح چہرے کی تصویر اپ لوڈ کرنے کے لیے کلک کریں',
  'complaint.photoHint': 'JPG / PNG — واضح اور سامنے سے لی گئی تصویر سب سے بہتر ہے',
  'complaint.liveMatchAttached':
    'لی گئی تصویر منسلک کر دی گئی ہے۔ جمع کرانے کے لیے آگے بڑھیں — منتظمین مماثلت کی تصدیق کریں گے اور آپ کا ٹریکنگ آئی ڈی بن جائے گا۔',
  'complaint.caseLabel': 'کیس',
  'complaint.scoreFaceOverall': 'چہرہ {face} فیصد · مجموعی {overall} فیصد',

  /* ── File Complaint: step 3 (review) ─────────────────────────────── */
  'complaint.reviewHeading': 'جائزہ اور جمع',
  'complaint.reviewType': 'شکایت کی قسم',
  'complaint.reviewCnic': 'شناختی کارڈ',
  'complaint.reviewPhone': 'فون',
  'complaint.reviewComplainant': 'درخواست گزار',
  'complaint.reviewEmail': 'ای میل',
  'complaint.reviewFoundPerson': 'پایا گیا شخص (تخمینی عمر)',
  'complaint.reviewGender': 'جنس',
  'complaint.reviewCoordinates': 'نقشے پر نقاط',
  'complaint.reviewLastSeenTime': 'آخری بار دیکھے جانے کا وقت',
  'complaint.reviewFoundTime': 'پائے جانے کا وقت',
  'complaint.reviewLiveMatch': 'لائیو کیمرہ مماثلت',
  'complaint.reviewPhoto': 'تصویر',
  'complaint.sonOf': '{name} ولد {father}',
  'complaint.liveMatchSummary': '{name} ({case}) — مجموعی {pct} فیصد',
  'complaint.disclaimer':
    'جمع کرانے کا مطلب ہے کہ آپ تصدیق کرتے ہیں کہ درج بالا معلومات درست ہیں۔ غلط رپورٹنگ ایک قابلِ سزا جرم ہے۔ آپ کا شناختی کارڈ نمبر اور فون نمبر صرف اسی شکایت کو ٹریک کرنے کے لیے استعمال ہوتے ہیں۔',
  'complaint.submit': 'شکایت جمع کریں',

  /* ── File Complaint: success screen ──────────────────────────────── */
  'complaint.successTitle': 'شکایت کامیابی سے جمع ہو گئی',
  'complaint.successBody':
    'آپ کی شکایت ریکارڈ کر لی گئی ہے۔ براہ کرم اپنا ٹریکنگ آئی ڈی محفوظ کر لیں — حالت معلوم کرنے کے لیے آپ کو اس کی، اپنے شناختی کارڈ نمبر اور فون نمبر کے ساتھ، ضرورت پڑے گی۔',
  'complaint.internalCaseRef': 'اندرونی کیس ریفرنس:',
  'complaint.matchesFound':
    '{count} ممکنہ مماثلتیں پائی گئی ہیں! منتظمین ان کی تصدیق کریں گے — تازہ معلومات کے لیے اپنی شکایت ٹریک کریں۔',
  'complaint.potentialMatch': 'ممکنہ مماثلت: {name}',
  'complaint.matchDetail':
    'مجموعی مطابقت {pct} فیصد۔ منتظمین تصدیقی مرکز میں اس مماثلت کی تصدیق کریں گے۔',
  'complaint.trackMine': 'میری شکایت ٹریک کریں',
  'complaint.fileAnother': 'دوسری شکایت درج کریں',

  /* ── File Complaint: validation / failures ───────────────────────── */
  'complaint.errCnic': 'شناختی کارڈ نمبر بغیر ڈیش یا خالی جگہ کے ٹھیک 13 ہندسوں کا ہونا چاہیے۔',
  'complaint.errPhone': 'فون نمبر 3XXXXXXXXX کی طرح 10 ہندسوں کا موبائل نمبر ہونا چاہیے۔',
  'complaint.errName': 'پورا نام درکار ہے۔',
  'complaint.errEmail': 'ای میل کی ساخت درست نہیں ہے۔',
  'complaint.errMissingName': 'گمشدہ شخص کا نام درکار ہے۔',
  'complaint.errLocation': 'جگہ درکار ہے۔',
  'complaint.errPhoto': 'شخص کی واضح تصویر درکار ہے۔',
  'complaint.errSubmit': 'شکایت جمع نہیں ہو سکی۔ براہ کرم دوبارہ کوشش کریں۔',

  /* ── Track Complaint ─────────────────────────────────────────────── */
  'track.introMicro': 'حالت کی تلاش · ٹریکنگ آئی ڈی / شناختی کارڈ',
  'track.introMain':
    'اپنی شکایت کی موجودہ حالت دیکھنے کے لیے اپنا ٹریکنگ آئی ڈی، یا اپنا شناختی کارڈ نمبر مع فون نمبر، درج کریں۔',
  'track.introAlt':
    'Enter your tracking ID — or your CNIC with phone number — to see the current status of your complaint.',
  'track.headerMicro': 'کیس کی حالت · براہ راست',
  'track.headerTitle': 'اپنی شکایت یا درخواست ٹریک کریں',
  'track.tabTracking': 'ٹریکنگ آئی ڈی',
  'track.tabCnic': 'شناختی کارڈ + فون',
  'track.trackingId': 'ٹریکنگ آئی ڈی',
  'track.trackingIdPlaceholder': 'مثلاً MIS-2026-000001',
  'track.trackingIdHint': 'شکایت جمع کرانے کے بعد تصدیقی اسکرین پر فراہم کیا جاتا ہے',
  'track.searching': 'تلاش جاری ہے…',
  'track.trackStatus': 'حالت معلوم کریں',
  'track.errTrack': 'ٹریکنگ ناکام۔ براہ کرم اپنی معلومات جانچ لیں۔',
  'track.noResults':
    'دی گئی معلومات کے مطابق کوئی شکایت نہیں ملی۔ براہ کرم ٹریکنگ آئی ڈی یا شناختی کارڈ نمبر اور فون نمبر جانچ لیں، یا نئی شکایت درج کریں۔',
  'track.typeMissing': 'گمشدہ شخص',
  'track.typeFound': 'پایا گیا شخص',
  'track.person': 'شخص:',
  'track.location': 'جگہ:',
  'track.filed': 'اندراج:',
  'track.potentialMatches': 'ممکنہ مماثلتیں:',
  'track.noteResolved': 'یہ کیس تصدیق شدہ یا حل شدہ ہے۔ متعلقہ فریقین کو مطلع کر دیا گیا ہے۔',
  'track.noteMatched': 'ممکنہ مماثلتیں پائی گئی ہیں — منتظمین اب ان کی تصدیق کر رہے ہیں۔',
  'track.noteDefault':
    'آپ کی شکایت رجسٹر ہو گئی ہے اور زیرِ جائزہ ہے۔ حالت میں تبدیلیاں آپ کو یہاں نظر آئیں گی۔',

  /* ── Request Admin / Staff Account ───────────────────────────────── */
  'admin.headerMicro': 'اسٹاف رسائی · منظوری درکار',
  'admin.headerTitle': 'ایڈمن یا اسٹاف اکاؤنٹ کی درخواست',
  'admin.banner':
    'صرف حکومتی اور فیلڈ اسٹاف کے لیے۔ ہر درخواست منظوری کے لیے سپر ایڈمن کو بھیجی جاتی ہے — سائن اِن کرنے سے پہلے منظوری ضروری ہے۔',
  'admin.officialEmail': 'دفتری ای میل',
  'admin.password': 'پاس ورڈ',
  'admin.confirmPassword': 'پاس ورڈ کی تصدیق',
  'admin.passwordPlaceholder': 'کم از کم 8 حروف',
  'admin.confirmPlaceholder': 'پاس ورڈ دوبارہ لکھیں',
  'admin.submit': 'ایڈمن درخواست جمع کریں',
  'admin.submitting': 'درخواست جمع ہو رہی ہے…',
  'admin.successTitle': 'ایڈمن اکاؤنٹ کی درخواست جمع ہو گئی',
  'admin.successLead': 'آپ کی درخواست اب سپر ایڈمن کی منظوری کا انتظار کر رہی ہے۔',
  'admin.successBody':
    'آپ ابھی سائن اِن نہیں کر سکتے۔ سپر ایڈمن کی منظوری کے بعد آپ اسی ای میل اور پاس ورڈ سے سائن اِن کر سکیں گے جو آپ نے ابھی فراہم کیے، اور پہلی بار سائن اِن کرنے پر آپ کو اطلاع موصول ہوگی۔',
  'admin.statusLabel': 'حالت:',
  'admin.statusPending': 'منظوری زیرِ التوا',
  'admin.statusNote': '— یہ ڈیٹا بیس میں محفوظ طریقے سے درج ہے۔',
  'admin.goSignIn': 'سائن اِن پر جائیں',
  'admin.publicPortal': 'عوامی شکایت پورٹل',
  'admin.errPassword': 'پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے۔',
  'admin.errMatch': 'پاس ورڈ آپس میں مل نہیں رہے۔',
  'admin.errCnic': 'شناختی کارڈ نمبر بغیر ڈیش کے ٹھیک 13 ہندسوں کا ہونا چاہیے۔',
  'admin.errSubmit': 'درخواست جمع نہیں ہو سکی۔ براہ کرم دوبارہ کوشش کریں۔',

  /* ── Live camera scanner ─────────────────────────────────────────── */
  'camera.micro': 'چہرہ اسکین · اختیاری',
  'camera.title': 'لائیو کیمرہ مماثلت',
  'camera.desc':
    'کیمرہ پائے گئے شخص کی طرف کریں — اگر وہ کسی گمشدہ کیس سے مماثل ہوا تو ہم فوراً بتا دیں گے۔ مماثلت نہ ملے؟ یہاں تصویر لیں یا نیچے سے اپ لوڈ کریں۔',
  'camera.offline': 'کیمرہ آف لائن',
  'camera.scanning': 'اسکین جاری · فریم {frame} — چہرے کو کیمرے میں رکھیں',
  'camera.noFace': 'ابھی تک چہرہ نہیں ملا — قریب آئیں اور روشنی بہتر کریں',
  'camera.start': 'لائیو کیمرہ اسکین شروع کریں',
  'camera.scanAgain': 'دوبارہ اسکین کریں',
  'camera.stop': 'کیمرہ بند کریں',
  'camera.capture': 'تصویر لیں (مماثلت نہیں ملی)',
  'camera.errAccess':
    'کیمرے کی اجازت نہیں ملی یا کیمرہ دستیاب نہیں۔ براؤزر میں کیمرے کی اجازت دیں، یا اس کے بجائے تصویر لیں یا اپ لوڈ کریں۔',
  'camera.attachedNote':
    'لی گئی تصویر آپ کی رپورٹ کے ساتھ منسلک ہے۔ جمع کرانے کے لیے آگے بڑھیں — منتظمین مماثلت کی تصدیق کریں گے اور آپ کا ٹریکنگ آئی ڈی بن جائے گا۔',

  /* ── CNIC type-ahead ─────────────────────────────────────────────── */
  'cnic.suggestionsFooter':
    'اس شناختی کارڈ پر پہلے بھی شکایت درج کی گئی — اپنی تفصیلات خودکار بھرنے کے لیے منتخب کریں',

  /* ── Place type-ahead ────────────────────────────────────────────── */
  'place.placeholder': 'کسی جگہ، علاقے یا شہر کی تلاش…',
  'place.searching': 'جگہیں تلاش کی جا رہی ہیں…',
  'place.none': 'کوئی تجویز نہیں — آپ جگہ کا نام خود بھی لکھ سکتے ہیں۔',
  'place.attribution': 'تجاویز: اوپن اسٹریٹ میپ (نومینیٹم)',

  /* ── Map picker ──────────────────────────────────────────────────── */
  'map.defaultLabel': 'جگہ مقرر کرنے کے لیے نقشے پر کلک کریں (یا نشان کھسکائیں)',
  'map.selected': 'منتخب: {lat}، {lng}',
  'map.none': 'ابھی کوئی جگہ منتخب نہیں کی گئی۔',
};

export const dictionaries: Record<Lang, Record<TKey, string>> = { en, ur };
