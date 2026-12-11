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
    // Added Dec 2026 from Authority's Chitwan restaurants sheet ("Matched" rows). They are on
    // OpenStreetMap too, but listed here so the weekly sync keeps these details.
    { id: "a-chitwan-aalishan-restaurant", name: "Aalishan Restaurant and Refreshment Center", category: "restaurant", area: "Ratnanagar ward 12, Bagmati Province 44200", phone: "+977 984-5160417", lat: 27.6565459, lng: 84.5143761 },
    { id: "a-chitwan-active-ev-hub-cafe", name: "Active EV Hub and Cafe", category: "cafe", area: "Bharatpur-3, Bagmati Province 44200", phone: "+977 985-5039038", lat: 27.6969527, lng: 84.4193941 },
    { id: "a-chitwan-ashok-bakery-shop", name: "Ashok Bakery Shop", category: "bakery", area: "Ratnanagar-10, Crystal Marga, Bagmati Province 44200", phone: "+977 984-5116419", lat: 27.6269515, lng: 84.5082005 },
    { id: "a-chitwan-ataali-restaurant", name: "Ataali Restaurant and Bar", category: "restaurant", area: "11 Bypass Rd, Bharatpur 44207", phone: "+977 980-4274208", lat: 27.6870359, lng: 84.4405394 },
    { id: "a-chitwan-baishnab-sweets", name: "Baishnab Sweets Mega Outlet", category: "restaurant", area: "MCJJ+66J, Airport Road, Bharatpur 44200", phone: "+977 56-493652", lat: 27.6805964, lng: 84.4305153 },
    { id: "a-chitwan-bandits-cafe-restro", name: "Bandit's Cafe & Restro", category: "cafe", area: "MCGQ+RF3, Bypass Rd, Bharatpur 44207", phone: "+977 980-3557177", lat: 27.6770243, lng: 84.43867 },
    { id: "a-chitwan-black-jack-restaurant", name: "Black-Jack Restaurant", category: "restaurant", area: "Chowk Kalika Namuna Marg, Bharatpur 44207", phone: "+977 984-5523000", lat: 27.6869321, lng: 84.4332064 },
    { id: "a-chitwan-cafe-parsa", name: "Cafe@Parsa", category: "cafe", area: "Khairahani-8, Parsa, Bagmati Province 44200", phone: "+977 981-1130352", lat: 27.612184, lng: 84.5686471 },
    { id: "a-chitwan-cafe-de-safari", name: "Café de Safari", category: "cafe", area: "Ratnanagar, Bagmati Province 44200 (Sauraha)", phone: "+977 56-580500", lat: 27.5780907, lng: 84.4941853 },
    { id: "a-chitwan-chitwan-momo-chautari", name: "Chitwan Momo Chautari", category: "restaurant", area: "MC9P+M3V, Bharatpur 44207", phone: "+977 984-1918204", lat: 27.6692364, lng: 84.4351723 },
    { id: "a-chitwan-chiya-point", name: "Chiya Point", category: "cafe", area: "Bypass Rd, Bharatpur 44200", phone: "+977 56-594062", lat: 27.6800018, lng: 84.4366023 },
    { id: "a-chitwan-d-mama-dhyangro", name: "D Mama Dhyangro Restaurant & Bar", category: "restaurant", area: "Bharatpur 44207", phone: "+977 56-570348", lat: 27.6962447, lng: 84.4210817 },
    { id: "a-chitwan-gaangpoche-momo-corner", name: "Gaangpoche Mo:Mo Corner", category: "restaurant", area: "MCHQ+QQG, Bharatpur 44200", lat: 27.6794442, lng: 84.4394528 },
    { id: "a-chitwan-gather-graze", name: "Gather & Graze Cafe n Restro", category: "cafe", area: "MCQP+7CM, Bharatpur 44207", phone: "+977 982-6212122", lat: 27.688178, lng: 84.4359441 },
    // Added Dec 2026 from the Chitwan places in Authority's Kathmandu places sheet: food places
    // inside the Chitwan area, none already listed above.
    { id: "a-chitwan-818-lumu", name: "818 Lumu", category: "restaurant", area: "Bharatpur 44207", phone: "+977 976-8562227", lat: 27.684245, lng: 84.433774 },
    { id: "a-chitwan-8oz-cafe-by-sapana-coffee", name: "8oz Cafe by Sapana Coffee", category: "cafe", area: "Kshetrapur - Bharatpur Rd, Bharatpur 44207", phone: "+977 976-7467420", lat: 27.692051, lng: 84.427792 },
    { id: "a-chitwan-aama-cafe-and-restro", name: "Aama Cafe and Restro", category: "cafe", area: "Saptagandaki Chowk, Bharatpur-10", phone: "+977 56-519666", lat: 27.683857, lng: 84.434327 },
    { id: "a-chitwan-baishnab-misthanna-bhandar", name: "Baishnab Misthanna Bhandar", category: "restaurant", area: "MCVF+CHW, Bharatpur 44207", phone: "+977 56-598026", lat: 27.693624, lng: 84.423952 },
    { id: "a-chitwan-baishnab-sweets-khairahani", name: "Baishnab Sweets Khairahani", category: "restaurant", area: "8 Khairahani Road, Khairahani 44200", phone: "+977 56-494126", lat: 27.612338, lng: 84.568629 },
    { id: "a-chitwan-bhaktapure-newari-khaja-ghar", name: "Bhaktapure Newari Khaja Ghar", category: "restaurant", area: "MCWH+GCW, Sangam Road, Bharatpur 44207", lat: 27.693302, lng: 84.422319 },
    { id: "a-chitwan-bharatpur-taas-ghar-and-vojanalaya", name: "Bharatpur Taas Ghar and Vojanalaya", category: "restaurant", area: "MCJJ+FFP, Hospital Rd, Bharatpur 44207", phone: "+977 980-8849513", lat: 27.681223, lng: 84.431194 },
    { id: "a-chitwan-bhujung-ghar-restaurant", name: "Bhujung Ghar Restaurant", category: "restaurant", area: "Bharatpur-9 44200", phone: "+977 56-490225", lat: 27.66274, lng: 84.441379 },
    { id: "a-chitwan-black-forest-cg-landmark", name: "Black Forest CG Landmark", category: "bakery", area: "MCPH+Q92, Mahendra Hwy, Bharatpur 44207", phone: "+977 980-1343523", lat: 27.686876, lng: 84.428376 },
    { id: "a-chitwan-black-forest-hakim-chowk", name: "Black Forest Hakim Chowk", category: "bakery", area: "MCCP+C24, Hakim Chowk, Bharatpur 44200", phone: "+977 56-595611", lat: 27.671001, lng: 84.435089 },
    { id: "a-chitwan-black-forest-putali-bazar", name: "Black Forest Putali Bazar", category: "bakery", area: "MCWF+VG8, Putali Bazar, Bhirkutipath, Bharatpur 44200", phone: "+977 980-1343534", lat: 27.697172, lng: 84.423835 },
    { id: "a-chitwan-black-forest-narayangarh-modern-talking-cafe", name: "Black Forest Narayangarh (Modern Talking Cafe)", category: "bakery", area: "MCVF+HG6, Mahendra Hwy, Narayangarh 44207", phone: "+977 56-596948", lat: 27.693909, lng: 84.423773 },
    { id: "a-chitwan-cafe-daily", name: "Cafe Daily", category: "cafe", area: "CMS Road, Bharatpur 44200", phone: "+977 986-0745781", lat: 27.684663, lng: 84.435079 },
    { id: "a-chitwan-chitwan-bakery", name: "Chitwan Bakery", category: "bakery", area: "Synergy Road, in front of Lime & Lemon, Bharatpur-10 44200", phone: "+977 56-595480", lat: 27.688879, lng: 84.433806 },
    { id: "a-chitwan-chitwan-tarewa-sekuwa-corner", name: "Chitwan Tarewa Sekuwa Corner", category: "restaurant", area: "10 Nahar Chowk, Bharatpur 44200", phone: "+977 980-2971895", lat: 27.687633, lng: 84.437297 },
    { id: "a-chitwan-chitwan-tharu-khaja-ghar", name: "Chitwan Tharu Khaja Ghar", category: "restaurant", area: "Baadreni Road, Ratnanagar 44200 (Sauraha)", phone: "+977 981-6242163", lat: 27.581499, lng: 84.493741 },
    { id: "a-chitwan-citylights-bistro", name: "Citylights Bistro", category: "restaurant", area: "Bharatpur 44207", phone: "+977 985-5001067", lat: 27.684744, lng: 84.433668 },
    { id: "a-chitwan-coz-cafe", name: "Coz Cafe", category: "cafe", area: "Bharatpur 44207", phone: "+977 976-2799009", lat: 27.692978, lng: 84.425708 },
    { id: "a-chitwan-d-mama-garam-masala", name: "D'Mama Garam Masala", category: "restaurant", area: "Chaubiskothi, Bharatpur-10 44207", phone: "+977 56-523929", lat: 27.683147, lng: 84.430133 },
    { id: "a-chitwan-dhading-khaja-ghar-and-cottage", name: "Dhading Khaja Ghar and Cottage", category: "restaurant", area: "MC96+86R, Bharatpur 44200", phone: "+977 984-9455080", lat: 27.668353, lng: 84.410454 },
    { id: "a-chitwan-dhurba-lounge-bar", name: "Dhurba Lounge & Bar", category: "restaurant", area: "6 Khairahani Road, Khairahani 44200", phone: "+977 56-494822", lat: 27.609073, lng: 84.568621 },
    { id: "a-chitwan-dhurba-restaurant-lodge", name: "Dhurba Restaurant & Lodge", category: "restaurant", area: "JH6C+X3X, Khairahani 44200", phone: "+977 56-583022", lat: 27.612496, lng: 84.570228 },
    { id: "a-chitwan-divine-bites", name: "Divine Bites", category: "restaurant", area: "Gaidachowk 44200", phone: "+977 976-8872345", lat: 27.577149, lng: 84.494474 },
    { id: "a-chitwan-double-chocolate-bakery-cafe", name: "Double Chocolate Bakery Cafe", category: "bakery", area: "Kasara Chowk, Narayani 44200", phone: "+977 980-8783906", lat: 27.565782, lng: 84.327808 },
    { id: "a-chitwan-eatwell-cafe", name: "Eatwell Cafe", category: "cafe", area: "Bypass Rd, Bharatpur 44200", phone: "+977 984-5069653", lat: 27.685751, lng: 84.439653 },
    { id: "a-chitwan-everest-momo", name: "Everest Momo", category: "restaurant", area: "MCMP+R3J, Bharatpur 44200", lat: 27.684595, lng: 84.435143 },
    { id: "a-chitwan-everest-momo-land", name: "Everest Momo Land", category: "restaurant", area: "Bharatpur 44207", phone: "+977 981-8705987", lat: 27.685816, lng: 84.429906 },
    { id: "a-chitwan-everest-restaurant", name: "Everest Restaurant", category: "restaurant", area: "Bharatpur 44200", phone: "+977 56-598833", lat: 27.696639, lng: 84.420571 },
    { id: "a-chitwan-gandaki-sekuwa", name: "Gandaki Sekuwa", category: "restaurant", area: "Gainda Chowk 44200", phone: "+977 56-525780", lat: 27.648644, lng: 84.417266 },
    { id: "a-chitwan-ghyampe-momo", name: "Ghyampe Momo", category: "restaurant", area: "MGMP+277, Jutpani 44200", lat: 27.681969, lng: 84.536101 },
    { id: "a-chitwan-gully-mo-mo-and-stick-foods", name: "Gully Mo:Mo: and Stick Foods", category: "restaurant", area: "Indradev Marga, Bharatpur 44207", phone: "+977 984-7767153", lat: 27.694459, lng: 84.424675 },
    { id: "a-chitwan-high-five-restaurant-and-bar", name: "High Five Restaurant and Bar", category: "restaurant", area: "Bharatpur-10", phone: "+977 980-1322126", lat: 27.688016, lng: 84.425908 },
    { id: "a-chitwan-home-cottage", name: "Home Cottage", category: "restaurant", area: "MF62+R76, Bharatpur 44207", phone: "+977 985-5054998", lat: 27.662035, lng: 84.450648 },
    { id: "a-chitwan-hotel-aahar", name: "Hotel Aahar", category: "restaurant", area: "MCJQ+5R5, Bypass Rd, Bharatpur 44200", phone: "+977 981-1107079", lat: 27.680384, lng: 84.439554 },
    { id: "a-chitwan-k-and-k-khaja-ghar", name: "K and K Khaja Ghar", category: "restaurant", area: "Bharatpur-9 44207", phone: "+977 985-5054998", lat: 27.662065, lng: 84.450425 },
    { id: "a-chitwan-kathmandu-bakery", name: "Kathmandu Bakery", category: "bakery", area: "MCJJ+R49, Shanghai Plaza, Bharatpur 44207", phone: "+977 56-593033", lat: 27.68205, lng: 84.430344 },
    { id: "a-chitwan-kathmandu-restro-and-dhindo-house", name: "Kathmandu Restro and Dhindo House", category: "restaurant", area: "JGF6+7XV, Mahendra Hwy, Ratnanagar 44204", phone: "+977 970-0969322", lat: 27.623168, lng: 84.5123 },
    { id: "a-chitwan-kitchen-81", name: "Kitchen 81", category: "restaurant", area: "MCWF+9F2, Milan Rd, Bharatpur 44207", lat: 27.695877, lng: 84.423627 },
    { id: "a-chitwan-n-b-khaja-ghar", name: "N.B Khaja Ghar", category: "restaurant", area: "Balakumari Rd, Bharatpur 44207", phone: "+977 984-5924476", lat: 27.696188, lng: 84.425796 },
    { id: "a-chitwan-narayani-bakery-food-industries", name: "Narayani Bakery & Food Industries", category: "bakery", area: "Birendra Way, Narayani 44200", phone: "+977 985-5001211", lat: 27.581777, lng: 84.284312 },
    { id: "a-chitwan-pork-hunter-restaurant-bar", name: "Pork Hunter Restaurant & Bar", category: "restaurant", area: "Bharatpur 44200", lat: 27.682014, lng: 84.451801 },
    { id: "a-chitwan-samjhana-momo", name: "Samjhana Momo", category: "restaurant", area: "MCVF+HM6, Bharatpur 44200", phone: "+977 985-5056021", lat: 27.694067, lng: 84.423469 },
    { id: "a-chitwan-the-brother-s-cafe", name: "The Brother's Cafe", category: "cafe", area: "2 Kshetrapur - Bharatpur Rd, Bharatpur 44200", phone: "+977 56-533981", lat: 27.697064, lng: 84.429961 },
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
    // Added Dec 2026 from Authority's Kathmandu places sheet: food places inside the Kathmandu
    // area, none already listed above. Listed here (not as OpenStreetMap places) so the weekly
    // sync keeps these details.
    { id: "a-kathmandu-a-one-cafe", name: "A One Cafe", category: "cafe", area: "M8XH+RFX, Kathmandu 44600", phone: "+977 1-4771297", lat: 27.699615, lng: 85.328724 },
    { id: "a-kathmandu-a-one-cafe-and-party-palace", name: "A One Cafe and Party Palace", category: "cafe", area: "Nayabazar, Kathmandu 44600", phone: "+977 985-1323211", lat: 27.723091, lng: 85.306827 },
    { id: "a-kathmandu-a-one-cafe-old-baneshwor", name: "A One Cafe Old Baneshwor", category: "cafe", area: "Old Baneshwor, Kathmandu 44600", phone: "+977 1-4586546", lat: 27.700064, lng: 85.343797 },
    { id: "a-kathmandu-a-one-mo-mo-and-fast-food", name: "A One Mo:Mo: and Fast Food", category: "restaurant", area: "M89F+JG2, Prayag Pokhari Marg, Lalitpur 44700", phone: "+977 974-5655113", lat: 27.669023, lng: 85.323775 },
    { id: "a-kathmandu-a-one-restaurant", name: "A One Restaurant", category: "restaurant", area: "P8F4+5QW, Kathmandu 44600", lat: 27.722983, lng: 85.30695 },
    { id: "a-kathmandu-a-one-cafe-dhumbarahi", name: "A-One Cafe Dhumbarahi", category: "cafe", area: "Dhumbarahi, Kathmandu 44600", phone: "+977 984-9700298", lat: 27.734496, lng: 85.342467 },
    { id: "a-kathmandu-a-one-momo-fast-food", name: "A-One MoMo & Fast Food", category: "restaurant", area: "Opposite BICC Bhawan Gate 3, Devkota Sadak, Kathmandu 44600", phone: "+977 980-1053039", lat: 27.690653, lng: 85.335878 },
    { id: "a-kathmandu-aama-s-kitchen", name: "Aama's Kitchen", category: "restaurant", area: "Kathmandu 44600", phone: "+977 981-0198835", lat: 27.695264, lng: 85.353555 },
    { id: "a-kathmandu-aamako-haatko-khana", name: "Aamako Haatko Khana", category: "restaurant", area: "10 Kupondole Rd, Lalitpur 44600", phone: "+977 986-0835141", lat: 27.686419, lng: 85.315411 },
    { id: "a-kathmandu-ace-himalayan-cafe-restaurant-bar", name: "Ace Himalayan Cafe Restaurant & Bar", category: "cafe", area: "Paknajol Marg, Kathmandu 44600", phone: "+977 985-1205942", lat: 27.714452, lng: 85.308543 },
    { id: "a-kathmandu-aema-k-restaurant", name: "Aema-K Restaurant", category: "restaurant", area: "P9F7+GGW, Kathmandu 44600", phone: "+977 976-8788888", lat: 27.724463, lng: 85.364129 },
    { id: "a-kathmandu-alice-restaurant", name: "Alice Restaurant", category: "restaurant", area: "Gairidhara Rd, Kathmandu 44616", phone: "+977 1-4529207", lat: 27.720507, lng: 85.328819 },
    { id: "a-kathmandu-alice-restaurant-durbarmarg", name: "Alice Restaurant Durbarmarg", category: "restaurant", area: "Durbar Marg, Kathmandu 44600", phone: "+977 1-5357318", lat: 27.711865, lng: 85.317433 },
    { id: "a-kathmandu-alice-restaurant-pulchowk", name: "Alice Restaurant Pulchowk", category: "restaurant", area: "M8J8+JX, Lalitpur 44600", phone: "+977 980-2322596", lat: 27.681528, lng: 85.317399 },
    { id: "a-kathmandu-always-happy-food", name: "Always Happy Food", category: "restaurant", area: "Paknajol, near Saat Ghumthi, Kathmandu 44600", phone: "+977 1-5917643", lat: 27.715197, lng: 85.308526 },
    { id: "a-kathmandu-ama-ko-bhansa-ghar", name: "Ama Ko Bhansa Ghar", category: "restaurant", area: "Kathmandu 44600", phone: "+977 974-9214022", lat: 27.715228, lng: 85.283108 },
    { id: "a-kathmandu-amar-hotel", name: "Amar Hotel", category: "restaurant", area: "Tahachal, Janapravat Marg, Kathmandu 44600", phone: "+977 984-1832008", lat: 27.698836, lng: 85.294428 },
    { id: "a-kathmandu-amuse-cafe-restro", name: "Amuse Cafe & Restro", category: "cafe", area: "Boudhanath Sadak, Kathmandu 44600", phone: "+977 984-1757443", lat: 27.72051, lng: 85.360823 },
    { id: "a-kathmandu-aniyor-veg-vegan-restaurant", name: "Aniyor Veg & Vegan Restaurant", category: "restaurant", area: "Near L.O.D Club, A1 Business Complex, Thamel Marg, Kathmandu 44600", lat: 27.71746, lng: 85.311919 },
    { id: "a-kathmandu-annakoot-veg-vegan-cuisine", name: "Annakoot Veg-vegan Cuisine", category: "restaurant", area: "Paknajol Marg, Thamel, between Hotel Simal and Hotel Moonlight, Kathmandu 44600", phone: "+977 971-5615656", lat: 27.717075, lng: 85.308918 },
    { id: "a-kathmandu-bajeko-sekuwa-anamnagar", name: "Bajeko Sekuwa Anamnagar", category: "restaurant", area: "M8XH+4M5, Anamnagar, Kathmandu 44600", phone: "+977 1-5705061", lat: 27.697549, lng: 85.328557 },
    { id: "a-kathmandu-bajeko-sekuwa-sinamangal", name: "Bajeko Sekuwa Sinamangal", category: "restaurant", area: "Ring Rd, Sinamangal, Kathmandu 44600", phone: "+977 1-4112210", lat: 27.690455, lng: 85.352093 },
    { id: "a-kathmandu-bajeko-sekuwa-sorakhutte", name: "Bajeko Sekuwa Sorakhutte", category: "restaurant", area: "P895+VHG, Sorakhutte, Kathmandu 44600", phone: "+977 1-4958668", lat: 27.719573, lng: 85.3092 },
    { id: "a-kathmandu-bajeko-sekuwa-kuleshwor", name: "Bajeko Sekuwa Kuleshwor", category: "restaurant", area: "Kuleshwor, Kathmandu 44600", phone: "+977 1-5929975", lat: 27.694699, lng: 85.299 },
    { id: "a-kathmandu-baker-s-den", name: "Baker's Den", category: "bakery", area: "Thirbam Sadak, Kathmandu 44600", phone: "+977 1-4416560", lat: 27.718911, lng: 85.330906 },
    { id: "a-kathmandu-baker-s-den-2", name: "Baker's Den", category: "bakery", area: "Thirbam Sadak, Kathmandu 44600", phone: "+977 1-4511886", lat: 27.729278, lng: 85.331634 },
    { id: "a-kathmandu-bamboo-club", name: "Bamboo Club", category: "restaurant", area: "P886+P4Q, Kathmandu 44600", phone: "+977 1-4701547", lat: 27.716828, lng: 85.310356 },
    { id: "a-kathmandu-barista-coffee-house", name: "Barista Coffee House", category: "cafe", area: "Pipalbot, Chhakku Bakku Marga, Kathmandu 44600", phone: "+977 1-5913018", lat: 27.689423, lng: 85.335671 },
    { id: "a-kathmandu-barista-coffee-house-2", name: "Barista Coffee House", category: "cafe", area: "Pashupati Sadak, Kathmandu 44600", phone: "+977 984-0257419", lat: 27.708911, lng: 85.329738 },
    { id: "a-kathmandu-belle-ville-cafe-pub", name: "Belle Ville Cafe Pub", category: "cafe", area: "Nil Saraswati Marg, Kathmandu 44600", phone: "+977 980-1184474", lat: 27.71953, lng: 85.32631 },
    { id: "a-kathmandu-bhagwan-bahal-cafe", name: "Bhagwan Bahal Cafe", category: "cafe", area: "Kathmandu 44600", lat: 27.715277, lng: 85.312521 },
    { id: "a-kathmandu-bhatbhateni-cafe", name: "Bhatbhateni Cafe", category: "cafe", area: "Kathmandu 44600", phone: "+977 1-4525237", lat: 27.71956, lng: 85.330847 },
    { id: "a-kathmandu-bhatti-chulo-lounge-and-bar", name: "Bhatti Chulo Lounge And Bar", category: "restaurant", area: "M8QJ+P2F, Kathmandu 44600", phone: "+977 974-4412222", lat: 27.689339, lng: 85.330016 },
    { id: "a-kathmandu-bishram-cafe", name: "Bishram Cafe", category: "cafe", area: "Shankhamul Bridge, Kathmandu 44600", phone: "+977 982-3078004", lat: 27.685367, lng: 85.334905 },
    { id: "a-kathmandu-bismillah-halal-restaurant", name: "Bismillah Halal Restaurant", category: "restaurant", area: "Amrit Marg, Kathmandu 44600", phone: "+977 974-1731573", lat: 27.71134, lng: 85.312271 },
    { id: "a-kathmandu-bismillah-hotel", name: "Bismillah Hotel", category: "restaurant", area: "P822+M8F, Jiwan Smriti Marg, Kathmandu 44600", phone: "+977 984-6594786", lat: 27.701676, lng: 85.300792 },
    { id: "a-kathmandu-casa-mexicana", name: "Casa Mexicana", category: "restaurant", area: "Kathmandu 44600", phone: "+977 984-0542082", lat: 27.717817, lng: 85.326716 },
    { id: "a-kathmandu-casa-mexicana-lalitpur", name: "Casa Mexicana Lalitpur", category: "restaurant", area: "Maitri Marg, Lalitpur 44600", phone: "+977 980-3624067", lat: 27.683624, lng: 85.312744 },
    { id: "a-kathmandu-chichi-grill-restaurant", name: "Chichi Grill & Restaurant", category: "restaurant", area: "P9J6+79W, Kathmandu 44600", phone: "+977 1-5914889", lat: 27.730592, lng: 85.361023 },
    { id: "a-kathmandu-chilli-s-cafe-naxal", name: "Chilli's Cafe Naxal", category: "cafe", area: "P87H+3CH, Naxal, Kathmandu 44600", phone: "+977 976-5420995", lat: 27.712687, lng: 85.328609 },
    { id: "a-kathmandu-china-town", name: "China Town", category: "restaurant", area: "P8C9+7V3, Kathmandu 44600", phone: "+977 1-4432132", lat: 27.720641, lng: 85.319673 },
    { id: "a-kathmandu-chinese-stick-food-cafe", name: "Chinese Stick Food Cafe", category: "cafe", area: "Thirbum Marg, Kathmandu 44600", lat: 27.713016, lng: 85.328726 },
    { id: "a-kathmandu-chulesi-restaurant", name: "Chulesi Restaurant", category: "restaurant", area: "Nagarjun-1, Kathmandu 44600", phone: "+977 985-1189372", lat: 27.732888, lng: 85.28835 },
    { id: "a-kathmandu-chulo-chauko", name: "Chulo Chauko", category: "restaurant", area: "P8M9+R2Q, near Samakhusi Chowk, Kathmandu 44600", phone: "+977 985-1408568", lat: 27.734577, lng: 85.317606 },
    { id: "a-kathmandu-chulo-restaurant-and-sekuwa-house", name: "Chulo Restaurant and Sekuwa House", category: "restaurant", area: "M8RP+W5G, Kathmandu 44600", lat: 27.692285, lng: 85.335411 },
    { id: "a-kathmandu-chulo-thakali", name: "Chulo Thakali", category: "restaurant", area: "P77J+VPQ, Kathmandu 44600", phone: "+977 970-4564044", lat: 27.71472, lng: 85.281871 },
    { id: "a-kathmandu-cinderella-restaurant-bar", name: "Cinderella Restaurant & Bar", category: "restaurant", area: "P866+JW6, Amrit Marg, Kathmandu 44600", lat: 27.711539, lng: 85.31226 },
    { id: "a-kathmandu-cine-coffee-express", name: "Cine Coffee Express", category: "cafe", area: "Durbar Mall, Durbar Marg, Kathmandu 44600", lat: 27.712318, lng: 85.317464 },
    { id: "a-kathmandu-coffee-of-promise", name: "Coffee of Promise", category: "cafe", area: "5 Gahana Pokhari Marg, Kathmandu 44600", phone: "+977 982-3064843", lat: 27.717068, lng: 85.333751 },
    { id: "a-kathmandu-coffee-time", name: "Coffee Time", category: "cafe", area: "Suruchi Marga, Kathmandu 44600", phone: "+977 985-1083934", lat: 27.686786, lng: 85.335829 },
    { id: "a-kathmandu-coffee-time-2", name: "Coffee Time", category: "cafe", area: "P8FJ+JFH, Kathmandu 44600", phone: "+977 1-4429359", lat: 27.724051, lng: 85.331241 },
    { id: "a-kathmandu-coffee-time-at-kundalini", name: "Coffee Time at Kundalini", category: "cafe", area: "P8MR+934, Aruna Lama Marg, Kathmandu 44600", lat: 27.733831, lng: 85.34116 },
    { id: "a-kathmandu-coffeepasal", name: "Coffeepasal", category: "cafe", area: "1 Durbar Marg, Kathmandu 44600", phone: "+977 985-1015179", lat: 27.712581, lng: 85.31755 },
    { id: "a-kathmandu-crazy-mexican", name: "Crazy Mexican", category: "restaurant", area: "Kathmandu 44600", phone: "+977 981-3670948", lat: 27.67383, lng: 85.311865 },
    { id: "a-kathmandu-dharane-sekuwa-corner-anamnagar", name: "Dharane Sekuwa Corner Anamnagar", category: "restaurant", area: "M8XH+3F9, Anamnagar, Kathmandu 44600", phone: "+977 1-4102630", lat: 27.697667, lng: 85.328746 },
    { id: "a-kathmandu-el-jefe-by-workshop-eatery", name: "El Jefe by Workshop Eatery", category: "restaurant", area: "M8M6+6J, Lalitpur 44600", phone: "+977 976-5003921", lat: 27.683069, lng: 85.31158 },
    { id: "a-kathmandu-himalayan-java-express-dhumbarahi", name: "Himalayan Java Express Dhumbarahi", category: "cafe", area: "Pipalbot, Kathmandu 44602", phone: "+977 970-1780865", lat: 27.723522, lng: 85.339106 },
    { id: "a-kathmandu-hot-chilly", name: "Hot Chilly", category: "restaurant", area: "P856+G34, Kathmandu 44600", phone: "+977 984-3258895", lat: 27.708565, lng: 85.310139 },
    { id: "a-kathmandu-kathmandu-chinese-mee-restaurant", name: "Kathmandu Chinese Mee Restaurant", category: "restaurant", area: "P876+5H2, Kathmandu 44600", phone: "+977 980-3329761", lat: 27.712889, lng: 85.3114 },
    { id: "a-kathmandu-kathmandu-steak-house-restaurant", name: "Kathmandu Steak House Restaurant", category: "restaurant", area: "Chaksibari Marg, Kathmandu 44600", phone: "+977 984-9234718", lat: 27.713565, lng: 85.310326 },
    { id: "a-kathmandu-katmandu-coffee-experience-cafe", name: "Katmandu Coffee Experience Cafe", category: "cafe", area: "Lazimpat Rd, Kathmandu 44600", phone: "+977 1-4526706", lat: 27.719647, lng: 85.318908 },
    { id: "a-kathmandu-kharayo-bakes", name: "Kharayo Bakes", category: "bakery", area: "Makhan Tole, Kathmandu 44700", phone: "+977 985-1132172", lat: 27.705372, lng: 85.308015 },
    { id: "a-kathmandu-l-artisan-patisserie-boulangerie", name: "L'Artisan Patisserie & Boulangerie", category: "bakery", area: "Narsingh Chowk Marg, Kathmandu 44600", phone: "+977 1-4547335", lat: 27.714389, lng: 85.311658 },
    { id: "a-kathmandu-masala-beads-cafe", name: "Masala Beads Café", category: "cafe", area: "32 Bharma Kumari Marga, Kathmandu 44600", phone: "+977 1-5917570", lat: 27.71296, lng: 85.31289 },
    { id: "a-kathmandu-momo-durbar", name: "Momo Durbar", category: "restaurant", area: "P87G+HPF, Sama Marga, Kathmandu 44600", phone: "+977 970-9418662", lat: 27.713762, lng: 85.326769 },
    { id: "a-kathmandu-mtr-kathmandu", name: "MTR Kathmandu", category: "restaurant", area: "Kamaladi Rd, Kathmandu 44600", phone: "+977 980-2356867", lat: 27.709884, lng: 85.32678 },
    { id: "a-kathmandu-nepali-chulo", name: "Nepali Chulo", category: "restaurant", area: "Lazimpat, behind Hotel Gangjong, Kathmandu 44600", phone: "+977 1-4002009", lat: 27.723143, lng: 85.320573 },
    { id: "a-kathmandu-pali-by-the-bakery-cafe", name: "Pali by The Bakery Cafe", category: "cafe", area: "Kathmandu 44600", phone: "+977 1-5923960", lat: 27.735689, lng: 85.34709 },
    { id: "a-kathmandu-ristretto-barista-coffee-school", name: "Ristretto Barista Coffee School", category: "cafe", area: "Thamel Marg, Kathmandu 44600", phone: "+977 1-4519154", lat: 27.718134, lng: 85.311558 },
    { id: "a-kathmandu-shambhala-cafe", name: "Shambhala Café", category: "cafe", area: "Kathmandu 44600", phone: "+977 986-0454006", lat: 27.723421, lng: 85.363002 },
    { id: "a-kathmandu-sichuan-town-restaurant", name: "Sichuan Town Restaurant", category: "restaurant", area: "Amrit Marg, Kathmandu 44600", phone: "+977 1-5316609", lat: 27.711537, lng: 85.312256 },
    { id: "a-kathmandu-the-bakery-cafe", name: "The Bakery Cafe", category: "cafe", area: "Teendhara Marg, Kathmandu 44600", phone: "+977 1-4169247", lat: 27.709838, lng: 85.318578 },
    { id: "a-kathmandu-the-bakery-cafe-pulchowk", name: "The Bakery Cafe Pulchowk", category: "cafe", area: "Pulchowk, Lalitpur 44600", phone: "+977 1-5010110", lat: 27.679972, lng: 85.315737 },
    { id: "a-kathmandu-the-bar-bar-black-sip", name: "The Bar Bar Black Sip", category: "restaurant", area: "Kathmandu 44600", phone: "+977 980-3859320", lat: 27.715776, lng: 85.309283 },
    { id: "a-kathmandu-the-baristas-coffee-school-dillibazar", name: "The Baristas Coffee School Dillibazar", category: "cafe", area: "Charkhal Rd, Kathmandu 44605", phone: "+977 984-3166278", lat: 27.70645, lng: 85.326355 },
    { id: "a-kathmandu-the-baristas-coffee-school-lazimpat", name: "The Baristas Coffee School Lazimpat", category: "cafe", area: "Lazimpat, Kathmandu 44660", phone: "+977 976-1887079", lat: 27.71959, lng: 85.318812 },
    { id: "a-kathmandu-tres-amigos-cafe-bar", name: "Tres Amigos Cafe & Bar", category: "cafe", area: "M8MV+7RF, Kathmandu 44600", phone: "+977 981-0292778", lat: 27.683177, lng: 85.344561 },
    { id: "a-kathmandu-vegan-house-cafe-restaurant", name: "Vegan House Cafe & Restaurant", category: "cafe", area: "Yulakhel Thadodhunga Marg, Lalitpur 44600", phone: "+977 980-1467222", lat: 27.678883, lng: 85.307851 },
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
    // Added Dec 2026 from Authority's Pokhara Gaas sheet ("Matched" rows), with their details.
    { id: "a-pokhara-aamol-bakery-dairy", name: "Aamol Bakery & Dairy Shop", category: "bakery", area: "6XGP+PWM, Gairapatan Road, Pokhara 33700", phone: "+977 985-6057581", lat: 28.2268431, lng: 83.9872866 },
    { id: "a-pokhara-adhikari-khaja-ghar", name: "Adhikari Khaja Ghar", category: "restaurant", area: "6X68+CJ9, Thado Pasal Path, Pokhara 33700", lat: 28.2110455, lng: 83.9666148 },
    { id: "a-pokhara-airport-thakali-bhansa-ghar", name: "Airport Thakali Bhansa Ghar", category: "restaurant", area: "6X2H+8FP, Pokhara 33700", phone: "+977 984-6101177", lat: 28.2008294, lng: 83.9786959 },
    { id: "a-pokhara-all-time-restaurant", name: "All Time Restaurant", category: "restaurant", area: "5 Nayabazar Rd, Pokhara 33700", phone: "+977 986-4335690", lat: 28.2183718, lng: 83.990285 },
    { id: "a-pokhara-bajeko-machha-mahal", name: "Bajeko Machha Mahal", category: "restaurant", area: "Pokhara 33700", phone: "+977 985-6089612", lat: 28.2128813, lng: 83.9736638 },
    { id: "a-pokhara-bajeko-sekuwa", name: "Bajeko Sekuwa", category: "restaurant", area: "H10, Pokhara 33700", phone: "+977 61-583123", lat: 28.2070602, lng: 83.9835262 },
    { id: "a-pokhara-bakery-de-upper-crust", name: "Bakery De Upper Crust", category: "bakery", area: "6X7C+34V, Pokhara 33700", phone: "+977 61-452933", lat: 28.2127333, lng: 83.9702847 },
    { id: "a-pokhara-belbot-kitchen", name: "Belbot Kitchen", category: "restaurant", area: "6XCQ+VXP, Bastola Thar Rd, Pokhara 33700", phone: "+977 981-4139203", lat: 28.2222052, lng: 83.9899459 },
    { id: "a-pokhara-betle-bakery-house", name: "Betle Bakery House", category: "bakery", area: "Pokhara 33700", phone: "+977 984-6079475", lat: 28.2012096, lng: 83.9980655 },
    { id: "a-pokhara-bhandari-khaja-ghar", name: "Bhandari Khaja Ghar", category: "restaurant", area: "6X4H+X5M, Pokhara 33700", phone: "+977 984-7600797", lat: 28.2074576, lng: 83.9779238 },
    { id: "a-pokhara-bullet-resto-bar", name: "Bullet Resto And Bar", category: "restaurant", area: "6X2C+898, Rastra Bank Rd, Pokhara 33700", phone: "+977 61-467529", lat: 28.2007859, lng: 83.9709413 },
    { id: "a-pokhara-cafe-jaspur", name: "Cafe Jaspur", category: "cafe", area: "6X2X+4H9, Ram Bazaar Rd, Pokhara 33700", phone: "+977 980-5890851", lat: 28.2003114, lng: 83.998896 },
    { id: "a-pokhara-coffee-culture", name: "Coffee Culture Cafe", category: "cafe", area: "New Rd, Pokhara 33700", phone: "+977 61-572427", lat: 28.2190722, lng: 83.9870156 },
    { id: "a-pokhara-coffee-temple", name: "Coffee Temple", category: "cafe", area: "Inside Grill n Chill, 9 Niva Galli, Pokhara 33700", phone: "+977 976-8050001", lat: 28.22326, lng: 83.9887965 },
    { id: "a-pokhara-crossroads-cafe", name: "Crossroads Cafe & Restaurant", category: "cafe", area: "Chiple Dhunga Rd, Pokhara 33700", phone: "+977 61-578588", lat: 28.2235016, lng: 83.9875817 },
    { id: "a-pokhara-daddys-express", name: "Daddy's Express", category: "restaurant", area: "7 Ratnachowk, Pokhara 33700", phone: "+977 985-6002833", lat: 28.2078187, lng: 83.9777876 },
    { id: "a-pokhara-dennys-restaurant", name: "Denny's Restaurant", category: "restaurant", area: "6X6M+8PR, New Rd, Pokhara 33700", lat: 28.2108603, lng: 83.9842564 },
    { id: "a-pokhara-dhakal-khaja-ghar", name: "Dhakal Khaja Ghar", category: "restaurant", area: "Nadipur Rd, Pokhara 33700", lat: 28.2317738, lng: 83.9908904 },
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
