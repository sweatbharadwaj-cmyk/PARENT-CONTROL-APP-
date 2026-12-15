const EARTH_RADIUS_METERS = 6371000;

export function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

export function normalizePhoneNumber(phone) {
  if (typeof phone !== 'string') return '';
  const digits = phone.replace(/[^\d+]/g, '');
  if (digits.length > 10 && !digits.startsWith('+')) {
    return `+${digits}`;
  }
  return digits;
}

export function evaluatePointAgainstGeofences(lat, lng, geofences) {
  let matchedRestricted = null;
  let matchedSafe = null;

  for (const fence of geofences) {
    if (!fence.active) continue;
    const dist = haversineMeters(lat, lng, fence.center.lat, fence.center.lng);
    if (dist <= fence.radiusMeters) {
      if (fence.zoneType === 'restricted') {
        matchedRestricted = fence;
        break;
      }
      if (!matchedSafe) {
        matchedSafe = fence;
      }
    }
  }

  if (matchedRestricted) {
    return {
      zoneStatus: 'restricted',
      zoneName: matchedRestricted.name,
      geofence: matchedRestricted,
    };
  }

  if (matchedSafe) {
    return {
      zoneStatus: 'safe',
      zoneName: matchedSafe.name,
      geofence: matchedSafe,
    };
  }

  return {
    zoneStatus: 'outside',
    zoneName: 'Outside Safe Zones',
    geofence: null,
  };
}

const DEFAULT_CATEGORY_PATTERNS = [
  {
    category: 'smuggling',
    severity: 'critical',
    words: ['smuggle', 'contraband', 'drop point', 'parcel pickup', 'gate ke bahar', 'maal'],
  },
  {
    category: 'drugs_substance',
    severity: 'critical',
    words: ['weed', 'vape', 'stash', 'pills', 'supply', 'peddle'],
  },
  {
    category: 'weapons',
    severity: 'critical',
    words: ['knife', 'gun', 'blade', 'weapon'],
  },
  {
    category: 'danger',
    severity: 'high',
    words: ['delete chat', 'burner phone', 'don\'t tell', 'mat batana', 'bunk'],
  },
];

export function scanTextForRisk(text, extraKeywords = []) {
  if (typeof text !== 'string' || !text.trim()) {
    return null;
  }
  const lower = text.toLowerCase();

  for (const group of DEFAULT_CATEGORY_PATTERNS) {
    for (const kw of group.words) {
      if (lower.includes(kw)) {
        return {
          category: group.category,
          severity: group.severity,
          matchedKeyword: kw,
        };
      }
    }
  }

  for (const custom of extraKeywords) {
    if (typeof custom === 'string' && custom.trim()) {
      const kw = custom.trim().toLowerCase();
      if (lower.includes(kw)) {
        return {
          category: 'danger',
          severity: 'high',
          matchedKeyword: kw,
        };
      }
    }
  }

  return null;
}

export function generateSixDigitCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}
