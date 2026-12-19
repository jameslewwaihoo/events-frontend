const femaleOptions = {
  skin: [
    ["porcelain", "Porcelain"], ["golden", "Golden"],
    ["umber", "Umber"], ["deep", "Deep brown"],
  ],
  hair: [
    ["crop", "Short"], ["bob", "Bob"], ["waves", "Wavy"], ["bun", "Bun"],
    ["space_buns", "Space buns"], ["braids", "Twin braids"],
    ["ponytail", "High ponytail"], ["curly_bob", "Curly bob"],
  ],
  hair_color: [
    ["espresso", "Espresso"], ["chestnut", "Chestnut"],
    ["honey", "Honey"], ["silver", "Silver"],
  ],
  outfit: [
    ["rose", "Heart knit"], ["jade", "Overalls"], ["sky", "Sailor outfit"],
    ["plum", "Coat & satchel"], ["gold", "Pleated dress"], ["navy", "Evening jacket"],
  ],
};

const maleOptions = {
  ...femaleOptions,
  hair: [
    ["side_part", "Side part"], ["curls_glasses", "Curls & glasses"],
    ["quiff", "Quiff"], ["swept_beard", "Swept back & beard"],
    ["buzz_cut", "Buzz cut"], ["curtains", "Curtain bangs"],
    ["spikes", "Spiky hair"], ["high_curls", "High-top curls"],
  ],
  outfit: [
    ["rose", "Cable knit"], ["jade", "Sage waistcoat"], ["sky", "Denim jacket"],
    ["plum", "Suspenders"], ["gold", "Sand suit"], ["navy", "Navy tuxedo"],
  ],
};

export const avatarOptions = { female: femaleOptions, male: maleOptions };

// Each hairstyle includes its own face, so saved wishes only need the existing four choices.
export function avatarStyle(avatar) {
  return maleOptions.hair.some(([value]) => value === avatar.hair) ? "male" : "female";
}

export function randomWishAvatar(style = Math.random() < 0.5 ? "female" : "male", previous) {
  const next = Object.fromEntries(Object.entries(avatarOptions[style]).map(([part, choices]) => [
    part, choices[Math.floor(Math.random() * choices.length)][0],
  ]));
  if (previous && Object.keys(next).every(part => next[part] === previous[part])) {
    const choices = avatarOptions[style].hair.filter(([hair]) => hair !== previous.hair);
    next.hair = choices[Math.floor(Math.random() * choices.length)][0];
  }
  return next;
}
