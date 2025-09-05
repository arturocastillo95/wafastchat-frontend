// Function to transform API license data to subscription format
export const transformLicenseToSubscription = (license) => {
  const hasWhatsAppNumbers = license.whatsapp_numbers && license.whatsapp_numbers.length > 0;
  
  if (hasWhatsAppNumbers && license.whatsapp_numbers.length === 1) {
    // Single WhatsApp number - create one subscription
    const whatsappNumber = license.whatsapp_numbers[0];
    return [{
      id: `${license.id}-${whatsappNumber.id}`,
      licenseId: license.id,
      name: whatsappNumber.display_name || `${license.product_type} License`,
      number: whatsappNumber.phone_number,
      status: license.status,
      expires: license.current_period_end ? new Date(license.current_period_end).toLocaleDateString() : 'N/A',
      billingPortalUrl: license.customer_portal_url,
      productType: license.product_type,
      subscriptionType: license.subscription_type,
      isActive: whatsappNumber.is_active,
      whatsappNumberId: whatsappNumber.id,
      lastUsedAt: whatsappNumber.last_used_at,
      maxWhatsappNumbers: license.max_whatsapp_numbers,
      usedWhatsappNumbers: license.used_whatsapp_numbers
    }];
  } else if (hasWhatsAppNumbers && license.whatsapp_numbers.length > 1) {
    // Multiple WhatsApp numbers - create one subscription per number
    return license.whatsapp_numbers.map(whatsappNumber => ({
      id: `${license.id}-${whatsappNumber.id}`,
      licenseId: license.id,
      name: whatsappNumber.display_name || `${license.product_type} - ${whatsappNumber.phone_number}`,
      number: whatsappNumber.phone_number,
      status: license.status,
      expires: license.current_period_end ? new Date(license.current_period_end).toLocaleDateString() : 'N/A',
      billingPortalUrl: license.customer_portal_url,
      productType: license.product_type,
      subscriptionType: license.subscription_type,
      isActive: whatsappNumber.is_active,
      whatsappNumberId: whatsappNumber.id,
      lastUsedAt: whatsappNumber.last_used_at,
      maxWhatsappNumbers: license.max_whatsapp_numbers,
      usedWhatsappNumbers: license.used_whatsapp_numbers
    }));
  } else {
    // No WhatsApp numbers - create one subscription for the license
    return [{
      id: license.id,
      name: `${license.product_type} License`,
      number: null,
      status: license.status,
      expires: license.current_period_end ? new Date(license.current_period_end).toLocaleDateString() : 'N/A',
      billingPortalUrl: license.customer_portal_url,
      productType: license.product_type,
      subscriptionType: license.subscription_type,
      isVerified: false,
      isActive: false,
      whatsappNumberId: null,
      lastUsedAt: null,
      maxWhatsappNumbers: license.max_whatsapp_numbers,
      usedWhatsappNumbers: license.used_whatsapp_numbers
    }];
  }
};
