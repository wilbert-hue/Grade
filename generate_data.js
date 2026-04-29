const fs = require('fs');
const path = require('path');

// Years: 2021-2033
const years = [2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033];

const regions = {
  "North America": ["U.S.", "Canada"],
  "Europe": ["U.K.", "Germany", "Italy", "France", "Spain", "Russia", "Rest of Europe"],
  "Asia Pacific": ["China", "India", "Japan", "South Korea", "ASEAN", "Australia", "Rest of Asia Pacific"],
  "Latin America": ["Brazil", "Argentina", "Mexico", "Rest of Latin America"],
  "Middle East & Africa": ["GCC", "South Africa", "Rest of Middle East & Africa"]
};

/** Flat segment types (share of regional total within each type, sums to 1) */
const flatSegmentTypes = {
  "By Form": {
    "Ready-to-Fill Powder": 0.26,
    "Crushed / Graded Granules": 0.26,
    "Fused Blocks / Lumps for Further Processing": 0.24,
    "Customized Mesh / Particle Size Blends": 0.24
  },
  "By Type": {
    "Low-Temperature Electrical Grade Fused Magnesia": 0.26,
    "Medium-Temperature Electrical Grade Fused Magnesia": 0.26,
    "High-Temperature Electrical Grade Fused Magnesia": 0.30,
    "Specialty / Customized Electrical Grade Fused Magnesia": 0.18
  },
  "By Treatment Type": {
    "Untreated Electrical Grade Fused Magnesia": 0.28,
    "Light Silicone-Treated Electrical Grade Fused Magnesia": 0.24,
    "Silicone-Treated / Moisture-Resistant Electrical Grade Fused Magnesia": 0.28,
    "Other Modified / Blended Electrical Grade Fused Magnesia": 0.20
  },
  "By Sales Channel": {
    "Direct Sales": 0.38,
    "Distributor / Trader Sales": 0.40,
    "Industrial Marketplace / Spot Sales": 0.22
  }
};

/** Nested: main application share of regional total, then sub-segment shares within main (each inner object sums to 1) */
const endUseMainWeights = {
  "Domestic Appliance Heating Elements": 0.14,
  "Commercial Kitchen & Catering Heating Equipment": 0.11,
  "Industrial Heating Elements & Process Heating Systems": 0.18,
  "Mineral Insulated Cables & Fire-Resistant Cables": 0.15,
  "Automotive Heating Components & Glow Plugs": 0.13,
  "Electrical Insulation Components": 0.13,
  "Railway, Infrastructure & Specialty Heating Applications": 0.16
};

const endUseSubShares = {
  "Domestic Appliance Heating Elements": {
    "Water heaters / geysers": 0.34,
    "Ovens and cooktops": 0.34,
    "Others (Room heaters and space heating appliances, etc.)": 0.32
  },
  "Commercial Kitchen & Catering Heating Equipment": {
    "Commercial ovens": 0.52,
    "Others (Commercial boilers, etc.)": 0.48
  },
  "Industrial Heating Elements & Process Heating Systems": {
    "Tubular heating elements": 0.36,
    "Immersion heaters": 0.34,
    "Others (Industrial boilers and process heating equipment, etc.)": 0.30
  },
  "Mineral Insulated Cables & Fire-Resistant Cables": {
    "Mineral insulated heating cables": 0.36,
    "Fire survival cables": 0.34,
    "Others (Safety-critical wiring systems, etc.)": 0.30
  },
  "Automotive Heating Components & Glow Plugs": {
    "Diesel engine glow plugs": 0.34,
    "EV battery heating systems": 0.34,
    "Others (Thermal management heating assemblies, etc.)": 0.32
  },
  "Electrical Insulation Components": {
    "High-temperature electrical insulation parts": 0.36,
    "Electrical terminals and connector insulation": 0.34,
    "Others (Specialty insulation fillers, etc.)": 0.30
  },
  "Railway, Infrastructure & Specialty Heating Applications": {
    "Railway point heating systems": 0.26,
    "Track and rail de-icing systems": 0.26,
    "Pipeline freeze protection systems": 0.24,
    "Infrastructure heating systems": 0.24
  }
};

const regionBaseValues = {
  "North America": 118,
  "Europe": 92,
  "Asia Pacific": 54,
  "Latin America": 21,
  "Middle East & Africa": 16
};

const countryShares = {
  "North America": { "U.S.": 0.82, "Canada": 0.18 },
  "Europe": { "U.K.": 0.18, "Germany": 0.22, "Italy": 0.12, "France": 0.16, "Spain": 0.10, "Russia": 0.08, "Rest of Europe": 0.14 },
  "Asia Pacific": { "China": 0.28, "India": 0.12, "Japan": 0.25, "South Korea": 0.12, "ASEAN": 0.10, "Australia": 0.07, "Rest of Asia Pacific": 0.06 },
  "Latin America": { "Brazil": 0.45, "Argentina": 0.15, "Mexico": 0.25, "Rest of Latin America": 0.15 },
  "Middle East & Africa": { "GCC": 0.45, "South Africa": 0.25, "Rest of Middle East & Africa": 0.30 }
};

const regionGrowthRates = {
  "North America": 0.112,
  "Europe": 0.106,
  "Asia Pacific": 0.142,
  "Latin America": 0.122,
  "Middle East & Africa": 0.116
};

/** Relative growth vs regional CAGR (around 1.0) */
const segmentGrowthMultipliers = {
  "By Form": {
    "Ready-to-Fill Powder": 1.02,
    "Crushed / Graded Granules": 1.04,
    "Fused Blocks / Lumps for Further Processing": 1.01,
    "Customized Mesh / Particle Size Blends": 1.08
  },
  "By Type": {
    "Low-Temperature Electrical Grade Fused Magnesia": 1.06,
    "Medium-Temperature Electrical Grade Fused Magnesia": 1.02,
    "High-Temperature Electrical Grade Fused Magnesia": 1.09,
    "Specialty / Customized Electrical Grade Fused Magnesia": 1.12
  },
  "By Treatment Type": {
    "Untreated Electrical Grade Fused Magnesia": 0.98,
    "Light Silicone-Treated Electrical Grade Fused Magnesia": 1.05,
    "Silicone-Treated / Moisture-Resistant Electrical Grade Fused Magnesia": 1.07,
    "Other Modified / Blended Electrical Grade Fused Magnesia": 1.10
  },
  "By Sales Channel": {
    "Direct Sales": 1.03,
    "Distributor / Trader Sales": 1.00,
    "Industrial Marketplace / Spot Sales": 1.14
  },
  "By End-use Application": {
    "Domestic Appliance Heating Elements": 1.04,
    "Commercial Kitchen & Catering Heating Equipment": 1.08,
    "Industrial Heating Elements & Process Heating Systems": 1.06,
    "Mineral Insulated Cables & Fire-Resistant Cables": 1.12,
    "Automotive Heating Components & Glow Plugs": 1.15,
    "Electrical Insulation Components": 1.05,
    "Railway, Infrastructure & Specialty Heating Applications": 1.07
  }
};

/** USD Million market — volume expressed in tons via multiplier below */
const tonsPerMillionUSD = 22;

let seed = 42;
function seededRandom() {
  seed = (seed * 16807 + 0) % 2147483647;
  return (seed - 1) / 2147483646;
}

function addNoise(value, noiseLevel = 0.03) {
  return value * (1 + (seededRandom() - 0.5) * 2 * noiseLevel);
}

function roundTo1(val) {
  return Math.round(val * 10) / 10;
}

function roundToInt(val) {
  return Math.round(val);
}

function generateTimeSeries(baseValue, growthRate, roundFn) {
  const series = {};
  for (let i = 0; i < years.length; i++) {
    const year = years[i];
    const rawValue = baseValue * Math.pow(1 + growthRate, i);
    series[year] = roundFn(addNoise(rawValue));
  }
  return series;
}

function generateFlatSegmentType(segType, segmentsObj, regionBase, regionGrowth, roundFn) {
  const out = {};
  for (const [segName, share] of Object.entries(segmentsObj)) {
    const segGrowth = regionGrowth * (segmentGrowthMultipliers[segType][segName] || 1);
    const segBase = regionBase * share;
    out[segName] = generateTimeSeries(segBase, segGrowth, roundFn);
  }
  return out;
}

function generateEndUseApplication(regionBase, regionGrowth, roundFn) {
  const out = {};
  for (const [mainName, mainShare] of Object.entries(endUseMainWeights)) {
    const subs = endUseSubShares[mainName];
    const mainMultiplier = segmentGrowthMultipliers["By End-use Application"][mainName] || 1;
    const mainBudget = regionBase * mainShare;
    out[mainName] = {};
    for (const [leafName, leafShare] of Object.entries(subs)) {
      const segGrowth = regionGrowth * mainMultiplier * (1 + (seededRandom() - 0.5) * 0.04);
      const segBase = mainBudget * leafShare;
      out[mainName][leafName] = generateTimeSeries(segBase, segGrowth, roundFn);
    }
  }
  return out;
}

function generateSegmentTypesForGeo(regionBase, regionGrowth, roundFn) {
  const data = {};
  for (const [segType, segmentsObj] of Object.entries(flatSegmentTypes)) {
    data[segType] = generateFlatSegmentType(segType, segmentsObj, regionBase, regionGrowth, roundFn);
  }
  data["By End-use Application"] = generateEndUseApplication(regionBase, regionGrowth, roundFn);
  return data;
}

function generateData(isVolume) {
  const data = {};
  const roundFn = isVolume ? roundToInt : roundTo1;
  const multiplier = isVolume ? tonsPerMillionUSD : 1;

  for (const [regionName, countries] of Object.entries(regions)) {
    const regionBase = regionBaseValues[regionName] * multiplier;
    const regionGrowth = regionGrowthRates[regionName];

    data[regionName] = generateSegmentTypesForGeo(regionBase, regionGrowth, roundFn);

    data[regionName]["By Country"] = {};
    for (const country of countries) {
      const cShare = countryShares[regionName][country];
      const countryGrowthVariation = 1 + (seededRandom() - 0.5) * 0.06;
      const countryBase = regionBase * cShare;
      const countryGrowth = regionGrowth * countryGrowthVariation;
      data[regionName]["By Country"][country] = generateTimeSeries(countryBase, countryGrowth, roundFn);
    }

    for (const country of countries) {
      const cShare = countryShares[regionName][country];
      const countryBase = regionBase * cShare;
      const countryGrowthVariation = 1 + (seededRandom() - 0.5) * 0.04;
      const countryGrowth = regionGrowth * countryGrowthVariation;

      data[country] = generateSegmentTypesForGeo(countryBase, countryGrowth, roundFn);
    }
  }

  return data;
}

seed = 42;
const valueData = generateData(false);
seed = 7777;
const volumeData = generateData(true);

const outDir = path.join(__dirname, 'public', 'data');
fs.writeFileSync(path.join(outDir, 'value.json'), JSON.stringify(valueData, null, 2));
fs.writeFileSync(path.join(outDir, 'volume.json'), JSON.stringify(volumeData, null, 2));

console.log('Generated value.json and volume.json successfully');
console.log('Segment types (North America):', Object.keys(valueData['North America']));
console.log('Sample By Form:', Object.keys(valueData['North America']['By Form']));
