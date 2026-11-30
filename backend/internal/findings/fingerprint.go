package findings

import (
	"crypto/sha256"
	"encoding/hex"
)

func Fingerprint(scannerSlug, ruleId, location string) string {
	sum := sha256.Sum256([]byte(scannerSlug + ":" + ruleId + ":" + location))
	return hex.EncodeToString(sum[:])
}
