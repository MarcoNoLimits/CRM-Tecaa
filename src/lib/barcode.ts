/**
 * Looks a barcode up in Open Food Facts, a free public database that also covers
 * cosmetics and household goods. Only the barcode is sent. Returns null when the
 * product is unknown or there is no connection, and the person types the name.
 */
export async function lookUpBarcode(code: string): Promise<string | null> {
  if (!/^\d{8,14}$/.test(code)) return null;
  try {
    const response = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${code}?product_type=all&fields=product_name,brands,quantity`,
      { signal: AbortSignal.timeout(6000) },
    );
    if (!response.ok) return null;
    const { product } = (await response.json()) as {
      product?: { product_name?: string; brands?: string; quantity?: string };
    };
    const name = product?.product_name?.trim();
    if (!name) return null;
    const brand = product?.brands?.split(',')[0]?.trim();
    const parts = [brand && !name.toLowerCase().includes(brand.toLowerCase()) && brand, name];
    if (product?.quantity && !name.includes(product.quantity)) parts.push(product.quantity.trim());
    return parts.filter(Boolean).join(' ');
  } catch {
    return null;
  }
}

/**
 * A camera reads the same barcode many times a second. The function returned says whether a
 * reading is a new one: another code, or the same one after it was out of sight for `pause` ms.
 */
export function newReadings(pause = 1500) {
  let last = '';
  let seen = Number.NEGATIVE_INFINITY;
  return (code: string, now = Date.now()): boolean => {
    const isNew = code !== last || now - seen >= pause;
    last = code;
    seen = now;
    return isNew;
  };
}
