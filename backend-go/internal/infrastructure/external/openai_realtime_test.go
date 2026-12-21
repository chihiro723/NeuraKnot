package external

import (
	"bytes"
	"encoding/json"
	"mime/multipart"
	"strings"
	"testing"
)

func TestMultipartPreservesFullSDP(t *testing.T) {
	sdp := strings.Join([]string{
		"v=0",
		"o=- 123456789 2 IN IP4 127.0.0.1",
		"s=-",
		"t=0 0",
		"m=audio 9 UDP/TLS/RTP/SAVPF 111",
		"a=rtpmap:111 opus/48000/2",
	}, "\r\n") + "\r\n"

	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	w.SetBoundary(newRealtimeMultipartBoundary())
	if err := writeMultipartBytesPart(w, "sdp", "application/sdp", []byte(sdp)); err != nil {
		t.Fatal(err)
	}
	sessionJSON, _ := json.Marshal(map[string]string{"type": "realtime"})
	if err := writeMultipartBytesPart(w, "session", "application/json", sessionJSON); err != nil {
		t.Fatal(err)
	}
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}

	reader := multipart.NewReader(&buf, w.Boundary())
	var gotSDP string
	for {
		part, err := reader.NextPart()
		if err != nil {
			break
		}
		if part.FormName() == "sdp" {
			var b bytes.Buffer
			_, _ = b.ReadFrom(part)
			gotSDP = b.String()
		}
	}
	if gotSDP != sdp {
		t.Fatalf("sdp truncated or altered.\nwant len=%d\ngot len=%d", len(sdp), len(gotSDP))
	}
	if strings.Contains(gotSDP, "--"+w.Boundary()) {
		t.Fatal("boundary leaked into sdp part")
	}
}