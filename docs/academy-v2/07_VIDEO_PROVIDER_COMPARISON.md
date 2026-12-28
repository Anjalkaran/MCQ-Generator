# 07 — Video Streaming Provider Comparison

Evaluating protected video streaming providers for **Anjalkaran Academy 2.0** Premium Video Classes (target audience: Indian Department of Posts employees on mobile 4G/5G networks).

## Comparison Matrix

| Criterion | Cloudflare Stream *(Recommended)* | Bunny Stream | VdoCipher |
|-----------|-----------------------------------|--------------|-----------|
| **Pricing Model** | \$5 / 1,000 mins stored + \$1 / 1,000 mins delivered (no egress fees) | \$0.01/GB storage + \$0.005–\$0.03/GB bandwidth (Asia/India tier) | Plan-based (~₹12,000+/mo starting for DRM + bandwidth) |
| **Est. Cost (500 hrs library, 50,000 mins/mo watched)** | Storage: ~\$150/mo + Delivery: \$50/mo = **~\$200/mo** | Storage: ~\$5–\$10/mo + Delivery (~750GB–1.5TB): ~\$25–\$45/mo = **~\$35–\$55/mo** | ~\$150–\$300+/mo depending on bandwidth tier |
| **Indian Mobile Network Performance** | Excellent (Cloudflare India PoPs: Chennai, Mumbai, Delhi, Bengaluru, Hyderabad, Kolkata) | Very Good (Bunny Asia/India PoPs) | Good (AWS CloudFront India PoPs) |
| **Adaptive Bitrate (HLS/DASH)** | Built-in automatic ABR + low-data renditions | Built-in automatic ABR | Built-in automatic ABR |
| **Playback Protection** | Signed JWT tokens (`exp`, `nbf`, `accessRules`, IP/country/domain lock) | Token authentication + MediaCage Basic DRM + domain lock | Full Hollywood-grade Widevine + FairPlay DRM |
| **Dynamic Watermarking** | Overlay in player UI (masked user ref) | Overlay in player UI | Server/player dynamic watermark |
| **Captions / Subtitles** | WebVTT multi-language tracks (EN/TA/HI) | WebVTT multi-language tracks (EN/TA/HI) | WebVTT multi-language tracks |
| **Integration Complexity** | Low — clean REST API, RS256 signed JWTs, official React/iframe/HLS player | Low — simple REST API, SHA256 signed URLs | Medium — OTP token exchange + proprietary player SDK |

## Architectural Recommendation
1. **Implement a provider-independent `VideoProvider` interface** (`src/lib/video/provider.ts`) supporting:
   - `youtube` (existing free demonstration classes)
   - `cloudflare_stream` (recommended primary protected streaming adapter using RS256 signed playback tokens)
   - `mock_staging` (local staging adapter for development/QA without paid billing)
2. **Start with Cloudflare Stream** (or Bunny Stream if lowest initial monthly cost is prioritized) using short-lived signed playback tokens (15–30 min TTL with automatic renewal) + backend entitlement/device/concurrency verification + discreet dynamic masked watermark.
3. **Note on Screen Recording:** No web player can guarantee 100% prevention of hardware/OS screen recording; protection combines signed expiring tokens, domain restriction, disabled direct downloads, 2-device / 1-concurrent-stream policy, and discreet dynamic watermarking.

> **Owner Action Required:** Select preferred provider (Cloudflare Stream vs Bunny Stream) and provide staging API credentials before activating live protected streaming.
