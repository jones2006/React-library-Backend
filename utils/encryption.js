import crypto from "crypto";

const algorithm = "aes-256-gcm";

const getSecretKey = () => {
  const secret = process.env.ENCRYPTION_SECRET;

  if (!secret || !/^[0-9a-fA-F]{64}$/.test(secret)) {
    throw new Error("Valid ENCRYPTION_SECRET is missing in .env");
  }

  return Buffer.from(secret, "hex");
};

export const encrypt = (text) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(algorithm, getSecretKey(), iv);

  const encrypted = Buffer.concat([
    cipher.update(text, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return [
    iv.toString("hex"),
    authTag.toString("hex"),
    encrypted.toString("hex"),
  ].join(":");
};

export const decrypt = (encryptedData) => {
  const [ivHex, authTagHex, encryptedHex] = encryptedData.split(":");

  if (!ivHex || !authTagHex || !encryptedHex) {
    throw new Error("Invalid encrypted API key format");
  }

  const decipher = crypto.createDecipheriv(
    algorithm,
    getSecretKey(),
    Buffer.from(ivHex, "hex"),
  );

  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedHex, "hex")),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
};
