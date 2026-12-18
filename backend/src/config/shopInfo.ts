export interface ShopHours {
  daysLabel: string;
  openTime24: string; // HH:MM in IST
  closeTime24: string; // HH:MM in IST
  displayHours: string;
}

export interface ShopInfo {
  brandName: string;
  hindiName: string;
  category: string;
  address: string;
  plusCode: string;
  city: string;
  state: string;
  phoneDisplay: string;
  phoneE164: string;
  whatsappUrl: string;
  googleMapsUrl: string;
  rating: number;
  reviewCount: number;
  hours: ShopHours;
}

export const NAVEEN_JEWELLERS_INFO: ShopInfo = {
  brandName: 'Naveen Jewellers',
  hindiName: 'नवीन ज्वैलर्स',
  category: 'Fine Gold & Silver Jewellery Showroom',
  address: 'Opposite Krishna Mandir Road, Subhash Chowk, Ratanada, Jodhpur, Rajasthan 342011',
  plusCode: '72GJ+7W Jodhpur, Rajasthan',
  city: 'Jodhpur',
  state: 'Rajasthan',
  phoneDisplay: '+91 90791 05840',
  phoneE164: '919079105840',
  whatsappUrl: 'https://wa.me/919079105840',
  googleMapsUrl:
    'https://www.google.com/maps/place/Naveen+jewellers/@26.2766215,73.0308869,19.57z/data=!4m14!1m7!3m6!1s0x390cfdb4c4541055:0xdd585ff014f22f52!2sNaveen+Store!8m2!3d28.6427673!4d77.2178635!16s%2Fg%2F11pyc35bzx!3m5!1s0x39418c5a6701cf95:0xcd840f732112420f!8m2!3d26.2757178!4d73.0322578!16s%2Fg%2F11b6bctdxt?entry=ttu',
  rating: 4.9,
  reviewCount: 68,
  hours: {
    daysLabel: 'Monday – Sunday',
    openTime24: '10:30',
    closeTime24: '20:30',
    displayHours: '10:30 AM – 8:30 PM',
  },
};

/**
 * Returns IST (`Asia/Kolkata`) date string `YYYY-MM-DD` and open/closed status.
 */
export function getIstStatus(now: Date = new Date()): {
  dateIst: string;
  timeIstFormatted: string;
  isOpen: boolean;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const get = (type: string): string =>
    parts.find((p) => p.type === type)?.value ?? '00';

  const dateIst = `${get('year')}-${get('month')}-${get('day')}`;
  const hour = Number(get('hour'));
  const minute = Number(get('minute'));
  const totalMinutes = hour * 60 + minute;

  const openMinutes = 10 * 60 + 30; // 10:30 AM
  const closeMinutes = 20 * 60 + 30; // 8:30 PM

  const timeIstFormatted = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(now);

  return {
    dateIst,
    timeIstFormatted,
    isOpen: totalMinutes >= openMinutes && totalMinutes < closeMinutes,
  };
}
