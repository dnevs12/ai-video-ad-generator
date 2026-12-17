import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const VENDOR = path.join(ROOT, 'vendor');
export const OUTPUT = path.join(ROOT, 'output');
export const FFMPEG = path.join(VENDOR, 'bin', 'ffmpeg');
export const FFPROBE = path.join(VENDOR, 'bin', 'ffprobe');
export const VOICE_DIR = path.join(VENDOR, 'kokoro-en-v0_19');
export const ALIGN_DIR = path.join(VENDOR, 'sherpa-onnx-nemo-ctc-en-conformer-small');
export const CHROME_VERSION = '159.0.8154.107';
export const CHROME_DIR = path.join(VENDOR, 'browser');
