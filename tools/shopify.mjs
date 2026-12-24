// How the trackers read prices from Shopify shops.
//
// A shop can charge each country its own price, and the trackers run on GitHub's computers in the US: Keebz N Cables'
// A$200 board came back as 151.46, its price in US dollars. With country=AU, the same as choosing Australia on the
// shop's page, it gives what James would pay: an Australian shop's price with GST, and an overseas shop's price for
// Australia, or its usual one if it doesn't set any.
export const inAustralia = (url) => `${url}${url.includes('?') ? '&' : '?'}country=AU`;

// The currency of a shop's product feed read that way. The feed doesn't say, but each product's own record does.
// get(url, accept) fetches a page's text.
export async function feedCurrency(shop, products, get) {
  const priced = (p) => p.variants?.find((v) => Number(v.price) > 0);
  const p = products.find(priced);
  if (!p) return shop.currency;
  const { product } = JSON.parse(await get(inAustralia(`${shop.url}/products/${p.handle}.json`), 'application/json'));
  const own = product.variants.find((v) => v.id === priced(p).id) ?? priced(product);
  if (!(Math.abs(Number(own?.price) / Number(priced(p).price) - 1) < 0.02)) throw new Error(`${p.handle} is ${priced(p).price} in the feed and ${own?.price} ${own?.price_currency} on its own`);
  return own.price_currency ?? shop.currency;
}
