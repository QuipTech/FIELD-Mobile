import { Platform } from 'react-native';

/** The native encoder (VP8 + Opus into a growing WebM). Absent in Jest and on unsupported builds. */
type Recorder = {
  isSupported(): boolean;
  start(pcId: number, trackId: string): Promise<string>;
  attach(pcId: number, trackId: string): void;
  setMicEnabled(on: boolean): void;
  pause(): void;
  resume(): void;
  size(): number;
  failure(): string | null;
  stop(): Promise<number>;
  readRange(path: string, offset: number, length: number): Promise<string>;
  deleteFile(path: string): boolean;
};

let cached: Recorder | null | undefined;

export function nativeRecorder(): Recorder | null {
  if (cached !== undefined) return cached;
  cached = null;
  if (Platform.OS === 'android' || Platform.OS === 'ios') {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const module = require('../../../../modules/field-recorder/src/FieldRecorderModule').default;
      if (module?.isSupported?.()) cached = module as Recorder;
    } catch {
      cached = null;
    }
  }
  return cached;
}
