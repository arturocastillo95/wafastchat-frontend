// Phone utilities: validation and display formatting

// Validate and normalize WhatsApp-compatible mobile numbers
export function validateMobile(mobile) {
  // Remove all non-digit characters
  let cleaned = mobile.replace(/\D/g, '');

  // Argentina: country code 54
  if (cleaned.startsWith('54')) {
    cleaned = cleaned.replace(/^540/, '54'); // remove leading 0

    if (!cleaned.startsWith('549')) {
      cleaned = cleaned.replace(/^54/, '549'); // add 9 after 54
    }

    // remove '15' after area code (common in Argentina)
    cleaned = cleaned.replace(/^549(\d{2})15/, '549$1');

    if (/^549\d{8,10}$/.test(cleaned)) {
      return cleaned;
    } else {
      return false;
    }
  }

  // Mexico: country code 52
  if (cleaned.startsWith('52')) {
    cleaned = cleaned.replace(/^520/, '52'); // remove leading 0

    if (!cleaned.startsWith('521')) {
      cleaned = cleaned.replace(/^52/, '521'); // ensure 1 after 52
    }

    if (/^521\d{10}$/.test(cleaned)) {
      return cleaned;
    } else {
      return false;
    }
  }

  // Generic international number (8–15 digits)
  if (/^\d{8,15}$/.test(cleaned)) {
    return cleaned;
  }

  return false;
}

// Format phone number for display with leading + if missing
export function formatPhoneForDisplay(phoneNumber) {
  if (!phoneNumber) return '';
  if (phoneNumber.startsWith('+')) return phoneNumber;
  return `+${phoneNumber}`;
}
