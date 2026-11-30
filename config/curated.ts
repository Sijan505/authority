// Starter Authority picks: well-known upscale places in each city, matched to their real
// OpenStreetMap entries (IDs checked against OpenStreetMap in Nov 2026). They're added once per
// section and city, the first time it's opened; after that, Admin → Places is in charge
// (add, remove, reorder, notes). Editing this list doesn't change picks already added.
//
// These are Authority's editorial choice, labelled "Authority pick", never "rated".
// Chitwan Kapas has no upscale clothing stores on OpenStreetMap yet, so it starts empty.

import type { BrowseCity } from "@/config/places";

/** Baas and Kapas starter picks. Gaas uses `gaasList` below instead. */
export const starterPicks: Record<`${BrowseCity}|${"baas" | "kapas"}`, string[]> = {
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
  "Kathmandu|kapas": [
    "w239542878", // Tara Oriental
    "n3331617442", // Himalayan Couture
    "n1957179306", // Poshak: A Designer Hub
    "n9648151200", // Kayaa designer studio
    "n11365683898", // Style Atelier
    "n1497531297", // Adidas Showroom
    "n3326122822", // Puma
    "n4961425322", // U.S. Polo Assn.
    "n9956485668", // Sonam Gears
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
  "Pokhara|kapas": [
    "n5141966304", // The North Face
    "n4790245522", // Sonam Gears
    "n4791199877", // Cashmere in Love
  ],
  "Chitwan|baas": [
    "n3741083586", // Barahi Jungle Lodge
    "w779098725", // Jungle Villa Resort
    "n1329314640", // Green Park Resort
    "w442872488", // Hotel River Crown
    "n1036992010", // Chitwan Forest Resort
    "n3673012564", // Landmark Forest Park
  ],
  "Chitwan|kapas": [],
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
 * area shown as-is, no map position and no OpenStreetMap link.
 */
export type GaasEntry = { id: string; name: string; category: GaasCategory; area?: string };

// In Authority's ranked order (each place once; a place also listed as fine dining is
// labelled fine dining). OpenStreetMap IDs were matched by name and area in Nov 2026. "a-"
// places were verified by Authority but aren't on OpenStreetMap: they show the name and
// area given here, with no distance and no OpenStreetMap link.
export const gaasList: Record<BrowseCity, GaasEntry[]> = {
  Chitwan: [
    { id: "a-chitwan-coffee-o-clock-roastery-cafe", name: "Coffee O’Clock Roastery & Cafe", category: "cafe" },
    { id: "a-chitwan-chitwan-barista-academy", name: "Chitwan Barista Academy", category: "cafe" },
    { id: "a-chitwan-fine-diners-cafe", name: "Fine Diners Cafe", category: "fine-dining" },
    { id: "a-chitwan-caffeophilia-bharatpur", name: "Caffeophilia Bharatpur", category: "cafe" },
    { id: "a-chitwan-ama-garden-cafe", name: "Ama Garden Cafe", category: "cafe" },
    { id: "a-chitwan-art-cafe", name: "Art Cafe", category: "cafe", area: "Sauraha" },
    { id: "a-chitwan-finebaked-by-fine-diners", name: "Finebaked by Fine Diners", category: "bakery" },
    { id: "a-chitwan-hamro-bakery-shop", name: "Hamro Bakery Shop", category: "bakery", area: "Hakimchowk" },
    { id: "a-chitwan-hamro-bakery", name: "Hamro Bakery", category: "bakery", area: "Belchowk Road" },
    { id: "a-chitwan-shree-pariwar-pawroti-udyog", name: "Shree Pariwar Pawroti Udyog", category: "bakery" },
    { id: "a-chitwan-chitwan-cake-house", name: "Chitwan Cake House", category: "bakery" },
    { id: "a-chitwan-bajeko-machha-mahal", name: "Bajeko Machha Mahal", category: "restaurant" },
    { id: "a-chitwan-yappari-steak-2", name: "Yappari Steak 2", category: "fine-dining" },
    { id: "a-chitwan-rodem-korean-food", name: "RODEM Korean Food", category: "restaurant" },
    { id: "a-chitwan-bhajju-chulo-newari-restaurant", name: "Bhajju Chulo Newari Restaurant", category: "restaurant" },
    { id: "n4423791495", name: "KC's Restaurant & Home", category: "restaurant" },
    { id: "a-chitwan-royal-kitchen-bar", name: "Royal Kitchen & Bar", category: "fine-dining", area: "Sauraha" },
    { id: "a-chitwan-friends-cafe", name: "Friends Cafe", category: "restaurant", area: "Sauraha" },
    { id: "a-chitwan-kisan-chulo", name: "KISAN CHULO", category: "restaurant" },
    { id: "a-chitwan-mist-garden", name: "Mist Garden", category: "fine-dining" },
    { id: "a-chitwan-kausi-lounge", name: "Kausi Lounge", category: "fine-dining" },
    { id: "a-chitwan-the-fusion-restaurant", name: "The Fusion Restaurant", category: "fine-dining" },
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

/** True when a place is on the Gaas list for that city. */
export const onGaasList = (city: string, osmId: string) => (gaasList[city as BrowseCity] ?? []).some((e) => e.id === osmId);
