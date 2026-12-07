const foodKeywordMap: Record<string, string> = {
  chicken: "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=200&h=200&fit=crop",
  "fried chicken":
    "https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?w=200&h=200&fit=crop",
  "chicken curry":
    "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=200&h=200&fit=crop",
  egg: "https://images.unsplash.com/photo-1482049016688-2d3e1b311543?w=200&h=200&fit=crop",
  rice: "https://images.unsplash.com/photo-1516684732162-798a0062be99?w=200&h=200&fit=crop",
  "fried rice": "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=200&h=200&fit=crop",
  "egg rice": "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=200&h=200&fit=crop",
  fish: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=200&h=200&fit=crop",
  "fish curry": "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=200&h=200&fit=crop",
  "rohu fish": "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=200&h=200&fit=crop",
  hilsa: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=200&h=200&fit=crop",
  ilish: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=200&h=200&fit=crop",
  beef: "https://images.unsplash.com/photo-1588168333986-5078d3ae3976?w=200&h=200&fit=crop",
  "beef curry": "https://images.unsplash.com/photo-1588168333986-5078d3ae3976?w=200&h=200&fit=crop",
  "beef bhuna": "https://images.unsplash.com/photo-1588168333986-5078d3ae3976?w=200&h=200&fit=crop",
  mutton: "https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=200&h=200&fit=crop",
  "mutton curry":
    "https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=200&h=200&fit=crop",
  goat: "https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=200&h=200&fit=crop",
  dal: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=200&h=200&fit=crop",
  daal: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=200&h=200&fit=crop",
  lentil: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=200&h=200&fit=crop",
  "lentil soup": "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=200&h=200&fit=crop",
  "moong dal": "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=200&h=200&fit=crop",
  "masoor dal": "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=200&h=200&fit=crop",
  "dal fry": "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=200&h=200&fit=crop",
  vegetable: "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=200&h=200&fit=crop",
  veggies: "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=200&h=200&fit=crop",
  "mixed vegetable":
    "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=200&h=200&fit=crop",
  "veg curry": "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=200&h=200&fit=crop",
  potato: "https://images.unsplash.com/photo-1596797038530-2c107229654b?w=200&h=200&fit=crop",
  aloo: "https://images.unsplash.com/photo-1596797038530-2c107229654b?w=200&h=200&fit=crop",
  "aloo curry": "https://images.unsplash.com/photo-1596797038530-2c107229654b?w=200&h=200&fit=crop",
  "aloo bhuna": "https://images.unsplash.com/photo-1596797038530-2c107229654b?w=200&h=200&fit=crop",
  bread: "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=200&h=200&fit=crop",
  naan: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=200&h=200&fit=crop",
  roti: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=200&h=200&fit=crop",
  paratha: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=200&h=200&fit=crop",
  chapati: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=200&h=200&fit=crop",
  shrimp: "https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?w=200&h=200&fit=crop",
  prawn: "https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?w=200&h=200&fit=crop",
  "prawn curry":
    "https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?w=200&h=200&fit=crop",
  "shrimp curry":
    "https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?w=200&h=200&fit=crop",
  soup: "https://images.unsplash.com/photo-1547592180-85f173990554?w=200&h=200&fit=crop",
  "chicken soup": "https://images.unsplash.com/photo-1547592180-85f173990554?w=200&h=200&fit=crop",
  salad: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=200&h=200&fit=crop",
  pickle: "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=200&h=200&fit=crop",
  "mixed pickle":
    "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=200&h=200&fit=crop",
  bharta: "https://images.unsplash.com/photo-1596797038530-2c107229654b?w=200&h=200&fit=crop",
  "begun bharta":
    "https://images.unsplash.com/photo-1596797038530-2c107229654b?w=200&h=200&fit=crop",
  posto: "https://images.unsplash.com/photo-1596797038530-2c107229654b?w=200&h=200&fit=crop",
  paneer: "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=200&h=200&fit=crop",
  "paneer curry":
    "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=200&h=200&fit=crop",
  "paneer butter masala":
    "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=200&h=200&fit=crop",
  "butter chicken":
    "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=200&h=200&fit=crop",
  biryani: "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=200&h=200&fit=crop",
  "chicken biryani":
    "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=200&h=200&fit=crop",
  "beef biryani":
    "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=200&h=200&fit=crop",
  khichuri: "https://images.unsplash.com/photo-1596797038530-2c107229654b?w=200&h=200&fit=crop",
  kichuri: "https://images.unsplash.com/photo-1596797038530-2c107229654b?w=200&h=200&fit=crop",
  payesh: "https://images.unsplash.com/photo-1571891898643-79f2e1d4a7d2?w=200&h=200&fit=crop",
  "rice pudding":
    "https://images.unsplash.com/photo-1571891898643-79f2e1d4a7d2?w=200&h=200&fit=crop",
  sweets: "https://images.unsplash.com/photo-1551024601-bec78aea704b?w=200&h=200&fit=crop",
  dessert: "https://images.unsplash.com/photo-1551024601-bec78aea704b?w=200&h=200&fit=crop",
  yogurt: "https://images.unsplash.com/photo-1488477181946-6428a0291777?w=200&h=200&fit=crop",
  doi: "https://images.unsplash.com/photo-1488477181946-6428a0291777?w=200&h=200&fit=crop",
  chutney: "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=200&h=200&fit=crop",
  spinach: "https://images.unsplash.com/photo-1576045057895-96a06a6b88a2?w=200&h=200&fit=crop",
  palak: "https://images.unsplash.com/photo-1576045057895-96a06a6b88a2?w=200&h=200&fit=crop",
  "palak paneer":
    "https://images.unsplash.com/photo-1576045057895-96a06a6b88a2?w=200&h=200&fit=crop",
  samosa: "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=200&h=200&fit=crop",
  "spring roll":
    "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=200&h=200&fit=crop",
  fry: "https://images.unsplash.com/photo-1625943553852-781c6dd46faa?w=200&h=200&fit=crop",
  "fish fry": "https://images.unsplash.com/photo-1625943553852-781c6dd46faa?w=200&h=200&fit=crop",
  "chicken fry":
    "https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?w=200&h=200&fit=crop",
};

const fallbackImages = [
  "https://images.unsplash.com/photo-1631515243349-e0cb75fb8d3a?w=200&h=200&fit=crop",
  "https://images.unsplash.com/photo-1585032226651-759b368d7246?w=200&h=200&fit=crop",
  "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=200&h=200&fit=crop",
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=200&h=200&fit=crop",
];

export function getFoodImage(text: string, index: number = 0): string {
  const lower = text.toLowerCase();
  let bestMatch = "";
  for (const keyword of Object.keys(foodKeywordMap)) {
    if (lower.includes(keyword) && keyword.length > bestMatch.length) {
      bestMatch = keyword;
    }
  }
  if (bestMatch) return foodKeywordMap[bestMatch];
  return fallbackImages[index % fallbackImages.length];
}
