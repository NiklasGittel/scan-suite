package findings

import "testing"

func TestFingerprint(t *testing.T) {
	tests := []struct {
		name     string
		slug     string
		ruleID   string
		location string
		want     string
	}{
		{
			name:     "pagespeed audit",
			slug:     "pagespeed",
			ruleID:   "largest-contentful-paint",
			location: "https://example.com/",
			want:     "348e9135105388c018a66c2654ee417ce686c4d58b0a88e4a50e8d6feeabd222",
		},
		{
			name:     "tenable plugin",
			slug:     "tenable",
			ruleID:   "147160",
			location: "https://example.com",
			want:     "4a33bb495d33e26cdc837d35e2428aaa0f3dcec6fe9c9f7c8421214c98b2761b",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := Fingerprint(tt.slug, tt.ruleID, tt.location); got != tt.want {
				t.Errorf("Fingerprint() = %s, want %s", got, tt.want)
			}
		})
	}
}
