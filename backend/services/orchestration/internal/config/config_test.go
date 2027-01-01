package config

import (
	"strings"
	"testing"
)

func TestLoadUsesDefaultPort(t *testing.T) {
	t.Setenv("PORT", "")

	cfg, err := Load()
	if err != nil {
		t.Fatalf("expected default config, got %v", err)
	}
	if cfg.Addr != ":7100" {
		t.Fatalf("expected :7100, got %q", cfg.Addr)
	}
}

func TestLoadAcceptsValidPorts(t *testing.T) {
	for _, raw := range []string{"1", "7100", "65535"} {
		t.Run(raw, func(t *testing.T) {
			t.Setenv("PORT", raw)

			cfg, err := Load()
			if err != nil {
				t.Fatalf("expected valid port %q, got %v", raw, err)
			}
			if cfg.Addr != ":"+raw {
				t.Fatalf("expected addr %q, got %q", ":"+raw, cfg.Addr)
			}
		})
	}
}

func TestLoadRejectsInvalidPorts(t *testing.T) {
	cases := []string{"0", "-1", "65536", "99999", "abc", "80.5", " 7100 "}
	for _, raw := range cases {
		t.Run(raw, func(t *testing.T) {
			t.Setenv("PORT", raw)

			_, err := Load()
			if err == nil {
				t.Fatalf("expected error for PORT=%q", raw)
			}
			if !strings.Contains(err.Error(), "PORT") {
				t.Fatalf("expected error to mention PORT, got %v", err)
			}
		})
	}
}
