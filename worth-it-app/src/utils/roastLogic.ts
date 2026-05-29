/**
 * Dynamic Roast Generation Logic — V3 "Brain" System
 *
 * Selects roast angles based on a strict Price-to-Wage Ratio.
 */

export interface Purchase {
  item_name: string;
  price: number;
  created_at: string;
}

export function generateRoast(
  price: number,
  wage: number,
  weeklyBleedPercent: number | null,
  sweatFactor: number | null,
  futureRegret: number,
  age: number,
  itemName: string,
  purchaseHistory: Purchase[],
  currencySymbol: string
): string {
  // Determine Ratio
  let ratio = 0;
  if (wage > 0) {
    ratio = price / wage;
  } else {
    // Fallback if wage is 0/null
    if (price < 5) ratio = 0.001; // Micro
    else if (price > 200) ratio = 0.2; // Macro
    else ratio = 0.05; // Mid
  }

  // Helper variables for templates
  const bleedText = weeklyBleedPercent ? `${weeklyBleedPercent}% of your weekly pay` : `way too much`;
  const sweatText = sweatFactor ? `${sweatFactor} hours of your life` : `a massive chunk of your life`;
  
  // Calculate habit velocity
  const now = new Date();
  const thisMonth = now.getMonth();
  const thisYear = now.getFullYear();
  const monthPurchases = purchaseHistory.filter((p) => {
    const d = new Date(p.created_at);
    return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
  });
  const count = monthPurchases.length;
  const totalSpent = monthPurchases.reduce((s, p) => s + Number(p.price), 0);

  // Micro-Tier (Ratio < 0.005)
  if (ratio < 0.005) {
    const microRoasts = [
      `Bro is running a reality check on a single piece of fruit. Who hurt you? Just buy the ${itemName}.`,
      `It's literally ${currencySymbol}${price.toFixed(2)}. Treat yourself before I roast your cheapness.`,
      `You're hesitating over ${currencySymbol}${price.toFixed(2)}? Did you drop your wallet in a sewer? Buy it.`,
      `If you need my permission for ${currencySymbol}${price.toFixed(2)}, you need therapy, not a finance app.`,
      `It's pocket change. Swipe the card and stop overthinking the ${itemName}.`,
      `You're acting like ${currencySymbol}${price.toFixed(2)} is a mortgage payment. Buy it and go outside.`,
      `I'm supposed to roast you, but honestly, just get the ${itemName}. It's ${currencySymbol}${price.toFixed(2)}.`,
      `Are you seriously stress-testing a ${currencySymbol}${price.toFixed(2)} purchase? It's fine.`,
      `At ${currencySymbol}${price.toFixed(2)}, the only thing I'm roasting is your indecisiveness.`,
      `I've seen couch cushions with more money than ${currencySymbol}${price.toFixed(2)}. Buy it.`,
      `You could find ${currencySymbol}${price.toFixed(2)} on the sidewalk. Just get the ${itemName}.`,
      `It's basically free. If you don't buy it, someone else will.`,
    ];
    return microRoasts[Math.floor(Math.random() * microRoasts.length)];
  }

  // Macro-Tier (Ratio > 0.1)
  if (ratio > 0.1) {
    const macroRoasts = [
      `You're about to vaporize ${bleedText} on THIS? That's ${sweatText} of grinding. At ${age}, investing this would've yielded ${currencySymbol}${futureRegret.toFixed(2)} in 10 years. Put. The. Card. Down. 🛑`,
      `${sweatText} traded for a ${itemName}? That's ${currencySymbol}${futureRegret.toFixed(2)} in future money you're setting on fire. Hope the dopamine hit lasts longer than your paycheck. 🔥`,
      `Are you allergic to wealth? Dropping ${currencySymbol}${price.toFixed(2)} on this is a financial war crime. That's ${currencySymbol}${futureRegret.toFixed(2)} you just stole from your future self.`,
      `I see you've chosen bankruptcy today. Spending ${bleedText} on a ${itemName} is exactly why you're stressed about money.`,
      `In 10 years, when you're crying over missing ${currencySymbol}${futureRegret.toFixed(2)}, remember this exact moment you bought a ${itemName}.`,
      `This isn't a purchase, it's a hostage situation for your bank account. ${sweatText} gone, just like that.`,
      `You are financially illiterate. ${currencySymbol}${price.toFixed(2)} for ${itemName}? Your future self is screaming.`,
      `This is why you can't afford nice things. You blow ${bleedText} on impulsive garbage like this.`,
      `Congratulations on securing your poverty. That's ${currencySymbol}${futureRegret.toFixed(2)} in compound interest you'll never see.`,
      `Your wallet just filed a restraining order against you. ${currencySymbol}${price.toFixed(2)} down the drain.`,
      `I'm diagnosing you with chronic broke-ness. Buying ${itemName} for ${currencySymbol}${price.toFixed(2)} is a symptom.`,
    ];
    return macroRoasts[Math.floor(Math.random() * macroRoasts.length)];
  }

  // Mid-Tier (Ratio 0.005 to 0.1)
  const lifestyleItems = [
    `McChickens`, `Starbucks lattes`, `months of Netflix`, `gallons of gas`, `Chipotle burritos`
  ];
  const randomLifestyle = lifestyleItems[Math.floor(Math.random() * lifestyleItems.length)];
  
  const midRoasts = [
    `Instead of this, you could have bought a bunch of ${randomLifestyle}. But sure, you "need" a ${itemName}. Your priorities are immaculate. 🤡`,
    `"Only" ${currencySymbol}${price.toFixed(2)}, right? In 10 years that's ${currencySymbol}${futureRegret.toFixed(2)} you'll never see. Treat yourself to financial regret. 💸`,
    `This is your ${count + 1}th purchase this month — ${currencySymbol}${totalSpent.toFixed(0)} gone already. And you're STILL adding to cart?`,
    `Purchase #${count + 1} this month. You've already torched ${currencySymbol}${totalSpent.toFixed(0)}. This isn't retail therapy, it's an addiction. 💀`,
    `That's ${sweatText} of work for a ${itemName}. Are you sure it's worth it?`,
    `Do you actually need this, or are you just bored? Put the ${currencySymbol}${price.toFixed(2)} in savings.`,
    `You're trading ${bleedText} for momentary happiness. Classic.`,
    `Another day, another ${currencySymbol}${price.toFixed(2)} wasted on ${itemName}. Consistency is key, I guess.`,
    `Instead of buying ${itemName}, maybe buy some financial literacy books?`,
    `I can hear your bank account crying from here. ${currencySymbol}${price.toFixed(2)} for that?`,
    `You're really going to spend ${sweatText} worth of money on ${itemName}? Okay, clown.`,
    `Just remember, that ${currencySymbol}${price.toFixed(2)} could have been ${currencySymbol}${futureRegret.toFixed(2)} in a decade. But enjoy your ${itemName}.`,
  ];
  return midRoasts[Math.floor(Math.random() * midRoasts.length)];
}
