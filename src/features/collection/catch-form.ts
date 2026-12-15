const CM_PER_IN = 2.54;
const G_PER_LB = 453.592;

/** The server's centimetres and grams in the app's inches and pounds (the back of a card). */
export const cmToIn = (cm: number) => Math.round((cm / CM_PER_IN) * 10) / 10;
export const gToLb = (g: number) => Math.round((g / G_PER_LB) * 10) / 10;
