export type BencodeValue = number | Uint8Array | BencodeValue[] | BencodeDictionary;

export type BencodeDictionary = Map<string, BencodeValue>;

export type DecodedBencode = {
  value: BencodeValue;
  infoBytes: Uint8Array | undefined;
};
