export const SAMPLE_PROMPTS = [
  {
    id: 'mother-mr',
    label: 'आई — १० पर्यंत स्टेशन',
    text: 'आईला १० पर्यंत घरून स्टेशनला जायचं आहे, जास्त चालता येत नाही',
  },
  {
    id: 'student-en',
    label: 'Student — ₹120 budget',
    text: 'From home to railway station by 10:00, budget ₹120',
  },
  {
    id: 'hindi-basic',
    label: 'हिंदी — १० बजे स्टेशन',
    text: 'सुबह 10 बजे तक घर से रेलवे स्टेशन जाना है, कम चलना है',
  },
];

export const STATUS_COPY = {
  OK: {
    badge: 'BUS + BACKUP READY',
    titleMr: 'बसने जाणे शक्य आहे. पर्यायी रिक्षा तयार ठेवा.',
    titleEn: 'You have time to follow the bus plan. Keep the auto backup ready.',
  },
  BACKUP_ONLY: {
    badge: 'TAKE AUTO NOW',
    titleMr: 'बसची वाट पाहण्यास उशीर झाला आहे. आता रिक्षा घ्या.',
    titleEn: 'It is too late to start the bus plan. Take the backup auto now.',
  },
  TIGHT: {
    badge: 'SHORT MARGIN',
    titleMr: 'रिक्षाने वेळेवर पोहोचता येईल, पण हातात कमी वेळ आहे.',
    titleEn: 'The backup auto may still get you there, but the safety margin is short.',
  },
  TOO_LATE: {
    badge: 'TOO LATE FOR DEADLINE',
    titleMr: 'दिलेल्या वेळेत पोहोचणे शक्य नाही. सर्वात लवकरचा अंदाज खाली दिला आहे.',
    titleEn: 'Neither plan meets your arrival deadline. Here is the earliest estimated arrival.',
  },
};

export const WARNING_COPY = {
  SHORT_WAIT: {
    title: 'Short bus wait window',
    detail: 'A bus may not be due in time before the switch deadline. Be ready to take an auto.',
  },
  SHORT_MARGIN: {
    title: 'Little spare time left',
    detail: 'Any traffic delay could push arrival past your deadline.',
  },
  LESS_WALKING_AUTO: {
    title: 'Auto chosen for less walking',
    detail: 'The bus route requires more than 15 minutes of walking, so a direct auto is shown instead.',
  },
  BACKUP_OVER_BUDGET: {
    title: 'Backup auto is above your max fare',
    detail: 'The estimated auto fare exceeds the budget you entered. Keep extra cash/UPI ready just in case.',
  },
};

export const LABEL_COPY = {
  TIMETABLE: {
    text: 'TIMETABLE',
    mr: 'वेळापत्रकानुसार',
    hint: 'Based on recorded schedule, not real-time arrival.',
  },
  ESTIMATE: {
    text: 'ESTIMATE',
    mr: 'अंदाजे',
    hint: 'Estimated time or fare, not a promise.',
  },
  UNKNOWN: {
    text: 'UNKNOWN',
    mr: 'माहिती अजून तपासलेली नाही',
    hint: 'Not verified yet.',
  },
};

export const REACHED_MESSAGE_MR = 'मी सुखरूप पोहोचलो आहे.';

export function buildCardShareUrl(cardData) {
  const encoded = encodeURIComponent(JSON.stringify(cardData));
  return `${window.location.origin}/card#${encoded}`;
}

export function buildWhatsAppShareUrl(cardData) {
  const cardUrl = buildCardShareUrl(cardData);
  const message = `${cardData.shareText}\n\n${cardUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function buildReachedUrl() {
  return `https://wa.me/?text=${encodeURIComponent(REACHED_MESSAGE_MR)}`;
}

export function decodeCardFromHash(hash) {
  if (!hash || hash === '#') {
    return { card: null, error: 'missing' };
  }
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!raw.trim()) {
    return { card: null, error: 'missing' };
  }
  try {
    const parsed = JSON.parse(decodeURIComponent(raw));
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.title !== 'string' ||
      !Array.isArray(parsed.lines) ||
      typeof parsed.shareText !== 'string'
    ) {
      return { card: null, error: 'invalid' };
    }
    return { card: parsed, error: null };
  } catch {
    return { card: null, error: 'invalid' };
  }
}
