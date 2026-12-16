export type OutfitOccasion =
  | 'sightseeing'
  | 'beach'
  | 'mountain'
  | 'business'
  | 'nightlife';

export type OutfitStyleFit = 'feminine' | 'masculine' | 'unisex';

export interface OutfitItem {
  id: string;
  slot: string;
  item: string;
  fabricNote: string;
}

export interface OutfitRecommendation {
  climateBand: string;
  paletteTitle: string;
  stylingNote: string;
  items: OutfitItem[];
}

export function buildOutfitRecommendation(params: {
  destinationName: string;
  temperatureC: number;
  weatherType: string;
  occasion: OutfitOccasion;
  styleFit: OutfitStyleFit;
}): OutfitRecommendation {
  const { destinationName, temperatureC, weatherType, occasion, styleFit } = params;
  const isRainy =
    weatherType.includes('RAIN') ||
    weatherType.includes('SHOWER') ||
    weatherType.includes('STORM');
  const isSnowy = weatherType.includes('SNOW') || temperatureC <= 3;

  let climateBand = 'Mild & Breezy (16°C – 24°C)';
  if (temperatureC >= 25) climateBand = 'Warm & Tropical (25°C+)';
  else if (temperatureC < 16 && temperatureC > 7) climateBand = 'Crisp & Cool (8°C – 15°C)';
  else if (temperatureC <= 7) climateBand = 'Cold & Alpine (≤ 7°C)';

  const isFem = styleFit === 'feminine';
  const isMasc = styleFit === 'masculine';

  // Top & Bottom tailored by temperature, occasion & fit
  let top = 'Breathable cotton-linen button-down in soft blush ivory';
  let bottom = 'Relaxed tailored travel trousers';
  let outerwear = 'Light rose-taupe overshirt or cardigan';
  let footwear = 'Cushioned all-day city walking sneakers';
  let accessory = 'Crossbody passport sling & UV sunglasses';
  let paletteTitle = 'Rose Quartz & Ivory Capsule';

  if (temperatureC >= 25) {
    if (occasion === 'beach') {
      paletteTitle = 'Coral Sunset & Sand Linen';
      top = isFem
        ? 'Airy linen resort wrap top over rose swimwear'
        : isMasc
          ? 'Open-collar camp shirt in dusty pink or cream'
          : 'Relaxed woven linen resort shirt';
      bottom = isFem
        ? 'Flowing midi linen skirt or high-rise resort shorts'
        : 'Quick-dry tailored coastal shorts';
      outerwear = 'UPF-50 breathable gauze beach cover layer';
      footwear = 'Water-resistant contoured leather sandals';
    } else if (occasion === 'business') {
      paletteTitle = 'Blush Silk & Espresso Tailoring';
      top = isFem
        ? 'Sleeveless silk-crepe blouse in petal blush'
        : 'Lightweight tropical-wool polo or crisp short-sleeve Oxford';
      bottom = 'Breathable high-twist wool or linen-blend pleated trousers';
      outerwear = 'Unlined linen blazer for air-conditioned venues';
      footwear = 'Unlined suede loafers (breathable comfort)';
    } else if (occasion === 'nightlife') {
      paletteTitle = 'Raspberry Satin & Midnight';
      top = isFem
        ? 'Draped rose satin camisole or off-shoulder top'
        : 'Dark mulberry knitted resort shirt';
      bottom = isFem
        ? 'Satin slip midi skirt or wide-leg evening trousers'
        : 'Lightweight tapered black chinos';
      outerwear = 'Cropped cotton evening overshirt';
      footwear = isFem ? 'Strappy block heels or sleek mules' : 'Minimalist leather loafers';
    } else {
      paletteTitle = 'Petal Linen & Sunlit Cream';
      top = isFem
        ? 'Linen square-neck top or breezy cotton kurti'
        : 'Moisture-wicking Supima cotton tee or linen shirt';
      bottom = isFem
        ? 'Wide-leg breathable linen culottes or cotton sundress'
        : 'Lightweight stretch chinos or linen trousers';
      outerwear = 'Packable UV sun shawl or featherlight shirt layer';
      footwear = 'Breathable knit walking sneakers or cushioned sandals';
    }
  } else if (temperatureC >= 16) {
    if (occasion === 'business') {
      paletteTitle = 'Dusty Mauve & Charcoal Tailoring';
      top = 'Fine merino knit polo or crisp poplin dress shirt';
      bottom = isFem
        ? 'Structured A-line midi skirt or tailored trousers'
        : 'Wrinkle-resistant tailored travel slacks';
      outerwear = 'Single-breasted blazer in deep plum or charcoal';
      footwear = isFem ? 'Pointed leather flats or low block heels' : 'Polished Derby shoes or loafers';
    } else if (occasion === 'mountain') {
      paletteTitle = 'Berry Fleece & Trail Slate';
      top = 'Moisture-wicking merino base tee';
      bottom = 'Water-repellent stretch hiking joggers';
      outerwear = 'Packable windbreaker in deep magenta';
      footwear = 'Grippy trail-running sneakers with cushioned soles';
    } else if (occasion === 'nightlife') {
      paletteTitle = 'Wine Velvet & Rose Gold';
      top = isFem
        ? 'Ribbed sweetheart long-sleeve top or silk wrap blouse'
        : 'Fine turtleneck or dark satin-trim shirt';
      bottom = 'Dark indigo straight-leg denim or tailored wide trousers';
      outerwear = 'Tailored moto or suede jacket in burgundy';
      footwear = isFem ? 'Ankle boots with block heel' : 'Chelsea leather boots';
    } else {
      paletteTitle = 'Soft Peony & Warm Oat';
      top = 'Layered cotton-cashmere crew sweater or relaxed shirt';
      bottom = isFem
        ? 'Pleated midi skirt with leggings or wide-leg denim'
        : 'Stretch commuter chinos or dark relaxed jeans';
      outerwear = 'Classic trench coat or lightweight denim jacket';
      footwear = 'Retro leather walking trainers';
    }
  } else if (temperatureC > 7) {
    paletteTitle = 'Cranberry Wool & Oat Cashmere';
    top = '200gsm merino wool long-sleeve layer + soft knit sweater';
    bottom = isFem
      ? 'Wool-blend trousers or fleece-lined tights + midi skirt'
      : 'Heavyweight brushed cotton twill trousers or dark denim';
    outerwear =
      occasion === 'mountain'
        ? 'Insulated mid-weight down puffer vest + wind shell'
        : 'Tailored wool-blend overcoat in rose-camel or espresso';
    footwear = 'Weatherproof leather ankle boots with cushioned insoles';
  } else {
    paletteTitle = 'Frost Plum & Alpine Down';
    top = 'Thermal heat-retaining base layer + chunky wool turtleneck';
    bottom = 'Fleece-lined insulated trousers or wool slacks over thermals';
    outerwear = 'Windproof 700-fill down parka with storm hood';
    footwear = 'Insulated waterproof lug-sole winter boots + merino socks';
  }

  const weatherShield = isSnowy
    ? 'Touchscreen thermal gloves, merino beanie & lip balm'
    : isRainy
      ? 'Compact windproof rose umbrella & seam-sealed rain shell'
      : temperatureC >= 24
        ? 'Wide-brim packable hat, SPF 50 sunscreen & insulated water flask'
        : 'Packable cashmere travel scarf & compact tote';

  if (occasion === 'business') {
    accessory = 'Slim tech-sleeve tote, travel steamer pouch & cardholder';
  } else if (occasion === 'mountain') {
    accessory = '20L ergonomic daypack, polarized sunglasses & electrolytes';
  } else if (occasion === 'nightlife') {
    accessory = 'Compact evening crossbody clutch & fragrance atomizer';
  }

  return {
    climateBand,
    paletteTitle,
    stylingNote: `Tailored for ${destinationName || 'your destination'} at ${temperatureC}°C (${occasion} itinerary). Mix these tonal pieces so every layer re-wears effortlessly across 3–5 days.`,
    items: [
      {
        id: 'top',
        slot: 'Top Layer',
        item: top,
        fabricNote: temperatureC >= 24 ? 'Breathable natural weave' : 'Thermal regulating knit',
      },
      {
        id: 'bottom',
        slot: 'Bottom / Base',
        item: bottom,
        fabricNote: 'Wrinkle-resistant movement cut',
      },
      {
        id: 'outerwear',
        slot: 'Outerwear',
        item: outerwear,
        fabricNote: isRainy ? 'Add water-repellent finish' : 'Packable cabin layer',
      },
      {
        id: 'footwear',
        slot: 'Footwear',
        item: footwear,
        fabricNote: 'Broken-in 15,000-step comfort',
      },
      {
        id: 'shield',
        slot: 'Weather Shield',
        item: weatherShield,
        fabricNote: isRainy ? 'Rain-ready essentials' : 'Local UV & wind protection',
      },
      {
        id: 'accessory',
        slot: 'Carry & Accessories',
        item: accessory,
        fabricNote: 'Hands-free transit ready',
      },
    ],
  };
}
