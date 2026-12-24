// How the trackers read prices from Shopify shops.
//
// A shop can charge each country its own price, and gives the one for where the request comes from. The trackers run
// on GitHub's computers, in the US one day and Canada the next: Keebz N Cables' A$200 board came back as 151.46 (US
// dollars), and CannonKeys' US$50 PCB as 73 (Canadian). With country=AU, the same as choosing Australia on the shop's
// page, it gives what James would pay: an Australian shop's price with GST, and an overseas shop's price for
// Australia, or its usual one if it doesn't set any.
export const inAustralia = (url) => `${url}${url.includes('?') ? '&' : '?'}country=AU`;

// The currency of a shop's product feed read that way. The feed doesn't say, but each product's own record does; a
// few are tried, as a feed can list products whose own page is hidden. get(url, accept) fetches a page's text.
export async function feedCurrency(shop, products, get) {
  const priced = (p) => p.variants?.find((v) => Number(v.price) > 0);
  let problem = null;
  for (const p of products.filter(priced).slice(0, 10)) {
    try {
      const { product } = JSON.parse(await get(inAustralia(`${shop.url}/products/${p.handle}.json`), 'application/json'));
      const own = product.variants.find((v) => v.id === priced(p).id);
      if (!(Math.abs(Number(own?.price) / Number(priced(p).price) - 1) < 0.02)) throw new Error(`${p.handle} is ${priced(p).price} in the feed and ${own?.price} ${own?.price_currency} on its own`);
      return own.price_currency ?? shop.currency;
    } catch (e) { problem = e; }
  }
  if (problem) throw problem;
  return shop.currency;
}
