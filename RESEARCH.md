# Tool research, December 16, 2026

Activity, license and archive status were read from GitHub that day. Setup notes come from each project's README and package listings. Apart from the chosen tools, these projects were not installed or run.

Two facts drove the choice:

- **This Mac has an Intel processor and no suitable graphics card.** Local AI image and video models are not practical. The newest PyTorch package for Intel Macs is 2.2.2; the current version is 2.15.
- **Veo 3.1 preview models are gone from the Gemini API.** Google's [deprecations page](https://aistudio.google.com/docs/deprecations) lists October 22, 2026 as their shutdown date and names `gemini-omni-1.2-flash` as the replacement.

## Whole-video generators

| Repo | Last commit | License | Verdict |
|---|---|---|---|
| [MoneyPrinterTurbo](https://github.com/harry0703/MoneyPrinterTurbo) | Dec 17, 2026 | MIT | Most popular ready-made option (149k stars). Leans on stock footage, so results can look alike. Its Mac app is Apple Silicon only; Intel needs the Python install. |
| [purffle-shorts](https://github.com/Chamanrajragu/purffle-shorts) | Dec 8, 2026 | MIT | Best ready-made fallback: says it supports Intel Macs. Small project, built around stock footage. |
| [OpenMontage](https://github.com/OpenMontageInc/OpenMontage) | Dec 16, 2026 | AGPL-3.0 | Powerful, but large and agent-driven. |
| [shorts-kit](https://github.com/howznguyen/shorts-kit) | Nov 26, 2026 | MIT | Promising, but only about a month old. |
| [OpenReels](https://github.com/tsensei/OpenReels) | Apr 10, 2026 | MIT | Close to the goal, but quiet since April. |
| [short-video-maker](https://github.com/gyoridavid/short-video-maker) | Dec 1, 2026 | MIT | Archived. Avoid. |
| [YumCut](https://github.com/IgorShadurin/app.yumcut.com) | Nov 21, 2026 | Custom | Archived. Avoid. |

## Building blocks

| Job | Chosen | Why, and what was passed over |
|---|---|---|
| Script | Claude command line | No API key. Needs a signed-in Claude plan. |
| Picture | [HyperFrames](https://github.com/heygen-com/hyperframes) (Dec 17, Apache-2.0) | Free for any use. [Remotion](https://github.com/remotion-dev/remotion) is also strong, but for-profit companies with more than 3 employees need a paid license. |
| Voice and word timing | [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) (Dec 17, Apache-2.0) | Runs on Intel Macs without Python. [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) relies on a package whose newer versions dropped Intel Macs. [edge-tts](https://github.com/rany2/edge-tts) depends on a Microsoft online service. |
| Images and video | Drawn in code, or your photos | [ComfyUI](https://github.com/Comfy-Org/ComfyUI) needs a strong graphics card for practical speed. |
| Editing | FFmpeg | Standard tool. |
| Scheduling | Not included | [Postiz](https://github.com/gitroomhq/postiz-app) (Dec 17, AGPL-3.0) is the one to consider later. |
| Workflow automation | One command | [n8n](https://github.com/n8n-io/n8n) (Dec 17, custom license) could trigger this command later. |

## Main tradeoff

This makes designed motion graphics, not realistic footage. That keeps it free, original and quick, and brand names are always spelled correctly. It will not show people using a product unless you supply photos or add a paid video model.
