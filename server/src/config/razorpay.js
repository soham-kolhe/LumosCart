import Razorpay from 'razorpay';

const isConfiguredValue = (value, placeholderPrefix) =>
  Boolean(value && !String(value).startsWith(placeholderPrefix));

/**
 * Return configured Razorpay client and credentials if present.
 * Returns null if RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET are missing or placeholders.
 */
export const getRazorpayConfig = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!isConfiguredValue(keyId, 'rzp_test_your_') || !isConfiguredValue(keySecret, 'your_')) {
    return null;
  }

  const client = new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });

  return { keyId, keySecret, client };
};
