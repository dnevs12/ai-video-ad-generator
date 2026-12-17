# Ad Maker

Type one line about a product and get a finished vertical video ad (1080 x 1920, about 15 seconds) with a script, voiceover, word-by-word captions, animation, music and sound effects. Everything except the script writing runs on your Mac. No API keys.

Samples, both for made-up brands:

- [samples/chillcha.mp4](samples/chillcha.mp4): Claude wrote the whole script from the line "iced matcha kit for busy students" ([its script](examples/chillcha-claude-written.json)).
- [samples/low-tide.mp4](samples/low-tide.mp4): a script written by hand ([examples/low-tide.json](examples/low-tide.json)).

## Set up (once)

You need a Mac and Node.js 22.19 or newer. In Terminal, run these one at a time:

```bash
git clone https://github.com/dnevs12/ai-video-ad-generator.git
```

```bash
cd ai-video-ad-generator
```

```bash
npm install --ignore-scripts
```

```bash
npm run setup
```

Setup downloads about 550 MB of free tools into this folder (about 1.1 GB on disk). It installs nothing elsewhere.

To get scripts written for your product, sign in to Claude in Terminal. This uses your Claude plan:

```bash
claude auth login
```

Without this, the command still works but uses a plain, generic template.

## Make a video

```bash
./make-ad "iced matcha kit for busy students"
```

Results go in a new folder inside `output`:

| File | What it is |
|---|---|
| `video.mp4` | The finished ad |
| `cover.jpg` | Cover image |
| `post.txt` | Caption and hashtags to paste when posting |
| `script.json` | The script, which you can edit |
| `report.json` | Measured times, and claims to check |

Better results:

- **True details.** Put price, ingredients or offer in a text file and add `--facts facts.txt`. Claude is told to use only those facts.
- **Your own photos.** Put up to three in a folder and add `--photos my-photos`. Otherwise the ad draws a simple pack.
- **Change the wording.** Edit `script.json`, then run `./make-ad --script output/FOLDER/script.json`.
- **Another voice.** Add `--voice michael`. Run `./make-ad --help` for the full list.
- **Portfolio pieces.** Add `--concept` to label a made-up brand on screen.

Before posting, watch the whole video and check every claim. Nothing is posted for you.

## What it costs

| Version | Per video |
|---|---|
| This version | $0 in API fees. Claude scripts count toward your Claude plan's usage. |
| Possible upgrade: 3 AI images | about $0.10 ($0.034 each, Nano Banana 3 at 1K) |
| Possible upgrade: 15 seconds of AI video | about $1.05 ($0.07 per second, Gemini Omni 1.2 Flash at 720p) |

Google prices were read from its [pricing page](https://aistudio.google.com/docs/pricing) on December 16, 2026. The upgrades are not built.

## Measured speed

On this Mac (2.0 GHz Intel i5, 16 GB), from `output/runs.csv`:

| Video | Length | Time to make |
|---|---|---|
| Chillcha, topic only, Claude wrote the script (14 s of it) | 21.7 s | 68.3 s |
| Low Tide, script already written | 17.0 s | 53.7 s |
| Iced matcha kit, built-in template | 14.4 s | 43.2 s |

These times leave out your own review. They roughly double when the Mac is busy with other apps. Every run adds a row to `runs.csv`, so you can quote real numbers.

## What has been tested

Tested on this Mac:

- topic to finished video, with Claude writing the script
- topic to finished video, without Claude (built-in template)
- a hand-edited script
- your own photos (JPG and iPhone HEIC)
- a clean install of the code

## How it works

1. `src/script.js` asks Claude for a five-scene script and checks its format.
2. `src/voice.js` speaks it, then finds when each word is said.
3. `src/sound.js` generates the music and effects in code, so there is nothing to license.
4. `src/page.js` and `src/pack.js` build the animated scenes.
5. `src/make-ad.js` runs the steps and joins picture and sound.

Built on [HyperFrames](https://github.com/heygen-com/hyperframes) (Apache-2.0), [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) (Apache-2.0), [Kokoro](https://github.com/hexgrad/kokoro) voices (Apache-2.0), [FFmpeg](https://ffmpeg.org) (GPL build), [GSAP](https://gsap.com/standard-license) (free standard license), Lucide icons (ISC) and Bricolage Grotesque (OFL). HyperFrames sends usage statistics by default; this project turns that off.

## Problems

- **"Claude could not write the script"**: run `claude auth login`, then try again.
- **"Setup is not finished"**: run `npm run setup`.
- **"Rendering failed"**: open the `render.log` file named in the message.
- **Stuck on "Recording the voiceover" for minutes**: the Mac is overloaded (once seen with many Chrome tabs open). Press Control-C, close some apps, and run it again.
- **Don't update `sherpa-onnx-node` to version 2.** It removed the built-in pronunciation this project needs.

Run the automated checks with `npm test`. How the tools were chosen: [RESEARCH.md](RESEARCH.md).
