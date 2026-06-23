import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";

const algorithm = "scrypt";
const version = "1";
const keyLength = 64;
const defaultScryptParams = {
  n: 16_384,
  r: 8,
  p: 1,
};

type PasswordHashParts = {
  n: number;
  r: number;
  p: number;
  salt: string;
  hash: string;
};

function parsePositiveInteger(value: string | undefined) {
  if (!value) {
    return null;
  }

  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function parsePasswordHash(passwordHash: string): PasswordHashParts | null {
  const [rawAlgorithm, rawVersion, rawN, rawR, rawP, salt, hash] = passwordHash.split("$");

  if (rawAlgorithm !== algorithm || rawVersion !== version || !salt || !hash) {
    return null;
  }

  const n = parsePositiveInteger(rawN);
  const r = parsePositiveInteger(rawR);
  const p = parsePositiveInteger(rawP);

  if (!n || !r || !p) {
    return null;
  }

  return {
    n,
    r,
    p,
    salt,
    hash,
  };
}

async function derivePasswordHash(password: string, salt: string, params = defaultScryptParams) {
  const derivedKey = await new Promise<Buffer>((resolve, reject) => {
    scryptCallback(
      password,
      salt,
      keyLength,
      {
        cost: params.n,
        blockSize: params.r,
        parallelization: params.p,
        maxmem: 64 * 1024 * 1024,
      },
      (error, key) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(key);
      },
    );
  });

  return derivedKey.toString("base64url");
}

export async function hashDashboardPassword(password: string, salt = randomBytes(16).toString("base64url")) {
  const hash = await derivePasswordHash(password, salt);

  return [algorithm, version, defaultScryptParams.n, defaultScryptParams.r, defaultScryptParams.p, salt, hash].join("$");
}

export async function verifyDashboardPassword(password: string, passwordHash: string | null | undefined) {
  if (!passwordHash) {
    return false;
  }

  const parts = parsePasswordHash(passwordHash);

  if (!parts) {
    return false;
  }

  const expected = Buffer.from(parts.hash, "base64url");
  const actual = Buffer.from(
    await derivePasswordHash(password, parts.salt, {
      n: parts.n,
      r: parts.r,
      p: parts.p,
    }),
    "base64url",
  );

  if (expected.length !== actual.length) {
    return false;
  }

  return timingSafeEqual(expected, actual);
}
