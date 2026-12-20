// The test standby key of the OBT issuer test (OBT Part 6 OBT-CHK-7.5-09): a fixed P-256 key that the test issuer
// list of every run names as the OBT standby key (Part 5 Table 1, `OBTStandbyKey`). It is fixed because an issuer signs
// its standby certificate (Part 3 OBT-RCP-9.6-01) before the run, while the runner makes the run's list at the run.
// The runner only reads the certificates that an issuer signs for it: it never signs a copy of a list with it. Its
// private key was made once, could not be exported, and was dropped, so nobody holds it. It is on no real list.
// Its certificate ends at TEST_STANDBY_KEY_ENDS (31 December 2036, 23:59:59 UTC). No reader reads that end (a
// checker reads only the key, Part 5 Table 1), but the runner uses the key no longer: a first run after that last
// second fails its standby check with that reason. A new version of this package names another key before then.
// The runner and the test list read the module's own copy (standbyKeyBytes, STANDBY_KEY_ENDS_MS): a caller that
// changes the exported bytes or Date changes neither.

/** The DER of the certificate of the test standby key (self-signed, P-256, keyUsage digitalSignature, no CA). */
const KEY = new Uint8Array(Buffer.from([
  'MIIB6jCCAZGgAwIBAgIBATAKBggqhkjOPQQDAjB1MQswCQYDVQQGEwJQVDEfMB0GA1UECgwWT0JUIGlzc3VlciB0ZXN0IHJ1bm5l',
  'cjFFMEMGA1UEAww8T0JUIGlzc3VlciB0ZXN0IHN0YW5kYnkga2V5IChhIHRlc3QgdGhhdCBpcyBvbiBubyByZWFsIGxpc3QpMB4X',
  'DTI2MTIxOTAwMDAwMFoXDTM2MTIzMTIzNTk1OVowdTELMAkGA1UEBhMCUFQxHzAdBgNVBAoMFk9CVCBpc3N1ZXIgdGVzdCBydW5u',
  'ZXIxRTBDBgNVBAMMPE9CVCBpc3N1ZXIgdGVzdCBzdGFuZGJ5IGtleSAoYSB0ZXN0IHRoYXQgaXMgb24gbm8gcmVhbCBsaXN0KTBZ',
  'MBMGByqGSM49AgEGCCqGSM49AwEHA0IABC22PGvZHN54zJ36hLVnCRzyj48pMM8WEco2NowZlY+xo8FNWKY/iMVlXCNWHJBZN+Uj',
  'zQR6yp7a6Ism2b2RNAyjEjAQMA4GA1UdDwEB/wQEAwIHgDAKBggqhkjOPQQDAgNHADBEAiBb1ZX2LCoHGVgb8Aj93MD00mMVmX4/',
  '7zWWnVdHrjEUfAIgEgcQ2ddCIrk83ElE1Ymy+Y0MJhqUQCvz86pTEb79Sjs=',
].join(''), 'base64'));
/** The end of the test standby key's certificate, in milliseconds: its notAfter, the start of its last valid second. */
export const STANDBY_KEY_ENDS_MS = Date.parse('2036-12-31T23:59:59Z');
/** A copy of the DER of the test standby key's certificate, for the test list. */
export const standbyKeyBytes = () => KEY.slice();
/** The DER of the certificate of the test standby key (a copy: the runner reads its own). */
export const TEST_STANDBY_KEY = KEY.slice();
/** The end of the test standby key's certificate (its notAfter, the start of its last valid second; a copy). */
export const TEST_STANDBY_KEY_ENDS = new Date(STANDBY_KEY_ENDS_MS);
