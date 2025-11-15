import crypto from "crypto";

export const generatePassword =  (length = 12, { upper = true, lower = true, digits = true, symbols = true } = {}) => {
  const pools = [];
  if (upper) pools.push("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  if (lower) pools.push("abcdefghijklmnopqrstuvwxyz");
  if (digits) pools.push("0123456789");
  if (symbols) pools.push("!@#$");

  if (pools.length === 0) throw new Error("At least one character type must be enabled");
  const allChars = pools.join("");

  // Helper: get a random index
  function randomIndex(max) {
    const bytes = crypto.randomBytes(4).readUInt32BE(0);
    return bytes % max;
  }

  // Start with one char from each type
  const password = [];
  for (const pool of pools) password.push(pool[randomIndex(pool.length)]);
  for (let i = password.length; i < length; i++) password.push(allChars[randomIndex(allChars.length)]);

  // Shuffle (Fisher–Yates)
  for (let i = password.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [password[i], password[j]] = [password[j], password[i]];
  }

  return password.join("");
}