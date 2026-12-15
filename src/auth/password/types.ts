export type Argon2Params = {
  memory: number;
  passes: number;
  parallelism: number;
};

export type ParsedPasswordHash = {
  params: Argon2Params;
  salt: Buffer;
  hash: Buffer;
};
