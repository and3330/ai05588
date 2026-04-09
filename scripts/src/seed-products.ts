import { getStripeClient } from "./stripeClient";

async function createProducts() {
  try {
    const stripe = getStripeClient();

    console.log("Checking for existing course product...");

    const existingProducts = await stripe.products.search({
      query: "name:'AI創業家｜用AI打造你的第一個賺錢系統' AND active:'true'",
    });

    if (existingProducts.data.length > 0) {
      console.log("Course product already exists. Skipping creation.");
      console.log(`Existing product ID: ${existingProducts.data[0].id}`);

      const prices = await stripe.prices.list({
        product: existingProducts.data[0].id,
        active: true,
      });
      console.log("Existing prices:");
      for (const price of prices.data) {
        console.log(
          `  ${price.id}: ${(price.unit_amount ?? 0) / 100} ${price.currency}`,
        );
      }
      return;
    }

    console.log("Creating course product and price in Stripe...");

    const product = await stripe.products.create({
      name: "AI創業家｜用AI打造你的第一個賺錢系統",
      description:
        "完整 17 堂課程，教你用 AI 打造你的第一個賺錢系統。包含課程影片、作業系統、AI 工具實戰指南。",
      metadata: {
        type: "course",
        courseSlug: "ai-solopreneur",
      },
    });
    console.log(`Created product: ${product.name} (${product.id})`);

    const price = await stripe.prices.create({
      product: product.id,
      unit_amount: 9900,
      currency: "usd",
    });
    console.log(`Created price: $99.00 (${price.id})`);

    console.log("\n✓ Product and price created successfully!");
    console.log(`Product ID: ${product.id}`);
    console.log(`Price ID: ${price.id}`);
    console.log(
      "\nUse this price ID in your checkout flow to charge customers.",
    );
  } catch (error: any) {
    console.error("Error creating products:", error.message);
    process.exit(1);
  }
}

createProducts();
