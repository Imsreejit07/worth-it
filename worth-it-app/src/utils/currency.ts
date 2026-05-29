export function getCurrencySymbol(country?: string | null): string {
  if (!country) return '$';

  const lower = country.toLowerCase();

  // Eurozone
  const eurozone = [
    'germany', 'france', 'italy', 'spain', 'netherlands',
    'ireland', 'belgium', 'austria', 'portugal', 'finland', 'greece'
  ];
  if (eurozone.includes(lower)) {
    return '€';
  }

  const map: Record<string, string> = {
    'india': '₹',
    'united states': '$',
    'united kingdom': '£',
    'canada': 'CA$',
    'australia': 'A$',
    'japan': '¥',
    'south korea': '₩',
    'brazil': 'R$',
    'mexico': 'MX$',
    'sweden': 'kr',
    'switzerland': 'CHF',
    'singapore': 'S$',
    'new zealand': 'NZ$',
    'norway': 'kr',
    'denmark': 'kr',
    'poland': 'zł',
    'china': '¥',
    'russia': '₽',
    'south africa': 'R',
    'nigeria': '₦',
    'uae': 'AED',
    'saudi arabia': '﷼',
    'indonesia': 'Rp',
    'thailand': '฿',
    'vietnam': '₫',
    'philippines': '₱',
    'malaysia': 'RM',
    'pakistan': 'Rs',
    'bangladesh': '৳',
    'egypt': 'E£',
    'turkey': '₺',
    'argentina': '$',
    'colombia': '$',
    'chile': '$',
    'peru': 'S/',
    'israel': '₪',
    'czech republic': 'Kč',
    'romania': 'lei',
    'kenya': 'KSh',
  };

  return map[lower] || '$';
}

export function getCurrencyCode(country?: string | null): string {
  if (!country) return 'USD';
  const lower = country.toLowerCase();
  const eurozone = ['germany', 'france', 'italy', 'spain', 'netherlands', 'ireland', 'belgium', 'austria', 'portugal', 'finland', 'greece'];
  if (eurozone.includes(lower)) return 'EUR';
  
  const map: Record<string, string> = {
    'india': 'INR', 'united states': 'USD', 'united kingdom': 'GBP', 'canada': 'CAD', 'australia': 'AUD',
    'japan': 'JPY', 'south korea': 'KRW', 'brazil': 'BRL', 'mexico': 'MXN', 'sweden': 'SEK',
    'switzerland': 'CHF', 'singapore': 'SGD', 'new zealand': 'NZD', 'norway': 'NOK', 'denmark': 'DKK',
    'poland': 'PLN', 'china': 'CNY', 'russia': 'RUB', 'south africa': 'ZAR', 'nigeria': 'NGN',
    'uae': 'AED', 'saudi arabia': 'SAR', 'indonesia': 'IDR', 'thailand': 'THB', 'vietnam': 'VND',
    'philippines': 'PHP', 'malaysia': 'MYR', 'pakistan': 'PKR', 'bangladesh': 'BDT', 'egypt': 'EGP',
    'turkey': 'TRY', 'argentina': 'ARS', 'colombia': 'COP', 'chile': 'CLP', 'peru': 'PEN',
    'israel': 'ILS', 'czech republic': 'CZK', 'romania': 'RON', 'kenya': 'KES'
  };
  return map[lower] || 'USD';
}

export function convertCurrency(price: number, fromCode: string, toCode: string, rates: Record<string, number>): number {
  if (!rates || Object.keys(rates).length === 0) return price;
  if (fromCode === toCode) return price;
  
  const rateFrom = fromCode === 'USD' ? 1 : (rates[fromCode] || 1);
  const rateTo = toCode === 'USD' ? 1 : (rates[toCode] || 1);
  
  return (price / rateFrom) * rateTo;
}

export function getSymbolFromCode(code?: string | null): string {
  if (!code) return '$';
  
  const map: Record<string, string> = {
    'USD': '$', 'EUR': '€', 'GBP': '£', 'INR': '₹', 'CAD': 'CA$', 'AUD': 'A$',
    'JPY': '¥', 'KRW': '₩', 'BRL': 'R$', 'MXN': 'MX$', 'SEK': 'kr', 'CHF': 'CHF',
    'SGD': 'S$', 'NZD': 'NZ$', 'NOK': 'kr', 'DKK': 'kr', 'PLN': 'zł', 'CNY': '¥',
    'RUB': '₽', 'ZAR': 'R', 'NGN': '₦', 'AED': 'AED', 'SAR': '﷼', 'IDR': 'Rp',
    'THB': '฿', 'VND': '₫', 'PHP': '₱', 'MYR': 'RM', 'PKR': 'Rs', 'BDT': '৳',
    'EGP': 'E£', 'TRY': '₺', 'ARS': '$', 'COP': '$', 'CLP': '$', 'PEN': 'S/',
    'ILS': '₪', 'CZK': 'Kč', 'RON': 'lei', 'KES': 'KSh'
  };
  
  return map[code.toUpperCase()] || '$';
}
