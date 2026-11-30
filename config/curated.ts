// Starter Authority picks: well-known upscale places in each city, matched to their real
// OpenStreetMap entries (IDs checked against OpenStreetMap in Nov 2026). They're added once per
// section and city, the first time it's opened; after that, Admin → Places is in charge
// (add, remove, reorder, notes). Editing this list doesn't change picks already added.
//
// These are Authority's editorial choice, labelled "Authority pick", never "rated".
// Chitwan Kapas has no upscale clothing stores on OpenStreetMap yet, so it starts empty.

import type { BrowseCity, SectionKey } from "@/config/places";

export const starterPicks: Record<`${BrowseCity}|${SectionKey}`, string[]> = {
  "Kathmandu|gaas": [
    "n2018043131", // Bhojan Griha
    "n3722266451", // Chez Caroline
    "n1930532956", // OR2K
    "n2297964825", // Roadhouse Cafe
    "n4456568206", // Rum Doodle 40,000½ ft. Bar
    "n4194553090", // Rosemary Kitchen & Coffee Shop
    "n3477018027", // Places Restaurant & Bar
    "n9395978517", // Himalayan Java Coffee
    "n6078491985", // Electric Pagoda
  ],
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
  "Pokhara|gaas": [
    "n5537615880", // Moondance Restaurant and Bar
    "n2470934301", // Cafe Concerto
    "n4340739490", // OR2K
    "n4117888889", // Godfather's Pizzeria
    "n3166136487", // AM/PM Organic Cafe
    "n4690074089", // Rosemary Kitchen Pokhara
    "n4582140891", // The Lemon Tree
    "n6380093486", // Himalayan Java Coffee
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
  "Chitwan|gaas": [
    "n4423791495", // KC's
    "n3351190220", // Friends Cafe Restaurant and Bar
    "n4226498590", // Sunset View Restaurant & Bar
    "n14138753234", // Gather&Graze Cafe n Restro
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
