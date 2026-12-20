// Site-wide settings. Every value marked TBC needs a real answer before launch.

export const site = {
  name: "Authority",
  instagramHandle: "@authority.members",
  instagramUrl: "https://instagram.com/authority.members",

  contactEmail: "satishacharya741@gmail.com",

  // TBC: launch date
  launchDate: "TBC",
};

// Every city (municipality) in Nepal by province: the 6 metropolitan and 11 sub-metropolitan cities
// and 276 municipalities (Wikipedia, "List of cities in Nepal", Dec 2026). "Chitwan" is not a
// municipality (its city is Bharatpur) but stays, as the places guides and members use it.
// A name used by two municipalities (e.g. Godawari, Madi) is listed once in each province.
export const citiesByProvince = {
  "Koshi Province": ["Arjundhara", "Barahachhetra", "Belaka", "Belbari", "Bhadrapur", "Bhojpur", "Biratnagar", "Birtamod", "Chainpur", "Chaudandigadhi", "Damak", "Deumai", "Dhankuta", "Dharan", "Dharmadevi", "Diktel Rupakot Majhuwagadhi", "Duhabi", "Gauradaha", "Halesi Tuwachung", "Ilam", "Inaruwa", "Itahari", "Kankai", "Katari", "Khandbari", "Laligurans", "Letang", "Madi", "Mahalaxmi", "Mai", "Mechinagar", "Myanglung", "Pakhribas", "Panchkhapan", "Pathari Shanischare", "Phidim", "Phungling", "Ramdhuni", "Rangeli", "Ratuwamai", "Shadananda", "Shivasatakshi", "Siddhicharan", "Solu Dudhkunda", "Sunawarshi", "Sundar Haraincha", "Surunga", "Suryodaya", "Triyuga", "Urlabari"],
  "Madhesh Province": ["Aurahi", "Bagmati", "Bahudarmai", "Balara", "Balawa", "Barahathawa", "Bardibas", "Bhangaha", "Bideha", "Birgunj", "Bodebarsain", "Boudhimai", "Brindaban", "Chandrapur", "Chhireshwarnath", "Dakneshwari", "Dewahi Gonahi", "Dhangadimai", "Dhanushadham", "Gadhimai", "Ganeshman Charanath", "Garuda", "Gaur", "Gaushala", "Godaita", "Golbazar", "Gujara", "Hansapur", "Hanumannagar Kankalini", "Haripur", "Haripurwa", "Hariwan", "Ishnath", "Ishwarpur", "Jaleshwar", "Janakpur", "Jitpursimara", "Kabilasi", "Kalaiya", "Kalyanpur", "Kamala", "Kanchanrup", "Karjanha", "Katahariya", "Khadak", "Kolhabi", "Lahan", "Lalbandi", "Loharpatti", "Madhav Narayan", "Mahagadhimai", "Malangwa", "Manara Shiswa", "Matihani", "Maulapur", "Mirchaiya", "Mithila", "Mithila Bihari", "Nagarain", "Nijgadh", "Pacharauta", "Paroha", "Parsagadhi", "Phatuwa Bijayapur", "Pokhariya", "Rajbiraj", "Rajdevi", "Rajpur", "Ramgopalpur", "Sabaila", "Saptakoshi", "Shahidnagar", "Shambhunath", "Simraungadh", "Siraha", "Sukhipur"],
  "Bagmati Province": ["Banepa", "Barhabise", "Belkotgadhi", "Bhaktapur", "Bharatpur", "Bhimeshwar", "Bidur", "Budhanilkantha", "Chandragiri", "Changunarayan", "Chautara Sangachokgadhi", "Chitwan", "Dakshinkali", "Dhulikhel", "Dhunibeshi", "Dudhauli", "Godawari", "Gokarneshwar", "Hetauda", "Jiri", "Kageshwari-Manohara", "Kalika", "Kamalamai", "Kathmandu", "Khairhani", "Kirtipur", "Lalitpur", "Madhyapur Thimi", "Madi", "Mahalaxmi", "Mandan Deupur", "Manthali", "Melamchi", "Nagarjun", "Namobuddha", "Nilkantha", "Panchkhal", "Paunauti", "Ramechhap", "Rapti", "Ratnanagar", "Shankharapur", "Suryabinayak", "Tarakeshwar", "Thaha", "Tokha"],
  "Gandaki Province": ["Baglung", "Beni", "Besisahar", "Bhanu", "Bhimad", "Bhirkot", "Chapakot", "Devchuli", "Dhorpatan", "Gaindakot", "Galkot", "Galyang", "Gorkha", "Jaimini", "Kawasoti", "Kushma", "Madhya Nepal", "Madhyabindu", "Palungtar", "Phalebas", "Pokhara", "Putalibazar", "Rainas", "Shuklagandaki", "Sundarbazar", "Vyas", "Waling"],
  "Lumbini Province": ["Banganga", "Bansgadhi", "Barbardiya", "Bardaghat", "Bhumikasthan", "Buddhabhumi", "Butwal", "Devdaha", "Ghorahi", "Gulariya", "Kapilvastu", "Kohalpur", "Krishnanagar", "Lamahi", "Lumbini Sanskritik", "Madhuwan", "Maharajganj", "Musikot", "Nepalgunj", "Pyuthan", "Rajapur", "Ramgram", "Rampur", "Resunga", "Rolpa", "Sainamaina", "Sandhikharka", "Shivaraj", "Siddharthanagar", "Sitganga", "Sunawal", "Swargadwari", "Tansen", "Thakurbaba", "Tilottama", "Tulsipur"],
  "Karnali Province": ["Aathabis", "Aathabiskot", "Bagchaur", "Bangad Kupinde", "Bheri", "Bheriganga", "Birendranagar", "Chamunda Bindrasaini", "Chandannath", "Chaurjahari", "Chhayanath Rara", "Chhedagad", "Dullu", "Gurbhakot", "Khandachakra", "Lekbeshi", "Musikot", "Nalgad", "Narayan", "Panchapuri", "Raskot", "Sharada", "Thuli Bheri", "Tilagupha", "Tripura Sundari"],
  "Sudurpashchim Province": ["Amargadhi", "Badimalika", "Bedkot", "Belauri", "Bhajani", "Bhimdatta", "Budhiganga", "Budhinanda", "Bungal", "Dasharathchand", "Dhangadhi", "Dipayal Silgadhi", "Dodhara Chandani", "Gauriganga", "Ghodaghodi", "Godawari", "Jaya Prithvi", "Kamalbazar", "Krishnapur", "Lamki Chuha", "Mahakali", "Mangalsen", "Melauli", "Panchadewal Binayak", "Parshuram", "Patan", "Puchaudi", "Punarbas", "Sanphebagar", "Shailyashikhar", "Shikhar", "Shuklaphanta", "Tikapur", "Tribeni"],
} as const;

/** The cities members pick first: the metropolitan cities and the places guides' cities. */
export const mainCities = ["Kathmandu", "Lalitpur", "Bhaktapur", "Pokhara", "Chitwan", "Bharatpur", "Biratnagar", "Birgunj", "Butwal", "Dharan", "Itahari", "Janakpur", "Hetauda", "Nepalgunj", "Dhangadhi"] as const;

/** A member's city: any city in Nepal, A to Z. */
export const cities = [...new Set(Object.values(citiesByProvince).flat())].sort() as unknown as readonly [string, ...string[]];

/** The cities Authority is based in (the home page intro) and the place guides cover. */
export const featuredCities = ["Kathmandu", "Chitwan", "Pokhara"] as const;


/** Register form: how many events outside their own city someone could attend a year. */
export const eventsOutsideOptions = ["None", "1–2", "3–5", "6 or more"] as const;

export const perks = ["Discounts", "Events", "Meeting people", "Being featured", "Collaborations", "The magazine"] as const;

/** Onboarding price question: what someone would pay per month for membership. */
export const priceOptions = ["Nothing, only if free", "Under NPR 500", "NPR 500–1,000", "NPR 1,000–2,000", "Over NPR 2,000"] as const;

export const helpOptions = ["Yes, I'd like to help", "Maybe, tell me more", "No, just as a member"] as const;

/** Days before expiry when the dashboard starts showing a renewal reminder. */
export const RENEWAL_REMINDER_DAYS = 7;

/** Members can edit a message they sent for this long, as on Instagram. Unsending works any time. */
export const MESSAGE_EDIT_MINUTES = 15;

/** localStorage: someone has signed in on this browser, so they have an account and never see "Register your interest". */
export const HAS_ACCOUNT_KEY = "authority-account";

/** The longest "About you" a member can write (Account → About you). */
export const BIO_MAX = 300;

/** The emoji a member can react to a message with, in the order the picker shows them. */
export const REACTION_EMOJI = ["❤️", "😂", "😮", "😢", "🙏", "👍"] as const;

// The public interest form (components/Inquiry.tsx), following the landing-page
// workplan. The server validates answers against these lists, so edit them here only.
// It reuses cities and helpOptions from above.
export const inquiryFields = ["Fashion", "Food", "Hospitality", "Travel", "Creative", "Student", "Other"] as const;

export const contributionOptions = ["Writing", "Photography", "Venues", "Brand connections", "Styling", "Other"] as const;

/** Where a sign-up came from, read from ?utm_source= / ?ref= or the referring site. */
export const inquirySources = ["Instagram", "TikTok", "Facebook", "Referral", "Search", "Direct", "Other"] as const;

/**
 * The first event. Set reserved to a real number to show the seat counter
 * ("25 of 40 seats reserved"); while it is null the page says reservations open soon.
 */
export const issueDrop = {
  seats: 40, // TBC
  reserved: null as number | null,
  venue: "A partner venue in Kathmandu", // TBC: name the venue once confirmed
};

/** Founding partners. Empty slots show as "coming soon" up to partnerSlots. */
export const partners: { name: string; kind: string; href?: string }[] = [];
export const partnerSlots = 6;

/** TBC: success targets for the interest test, set before launch (shown in admin). */
export const successTarget = { signups: 200, helpers: 20 };

/** The Request Desk (concierge) in the app. The server validates against this list. */
export const conciergeCategories = [
  "Dining",
  "Stays",
  "Experiences",
  "Fashion and finds",
  "Travel and itineraries",
  "Introductions",
  "Something else",
] as const;
