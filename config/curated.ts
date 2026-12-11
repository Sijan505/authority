// Starter Authority picks: well-known upscale places in each city, matched to their real
// OpenStreetMap entries (IDs checked against OpenStreetMap in Nov 2026). They're added once per
// section and city, the first time it's opened; after that, Admin → Places is in charge
// (add, remove, reorder, notes). Editing this list doesn't change picks already added.
//
// These are Authority's editorial choice, labelled "Authority pick", never "rated".
// Gaas and Kapas follow their ranked lists below instead.

import type { BrowseCity } from "@/config/places";

/** Baas starter picks. Gaas and Kapas use their ranked lists below instead. */
export const starterPicks: Record<`${BrowseCity}|baas`, string[]> = {
  "Kathmandu|baas": [
    "w120435367", // Dwarika's Hotel
    "n6149392487", // Hyatt Regency Kathmandu
    "n7722402943", // Kathmandu Marriott Hotel
    "w1037888591", // Soaltee Hotel
    "w1316671464", // Hilton Kathmandu
    "w326315135", // Yak & Yeti
    "w918106900", // The Malla Hotel
    "w310927859", // Gokarna Forest Resort
    "n1390371550", // Radisson Hotel Kathmandu
    "n8524212393", // Aloft by Marriott Kathmandu Thamel
  ],
  "Pokhara|baas": [
    "w369194643", // Temple Tree Resort & Spa
    "w404670071", // Pokhara Grande Hotel
    "w433245732", // The Pavilions Himalayas
    "w120638652", // Hotel Barahi
    "w338653865", // Waterfront Resort
    "w203864524", // Mount Kailash Resort
    "w388220548", // Phulbari Hotel
    "w366662853", // Atithi Resort & Spa
  ],
  "Chitwan|baas": [
    "n3741083586", // Barahi Jungle Lodge
    "w779098725", // Jungle Villa Resort
    "n1329314640", // Green Park Resort
    "w442872488", // Hotel River Crown
    "n1036992010", // Chitwan Forest Resort
    "n3673012564", // Landmark Forest Park
  ],
};

// Gaas: only the highly rated cafés, bakeries, restaurants and fine dining venues listed here
// appear in Gaas lists and detail pages, city by city. Anything else (including picks an
// admin made earlier) is left out. The category is set here, because OpenStreetMap has no
// "fine dining" tag. After any change to this list, the next visit makes every listed place an
// Authority pick in list order (replacing admin reordering); removing one takes it out straight away.

export type GaasCategory = "cafe" | "bakery" | "restaurant" | "fine-dining";

/**
 * `id` is the OpenStreetMap ID (n123, w123), or for a place Authority verified that
 * OpenStreetMap doesn't have, an "a-" ID (a-chitwan-bajeko-machha-mahal) with the name and
 * area (its address) shown as-is and no OpenStreetMap link. An "a-" place may also give its
 * phone and map position (lat, lng), which show its distance; without them it has neither.
 */
export type ListEntry<C extends string = string> = { id: string; name: string; category: C; area?: string; phone?: string; lat?: number; lng?: number };
export type GaasEntry = ListEntry<GaasCategory>;

// In Authority's ranked order (each place once; a place also listed as fine dining is
// labelled fine dining). OpenStreetMap IDs were matched by name and area in Nov 2026. "a-"
// places were verified by Authority but aren't on OpenStreetMap: they show the name and
// area given here, with no distance and no OpenStreetMap link.
export const gaasList: Record<BrowseCity, GaasEntry[]> = {
  // Addresses, phones and map positions from Authority's Chitwan places sheet (Dec 2026).
  Chitwan: [
    { id: "a-chitwan-coffee-o-clock-roastery-cafe", name: "Coffee O’Clock Roastery & Cafe", category: "cafe", area: "Mills Area, Kshetrapur, Bharatpur Rd, Bharatpur 44207", phone: "+977 980-7266684", lat: 27.691, lng: 84.4296 },
    { id: "a-chitwan-chitwan-barista-academy", name: "Chitwan Barista Academy", category: "cafe", area: "MCPJ+7W2, Bharatpur 44207", phone: "+977 985-5071348", lat: 27.6856, lng: 84.4323 },
    { id: "a-chitwan-fine-diners-cafe", name: "Fine Diners Cafe", category: "fine-dining", area: "Pabitra Chowk, Synergy Rd, Bharatpur 44207", phone: "+977 986-7612449", lat: 27.6898, lng: 84.4362 },
    { id: "a-chitwan-caffeophilia-bharatpur", name: "Caffeophilia Bharatpur", category: "cafe", area: "Lions Chowk, beside Expert Education, Bharatpur 44600", phone: "+977 56-511825", lat: 27.6874, lng: 84.4267 },
    { id: "a-chitwan-ama-garden-cafe", name: "Ama Garden Cafe", category: "cafe", area: "MCMM+GMM, Ratnanagar 6, Bachaulli 44200", phone: "+977 984-3806134", lat: 27.6838, lng: 84.4342 },
    { id: "a-chitwan-art-cafe", name: "Art Cafe", category: "cafe", area: "Sauraha Road, Ratnanagar 44200", phone: "+977 980-7256256", lat: 27.5812, lng: 84.4942 },
    { id: "a-chitwan-finebaked-by-fine-diners", name: "Finebaked by Fine Diners", category: "bakery", area: "MCVH+649, Bharatpur 44200", phone: "+977 985-5015825", lat: 27.6931, lng: 84.4278 },
    { id: "a-chitwan-hamro-bakery-shop-bishalchowk", name: "Hamro Bakery Shop (Bishalchowk)", category: "bakery", area: "11 Bishal Marga, Bharatpur 44200", phone: "+977 970-2663750", lat: 27.692, lng: 84.4414 },
    { id: "a-chitwan-hamro-bakery-shop", name: "Hamro Bakery Shop (Hakimchowk)", category: "bakery", area: "MC9P+74M, Bharatpur 44207", phone: "+977 986-5009581", lat: 27.6682, lng: 84.4353 },
    { id: "a-chitwan-hamro-bakery-synergy-chowk", name: "Hamro Bakery Synergy Chowk", category: "bakery", area: "MCQJ+8W3, Bharatpur 44200", phone: "+977 982-1207163", lat: 27.6883, lng: 84.4323 },
    { id: "a-chitwan-hamro-bakery", name: "Hamro Bakery", category: "bakery", area: "Belchowk Road, Bharatpur 44207", lat: 27.6916, lng: 84.4213 },
    { id: "a-chitwan-shree-pariwar-pawroti-udyog", name: "Shree Pariwar Pawroti Udyog", category: "bakery", area: "Pragati Path, Bharatpur 44207", phone: "+977 56-596351", lat: 27.6989, lng: 84.4262 },
    { id: "a-chitwan-chitwan-cake-house", name: "Chitwan Cake House", category: "bakery", area: "Bharatpur 44200", phone: "+977 984-5501223", lat: 27.6837, lng: 84.4329 },
    { id: "a-chitwan-bajeko-machha-mahal", name: "Bajeko Machha Mahal", category: "restaurant", area: "MCQR+47V, Bharatpur 44200", phone: "+977 985-6000555", lat: 27.6879, lng: 84.4407 },
    { id: "a-chitwan-yappari-steak-2", name: "Yappari Steak 2", category: "fine-dining", area: "CMS Road, Bharatpur 44200", phone: "+977 976-1734044", lat: 27.6853, lng: 84.4352 },
    { id: "a-chitwan-rodem-korean-food", name: "RODEM Korean Food", category: "restaurant", area: "MCQP+72X, Dhungana Chowk, Bharatpur 44207", phone: "+977 974-9860544", lat: 27.6883, lng: 84.435 },
    { id: "a-chitwan-bhajju-chulo-newari-restaurant", name: "Bhajju Chulo Newari Restaurant", category: "restaurant", area: "MCHQ+9P9, Bypass Rd, Bharatpur 44207", phone: "+977 984-0316064", lat: 27.6783, lng: 84.4393 },
    // On OpenStreetMap: its address, phone and position come from there.
    { id: "n4423791495", name: "KC's Restaurant & Home", category: "restaurant" },
    { id: "a-chitwan-royal-kitchen-bar", name: "Royal Kitchen & Bar", category: "fine-dining", area: "Ratnanagar 44204 (Sauraha)", phone: "+977 985-5019226", lat: 27.5791, lng: 84.494 },
    { id: "a-chitwan-friends-cafe", name: "Friends Cafe", category: "restaurant", area: "HFJV+MP8, Ratnanagar 44200 (Sauraha)", phone: "+977 56-580403", lat: 27.5817, lng: 84.4943 },
    { id: "a-chitwan-kisan-chulo", name: "KISAN CHULO", category: "restaurant", area: "12 Rhinotal Road, Bharatpur 44200", phone: "+977 974-4258116", lat: 27.674, lng: 84.4575 },
    { id: "a-chitwan-mist-garden", name: "Mist Garden", category: "fine-dining", area: "MC6R+8RF, playground area, Bharatpur 44200", phone: "+977 985-5085139", lat: 27.6608, lng: 84.442 },
    { id: "a-chitwan-kausi-lounge", name: "Kausi Lounge", category: "fine-dining", area: "MCQG+848, Bharatpur 44200", lat: 27.6883, lng: 84.4253 },
    { id: "a-chitwan-the-fusion-restaurant", name: "The Fusion Restaurant", category: "fine-dining", area: "No. 10, Bharatpur 44207", phone: "+977 984-0138447", lat: 27.6841, lng: 84.4339 },
  ],
  Kathmandu: [
    { id: "n6127734788", name: "Yala Cafe & Coffee Shop", category: "cafe" },
    { id: "a-kathmandu-mira-s-coffee", name: "Mira's Coffee", category: "cafe" },
    { id: "a-kathmandu-himalayan-arabica-beans-coffee", name: "Himalayan Arabica Beans Coffee", category: "cafe" },
    { id: "n4774250522", name: "Himalayan Java Coffee, Thamel", category: "cafe" },
    { id: "a-kathmandu-caffeophilia", name: "Caffeophilia", category: "cafe", area: "Durbar Marg" },
    { id: "a-kathmandu-mountbrew-coffee", name: "MountBrew Coffee", category: "cafe" },
    { id: "n8696390272", name: "Rise & Grind Coffee", category: "cafe" },
    { id: "a-kathmandu-cycle-coffee-co", name: "Cycle Coffee Co", category: "cafe" },
    { id: "a-kathmandu-five10-cafe", name: "Five10 Cafe", category: "cafe" },
    { id: "a-kathmandu-avocado-cafe", name: "Avocado Cafe", category: "cafe", area: "Thamel" },
    { id: "n10013318128", name: "Utpala Cafe", category: "cafe" },
    { id: "n2520619641", name: "Cafe Soma", category: "cafe" },
    { id: "w194871303", name: "Kaiser Cafe", category: "cafe" },
    { id: "n11262180949", name: "Apricus Cafe", category: "cafe" },
    { id: "a-kathmandu-hity-cafe", name: "Hity Cafe", category: "cafe" },
    { id: "a-kathmandu-coffee-beans-cafe", name: "Coffee Beans Cafe", category: "cafe" },
    { id: "w1108276897", name: "The Bakery Cafe, Baneshwor", category: "cafe" },
    { id: "n11363990194", name: "FiLLi Cafe, Lazimpat", category: "cafe" },
    { id: "a-kathmandu-ananda-tree-house-cafe", name: "Ananda Tree House Cafe", category: "cafe" },
    { id: "n7001390285", name: "French Creperie Kathmandu", category: "cafe" },
    { id: "n8699925682", name: "Pumpernickel Bakery", category: "bakery" },
    { id: "n8697027792", name: "Trisara The Baking Factory, Thamel", category: "bakery" },
    { id: "a-kathmandu-the-midpoint-bakery", name: "The Midpoint Bakery", category: "bakery" },
    { id: "n11804484770", name: "Carpe Diem Lounge & Bakery", category: "bakery" },
    { id: "a-kathmandu-bubbles-berries", name: "Bubbles & Berries", category: "bakery" },
    { id: "a-kathmandu-kafemandu", name: "Kafemandu", category: "bakery" },
    { id: "n1350468459", name: "Patan Museum Cafe", category: "bakery" },
    { id: "a-kathmandu-jasper-restaurant", name: "Jasper Restaurant", category: "restaurant" },
    { id: "a-kathmandu-walnut-bistro", name: "Walnut Bistro", category: "fine-dining" },
    { id: "a-kathmandu-spice-room", name: "Spice Room", category: "fine-dining" },
    { id: "n13261782602", name: "The Chimney Restaurant", category: "fine-dining" },
    { id: "n6984580886", name: "Roadhouse Cafe, Thamel", category: "restaurant" },
    { id: "n12675767201", name: "Kathmandu Grill Restaurant & Wine Bar", category: "fine-dining" },
    { id: "n1937718371", name: "Bagaicha", category: "fine-dining" },
    { id: "a-kathmandu-dae-jang-geum-korean-restaurant", name: "Dae Jang Geum Korean Restaurant", category: "restaurant" },
    { id: "a-kathmandu-sanchyan-ramen-japanese-restaurant", name: "Sanchyan Ramen Japanese Restaurant", category: "restaurant" },
    { id: "n6292867585", name: "Nagomi Japanese Restaurant", category: "restaurant" },
    { id: "n12734108101", name: "Green Villy Restaurant", category: "restaurant" },
    { id: "n5477835021", name: "Forest & Plate", category: "restaurant" },
    { id: "a-kathmandu-regal-flavors-restro-bar", name: "Regal Flavors Restro & Bar", category: "restaurant" },
    { id: "n5288857021", name: "Newa Mo:Mo Restaurant", category: "restaurant" },
    { id: "a-kathmandu-bagaan-thakali-kitchen", name: "Bagaan Thakali Kitchen", category: "restaurant" },
    { id: "a-kathmandu-paru-thakali-kitchen", name: "Paru Thakali Kitchen", category: "restaurant" },
    { id: "n3428158794", name: "Mezze by Roadhouse", category: "restaurant" },
    { id: "n4861124321", name: "Yangling Tibetan Restaurant", category: "restaurant" },
    { id: "n8696860197", name: "Third Eye Restaurant", category: "restaurant" },
    { id: "n3722266451", name: "Chez Caroline", category: "fine-dining" },
    { id: "a-kathmandu-vinoliva-restaurant-bar", name: "Vinoliva Restaurant & Bar", category: "fine-dining" },
    { id: "a-kathmandu-nepalaya-rooftop-restaurant", name: "Nepalaya Rooftop Restaurant", category: "fine-dining" },
    { id: "a-kathmandu-samaya-rooftop-garden", name: "Samaya Rooftop Garden", category: "fine-dining" },
  ],
  Pokhara: [
    { id: "n13120575620", name: "Coffee Craft Pokhara", category: "cafe" },
    { id: "n13118720690", name: "Nako Cafe", category: "cafe" },
    { id: "a-pokhara-mirmire", name: "Mirmire", category: "cafe" },
    { id: "a-pokhara-cdh-coffee-de-himalayas", name: "CDH Coffee De Himalayas", category: "cafe" },
    { id: "a-pokhara-lake-city-cafe", name: "Lake City Cafe", category: "cafe" },
    { id: "a-pokhara-drip-coffee-bar", name: "Drip Coffee Bar", category: "cafe" },
    { id: "a-pokhara-machhapuchhre-organic-coffee", name: "Machhapuchhre Organic Coffee", category: "cafe" },
    { id: "a-pokhara-pokhara-coffee-roastery", name: "Pokhara Coffee Roastery", category: "cafe" },
    { id: "a-pokhara-cafe-camellia", name: "Cafe Camellia", category: "cafe" },
    { id: "n3166136487", name: "AM/PM Organic Cafe", category: "cafe" },
    { id: "a-pokhara-metro-crepes-coffee", name: "METRO Crêpes & Coffee", category: "cafe" },
    { id: "n4409617192", name: "Perky Beans Cafe", category: "cafe" },
    { id: "n4934513526", name: "The Juicery Cafe", category: "cafe" },
    { id: "n4704832593", name: "White Rabbit Coffee", category: "cafe" },
    { id: "a-pokhara-straw-the-cafe", name: "Straw The Cafe", category: "cafe" },
    { id: "a-pokhara-readers-cafe", name: "Readers Cafe", category: "cafe" },
    { id: "a-pokhara-cafe-bee", name: "Cafe Bee", category: "cafe" },
    { id: "a-pokhara-brew-seven-coffee-house", name: "Brew Seven Coffee House", category: "cafe" },
    { id: "a-pokhara-nature-s-beans-cafe", name: "Nature's Beans Cafe", category: "cafe" },
    { id: "n4201550389", name: "Organic Java Coffee House", category: "cafe" },
    { id: "a-pokhara-the-mandala-cafe", name: "The Mandala Cafe", category: "cafe" },
    { id: "n7168231753", name: "Soul Origin Cafe & Restaurant", category: "cafe" },
    { id: "a-pokhara-california-garden", name: "California Garden", category: "cafe" },
    { id: "a-pokhara-cafe-9-bi-ju", name: "Cafe 9 Bi-jū", category: "cafe" },
    { id: "n13347549278", name: "Khim's Cafe", category: "cafe" },
    { id: "a-pokhara-belle-lyipa-bakery", name: "Bèllè Lyìpá Bakery", category: "bakery" },
    { id: "n4791365939", name: "Sheela Bakery", category: "bakery" },
    { id: "n5521786642", name: "Twelve Baskets Bakery Cafe", category: "bakery" },
    { id: "a-pokhara-7-days-cafe-and-bakery", name: "7 Days Cafe and Bakery", category: "bakery" },
    { id: "a-pokhara-classic-bake-house-coffee-shop-restaurant", name: "Classic Bake House Coffee Shop & Restaurant", category: "bakery" },
    { id: "a-pokhara-highland-by-annapurna-bakery", name: "Highland by Annapurna Bakery", category: "bakery" },
    { id: "a-pokhara-gyan-bakery", name: "Gyan Bakery", category: "bakery" },
    { id: "w420495828", name: "Bro Bakery", category: "bakery" },
    { id: "n5094186022", name: "Amrit Bakery (Cake Gallery)", category: "bakery" },
    { id: "n4268242366", name: "Hot Sandwich Corner & Cheese Shop", category: "bakery" },
    { id: "n5412522921", name: "Fresh Elements Restaurant & Bar", category: "fine-dining" },
    { id: "n4905255422", name: "Byanjan Restaurant", category: "fine-dining" },
    { id: "n4800800626", name: "Utopia Garden & Snacks Bar", category: "fine-dining" },
    { id: "n4707636096", name: "Roadhouse Cafe Pokhara", category: "restaurant" },
    { id: "n4450119299", name: "French Creperie Pokhara", category: "restaurant" },
    { id: "n6068578717", name: "Little Windows", category: "restaurant" },
    { id: "a-pokhara-relax-kitchen-bar", name: "Relax Kitchen & Bar", category: "restaurant" },
    { id: "n4782221318", name: "Sweet Memories Restaurant", category: "restaurant" },
    { id: "a-pokhara-daura-thakali-pokhara", name: "Daura Thakali Pokhara", category: "restaurant" },
    { id: "a-pokhara-cheli-thakali", name: "Cheli Thakali", category: "restaurant" },
    { id: "a-pokhara-sherpa-kitchen-restaurant-bar", name: "Sherpa Kitchen Restaurant & Bar", category: "restaurant" },
    { id: "a-pokhara-silk-road-restaurant-bar", name: "Silk Road Restaurant & Bar", category: "restaurant" },
    { id: "a-pokhara-nirvana-restaurant-bar", name: "Nirvana Restaurant & Bar", category: "restaurant" },
    { id: "a-pokhara-rice-garden-restaurant-bar", name: "Rice Garden Restaurant & Bar", category: "restaurant" },
    { id: "n5537615880", name: "Moondance Restaurant & Bar", category: "restaurant" },
    { id: "a-pokhara-red-brick-bar-grill", name: "Red Brick Bar & Grill", category: "restaurant" },
    { id: "a-pokhara-fire-pizza-pokhara", name: "Fire Pizza Pokhara", category: "restaurant" },
    { id: "a-pokhara-nanglo-thakali-bhancha-ghar", name: "Nanglo Thakali Bhancha Ghar", category: "restaurant" },
    { id: "a-pokhara-flying-spirit-organic-kitchen", name: "Flying Spirit Organic Kitchen", category: "restaurant" },
    { id: "a-pokhara-site-restaurant-bar", name: "Site Restaurant & Bar", category: "fine-dining" },
    { id: "a-pokhara-open-house-restro-lounge-bar", name: "Open House Restro & Lounge Bar", category: "fine-dining" },
    { id: "n13070159537", name: "The Grounds by Majestic Lakefront", category: "fine-dining" },
    { id: "n3637654265", name: "Trisara Pokhara", category: "fine-dining" },
    { id: "w486538115", name: "MED 5 Restaurant", category: "fine-dining" },
    { id: "a-pokhara-anaki-restaurant-bar", name: "Anaki Restaurant & Bar", category: "fine-dining" },
    { id: "a-pokhara-tripura-lounge-bar", name: "Tripura Lounge Bar", category: "fine-dining" },
    { id: "a-pokhara-paradiso-pokhara", name: "Paradiso Pokhara", category: "fine-dining" },
    { id: "a-pokhara-boat-house-gastropub", name: "Boat House Gastropub", category: "fine-dining" },
    { id: "n4688687989", name: "Krazy Gecko Bar & Restaurant", category: "fine-dining" },
    { id: "a-pokhara-vrikshya-cafe-restaurant-bar", name: "Vrikshya Cafe Restaurant & Bar", category: "fine-dining" },
    { id: "a-pokhara-the-one", name: "The One", category: "fine-dining" },
  ],
};

// Kapas: only the stores listed here appear in Kapas lists and detail pages, city by city, in
// this order (the stores Authority prioritises first in each category). It works like the Gaas
// list: entries follow the same ID rules, and the category is set here. A store in two
// categories of Authority's directory is listed once, under the first. OpenStreetMap IDs were
// matched by name and area in Dec 2026; most of these stores aren't on OpenStreetMap yet.

export type KapasCategory = "premium" | "suits" | "unique";

export const kapasList: Record<BrowseCity, ListEntry<KapasCategory>[]> = {
  Chitwan: [
    { id: "a-chitwan-lavish-house-of-fashion", name: "Lavish House of Fashion", category: "premium" },
    { id: "a-chitwan-co-say-lee-fashion-wear", name: "Co.Say.Lee Fashion Wear", category: "premium" },
    { id: "a-chitwan-glamazone-fashion-wear", name: "Glamazone Fashion Wear", category: "premium" },
    { id: "a-chitwan-the-69-outfitters", name: "The 69 Outfitters", category: "premium" },
    { id: "a-chitwan-chitwan-boutique-collection", name: "Chitwan Boutique Collection", category: "premium" },
    { id: "a-chitwan-piya-emporium", name: "Piya Emporium", category: "premium", area: "Narayanghat" },
    { id: "a-chitwan-suit-your-self", name: "Suit Your Self", category: "premium", area: "Narayanghat" },
    { id: "a-chitwan-mesmerize", name: "Mesmerize", category: "premium", area: "Narayanghat" },
    { id: "a-chitwan-star-collection", name: "Star Collection", category: "premium", area: "Narayanghat" },
    { id: "a-chitwan-bhat-bhateni-fashion-section", name: "Bhat-Bhateni Super Market (fashion section)", category: "premium" },
    { id: "a-chitwan-goodwill-suit", name: "Goodwill Suit (Goodwill Shirting & Suiting)", category: "suits" },
    { id: "a-chitwan-the-raymond-shop", name: "The Raymond Shop Chitwan", category: "suits" },
    { id: "a-chitwan-coat-pent-gallery", name: "Coat Pent Gallery (Oswal Kapada Pasal)", category: "suits" },
    { id: "a-chitwan-b-hancy-tailoring", name: "B-Hancy Tailoring Shirting & Suiting Centre", category: "suits" },
    { id: "a-chitwan-kathmandu-tailors", name: "Kathmandu Tailors & Shirting Suiting Place", category: "suits" },
    { id: "a-chitwan-sarba-shrestha-tailoring-centre", name: "Sarba Shrestha Tailoring Centre", category: "suits" },
    { id: "a-chitwan-urban-nest-boutique", name: "Urban Nest Boutique & Rental Shop", category: "unique" },
    { id: "a-chitwan-chitra-katha-boutique", name: "Chitra Katha Boutique & Training Centre", category: "unique" },
    { id: "a-chitwan-gauri-collection", name: "Gauri Collection", category: "unique" },
    { id: "a-chitwan-punah-thrift", name: "Punah Thrift", category: "unique" },
  ],
  Kathmandu: [
    { id: "a-kathmandu-kallisto-designs", name: "Kallisto Designs", category: "premium" },
    { id: "a-kathmandu-mishus-fashion-house", name: "MISHUS Fashion House", category: "premium" },
    { id: "a-kathmandu-inspire-fashion-studio", name: "Inspire Fashion Studio", category: "premium" },
    { id: "a-kathmandu-siwangi-pradhan", name: "Siwangi Pradhan", category: "premium" },
    { id: "a-kathmandu-manish-rai-studio", name: "Manish Rai Studio", category: "premium" },
    { id: "a-kathmandu-yubi-thapa", name: "Yubi Thapa", category: "premium" },
    { id: "a-kathmandu-muku", name: "Muku", category: "premium" },
    { id: "a-kathmandu-asmara-fashion", name: "Asmara Fashion", category: "premium" },
    { id: "a-kathmandu-sanskriti-designers-wardrobe", name: "Sanskriti Designer's Wardrobe", category: "premium" },
    { id: "a-kathmandu-costume-boutique", name: "Costume Boutique", category: "premium" },
    { id: "a-kathmandu-craze-fashion-house", name: "Craze Fashion House & Boutique", category: "premium" },
    { id: "a-kathmandu-designers-clotheline", name: "Designers Clotheline", category: "premium" },
    { id: "a-kathmandu-the-new-age-fashion-center", name: "The New Age Fashion Center", category: "premium" },
    { id: "n4961425323", name: "United Colors of Benetton", category: "premium" },
    { id: "a-kathmandu-humanfit", name: "HumanFit", category: "premium" },
    { id: "a-kathmandu-the-suit-studio", name: "The Suit Studio", category: "suits" },
    { id: "w1497595316", name: "The Designer Tailors, Kanti Path", category: "suits" },
    { id: "w1335297382", name: "The Designer Tailors, Lagankhel", category: "suits" },
    { id: "a-kathmandu-mds-bespoke-tailor", name: "MD's Bespoke Tailor", category: "suits" },
    { id: "a-kathmandu-empire-collection", name: "Empire Collection", category: "suits" },
    { id: "a-kathmandu-suitology-luxury", name: "Suitology Luxury", category: "suits" },
    { id: "a-kathmandu-kayoze", name: "KAYOZE", category: "suits", area: "Durbar Marg" },
    { id: "a-kathmandu-new-in-style-tailor", name: "New In Style Tailor", category: "suits" },
    { id: "n9969484743", name: "Mero Tailors, Bagbazar", category: "suits" },
    { id: "a-kathmandu-mero-tailors-samakhusi", name: "Mero Tailors", category: "suits", area: "Samakhusi" },
    { id: "a-kathmandu-xcellent-shirting-suiting", name: "Xcellent Shirting Suiting", category: "suits" },
    { id: "a-kathmandu-suitmala", name: "Suitmala", category: "suits" },
    { id: "a-kathmandu-goodluck-tailors", name: "Goodluck Tailors – Suit Specialist", category: "suits" },
    { id: "a-kathmandu-6k-thrifts", name: "6K Thrifts", category: "unique" },
    { id: "a-kathmandu-collectors-corner", name: "Collectors Corner", category: "unique" },
    { id: "a-kathmandu-closet", name: "Closet", category: "unique" },
    { id: "a-kathmandu-colour-crazy", name: "Colour Crazy", category: "unique" },
    { id: "a-kathmandu-royal-boutique", name: "Royal Boutique", category: "unique" },
    { id: "a-kathmandu-didis-boutique-for-women", name: "Didi's Boutique for Women", category: "unique" },
    { id: "a-kathmandu-the-bahinis-boutique", name: "The Bahini's Boutique Craft & Jewellery", category: "unique" },
    { id: "a-kathmandu-sarthak-fashion-boutique", name: "Sarthak Fashion Boutique", category: "unique" },
    { id: "a-kathmandu-trendy-fashion", name: "Trendy Fashion", category: "unique" },
    { id: "a-kathmandu-utkrista-fashion", name: "Utkrista Fashion", category: "unique" },
    { id: "a-kathmandu-vastra-kurta-collection", name: "Vastra Kurta Collection", category: "unique" },
    { id: "a-kathmandu-zordozi-boutique", name: "Zordozi Boutique", category: "unique" },
  ],
  Pokhara: [
    { id: "a-pokhara-united-colors-of-benetton", name: "United Colors of Benetton", category: "premium" },
    { id: "n5425992837", name: "Fashion Park", category: "premium" },
    { id: "a-pokhara-spot-fashion", name: "Spot Fashion", category: "premium" },
    { id: "a-pokhara-asal-look-in", name: "ASAL LOOK IN", category: "premium" },
    { id: "a-pokhara-top-fashion-house", name: "Top Fashion House", category: "premium" },
    { id: "a-pokhara-salinas-fashion", name: "Salina's Fashion", category: "premium" },
    { id: "a-pokhara-singapore-top-fashion", name: "Singapore Top Fashion", category: "premium" },
    { id: "a-pokhara-soaltee-suit", name: "Soaltee Suit", category: "suits" },
    { id: "a-pokhara-classic-suits-pokhara", name: "Classic Suits Pokhara", category: "suits" },
    { id: "a-pokhara-season-costume-tailoring", name: "Season Costume Tailoring", category: "suits" },
    { id: "a-pokhara-complete-suits", name: "Complete Suits & Customized Tailoring", category: "suits" },
    { id: "a-pokhara-glamours-tailoring", name: "Glamours Tailoring", category: "suits" },
    { id: "a-pokhara-young-style-tailors", name: "Young Style Tailors", category: "suits" },
    { id: "a-pokhara-haashtag-thrift", name: "Haashtag Thrift", category: "unique" },
    { id: "a-pokhara-thrift-house", name: "Thrift House", category: "unique" },
    { id: "a-pokhara-collectors-corner", name: "Collectors Corner", category: "unique" },
  ],
};

/** The sections that show only their ranked list, by section key. Baas uses starter picks. */
export const rankedLists: Partial<Record<string, Record<BrowseCity, ListEntry[]>>> = { gaas: gaasList, kapas: kapasList };

/** True when a place is on a section's ranked list for that city (always true for Baas). */
export function onRankedList(section: string, city: string, osmId: string) {
  const list = rankedLists[section];
  return !list || (list[city as BrowseCity] ?? []).some((e) => e.id === osmId);
}
